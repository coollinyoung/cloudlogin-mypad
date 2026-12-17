import path from "node:path";
import {
  mkdirSync,
  readFileSync,
  writeFileSync,
  renameSync,
  existsSync,
} from "node:fs";
import { random, digest, publicSite } from "../pilot/broker.mjs";
if (process.argv[2])
  throw Error("請先登記主機，再使用 tools/allow-network.mjs 核准單一公網 IP。");
const conf = "wrangler.jsonc",
  w = JSON.parse(readFileSync(conf, "utf8"));
if (w.name !== "mypad-login-lab" || w.vars.PUBLIC_ORIGIN !== publicSite)
  throw Error("僅供共用登入服務。");
const hosts = JSON.parse(w.vars.PILOT_HOSTS || "[]");
const id = "pilot-windows-a",
  file = path.join(".local", "hosts", id + ".json");
if (!existsSync(file)) {
  const key = random();
  if (hosts.some((h) => h.id === id)) throw Error("請使用既有主機設定。");
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(
    file,
    JSON.stringify({
      id,
      key,
      school: "MyPad 校園",
      label: "Windows 教師主機 A",
      desktop: true,
    }),
    { flag: "wx", mode: 0o600 },
  );
}
const { key, ...record } = JSON.parse(readFileSync(file));
const entry = hosts.find((h) => h.id === id);
if (entry && entry.hash !== digest(key)) throw Error("主機設定不符合。");
const registry = {
  ...record,
  enabled: true,
  hash: digest(key),
  ...(entry?.extraIP ? { extraIP: entry.extraIP } : {}),
};
if (entry) hosts.splice(hosts.indexOf(entry), 1, registry);
else hosts.push(registry);
w.vars.PILOT_HOSTS = JSON.stringify(hosts);
writeFileSync(conf + ".tmp", JSON.stringify(w, null, 2) + "\n", {
  mode: 0o600,
  flag: "wx",
});
renameSync(conf + ".tmp", conf);
const folder = path.join(process.env.LOCALAPPDATA, "MyPadLoginPilot");
mkdirSync(folder, { recursive: true });
// 舊電腦登記檔只在尚未登記時建立，保留原 host.bin 與資料目錄的對應。這個檔案包含私密資料，不可打包。
const destination = path.join(folder, "enrol.json");
if (!existsSync(destination) && !existsSync(path.join(folder, "host.bin")))
  writeFileSync(destination, JSON.stringify({ key, ...record }), {
    flag: "wx",
    mode: 0o600,
  });
console.log("已準備此 Windows 使用者的獨立註冊檔。");
