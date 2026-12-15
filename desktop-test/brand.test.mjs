import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PNG } from "pngjs";
test("All launcher icon sizes have a blue field and the high-DPI frame matches the launcher", () => {
  const ico = readFileSync("desktop/school-blue.ico");
  const sizes = [16, 20, 24, 32, 40, 48, 64, 96, 128, 256];
  assert.equal(ico.readUInt16LE(2), 1);
  assert.equal(ico.readUInt16LE(4), sizes.length);
  for (const [i, size] of sizes.entries()) {
    const at = 6 + i * 16;
    assert.equal(ico[at] || 256, size);
    const start = ico.readUInt32LE(at + 12);
    const bytes = ico.subarray(start, start + ico.readUInt32LE(at + 8));
    const { width, height, data } = PNG.sync.read(bytes);
    assert.equal(width, size);
    assert.equal(height, size);
    const offset = (width * Math.floor(size / 5) + Math.floor(size / 2)) * 4;
    assert.ok(
      data[offset + 2] > 185 &&
        data[offset + 2] > data[offset + 1] &&
        data[offset + 1] > data[offset],
    );
    if (size === 256) assert.ok(bytes.equals(readFileSync("desktop/host.png")));
  }
});
