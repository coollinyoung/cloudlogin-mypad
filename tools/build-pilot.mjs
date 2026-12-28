// 封裝使用準備好的獨立看板副本。檢查建置內容時要分清桌面資源、看板程式，以及禁止隨包發布的本機資料。
import path from "node:path";
import { version, productName } from "../pilot/product.mjs";
import { execFileSync } from "node:child_process";
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  cpSync,
  existsSync,
} from "node:fs";
const root = path.resolve(import.meta.dirname, ".."),
  board = path.join(root, ".local", "board"),
  dest = path.join(root, ".local", process.argv.includes("--lan-check") ? "lan-check" : "windows");
const base = path.join(dest, "base/board");
const copy = (a, b) => {
  mkdirSync(path.dirname(b), { recursive: true });
  cpSync(a, b, { recursive: true });
};
const read = (file) => readFileSync(file, "utf8");
const json = (file, o) => writeFileSync(file, JSON.stringify(o, null, 2));
const upstream = JSON.parse(read(path.join(board, "package.json")));
if (
  upstream.version !== version ||
  JSON.parse(read(path.join(root, "package.json"))).version !== version ||
  !/^\d+\.\d+\.\d+$/.test(version)
)
  throw Error("請先建置獨立看板。");
if (
  !read(path.join(board, "src/server/server.mjs")).includes(
    "app.use(authOptions.classroom.middleware)",
  )
)
  throw Error("請先執行 npm run prepare:board 更新班級入口。");
for (const file of [
  "src/desktop/backup-worker.mjs",
  "src/server",
  "src/web",
  "src/hosted-entry",
  "dist/index.html",
  "licenses",
])
  copy(path.join(board, file), path.join(base, file));
json(path.join(base, "package.json"), {
  type: "module",
  name: "cloudlogin-mypad",
  productName,
  version,
  releaseLabel: productName + " v" + version,
});
for (const file of [
  "local-backup.mjs",
  "broker.mjs",
  "product.mjs",
  "integration.mjs",
  "roles.mjs",
  "address.mjs",
  "address-update.mjs",
  "classroom.mjs",
  "connection-retry.mjs",
])
  copy(path.join(root, "pilot", file), path.join(dest, "pilot", file));
for (const file of [
  "main.mjs",
  "updates.mjs",
  "launcher.mjs",
  "preload.cjs",
  "index.html",
  "host.png",
  "ui.js",
  "startup-diagnostics.js",
  "roles.js",
  "style.css",
  "interfaces.mjs",
  "drive.mjs",
  "drive-ui.js",
  "service.mjs",
  "tls.mjs",
  "lan-https.mjs",
  "public-https.mjs",
  "registration.mjs",
  "local-certificate.mjs",
  "profile.mjs",
])
  copy(path.join(root, "desktop", file), path.join(dest, "desktop", file));
const driveSource = path.join(dest,"desktop/drive.mjs");
writeFileSync(driveSource, read(driveSource).replaceAll(".local/board", "base/board"));
// 僅接受 MyPad 通用版的電腦版應用程式，不得帶入學校專用設定或 Google 登入服務金鑰。
const resources = path.join(root, "resources");
const driveConfig = path.join(resources, "drive-desktop.json");
const {loadDriveClient} = await import("../.local/board/src/server/drive-client.mjs");
const client = loadDriveClient(resources);
if (!client.clientId || !client.clientSecret || JSON.parse(read(driveConfig)).installed.project_id !== "magnetic-alloy-517217-k7")
  throw Error("缺少 MyPad 通用版 Drive 桌面用戶端，停止封裝。");
