import { randomBytes } from "node:crypto";
import { digest, random, publicSite } from "../pilot/broker.mjs";
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function makeInvitation(prefix) {
  const value = Array.from(randomBytes(24), (n) => alphabet[n & 31]).join("");
  return {
    code: prefix + "-" + value.match(/.{4}/g).join("-"),
    setup: digest("enrol-v1:" + prefix + value),
  };
}
export const makeID = (prefix) =>
  prefix + "-" + randomBytes(12).toString("hex");

export function registration(vault, request = fetch, site = publicSite) {
  const manager = () => vault.read("manager.bin");
  const description = () => {
    const it = manager();
    return it ? { school: it.school, id: it.id } : null;
  };
  async function call(method, data, admin) {
    const headers = admin
      ? { Authorization: "Bearer " + admin.key, "X-MyPad-Campus": admin.id }
      : {};
    let reply;
    try {
      reply = await request(site + "/v3/" + method, {
        headers,
        method: "POST",
        body: new URLSearchParams(data),
        redirect: "error",
        signal: AbortSignal.timeout(10000),
      });
    } catch {
      throw Error("連線未完成。請檢查網路，啟用時可在原電腦重試相同代碼。");
    }
    if (reply.status === 403)
      throw Error(
        admin
          ? "管理權限已失效或無法管理這台主機。"
          : "啟用碼無效、已過期、已使用或已撤銷，請向發碼人員確認。",
      );
    if (reply.status === 400) throw Error("請檢查啟用碼或教室名稱。");
    if (!reply.ok) throw Error("登記服務暫時無法使用，請稍後重試。");
    return reply.json();
  }
  async function activate(value, admin = false) {
    // 僅供舊登記流程使用。管理者和教室要分開保存待完成的金鑰，重試時才能接續原請求。新安裝入口見 desktop/registration.mjs。
    const file = admin ? "manager.bin" : "host.bin";
    const existing = vault.read(file);
    if (existing && !admin) throw Error("本機已有登記，無法覆蓋既有設定。");
    const code = String(value).replace(/[\s-]/g, "").toUpperCase();
    if (
      !/^(IT|PC)[A-HJ-NP-Z2-9]{24}$/.test(code) ||
      !code.startsWith(admin ? "IT" : "PC")
    )
      throw Error(
        admin
          ? "請使用 IT 開頭的校方管理啟用碼。"
          : "請使用 PC 開頭的教室啟用碼。",
      );
    const pending = admin ? "manager-pending.bin" : "host-pending.bin";
    // Save the locally generated credential before network I/O. No code stored on disk.
    let key = vault.read(pending)?.key;
    if (!key) {
      key = random();
      vault.write(pending, { key });
    }
    const result = await call(admin ? "manager" : "activate", {
      code,
      hash: digest(key),
      ...(existing ? { replacement: existing.id } : {}),
    });
    if (
      !(admin ? /^sch-[a-f0-9]{24}$/ : /^pc-[a-f0-9]{24}$/).test(result.id) ||
      !result.school ||
      (!admin && !result.label)
    )
      throw Error("無法核對學校或主機。");
    const record = { id: result.id, school: result.school, key };
    if (!admin)
      Object.assign(record, {
        desktop: true,
        label: result.label,
        campus: result.campus,
      });
    if (existing && existing.id !== record.id)
      throw Error("管理代碼與本校不符。");
    if (!existing && vault.read(file)) throw Error("本機已登記。");
    vault.write(file, record);
    vault.write(pending, {});
    return { school: record.school, id: record.id, label: record.label };
  }
  async function manage(action, value) {
    const admin = manager();
    if (!admin) throw Error("請先完成資訊組啟用。");
    if (action === "invite") {
      const { code, setup } = makeInvitation("PC");
      const result = await call(
        "invite",
        { id: makeID("pc"), label: String(value).trim(), setup },
        admin,
      );
      return { ...result, code };
    }
    if (action === "list") return call("list", { page: value || 0 }, admin);
    if (action === "disable") return call("disable", { id: value }, admin);
    throw Error("無法辨識操作。");
  }
  return { description, activate, manage };
}
