import { networkInterfaces } from "node:os";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { isIPv4, BlockList } from "node:net";
import { privateIP } from "../pilot/address.mjs";
import path from "node:path";
const run = promisify(execFile);
const virtual =
  /vEthernet|VirtualBox|VMware|Loopback|Hyper-V|WSL|Docker|VPN|TAP-Windows|WireGuard|Tailscale|ZeroTier|Bluetooth|虛擬交換器/i;
export function selectInterfaces(rows, physical, extraIP) {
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
      if (!privateIP(ip) && ip !== extraIP) continue;
      const bits = Number(row.cidr.split("/")[1]);
      if (!Number.isInteger(bits) || bits < 1 || bits > 32) continue;
      list.push({ name, ip, bits, hotspot, restricted: !privateIP(ip) });
    }
  }
  return list.sort(
    (a, b) =>
      Number(a.restricted) - Number(b.restricted) ||
      Number(a.hotspot) - Number(b.hotspot),
  );
}
export const connected = (ip) =>
  Object.values(networkInterfaces())
    .flat()
    .some((x) => x.address === ip);
export async function discover(extraIP) {
  const exe = path.join(
    process.env.SystemRoot,
    "System32",
    "WindowsPowerShell",
    "v1.0",
    "powershell.exe",
  );
  const script =
    "[Console]::OutputEncoding=[Text.Encoding]::UTF8;$ErrorActionPreference='Stop';Get-NetAdapter -Physical | Where-Object Status -eq 'Up' | ForEach-Object {$_.Name}";
  const { stdout } = await run(
    exe,
    ["-NoProfile", "-NonInteractive", "-Command", script],
    { encoding: "utf8", timeout: 12000, windowsHide: true },
  );
  return selectInterfaces(
    networkInterfaces(),
    new Set(stdout.trim().split(/\r?\n/)),
    extraIP,
  );
}
export function restrict(row, ipad = "") {
  const { ip, restricted, bits } = row;
  if (
    ipad &&
    (!isIPv4(ipad) ||
      ip === ipad ||
      /^(0\.|127\.|169\.254\.|22[4-9]\.|2[3-5]\d\.)/.test(ipad))
  )
    throw Error("請輸入 iPad 的 Wi-Fi IPv4 位址。");
  if (restricted && !ipad) throw Error("此介面僅允許指定的一台 iPad。");
  if (!restricted && ipad && !privateIP(ipad))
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
