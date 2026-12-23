import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";

// 備份放在教室資料目錄之外。還原會交換整個教室目錄，既有 ZIP 必須留下。
export function backupFolder(directory) {
  return path.join(
    path.dirname(directory),
    "backups",
    path.basename(directory),
    "MyPad",
    "Server",
  );
}

export async function keepLocal(
  directory,
  source,
  prefix,
  expected,
  minimum = 1,
) {
  const folder = backupFolder(directory);
  await fs.promises.mkdir(folder, { recursive: true });
  const names = await fs.promises.readdir(folder);
  let next = minimum;
  for (const name of names) {
    if (name.slice(0, prefix.length).toLowerCase() !== prefix.toLowerCase()) continue;
    const m = /^-(\d+)\.zip$/i.exec(name.slice(prefix.length));
    if (m) next = Math.max(next, Number(m[1]) + 1);
  }
  // 不覆寫舊檔，也不把磁碟空間不足或中途取消的檔案列為成功。
  for (; Number.isSafeInteger(next); next++) {
    const name = prefix + "-" + next + ".zip";
    const dest = path.join(folder, name);
    try {
      await fs.promises.copyFile(source, dest, fs.constants.COPYFILE_EXCL);
    } catch (err) {
      if (err.code === "EEXIST") continue;
      throw Error("本機備份失敗，請確認磁碟空間與資料夾權限。");
    }
    try {
      const hash = createHash("sha256");
      for await (const chunk of fs.createReadStream(dest)) hash.update(chunk);
      if (hash.digest("hex") !== expected)
        throw Error("本機 ZIP 校驗失敗，未上傳。請重新備份。");
      return name;
    } catch (error) {
      // 只清除此輪以 COPYFILE_EXCL 建立且未通過驗證的檔案。
      await fs.promises.unlink(dest).catch(() => {});
      throw error;
    }
  }
  throw Error("備份編號超出範圍。");
}
