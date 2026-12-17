// 這是命令列啟動入口。平日桌面啟動會走 desktop/service.mjs，修改網路規則時要核對兩條路徑。
import { readFileSync } from "node:fs";
import { X509Certificate } from "node:crypto";
import { isIPv4 } from "node:net";
import { generate } from "selfsigned";
import { Broker } from "./broker.mjs";
import { allowedClients } from "./network.mjs";
import { startServer } from "../.local/board/src/server/server.mjs";
const id = process.argv[2] || "campus-a";
if (!/^[a-z][a-z0-9-]{2,39}$/.test(id)) throw Error("請指定已登記的教師主機。");
const host = JSON.parse(readFileSync(".local/hosts/" + id + ".json", "utf8"));
const url = new URL(host.origin),
  ip = url.hostname;
if (
  host.id !== id ||
  !isIPv4(ip) ||
  !/^(127\.0\.0\.1$|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip)
)
  throw Error("僅開放已註冊的校內主機。");
let tls;
if (process.env.LAB_CERT && process.env.LAB_TLS_KEY) {
  tls = {
    cert: readFileSync(process.env.LAB_CERT),
    key: readFileSync(process.env.LAB_TLS_KEY),
  };
  if (!new X509Certificate(tls.cert).checkIP(ip))
    throw Error("憑證與登記的 IP 不符。");
} else {
  if (ip !== "127.0.0.1")
    throw Error(
      "校內連線需要 iPad 已信任的 HTTPS 憑證，請設定 LAB_CERT 和 LAB_TLS_KEY。",
    );
  const pem = await generate([{ name: "commonName", value: ip }], {
    keySize: 2048,
    algorithm: "sha256",
    extensions: [{ name: "subjectAltName", altNames: [{ type: 7, ip }] }],
  });
  tls = { key: pem.private, cert: pem.cert };
  console.log("僅供本機開發的臨時憑證。實際登入請使用受信任的 HTTPS 憑證。");
}
const allow = allowedClients(ip, process.env.LAB_CLIENT_CIDRS);
const app = await startServer({
  host: ip,
  port: Number(url.port || 443),
  directory: ".local/data/" + id,
  dist: ".local/board/dist",
  tls,
  authOptions: { pilot: new Broker(host), allow },
});
import {schoolDisplay,roomDisplay} from "./product.mjs";
console.log("MyPad · " + schoolDisplay(host.school) + " · " + roomDisplay(host.label));
console.log("看板 " + host.origin + "/?view=home");
if (!app.auth.ready()) {
  console.log(
    "以下連結僅供主機教師在 10 分鐘內擇一使用。請勿分享、截圖或存入日誌。",
  );
  console.log("Google " + app.pilot.ownerUrl());
  console.log("新北市教育帳號 " + app.auth.prepareNtpcOwner(host.origin));
}
for (const signal of ["SIGINT", "SIGTERM"])
  process.once(signal, async () => {
    await app.close();
    process.exit(0);
  });
