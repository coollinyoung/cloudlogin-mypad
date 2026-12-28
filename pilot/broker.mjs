import { freshAddressRequest, AddressError, addressRejection, connectionFailure } from "./address-update.mjs";
import { request as httpsRequest } from "node:https";
import { setTimeout as pause } from "node:timers/promises";

// 雙網卡主機必須從教師選定的公網 IP 發出 A 紀錄請求，讓登入站核對來源。
// 固定目的地，不跟隨重新導向。DNS-01、登入及私有 IP 仍走原來的連線。
export function boundAddressRequest(url, options, localAddress, send = httpsRequest) {
  if (url !== "https://mypad-login-lab.pages.dev/v2/lan" ||
      !classroomPublic(localAddress) || options.body.get("action") !== "address" ||
      options.body.get("value") !== localAddress) throw Error("無法核對所選公網 IPv4。");
  return new Promise((resolve, reject) => {
    const req = send(url, {
      method:"POST", family:4, localAddress, agent:false, signal:options.signal,
      headers:{...options.headers, "Content-Type":"application/x-www-form-urlencoded;charset=UTF-8"}
    }, res => {
      let data = "";
      res.setEncoding("utf8");
      res.on("error", reject);
      res.on("data", chunk => {
        data += chunk;
        if (data.length > 4096) res.destroy(Error("專屬網址回應過大。"));
      });
      res.on("end", () => resolve({ok:res.statusCode === 200, status:res.statusCode, json:async()=>JSON.parse(data)}));
    });
    req.on("error", reject);
    req.end(options.body.toString());
  });
}
import { createHash, randomBytes } from "node:crypto";
import { compactDecrypt, generateKeyPair, exportJWK } from "jose";
import { publicIP, classroomPublic } from "./address.mjs";
import {schoolDisplay, isLocalHost} from "./product.mjs";
export const publicSite = "https://mypad-login-lab.pages.dev";
export const digest = (s) => createHash("sha256").update(s).digest("base64url");
export const random = () => randomBytes(32).toString("base64url");
export const proof = (v) =>
  typeof v === "string" && /^[a-zA-Z0-9_-]{43}$/.test(v);
export const deny = (
  message = "這次登入已取消、逾時或不屬於這個分頁，請重新開始。",
) => {
  throw Object.assign(new Error(message), { code: "PILOT" });
};
const now = () => Math.floor(Date.now() / 1000);
const bindingFor = (context, salt) =>
  digest(
    JSON.stringify([
      context.browser,
      context.tab,
      context.boardId,
      context.token || "",
      salt,
    ]),
  );

