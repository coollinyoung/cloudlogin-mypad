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
import { PNG } from "pngjs";
const root = path.resolve(import.meta.dirname, ".."),
  board = path.join(root, ".local", "board"),
  dest = path.join(root, ".local", "windows");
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
  "broker.mjs",
  "product.mjs",
  "integration.mjs",
  "address.mjs",
  "classroom.mjs",
])
  copy(path.join(root, "pilot", file), path.join(dest, "pilot", file));
for (const file of [
  "main.mjs",
  "launcher.mjs",
  "preload.cjs",
  "index.html",
  "ui.js",
  "style.css",
  "interfaces.mjs",
  "service.mjs",
  "tls.mjs",
  "registration.mjs",
  "profile.mjs",
])
  copy(path.join(root, "desktop", file), path.join(dest, "desktop", file));
const service = path.join(dest, "desktop/service.mjs");
writeFileSync(service, read(service).replaceAll(".local/board", "base/board"));
const jsonFile = path.join(dest, "package.json");
// Preserve both identifiers for in-place upgrades from earlier installations.
const pkg = {
  name: "mypad-school-login",
  productName: "MyPad School Login",
  version,
  description: productName,
  main: "desktop/main.mjs",
  type: "module",
  author: "MyPad",
  private: true,
  dependencies: { ...upstream.dependencies, jose: "6.3.1" },
  build: {
    appId: "tw.mypad.school.login.pilot",
    electronVersion: "45.6.1",
    asar: true,
    npmRebuild: false,
    compression: "normal",
    directories: { output: path.join(root, "results/windows") },
    files: ["desktop/**/*", "pilot/**/*", "base/**/*", "package.json"],
    win: {
      target: "nsis",
      icon: "pilot.ico",
      signExecutable: false,
      artifactName: "MyPad-School-Login-Setup-${version}-${arch}.${ext}",
    },
    nsis: {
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
const png = new PNG({ width: 256, height: 256 });
for (let y = 0; y < 256; y++)
  for (let x = 0; x < 256; x++) {
    const k = 4 * (x + 256 * y),
      edge =
        Math.hypot(
          Math.max(0, Math.abs(x - 128) - 78),
          Math.max(0, Math.abs(y - 128) - 78),
        ) < 46;
    const m =
      y > 64 &&
      y < 196 &&
      x > 52 &&
      x < 204 &&
      (Math.abs(x - 128) > 46 ||
        Math.abs(y + Math.abs(x - 128) * 1.19 - 143) < 24);
    const dot = Math.hypot(x - 201, y - 45) < 24;
    png.data.set(
      [
        ...(dot ? [255, 199, 68] : m ? [255, 255, 255] : [9, 101, 96]),
        edge ? 255 : 0,
      ],
      k,
    );
  }
const raw = PNG.sync.write(png),
  ico = Buffer.alloc(22);
ico.writeUInt16LE(1, 2);
ico.writeUInt16LE(1, 4);
ico.writeUInt16LE(1, 10);
ico.writeUInt16LE(32, 12);
ico.writeUInt32LE(raw.length, 14);
ico.writeUInt32LE(22, 18);
writeFileSync(path.join(dest, "pilot.ico"), Buffer.concat([ico, raw]));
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
  !existsSync(path.join(dest, "node_modules/jose"))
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
  process.argv.includes("--dir") ? "dir" : "nsis",
  "--x64",
  "--publish",
  "never",
]);
