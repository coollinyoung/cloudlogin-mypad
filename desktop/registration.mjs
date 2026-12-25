import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { Broker, random, proof } from "../pilot/broker.mjs";
import { createHash } from "node:crypto";
import { isLocalHost } from "../pilot/product.mjs";

export const localHostID = (key) =>
  "local-" + createHash("sha256").update(key).digest("hex").slice(0, 32);

// The classroom path and provider subjects depend on this ID. Never rotate
// a previous host because of a network failure, logout or application update.
export function classroomHost(secret, directory, create = false) {
  // 免碼主機首次啟動才建立身分。若 boards 已有資料但找不到 host.bin，必須先找回原設定。
  // 建立新金鑰會讓原教室與帳號對應看似消失，即使資料檔還在。
  const existing = secret.read("host.bin");
  if (existing !== null) {
    if (
      !existing?.desktop ||
      !proof(existing.key) ||
      !/^[a-z][a-z0-9-]{2,39}$/.test(existing.id) ||
      (isLocalHost(existing.id) && existing.id !== localHostID(existing.key))
    )
      throw Error(
        "原主機設定無法核對。請使用原 Windows 帳戶與完整備份，原教室已保留。",
      );
    return existing;
  }
  if (!create) return null;
  const boards = path.join(directory, "boards");
  if (
    existsSync(boards) &&
    readdirSync(boards).some((folder) =>
      existsSync(path.join(boards, folder, "mypad.sqlite")),
    )
  )
    throw Error(
      "找到舊教室但缺少原主機設定。請先還原完整備份，避免建立另一間空白教室。",
    );
  const key = random();
  const record = {
    id: localHostID(key),
    key,
    desktop: true,
    school: "MyPad",
    label: "本機教室",
  };
  secret.write("host.bin", record);
  return record;
}

// Registered classrooms keep their original DB and provider namespace. The LAN
// service issues names only to device identities. Never overwrite host.bin or
// use the device credential as proof of the classroom's original registration.
export async function classroomConnection(host, secret) {
  if (isLocalHost(host.id)) return host;
  const registered = new Broker(host);
  await registered.network({startup:true});
  const file = "lan-device-" + host.id + ".bin";
  let key = secret.read(file);
  if (key === null) {
    key = random();
    secret.write(file, key);
  }
  if (!proof(key)) throw Error("無法核對專屬網址設定，請使用原 Windows 帳戶。");
  return { id: localHostID(key), key, desktop: true, school: "MyPad" };
}

export function classroomLogin(host, connection, origin) {
  const wire = new Broker({ ...connection, origin });
  if (isLocalHost(host.id)) return wire;
  const registered = new Broker(host);
  // Receipts are verified by the same device that allocated this origin.
  // Only the local provider lookup uses the original classroom ID.
  return {
    id: registered.id, origin, site: wire.site, school: registered.school,
    prune: () => wire.prune(),
    async begin(context, mode) {
      await registered.network();
      return wire.begin(context, mode);
    },
    async finish(context, id, box) {
      if (box !== null) await registered.network();
      return wire.finish(context, id, box);
    },
  };
}