export class Broker {
  #attempts = new Map();
  #host;
  #request;
  constructor(host, request = fetch, site = publicSite) {
    if (
      !proof(host.key) ||
      new URL(site).origin !== site ||
      !site.startsWith("https://") ||
      (!(host.desktop === true && host.origin === undefined) &&
        (new URL(host.origin).origin !== host.origin ||
         !host.origin.startsWith("https://")))
    )
      throw Error("教師主機設定錯誤");
    this.#host = host;
    this.#request = request;
    this.site = site;
    this.origin = host.origin;
    this.school = schoolDisplay(host.school);
    this.id = host.id;
  }
  async #api(method, data, timeout = 10000, retry = false, signal) {
    const address = method === "lan" && data.action === "address";
    let received = false;
    try {
      const send = address && classroomPublic(data.value) && this.#request === fetch
        ? (url, args) => boundAddressRequest(url, args, data.value) : address && this.#request === fetch ? freshAddressRequest : this.#request;
      const res = await send(this.site + "/v2/" + method, {
        method: "POST",
        redirect: "error",
        signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(timeout)]) : AbortSignal.timeout(timeout),
        headers: {
          Authorization: "Bearer " + this.#host.key,
          "X-MyPad-Host": this.id,
        },
        body: new URLSearchParams(data),
      });
      received = true;
      if (res.ok) return await res.json();
      if (address) throw await addressRejection(res, data.value);
      // 僅在啟動時重試登記核對及同一台裝置的網址查詢。不得重送授權、
      // 登入兌換、DNS 寫入或被拒絕的請求。
      if (retry && [502,503,504].includes(res.status)) {
        await pause(300);
        return this.#api(method, data, timeout);
      }
      if (res.status === 403 && isLocalHost(this.id))
        deny("Google 登入服務暫時無法連接這台電腦。請稍後重試或使用新北市教育帳號。");
      if (res.status === 403)
        deny("這台教師主機尚未註冊或已停用，請聯絡管理者。");
      if (res.status === 410) deny();
    } catch (e) {
      if (address) {
        if (e instanceof AddressError) throw e;
        throw received ? new AddressError() : connectionFailure(e);
      }
      if (e.code === "PILOT") throw e;
      if (retry && (e.name === "TimeoutError" ||
          ["EAI_AGAIN","ECONNRESET","ETIMEDOUT","UND_ERR_SOCKET","UND_ERR_CONNECT_TIMEOUT"].includes(e.cause?.code))) {
        await pause(300);
        return this.#api(method, data, timeout);
      }
    }
    deny("暫時無法連線到 Google 共用登入站。可以重試或改用新北市教育帳號。");
  }
  async lan(action, name, value, signal) {
    const fields = action === "plan" ? {action,terms:"1.8"} : {action, name, value};
    const reply = action === "plan" ? await this.#api("lan", fields, 7000, true)
      : await this.#api("lan", fields, 30000, false, signal);
    if (action !== "plan" && reply.ok !== true) deny();
    return reply;
  }
  async network({ startup = false } = {}) {
    const { extraIP } = await this.#api("network", { check: "1" }, 4000, startup);
    if (extraIP !== null && !publicIP(extraIP)) deny();
    return extraIP;
  }
  async publishCA(der){
    const {ticket,expires}=await this.#api('cert',{der});
    if(!proof(ticket)||!Number.isInteger(expires))deny();
    return {ticket,expires,url:this.site+'/ipad/'+ticket+'.cer'};
  }
  revokeCA(ticket){return this.#api('cert',{revoke:'1',ticket});}
  prune() {
    for (const [id, p] of this.#attempts)
      if (p.expires <= now()) this.#attempts.delete(id);
  }
  async begin(context, mode) {
    // 每次登入有獨立金鑰對，送往共用服務的是公開部分。私鑰與兌換憑據留在主機的暫存紀錄。
    this.prune();
    if (
      !this.origin ||
      !context.browser ||
      !proof(context.tab) ||
      !["owner", "login", "link"].includes(mode)
    )
      deny();
    if (this.#attempts.size >= 512) deny("同時登入的人數過多，請稍後再試。");
    const salt = random(),
      binding = bindingFor(context, salt);
    const { publicKey, privateKey } = await generateKeyPair("ECDH-ES", {
      crv: "P-256",
    });
    const { x, y } = await exportJWK(publicKey);
    const { id, launch, claim, expires } = await this.#api("create", {
      mode,
      origin: this.origin,
      binding,
      x,
      y,
    });
    if (
      ![id, launch, claim].every(proof) ||
      !Number.isInteger(expires) ||
      expires <= now() ||
      expires > now() + 360
    )
      deny("請檢查看板主機的系統時間。");
    this.#attempts.set(id, { salt, binding, claim, privateKey, expires, mode });
    return { id, launch, expires };
  }
  async finish(context, id, box) {
    // 先核對這次登入的分頁與時效，再取走待辦。取消同樣消耗紀錄，避免舊回呼誤套用到下一次登入。
    const p = this.#attempts.get(id);
    if (!p || p.expires <= now() || bindingFor(context, p.salt) !== p.binding)
      deny();
    if (box !== null && (typeof box !== "string" || box.length > 3600 || !box))
      deny();
    this.#attempts.delete(id);
    const fields = { id, binding: p.binding, claim: p.claim };
    if (box === null) {
      // Forget the private key even if the service is offline.
      await this.#api("cancel", fields).catch(() => {});
      return { cancelled: true };
    }
    // 先用密文摘要確認服務端確實核准這份回覆。解密後還要比對主機、流程及有效時間。
    const receipt = digest(box);
    if ((await this.#api("redeem", { ...fields, receipt })).verified !== true)
      deny();
    let value;
    try {
      const { plaintext } = await compactDecrypt(box, p.privateKey, {
        keyManagementAlgorithms: ["ECDH-ES"],
        contentEncryptionAlgorithms: ["A256GCM"],
      });
      value = JSON.parse(new TextDecoder().decode(plaintext));
    } catch {
      deny();
    }
    if (
      value?.id !== id ||
      value.origin !== this.origin ||
      value.host !== this.id ||
      value.binding !== p.binding ||
      value.mode !== p.mode ||
      value.expires !== p.expires ||
      now() >= p.expires ||
      typeof value.profile?.sub !== "string" ||
      !value.profile.sub
    )
      deny();
    return { profile: value.profile, mode: p.mode };
  }
}
