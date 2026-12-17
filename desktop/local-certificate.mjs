import { createServer } from "node:http";
import { randomBytes } from "node:crypto";
import { privateIP } from "../pilot/address.mjs";

// No cloud uploads from self-created hosts. Serve only the public DER, on
// demand, to the same LAN ACL as the board. Verify the fingerprint in person.
export async function shareCertificate(ip, allow, der) {
  // 本機分享只供取得公開 CA。結束時務必關閉這個暫時端點，不連帶停止 HTTPS 看板。
  if ((!privateIP(ip) && ip !== "127.0.0.1") || typeof allow !== "function")
    throw Error("請選擇區域網路。");
  const token = randomBytes(32).toString("base64url");
  const route = "/" + token + "/MyPad.cer";
  const until = Date.now() + 600000;
  const server = createServer((req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Connection", "close");
    res.setHeader("X-Content-Type-Options", "nosniff");
    if (
      req.method !== "GET" ||
      req.url !== route ||
      !allow(req.socket.remoteAddress) ||
      Date.now() >= until ||
      req.headers.host !== ip + ":" + req.socket.localPort
    ) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, {
      "Content-Type": "application/x-x509-ca-cert",
      "Content-Disposition": 'inline; filename="MyPad.cer"',
    });
    res.end(Buffer.from(der, "base64"));
  });
  server.maxConnections = 48;
  server.requestTimeout = 10000;
  server.headersTimeout = 10000;
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, ip, resolve);
  });
  const timer = setTimeout(close, until - Date.now());
  function close() {
    clearTimeout(timer);
    server.close();
    server.closeAllConnections();
  }
  return {
    url: "http://" + ip + ":" + server.address().port + route,
    until,
    close,
  };
}