const service = path.join(dest, "desktop/service.mjs");
writeFileSync(service, read(service).replaceAll(".local/board", "base/board"));
const jsonFile = path.join(dest, "package.json");
// Keep the package name, appId, NSIS GUID and installer asset pattern for in-place updates.
const pkg = {
  name: "mypad-school-login",
  productName,
  version,
  description: productName,
  main: "desktop/main.mjs",
  type: "module",
  author: "MyPad",
  private: true,
  dependencies: { ...upstream.dependencies, "acme-client":"5.4.0", jose: "6.3.1" },
  build: {
    appId: "tw.mypad.school.login.pilot",
    electronVersion: "45.6.1",
    asar: true,
    npmRebuild: false,
    compression: "normal",
    directories: { output: path.join(root, process.argv.includes("--lan-check") ? "results/lan-check" : process.argv.includes("--drive-check") ? "results/drive-check" : "results/windows") },
    // 重用舊建置目錄時也排除已停用的看板更新模組。
    files: ["desktop/**/*", "pilot/**/*", "base/**/*", "!base/board/src/server/software-updates.mjs", "package.json"],
    extraResources: [
      { from: driveConfig, to: "drive-desktop.json" },
      { from: "pilot.ico", to: "school-blue.ico" },
      { from: "workshop.html", to: "MyPad-Workshop.html" },
    ],
    win: {
      target: "nsis",
      icon: "pilot.ico",
      signExecutable: false,
      artifactName: "MyPad-School-Login-Setup-${version}-${arch}.${ext}",
    },
    nsis: {
      include: "school-shortcuts.nsh",
      installerIcon: "pilot.ico",
      uninstallerIcon: "pilot.ico",
      guid: "d1fba2a8-6705-4516-ae90-386ab08dc919",
      oneClick: false,
      perMachine: false,
      allowElevation: false,
      allowToChangeInstallationDirectory: false,
      createDesktopShortcut: true,
      createStartMenuShortcut: true,
      runAfterFinish: false,
      deleteAppDataOnUninstall: false,
      shortcutName: productName,
      installerLanguages: ["zh_TW", "en_US"],
    },
  },
};
json(jsonFile, pkg);
// Use the same blue mark in Explorer, the installer and the launcher.
copy(path.join(root, "desktop/school-blue.ico"), path.join(dest, "pilot.ico"));
copy(path.join(root, "desktop/school-shortcuts.nsh"), path.join(dest, "school-shortcuts.nsh"));
// 安裝版直接使用自足的教材。公開網站才會額外嵌入發行連結及下載 QR 碼。
const lesson = readFileSync(path.join(root, "tools/workshop/lesson.html"), "utf8")
  .replace("<html lang=", '<html data-theme="blue" lang=');
if (!lesson.includes("v" + version) || /github|coollinyoung\/|data-ws-qr/i.test(lesson))
  throw Error("內附研習教材含外部發行資訊或版號不符。");
writeFileSync(path.join(dest, "workshop.html"), lesson);
const lock = path.join(root, "desktop/runtime-lock.json");
if (existsSync(lock)) copy(lock, path.join(dest, "package-lock.json"));
const run = (args) =>
  execFileSync(process.execPath, args, {
    cwd: dest,
    stdio: "inherit",
    windowsHide: true,
    env: { ...process.env, CSC_IDENTITY_AUTO_DISCOVERY: "false" },
  });
if (
  !process.argv.includes("--reuse") ||
  !existsSync(path.join(dest, "node_modules/jose")) ||
  !existsSync(path.join(dest, "node_modules/acme-client"))
) {
  run([
    process.env.npm_execpath,
    existsSync(lock) ? "ci" : "install",
    "--ignore-scripts",
    "--no-audit",
    "--no-fund",
  ]);
  if (!existsSync(lock)) copy(path.join(dest, "package-lock.json"), lock);
}
run(["--input-type=module", "-e", "await import('./desktop/service.mjs')"]);
run([
  path.join(board, "node_modules/electron-builder/cli.js"),
  "--win",
  process.argv.includes("--dir") || process.argv.includes("--lan-check") ? "dir" : "nsis",
  "--x64",
  "--publish",
  "never",
]);
