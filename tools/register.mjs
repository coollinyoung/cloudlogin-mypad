// 維護既有主機登記表。這裡用主機代號區隔不同部署，修改前先核對設定檔的服務及來源網址，避免影響其他教室。
import path from "node:path";
import { isIPv4 } from "node:net";
import { mkdirSync, readFileSync, writeFileSync, renameSync } from "node:fs";
import { random, digest, publicSite } from "../pilot/broker.mjs";
const [id, origin, school, label] = process.argv.slice(2);
if (!/^[a-z][a-z0-9-]{2,39}$/.test(id || ""))
  throw Error("主機代號須為 3 至 40 個小寫英數或連字號。");
const conf = "wrangler.jsonc",
  w = JSON.parse(readFileSync(conf, "utf8"));
if (w.name !== "mypad-login-lab" || w.vars.PUBLIC_ORIGIN !== publicSite)
  throw Error("僅供共用登入服務。");
const hosts = JSON.parse(w.vars.PILOT_HOSTS || "[]");
const existing = hosts.find((h) => h.id === id);
if (origin === "--disable") {
  if (!existing) throw Error("主機尚未登記");
  existing.enabled = false;
} else {
  if (existing) throw Error("主機代號已登記。");
  const url = new URL(origin);
  if (
    url.protocol !== "https:" ||
    url.origin !== origin ||
    !isIPv4(url.hostname) ||
    !/^(127\.0\.0\.1$|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(
      url.hostname,
    ) ||
    ![school, label].every(
      (x) => x?.trim() && x.length <= 50 && !/[\x00-\x1F]/.test(x),
    )
  )
    throw Error("請指定內網 HTTPS 來源、學校與教室名稱。");
  const host = { id, origin, school, label },
    key = random();
  mkdirSync(".local/hosts", { recursive: true, mode: 0o700 });
  const file = path.join(".local/hosts", id + ".json");
  writeFileSync(file, JSON.stringify({ ...host, key }), {
    mode: 0o600,
    flag: "wx",
  });
  hosts.push({ ...host, enabled: true, hash: digest(key) });
  console.log("已產生主機專屬設定，請妥善保管 " + file);
}
w.vars.PILOT_HOSTS = JSON.stringify(hosts);
writeFileSync(conf + ".tmp", JSON.stringify(w, null, 2) + "\n", {
  mode: 0o600,
  flag: "wx",
});
renameSync(conf + ".tmp", conf);
console.log("本機登記表已更新，部署共用登入服務後才生效。");
