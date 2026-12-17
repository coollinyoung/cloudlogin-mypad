// Render the launcher mark at each Windows icon resolution, including high DPI.
import { chromium } from "playwright";
import { writeFileSync, readFileSync } from "node:fs";
const asset = (name) => new URL("../desktop/" + name, import.meta.url);
const svg = readFileSync(asset("brand.svg"), "utf8");
// 桌面捷徑、檔案總管和高解析度螢幕會取用不同尺寸。更換圖案時要從同一份向量來源重新生成整組圖示。
const sizes = [16, 20, 24, 32, 40, 48, 64, 96, 128, 256];
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({ viewport: { width: 256, height: 256 } });
  await page.setContent(
    "<style>body{margin:0}svg{display:block;width:100%;height:100%}</style>" +
      svg,
  );
  const index = Buffer.alloc(6 + 16 * sizes.length);
  index.writeUInt16LE(1, 2);
  index.writeUInt16LE(sizes.length, 4);
  let offset = index.length;
  const images = [];
  for (const [n, size] of sizes.entries()) {
    await page.setViewportSize({ width: size, height: size });
    const png = await page.screenshot({ omitBackground: true });
    const p = 6 + n * 16;
    index[p] = index[p + 1] = size % 256;
    index.writeUInt16LE(1, p + 4);
    index.writeUInt16LE(32, p + 6);
    index.writeUInt32LE(png.length, p + 8);
    index.writeUInt32LE(offset, p + 12);
    images.push(png);
    offset += png.length;
  }
  writeFileSync(asset("host.png"), images.at(-1));
  writeFileSync(asset("school-blue.ico"), Buffer.concat([index, ...images]));
} finally {
  await browser.close();
}
