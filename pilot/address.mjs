export const PORT = 8943;
export const boardURL = (ip) => `https://${ip}:${PORT}/?view=home`;
const ipv4 = (ip) =>
  typeof ip === "string" &&
  ip.split(".").length === 4 &&
  ip
    .split(".")
    .every((part) => /^(0|[1-9]\d{0,2})$/.test(part) && Number(part) <= 255);
export function privateIP(ip) {
  return ipv4(ip) && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip);
}
export function publicIP(ip) {
  return (
    ipv4(ip) &&
    !privateIP(ip) &&
    !/^(0\.|127\.|169\.254\.|22[4-9]\.|2[3-5]\d\.)/.test(ip)
  );
}
export function approved(h, origin) {
  // 判斷的是主機可宣告的 HTTPS 來源。允許的公網 IP 仍須與這台主機核准的位址吻合。
  if (h.desktop !== true) return h.origin === origin;
  try {
    const u = new URL(origin);
    return (
      origin === `https://${u.hostname}:${PORT}` &&
      (privateIP(u.hostname) ||
        (publicIP(h.extraIP) && u.hostname === h.extraIP))
    );
  } catch {
    return false;
  }
}

// 只接受維護端核准的獨立名稱。此處僅檢查格式，登入仍須比對主機與完整來源。
export function trialName(name) {
  return typeof name === "string" && name.length <= 200 &&
    /^mp-[a-f0-9]{24}\.(?:mypad\.dns\.army|[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.(?:dynv6\.net|dynv6\.com|v6\.rocks|v6\.army|v6\.navy|dynv6\.org))$/.test(name);
}

// 公網必須是單播 IPv4。剔除共享、文件、測試、保留和多播位址。
export function classroomPublic(ip) {
  if (!ipv4(ip) || privateIP(ip)) return false;
  const [a,b,c] = ip.split(".").map(Number);
  return a > 0 && a < 224 && a !== 127 &&
    !(a === 100 && b >= 64 && b <= 127) &&
    !(a === 169 && b === 254) &&
    !(a === 192 && ((b === 0 && (c === 0 || c === 2)) || (b === 88 && c === 99))) &&
    !(a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) &&
    !(a === 203 && b === 0 && c === 113);
}
