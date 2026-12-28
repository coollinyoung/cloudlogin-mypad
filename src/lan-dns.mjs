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
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// 四版教師端均在 30 秒結束 /v2/lan 請求。所有 A 紀錄操作共用一個期限，
// 不得對每次重查重新計時。TXT 驗證和清除仍沿用原先的單次請求。
const addressBudget = 25000;
const transient = (e) =>
  e?.name === "TimeoutError" || e?.name === "AbortError" ||
  e?.retryable === true || e?.message === "Network connection lost." ||
  e instanceof TypeError || /^DNS_(408|5\d\d)$/.test(e?.message);

// 業者套用更新後，寫入回應仍可能遺失。只查原區域，絕不重送 POST 或 PATCH。
async function writeAddress(api, path, existing, entry, select, remaining) {
  const writeTime = Math.min(16000, remaining() - 4000);
  if (writeTime < 1000) throw Error("DNS_deadline");
  try {
    await api(existing ? path + "/" + existing.id : path,
      existing ? "PATCH" : "POST", entry, writeTime);
    return;
  } catch (e) {
    if (!transient(e)) throw e;
    for (let attempt = 0; attempt < 2 && remaining() > 0; attempt++) {
      if (attempt) await pause(Math.min(600, remaining()));
      let rows;
      try {
        rows = await api(path, "GET", undefined, 5000);
      } catch (checkError) {
        if (!transient(checkError)) throw checkError;
        continue;
      }
      const [confirmed] = select(rows);
      if (existing && confirmed && confirmed.id !== existing.id)
        throw Error("Conflict");
      if (confirmed?.data === entry.data) return;
    }
    throw e;
  }
}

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
  const deadline = Date.now() + addressBudget;
  const remaining = () => deadline - Date.now();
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
  const api = async (path, method, data, limit) => {
    const timeout = a ? Math.min(remaining(), limit) : 8000;
    if (timeout <= 0) throw Error("DNS_deadline");
    const signal = AbortSignal.timeout(timeout);
    // Workers 的 redirect 僅支援 manual / follow。手動拒絕所有重新導向，避免將權杖傳給其他站台。
    const response = await request(base + path, {
      method,
      redirect: "manual",
      signal,
      headers: {
        Authorization: "Bearer " + env.DYNV6_TOKEN.trim(),
        "Content-Type": "application/json",
        ...(a && method === "GET" ? { "Cache-Control": "no-cache" } : {}),
      },
      body: data ? JSON.stringify(data) : undefined,
    });
    if (method !== "GET" || !response.ok) {
      response.body?.cancel().catch(() => {});
      if (!response.ok) throw Error("DNS_"+response.status);
    }
    const result = method === "GET" ? await response.json() : undefined;
    signal.throwIfAborted();
    if (a && remaining() <= 0) throw Error("DNS_deadline");
    return result;
  };
  // 區域和紀錄查詢共用一次額外機會，保留時間給寫入和結果核對。
  let retried = false;
  const read = async (path) => {
    try {
      return await api(path, "GET", undefined, 12000);
    } catch (e) {
      if (!a || retried || !transient(e) || remaining() < 6000) throw e;
      retried = true;
      await pause(300);
      return api(path, "GET", undefined, Math.min(6000, remaining() - 4000));
    }
  };
  const zone = await read("by-name/" + env.DYNV6_ZONE);
  if (!positive(zone.id) || zone.name !== env.DYNV6_ZONE) throw Error("Zone");
  const path = zone.id + "/records";
  const select = (rows) => {
    if (!Array.isArray(rows)) throw Error("Conflict");
    const records = rows.filter(
      (r) => r.name === name || r.name === name + "." + zone.name,
    );
    // 初查與寫入後核對套用相同的區域、類型與唯一性限制。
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
    return records;
  };
  const records = select(await read(path));
  const match = records.find((r) => r.data === value);
  if (action === "cleanup") {
    if (match) await api(path + "/" + match.id, "DELETE");
  } else if (!match) {
    if (!a && records.length >= 3) throw Error("Conflict");
    const entry = { name, type, data: value };
    if (a) await writeAddress(api, path, records[0], entry, select, remaining);
    else await api(path, "POST", entry);
  }
  return { ok: true };
}
