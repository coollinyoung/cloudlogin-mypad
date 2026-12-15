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
  '<!DOCTYPE html><html lang="zh-Hant"><meta charset="utf-8"><title>MyPad 共用登入版</title><p>登入服務暫停，請稍後再試。</p></html>',
);
