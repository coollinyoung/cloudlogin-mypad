import { createHash, X509Certificate } from "node:crypto";
import { mkdirSync, writeFileSync, mkdtempSync } from "node:fs";
import path from "node:path";
import { PORT, privateIP } from "../pilot/address.mjs";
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
export function createProfile({ info, ip, host }) {
  if (
    !privateIP(ip) ||
    !host?.school ||
    !host.label ||
    !/^[a-z][a-z0-9-]{2,39}$/.test(host.id)
  )
    throw Error("描述檔僅適用已登記的內網主機。");
  const root = new X509Certificate(Buffer.from(info.der, "base64"));
  if (
    !root.ca ||
    !root.verify(root.publicKey) ||
    root.fingerprint256 !== info.fingerprint ||
    root.subject !== "CN=" + info.name ||
    Date.parse(root.validTo) <= Date.now()
  )
    throw Error("無法核對本機公開憑證。");
  const identifier = "tw.mypad.pilot." + host.id;
  const classroom = host.school + " · " + host.label;
  const url = "https://" + ip + ":" + PORT + "/?view=home";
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
    ...payload("", "Configuration", "MyPad 試辦 · " + classroom),
    PayloadOrganization: host.school,
    PayloadRemovalDisallowed: false,
    PayloadDescription:
      "本教室 HTTPS 根憑證與 Safari 看板捷徑。只部署到核准的試辦裝置。到期或停辦後請移除。",
    PayloadContent: [
      {
        ...payload(".root", "com.apple.security.root", info.name),
        PayloadCertificateFileName: "MyPad-Pilot.cer",
        PayloadContent: root.raw,
      },
      {
        ...payload(
          ".board",
          "com.apple.webClip.managed",
          "MyPad · " + host.label,
        ),
        Label: "MyPad " + host.label,
        URL: url,
        FullScreen: false,
        IsRemovable: true,
      },
    ],
  };
  const plist =
    '<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0">\n' +
    xml(profile) +
    "\n</plist>\n";
  const notes = [
    "MyPad 校內試辦 · " + classroom,
    "MDM 描述檔識別碼　" + identifier,
    "看板　" + url,
    "根憑證　" + info.name,
    "根憑證指紋 SHA-256　" + info.fingerprint,
    "憑證到期　" + root.validTo + "（請預留更換時間）",
    "描述檔 SHA-256　" + hash(plist),
    "",
    "僅限核准的教室裝置。先比對教師主機指紋，確認 IP 與到期日。請限校內安全傳遞。",
    "匯入 MyPad-iPad.mobileconfig 至校方 MDM 或 Apple Configurator。此描述檔未簽章。",
    "若平台只允許單項設定，可改用 MyPad-Pilot.cer 新增受信任憑證，並以看板網址新增 Safari 網頁剪輯。",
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
  writeFileSync(path.join(folder, "MyPad-Pilot.cer"), der);
  writeFileSync(path.join(folder, "README.txt"), "\uFEFF" + notes);
  return file;
}
