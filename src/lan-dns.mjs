import { privateIP, classroomPublic, trialName, PORT } from "../pilot/address.mjs";

// 只在主機金鑰驗證成功後配發。登入回呼僅查詢已配發的名稱，絕不因登入而建立 DNS 紀錄。
export async function schoolHost(env, host, allocate = false) {
  if (!host?.local || env.MYPAD_LAN_AUTO !== "1" || !env.DYNV6_TOKEN ||
      env.DYNV6_ZONE !== "mypad.dns.army" || env.MYPAD_ACME_TERMS !== "accepted") return host;
  const get = () => env.DB.prepare("SELECT label FROM lan_sites WHERE host=?").bind(host.id).first();
  let row = await get();
  if (!row && allocate) {
    // 同機並行啟動只寫入一筆。對新配發設滾動上限，既有教師重新使用與續期不受此限。
    const label = "mp-" + crypto.randomUUID().replaceAll("-", "").slice(0,24);
    const now = Math.floor(Date.now()/1000);
    await env.DB.prepare(`INSERT OR IGNORE INTO lan_sites(host,label,created)
      SELECT ?,?,? WHERE (SELECT COUNT(*) FROM lan_sites WHERE created>?) < 40`)
      .bind(host.id,label,now,now-7*86400).run();
    row = await get();
  }
  return row ? {...host, lanLabel:row.label} : host;
}

// 伺服器為每台已核准的主機指定不具名標籤，不接受用戶端提供的網域或紀錄 ID。
export function trialSite(env, host) {
  if (
    !host?.local ||
    !env.DYNV6_TOKEN ||
    !env.DYNV6_ZONE ||
    env.MYPAD_ACME_TERMS !== "accepted"
  )
    return null;
  const names = JSON.parse(env.MYPAD_LAN_HOSTS || "{}");
  const label = names[host.id] ?? host.lanLabel;
  const name = label + "." + env.DYNV6_ZONE;
  if (
    !/^mp-[a-f0-9]{24}$/.test(label) ||
    !trialName(name) ||
    Object.values(names).filter((v) => v === label).length !== (names[host.id] ? 1 : 0)
  )
    return null;
  return { label, name, origin: "https://" + name + ":" + PORT };
}

const base = "https://dynv6.com/api/v2/zones/";
const positive = (n) => Number.isSafeInteger(n) && n > 0;
export async function updateRecords(env, host, fields, request = fetch, sourceIP = null) {
  const site = trialSite(env, host);
  if (!site) return null;
  const action = fields.get("action");
  if (action === "plan") return { name: site.name };
  // 將 DNS-01 與 A 紀錄分開，僅清除這次驗證所用的值。
  const a = action === "address",
    value = fields.get("value");
  if (
    fields.get("name") !== site.name ||
    (a
      ? !(privateIP(value) || (classroomPublic(value) && sourceIP === value))
      : !["present", "cleanup"].includes(action) ||
        !/^[A-Za-z0-9_-]{43}$/.test(value))
  )
    return null;
  if (host.lanLabel && action !== "cleanup") {
    const now = Math.floor(Date.now()/1000);
    // 每機單獨限流，簽發中止後仍可清除自己的 TXT。
    const result = await env.DB.prepare(`UPDATE lan_sites SET
      operations=CASE WHEN window_start<=? THEN 1 ELSE operations+1 END,
      window_start=CASE WHEN window_start<=? THEN ? ELSE window_start END
      WHERE host=? AND label=? AND (window_start<=? OR operations<30)`)
      .bind(now-3600,now-3600,now,host.id,site.label,now-3600).run();
    if(result.meta.changes!==1) throw Error("DNS");
  }
  const type = a ? "A" : "TXT";
  const name = (a ? "" : "_acme-challenge.") + site.label;
  const api = async (path, method = "GET", data) => {
    // Workers 的 redirect 僅支援 manual / follow。手動拒絕所有重新導向，避免將權杖傳給其他站台。
    const response = await request(base + path, {
      method,
      redirect: "manual",
      signal: AbortSignal.timeout(8000),
      headers: {
        Authorization: "Bearer " + env.DYNV6_TOKEN.trim(),
        "Content-Type": "application/json",
      },
      body: data ? JSON.stringify(data) : undefined,
    });
    if (!response.ok) throw Error("DNS_"+response.status);
    if (method === "GET") return response.json();
  };
  const zone = await api("by-name/" + env.DYNV6_ZONE);
  if (!positive(zone.id) || zone.name !== env.DYNV6_ZONE) throw Error("Zone");
  const path = zone.id + "/records";
  const records = (await api(path)).filter(
    (r) => r.name === name || r.name === name + "." + zone.name,
  );
  // 專區不覆蓋其他類型、其他區域或有衝突的紀錄。TXT 可容納重疊的驗證。
  if (
    records.some(
      (r) =>
        !positive(r.id) ||
        (r.zoneID != null && r.zoneID !== zone.id) ||
        r.type !== type,
    ) ||
    (a && records.length > 1)
  )
    throw Error("Conflict");
  const match = records.find((r) => r.data === value);
  if (action === "cleanup") {
    if (match) await api(path + "/" + match.id, "DELETE");
  } else if (!match) {
    if (!a && records.length >= 3) throw Error("Conflict");
    const entry = { name, type, data: value };
    if (a && records.length)
      await api(path + "/" + records[0].id, "PATCH", entry);
    else await api(path, "POST", entry);
  }
  return { ok: true };
}
