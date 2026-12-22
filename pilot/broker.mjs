import { createHash, randomBytes } from "node:crypto";
import { compactDecrypt, generateKeyPair, exportJWK } from "jose";
import { publicIP } from "./address.mjs";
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
  async #api(method, data, timeout = 10000) {
    try {
      const res = await this.#request(this.site + "/v2/" + method, {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(timeout),
        headers: {
          Authorization: "Bearer " + this.#host.key,
          "X-MyPad-Host": this.id,
        },
        body: new URLSearchParams(data),
      });
      if (res.ok) return await res.json();
      if (res.status === 403 && isLocalHost(this.id))
        deny("Google 登入服務暫時無法連接這台電腦。請稍後重試或使用新北市教育帳號。");
      if (res.status === 403)
        deny("這台教師主機尚未註冊或已停用，請聯絡管理者。");
      if (res.status === 410) deny();
    } catch (e) {
      if (e.code === "PILOT") throw e;
    }
    deny("暫時無法連線到 Google 共用登入站。可以重試或改用新北市教育帳號。");
  }
  async lan(action, name, value) {
    const fields = action === "plan" ? {action,terms:"1.8"} : {action, name, value};
    const reply = await this.#api("lan", fields, 30000);
    if (action !== "plan" && reply.ok !== true) deny();
    return reply;
  }
  async network() {
    const { extraIP } = await this.#api("network", { check: "1" }, 4000);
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
