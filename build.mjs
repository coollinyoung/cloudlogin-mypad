// 建置共用登入服務。教師端的看板與 Windows 程式另由 prepare-board.mjs 及 build-pilot.mjs 處理。
import { build } from "esbuild";
import { mkdir, writeFile } from "node:fs/promises";
await mkdir("out", { recursive: true });
await build({
  entryPoints: ["src/worker.mjs"],
  outfile: "out/_worker.js",
  format: "esm",
  target: "es2022",
  platform: "browser",
  bundle: true,
  minify: true,
  legalComments: "inline",
});
// Fail closed even if the edge runtime is unavailable. No login logic in static assets.
await writeFile(
  "out/index.html",
  '<!DOCTYPE html><html lang="zh-Hant"><meta charset="utf-8"><title>MyPad</title><p>登入服務暫停，請稍後再試。</p></html>',
);
