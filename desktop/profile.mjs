import { createHash, X509Certificate } from "node:crypto";
import { mkdirSync, writeFileSync, mkdtempSync } from "node:fs";
import path from "node:path";
import { boardURL, privateIP, publicIP } from "../pilot/address.mjs";
const text = (s) =>
  String(s)
    .replace(/[\u0000-\u001f]/g, " ")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const hash = (data) => createHash("sha256").update(data).digest("hex");
// Stable identifiers let an MDM update a single classroom's profile in place.
function uuid(id) {
  const h = hash(id);
  return [
    h.slice(0, 8),
    h.slice(8, 12),
    "8" + h.slice(13, 16),
    "a" + h.slice(17, 20),
    h.slice(20, 32),
  ]
    .join("-")
    .toUpperCase();
}
function xml(v) {
  if (Buffer.isBuffer(v)) return "<data>" + v.toString("base64") + "</data>";
  if (typeof v === "boolean") return v ? "<true/>" : "<false/>";
  if (typeof v === "number") return "<integer>" + v + "</integer>";
  if (typeof v === "string") return "<string>" + text(v) + "</string>";
  if (Array.isArray(v)) return "<array>" + v.map(xml).join("\n") + "</array>";
  return (
    "<dict>" +
    Object.entries(v)
      .map(([k, val]) => "<key>" + k + "</key>" + xml(val))
      .join("\n") +
    "</dict>"
  );
}
import { schoolDisplay, roomDisplay } from "../pilot/product.mjs";
// 這是提供管理端匯入的設定描述檔。裝置端只需公開信任資料，不需教師端的簽發私鑰。
export function createProfile({ info, ip, host, row }) {
  const certOnly = row?.restricted === true && row.ip === ip && publicIP(ip);
  if (
    (!privateIP(ip) && !certOnly) ||
    !host?.school ||
    !host.label ||
    !/^[a-z][a-z0-9-]{2,39}$/.test(host.id)
  )
    throw Error("請核對目前的教師主機與連線位址。");
  const root = new X509Certificate(Buffer.from(info.der, "base64"));
  if (
    !root.ca ||
    !root.verify(root.publicKey) ||
    root.fingerprint256 !== info.fingerprint ||
    root.subject !== "CN=" + info.name ||
    Date.parse(root.validTo) <= Date.now()
  )
    throw Error("無法核對本機公開憑證。");
  const identifier = "tw.mypad.pilot." + host.id + (certOnly ? ".class" : "");
  const school = schoolDisplay(host.school),
    room = roomDisplay(host.label);
  const classroom = school + " · " + room;
  const url = boardURL(ip);
  function payload(suffix, type, name) {
    const id = identifier + suffix;
    return {
      PayloadType: type,
      PayloadVersion: 1,
      PayloadIdentifier: id,
      PayloadUUID: uuid(id),
      PayloadDisplayName: name,
    };
  }
  const profile = {
    ...payload("", "Configuration", "MyPad · " + classroom),
    PayloadOrganization: school,
    PayloadRemovalDisallowed: false,
    PayloadDescription: certOnly
      ? "全班共用 HTTPS 根憑證。請掃老師當次看板碼進入，到期或停止使用後請移除。"
      : "本教室 HTTPS 根憑證與 Safari 看板捷徑。只部署到核准的教學裝置。到期或停止使用後請移除。",
    PayloadContent: [
      {
        ...payload(".root", "com.apple.security.root", info.name),
        PayloadCertificateFileName: "MyPad-School.cer",
        PayloadContent: root.raw,
      },
      ...(certOnly
        ? []
        : [
            {
              ...payload(
                ".board",
                "com.apple.webClip.managed",
                "MyPad · " + room,
              ),
              Label: "MyPad " + room,
              URL: url,
              FullScreen: false,
              IsRemovable: true,
            },
          ]),
    ],
  };
  const plist =
    '<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0">\n' +
    xml(profile) +
    "\n</plist>\n";
  const notes = [
    "MyPad · " + classroom,
    "MDM 描述檔識別碼　" + identifier,
    certOnly
      ? "上課時掃描老師目前顯示的看板 QR Code，全班可使用同一個碼。"
      : "看板　" + url,
    "根憑證　" + info.name,
    "根憑證指紋 SHA-256　" + info.fingerprint,
    "憑證到期　" + root.validTo + "（請預留更換時間）",
    "描述檔 SHA-256　" + hash(plist),
    "",
    "僅限核准的教室裝置。先比對教師主機指紋，確認 IP 與到期日。請限校內安全傳遞。",
    "匯入 MyPad-iPad.mobileconfig 至校方 MDM 或 Apple Configurator。此描述檔未簽章。",
    certOnly
      ? "本描述檔只含公開根憑證。請勿建立固定網址捷徑或保存當次連結。"
      : "若平台只允許單項設定，可改用 MyPad-School.cer 新增受信任憑證，並以看板網址新增 Safari 網頁剪輯。",
    "請先在一台受管 iPad 實測 HTTPS、Google 及新北登入，登出換人後再派送整組。",
    "同一教室更新時請取代原描述檔，移除失效或不再使用的根憑證。停止 Windows 程式不會移除 iPad 上的信任。",
  ].join("\r\n");
  return { plist, notes, der: root.raw };
}
export function exportProfile(directory, context) {
  const { plist, notes, der } = createProfile(context);
  const base = path.join(directory, "iPad");
  mkdirSync(base, { recursive: true });
  const folder = mkdtempSync(path.join(base, "MyPad-" + context.host.id + "-"));
  const file = path.join(folder, "MyPad-iPad.mobileconfig");
  writeFileSync(file, plist);
  writeFileSync(path.join(folder, "MyPad-School.cer"), der);
  writeFileSync(path.join(folder, "README.txt"), "\uFEFF" + notes);
  return file;
}
