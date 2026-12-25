import { networkInterfaces } from "node:os";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { isIPv4, BlockList } from "node:net";
import { privateIP, publicIP, classroomPublic } from "../pilot/address.mjs";
import path from "node:path";
const run = promisify(execFile);
const virtual =
  /vEthernet|VirtualBox|VMware|Loopback|Hyper-V|WSL|Docker|VPN|TAP-Windows|WireGuard|Tailscale|ZeroTier|Bluetooth|虛擬交換器/i;
export function selectInterfaces(rows, physical, extraIP, blocked = [], dedicated = false) {
  // 先整理能實際連線的 IPv4 介面。公網授權只比對教師主機位址，不能拿來當個別學生的位址清單。
  const list = [];
  for (const [name, items] of Object.entries(rows)) {
    if (virtual.test(name)) continue;
    for (const row of items) {
      const ip = row.address;
      if (row.internal || row.family !== "IPv4" || !isIPv4(ip) || !row.cidr)
        continue;
      const hotspot =
        ip === "192.168.137.1" &&
        /Local Area Connection\*|區域連線\*/i.test(name);
      if (physical && !physical.has(name) && !hotspot) continue;
      if (!privateIP(ip) && !publicIP(ip)) continue;
      const bits = Number(row.cidr.split("/")[1]);
      if (!Number.isInteger(bits) || bits < 1 || bits > 32) continue;
      if (dedicated) {
        if (!physical?.has(name) || hotspot || !(privateIP(ip) || classroomPublic(ip))) continue;
        const copies = Object.values(rows).flat().filter(x => x.family === "IPv4" && x.address === ip);
        if (copies.length !== 1) { blocked.push({name,ip,reason:"多張網卡使用相同 IP"}); continue; }
        list.push({name,ip,bits,hotspot:false,restricted:false,publicAddress:classroomPublic(ip)});
        continue;
      }
      if (!privateIP(ip) && ip !== extraIP) {
        blocked.push({ name, ip, reason: "此主機尚未核准使用這個公網 IP" });
        continue;
      }
      list.push({ name, ip, bits, hotspot, restricted: !privateIP(ip) });
    }
  }
  // Binding to an address alone cannot distinguish duplicate IPv4 addresses.
  const unique = list.filter((row) => {
    if (list.some((other) => other !== row && other.ip === row.ip)) {
      blocked.push({
        name: row.name,
        ip: row.ip,
        reason: "多張網卡使用相同 IP，請先排除衝突",
      });
      return false;
    }
    return true;
  });
  return unique.sort(
    (a, b) =>
      Number(!!a.publicAddress) - Number(!!b.publicAddress) ||
      Number(a.restricted) - Number(b.restricted) ||
      Number(a.hotspot) - Number(b.hotspot),
  );
}
export function connected(row, interfaces = networkInterfaces()) {
  const matches = Object.entries(interfaces).filter(([, items]) =>
    items.some((x) => x.family === "IPv4" && x.address === row.ip),
  );
  return (
    matches.length === 1 &&
    matches[0][0] === row.name &&
    matches[0][1].some(
      (x) => x.address === row.ip && x.cidr === row.ip + "/" + row.bits,
    )
  );
}
export function selectedInterface(rows, selected) {
  const row = rows.find(
    (v) =>
      v.ip === selected?.ip &&
      v.name === selected.name &&
      v.bits === selected.bits,
  );
  if (!row) throw Error("所選網卡或 IP 已變動，請重新偵測並選擇連線網卡。");
  return row;
}
export async function authorizedInterfaces(rows, physical, broker) {
  // 先列出內網候選。外部核對失敗時，仍要保留能在內網使用的選項。
  const blocked = [];
  const local = selectInterfaces(rows, physical, null, blocked);
  // No address inventory is uploaded. Only the registered host can read its grant.
  if (broker && blocked.some((row) => publicIP(row.ip))) {
    try {
      const extraIP = await broker.network();
      if (publicIP(extraIP)) {
        const excluded = [];
        return {
          rows: selectInterfaces(rows, physical, extraIP, excluded),
          blocked: excluded,
          extraIP,
        };
      }
    } catch {
      for (const row of blocked)
        if (publicIP(row.ip))
          row.reason = "無法核對公網授權，請確認連線後重新偵測";
    }
  }
  return { rows: local, blocked, extraIP: null };
}
// 專屬網址模式以作業系統的實體網卡清單為準。連線來源另由登入站核對。
export function dedicatedInterfaces(rows, physical) {
  const blocked = [];
  return {rows:selectInterfaces(rows, physical, null, blocked, true),blocked};
}
export async function discover(broker) {
  const exe = path.join(
    process.env.SystemRoot,
    "System32",
    "WindowsPowerShell",
    "v1.0",
    "powershell.exe",
  );
  // 直接查詢 Windows 網卡提供者，避免每次開啟及啟動都載入整個 NetAdapter 模組。
  // 每次都取最新的硬體及連線狀態，舊版 Windows 查詢失敗才改用原來的命令。
  const prefix = "[Console]::OutputEncoding=[Text.Encoding]::UTF8;$ErrorActionPreference='Stop';";
  const query = (script, timeout) => run(
    exe,
    ["-NoProfile", "-NonInteractive", "-Command", prefix + script],
    { encoding: "utf8", timeout, windowsHide: true },
  );
  let stdout;
  try {
    ({stdout} = await query(
      "$q = New-Object System.Management.ManagementObjectSearcher('root\\StandardCimv2','SELECT Name FROM MSFT_NetAdapter WHERE HardwareInterface = TRUE AND InterfaceOperationalStatus = 1');$q.Get() | ForEach-Object { $_.Name }", 4000));
  } catch {
    try {
      ({stdout} = await query("Get-NetAdapter -Physical | Where-Object Status -eq 'Up' | ForEach-Object {$_.Name}", 12000));
    } catch {
      throw Error("無法核對實體網卡。請確認網路連線後按「重新偵測」。");
    }
  }
  return dedicatedInterfaces(networkInterfaces(), new Set(stdout.trim().split(/\r?\n/).filter(Boolean)));
}
export function restrict(row, ipad = "") {
  // 限制套用在連入端。把選用的單台平板位址留空時，應走班級共用的網段規則。
  const { ip, bits } = row;
  if (row.restricted || publicIP(ip)) throw Error("公網主機請使用班級入口。");
  if (ipad && (!isIPv4(ipad) || ip === ipad || !privateIP(ipad)))
    throw Error("請使用 iPad 的校內 IPv4 位址。");
  const allow = new BlockList();
  allow.addAddress(ip);
  if (ipad) allow.addAddress(ipad);
  else {
    const n = Math.max(24, bits);
    const net = ip
      .split(".")
      .map((s, i) => Number(s) & (255 << Math.max(0, (i + 1) * 8 - n)))
      .join(".");
    allow.addSubnet(net, n);
  }
  return (address) => allow.check(String(address).replace(/^::ffff:/, ""));
}
