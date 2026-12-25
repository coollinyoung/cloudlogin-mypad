import { execFile } from "node:child_process";
import { X509Certificate } from "node:crypto";
import { isIPv4 } from "node:net";
import { promisify } from "node:util";
import path from "node:path";
import { boardURL, trialName, PORT } from "../pilot/address.mjs";

const run = promisify(execFile);
// Use only the validated, in-memory public CA. Neither a path nor certificate
// bytes are accepted from the renderer. Read-only smoke test.
const script = String.raw`
$ErrorActionPreference = "Stop"
$cert = [System.Security.Cryptography.X509Certificates.X509Certificate2]::new([Convert]::FromBase64String($env:MYPAD_PILOT_PUBLIC_CA))
$store = [System.Security.Cryptography.X509Certificates.X509Store]::new("Root", "CurrentUser")
try {
  $store.Open("ReadOnly")
  function Test-PilotCertificate {
    foreach ($item in $store.Certificates.Find("FindByThumbprint", $cert.Thumbprint, $false)) {
      if ([Convert]::ToBase64String($item.RawData) -ceq $env:MYPAD_PILOT_PUBLIC_CA) { return $true }
    }
    return $false
  }
  if (Test-PilotCertificate) { "trusted" } else { "missing" }
} finally { $store.Close(); $cert.Dispose() }
`;
export async function windowsTrust(info) {
  // 封裝自測只讀取測試憑證的狀態。
  const cert = new X509Certificate(Buffer.from(info.der, "base64"));
  if (
    !cert.ca ||
    cert.subject !== "CN=" + info.name ||
    !/^MyPad (?:School|Pilot) CA [A-F0-9]{12}$/.test(info.name) ||
    cert.fingerprint256 !== info.fingerprint ||
    !cert.verify(cert.publicKey) ||
    Date.parse(cert.validFrom) > Date.now() ||
    Date.parse(cert.validTo) <= Date.now()
  )
    throw Error("MyPad 憑證無法核對，請重新啟動看板。");
  try {
    const { stdout } = await run(
      path.join(
        process.env.SystemRoot,
        "System32",
        "WindowsPowerShell",
        "v1.0",
        "powershell.exe",
      ),
      ["-NoLogo", "-NoProfile", "-NonInteractive", "-Command", script],
      {
        windowsHide: true,
        timeout: 10000,
        env: {
          ...process.env,
          MYPAD_PILOT_PUBLIC_CA: cert.raw.toString("base64"),
        },
      },
    );
    if (!["trusted", "missing"].includes(stdout.trim())) throw Error();
    return stdout.trim() === "trusted";
  } catch {
    throw Error(
      "Windows 未能確認憑證信任。請到「HTTPS 連線」核對憑證後再試。",
    );
  }
}

export async function launchBoard(
  host,
  { open },
  onlyTrust = false,
) {
  // 啟動瀏覽器前須確認這次取得的連線仍有效，避免老師停止後又被舊操作開啟過期網址。
  const info = host.activeCertificate();
  const loopback = info.simulated === true && info.ip === "127.0.0.1";
  if (!loopback && (!info.publicTLS || onlyTrust)) throw Error("僅支援已驗證的專屬網址。");
  if (!isIPv4(info.ip)) throw Error("無法核對教師主機 IP。");
  const url = host.connectionURL();
  const origin = info.publicTLS ? info.origin : new URL(boardURL(info.ip)).origin;
  if(info.publicTLS && (!trialName(info.name) || origin!=="https://"+info.name+":"+PORT || info.expiry<=Date.now()))
    throw Error("無法核對專屬網址及憑證。");
  const invitationPrefix = origin + "/class#";
  if (
    (info.publicTLS || url !== boardURL(info.ip)) &&
    !(
      url.startsWith(invitationPrefix) &&
      /^[\w-]{43}$/.test(url.slice(invitationPrefix.length))
    )
  )
    throw Error("看板網址和目前網卡不符。");
  const ensureCurrent = () => {
    if (host.activeCertificate() !== info || host.connectionURL() !== url)
      throw Error("連線已變更，請重新啟動看板。");
  };
  ensureCurrent();
  if (!onlyTrust) {
    const cancelHint = !loopback && host.beforeOpen ? await host.beforeOpen() : undefined;
    try {
      ensureCurrent();
      await open(url);
    } catch {
      cancelHint?.();
      throw Error("無法開啟預設瀏覽器。可按「複製連線網址」貼入瀏覽器。");
    }
  }
  return { trusted: true, opened: !onlyTrust };
}
