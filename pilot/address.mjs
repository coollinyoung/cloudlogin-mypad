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
