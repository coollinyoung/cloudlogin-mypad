// 這裡調整的是共用登入服務允許的主機來源。桌面啟動時選擇哪一張網卡，則由 desktop/interfaces.mjs 處理。
import { readFileSync, writeFileSync, renameSync } from "node:fs";
import { publicSite } from "../pilot/broker.mjs";
import { publicIP } from "../pilot/address.mjs";
import { discover } from "../desktop/interfaces.mjs";
import { execute } from "./school.mjs";

const file = "wrangler.jsonc";
const config = JSON.parse(readFileSync(file, "utf8"));
if (
  config.name !== "mypad-login-lab" ||
  config.vars.PUBLIC_ORIGIN !== publicSite
)
  throw Error("僅供共用登入服務使用。");
const [id, action, input, extra] = process.argv.slice(2);
const hosts = JSON.parse(config.vars.PILOT_HOSTS || "[]");
const grants = JSON.parse(config.vars.PILOT_PUBLIC_IPS || "{}");
const legacy = hosts.find((h) => h.id === id && h.desktop === true);
const clear = action === "--clear";
if (
  !id ||
  extra ||
  (clear ? input : !["--adapter", "--ip"].includes(action) || !input)
)
  throw Error("請指定主機代號及 --adapter 網卡、--ip 位址或 --clear。");

if (!legacy && !/^pc-[a-f0-9]{24}$/.test(id))
  throw Error("請指定已登記的 Windows 主機。");
if (!clear) {
  const active = legacy
    ? legacy.enabled
    : execute(
        `SELECT d.id FROM pilot_devices d JOIN pilot_campuses c ON c.id=d.campus
     WHERE d.id='${id}' AND d.disabled IS NULL AND d.auth_hash IS NOT NULL AND c.enabled=1`,
      ).results.length === 1;
  if (!active) throw Error("主機尚未啟用或已停用。");
  let ip = input;
  if (action === "--adapter") {
    const { blocked } = await discover();
    const candidates = blocked.filter(
      (row) => row.name === input && publicIP(row.ip),
    );
    if (
      candidates.length !== 1 ||
      blocked.filter((row) => row.ip === candidates[0].ip).length !== 1
    )
      throw Error("無法唯一識別公網 IPv4，請核對網卡與位址。");
    ip = candidates[0].ip;
  }
  if (!publicIP(ip)) throw Error("請指定核准的單一公網 IPv4。");
  grants[id] = ip;
} else delete grants[id];
// Migrate the selected legacy record only. A later revocation must not restore an older grant.
if (legacy && Object.hasOwn(legacy, "extraIP")) {
  delete legacy.extraIP;
  config.vars.PILOT_HOSTS = JSON.stringify(hosts);
}
config.vars.PILOT_PUBLIC_IPS = JSON.stringify(grants);
writeFileSync(file + ".tmp", JSON.stringify(config, null, 2) + "\n", {
  mode: 0o600,
  flag: "wx",
});
renameSync(file + ".tmp", file);
console.log("已更新指定主機的公網設定。部署共用登入服務後生效。");
