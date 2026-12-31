import { execFileSync } from "node:child_process";
import { rmSync, mkdirSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { version, productName } from "../pilot/product.mjs";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../", import.meta.url));
// 固定提交是後續四份補丁的共同起點。直接改相鄰本機版的工作目錄，並不會改變這裡匯出的看板。
const base = "b5221d0f25d1870ea582b7836764e3da7f9fa992";
const dir = path.join(root, ".local/board"),
  cache = path.join(root, ".local/upstream.git");
mkdirSync(dir, { recursive: true });
const git = (repo, ...args) =>
  execFileSync("git", ["-C", repo, ...args], { encoding: "utf8" });
let repo = process.env.MYPAD_SOURCE || path.join(root, "../mypad-standalone");
try {
  git(repo, "cat-file", "-e", base + "^{commit}");
} catch {
  repo = cache;
  if (!existsSync(repo)) git(root, "init", "--bare", repo);
  git(
    repo,
    "fetch",
    "--depth=1",
    "https://github.com/coollinyoung/mypad-standalone.git",
    "refs/tags/v1.0.44",
  );
  if (git(repo, "rev-parse", "FETCH_HEAD^{commit}").trim() !== base)
    throw Error("Unexpected v1.0.44 revision");
}
const archive = path.join(root, ".local/board.tar");
git(
  repo,
  "archive",
  "--format=tar",
  "-o",
  archive,
  base,
  "resources/icon.ico",
  "src/desktop/backup-worker.mjs",
  "src/server",
  "src/web",
  "src/hosted-entry",
  "tools/build.mjs",
  "package.json",
  "package-lock.json",
);
execFileSync("tar", ["-xf", archive, "-C", dir]);
const manifest = JSON.parse(readFileSync(path.join(dir, "package.json")));
if (manifest.version !== "1.0.44") throw Error("Expected v1.0.44");
if (
  !process.argv.includes("--reuse") ||
  !existsSync(path.join(dir, "node_modules/esbuild"))
) {
  const args = ["ci", "--ignore-scripts", "--no-audit", "--no-fund"];
  execFileSync(process.execPath, [process.env.npm_execpath, ...args], {
    cwd: dir,
    stdio: "inherit",
  });
}
writeFileSync(
  path.join(dir, "package.json"),
  JSON.stringify(
    {
      ...manifest,
      name: "cloudlogin-mypad",
      productName,
      version,
      releaseLabel: productName + " v" + version,
      scripts: { build: "node tools/build.mjs" },
      build: undefined,
      main: undefined,
    },
    null,
    2,
  ),
);
// 順序有相依性：先分組，再加測試學生與移除還原，最後共貼。修改長期行為請改補丁或 pilot 來源，
// 不要只修改 .local/board，下次解出基準檔時會被取代。
if (!process.argv.includes("--extract")) {
  // 將本版分組修正套用至固定版本的獨立副本，無須改動來源儲存庫。
  execFileSync("git", ["apply", "--no-index", "--directory=.local/board", "tools/board-groups.patch"], {
    cwd: root, stdio: "inherit",
  });
  // 測試名單只套用至本版的建置副本，不變更上游版本或授權。
  execFileSync("git", ["apply", "--no-index", "--directory=.local/board", "tools/board-students.patch"], {
    cwd: root, stdio: "inherit",
  });
  // 名單補丁會接續處理測試學生、移除和還原。同步上游時需同時檢查分組選單與伺服器對已移除成員的判斷。
  execFileSync("git", ["apply", "--no-index", "--directory=.local/board", "tools/board-rosters.patch"], {
    cwd: root, stdio: "inherit",
  });
  // 承接分組與名單規則，加入共貼權限和多人同時新增的排版。
  execFileSync("git", ["apply", "--no-index", "--directory=.local/board", "tools/board-sticky-sharing.patch"], {
    cwd: root, stdio: "inherit",
  });
  // 這兩份模組以 pilot 目錄為準。若補丁和這裡同時包含相同檔案，最後寫入的是此處的版本。
  for (const name of ["student-lab.js", "student-lab-client.js"])
    writeFileSync(path.join(dir, "src/web", name), readFileSync(path.join(root, "pilot", name)));
  const { patch } = await import("./patch-board.mjs");
  patch(dir);
  for (const name of ["media-source.js","media-client.js","media-policy.js"]) rmSync(path.join(dir,"src/web",name),{force:true});
  // 以此版登入及權限補丁完成後的程式為準，勿直接修改建置副本。
  // 來源封存可能使用 CRLF，套用差異前只統一這些建置副本的換行。
  for (const name of ["server/boards.mjs","server/server.mjs","server/database.mjs","web/Index.html","web/menu-client.js","web/board-copy.js","web/client.js","web/copying.js","web/core.js","web/course-archive.js","web/course-package.js","web/feature-settings.js","web/account-identity-client.js","web/map-client.js","web/post-viewer.js","web/share-client.js","web/styles.css","web/transfer-client.js"]) {
    const f=path.join(dir,"src",name);
    writeFileSync(f, readFileSync(f,"utf8").replaceAll("\r\n","\n"));
  }
  execFileSync("git", ["apply", "--no-index", "--directory=.local/board", "tools/board-media.patch"], {cwd: root, stdio:"inherit"});
  // 固定來源依序套用影音及電子白板補丁，重新建置不會遺失畫筆。
  for (const name of ["wall-ink-client.js","wall-ink.js"]) rmSync(path.join(dir,"src/web",name),{force:true});
  execFileSync("git", ["apply", "--no-index", "--directory=.local/board", "tools/board-ink.patch"], {cwd: root, stdio:"inherit"});
  // 共作白板沿用原畫筆及權限，必須在牆面畫筆之後套用。
  execFileSync("git", ["apply", "--no-index", "--directory=.local/board", "tools/board-sketch.patch"], {cwd: root, stdio:"inherit"});
  for (const name of ["sketch-client.js","sketch-board.js","sketch-background.js","board-scroll.js","wall-ink-client.js","wall-ink.js"])
    writeFileSync(path.join(dir,"src/web",name), readFileSync(path.join(root,"pilot",name)));
  // 舊版封存檔和 Windows 工作目錄可能使用不同換行，先統一補丁涉及的來源。
  for (const name of ['backgrounds.js', 'background-picker.js', 'Index.html', 'core.js', 'client.js', 'sticky-layout.js', 'sticky-client.js', 'styles.css', 'map-client.js', 'ai-client.js', 'ai-format.js']) {
    const file = path.join(dir, "src/web", name);
    writeFileSync(file, readFileSync(file, "utf8").replaceAll("\r\n", "\n"));
  }
  execFileSync("git", ["apply", "--no-index", "--directory=.local/board", "tools/board-vivid.patch"], {cwd: root, stdio:"inherit"});
  writeFileSync(path.join(dir, "src/web/vivid-colors.js"), readFileSync(path.join(root, "pilot/vivid-colors.js")));
  // 保留固定來源封存檔，在既有看板修補後加入貼文隱藏功能。
  for (const name of ["core.js", "post-time.js", "post-time-client.js", "copying.js", "course-package.js", "board-copy.js", "post-highlights-client.js", "post-viewer.css", "board-layout.js", "post-viewer.js", "map-client.js", "client.js", "teacher-course.js"]) {
    const file = path.join(dir, "src/web", name);
    writeFileSync(file, readFileSync(file, "utf8").replaceAll("\r\n", "\n"));
  }
  execFileSync("git", ["apply", "--no-index", "--directory=.local/board", "tools/board-visibility.patch"], {cwd: root, stdio:"inherit"});
  for (const name of ['sticky-board.js','student-lab.js']) {
    const file = path.join(dir, 'src/web', name);
    writeFileSync(file, readFileSync(file, 'utf8').replaceAll('\r\n', '\n'));
  }
  // 在貼文隱藏規則之後套用共作底圖及單張便利貼管理。
  execFileSync("git", ["apply", "--no-index", "--directory=.local/board", "tools/board-sketch-background.patch"], {cwd: root, stdio:"inherit"});
  // 整區刪除同時修補瀏覽器與 SQLite 寫入端，固定來源封存檔保持不變。
  execFileSync("git", ["apply", "--no-index", "--directory=.local/board", "tools/board-sticky-remove.patch"], {cwd: root, stdio:"inherit"});
  // iPhone 直橫向可重試登入及核對便利貼張數。
  execFileSync("git", ["apply", "--no-index", "--directory=.local/board", "tools/board-iphone.patch"], {cwd: root, stdio:"inherit"});
  // 固定版看板與 SQLite 共同套用清空回收桶。
  for (const name of ["src/web/board-copy-client.js","src/web/client.js","src/web/core.js","src/web/Index.html","src/web/styles.css","src/web/student-lab.js","src/web/teacher-home-client.js","src/server/boards.mjs"]) {
    const file = path.join(dir, name);
    writeFileSync(file, readFileSync(file, "utf8").replaceAll("\r\n", "\n"));
  }
  execFileSync("git", ["apply", "--no-index", "--directory=.local/board", "tools/board-trash.patch"], {cwd: root, stdio:"inherit"});
  // 活動捷徑、試教補欄與看板備份。
  for (const name of ["web/groups-client.js","web/groups.js","web/Index.html","web/menu-client.js","web/styles.css","web/teacher-course-client.js","web/teacher-course.js","server/server.mjs","server/teacher-drive.mjs"]) {
    const file = path.join(dir, "src", name);
    writeFileSync(file, readFileSync(file, "utf8").replaceAll("\r\n", "\n"));
  }
  execFileSync("git", ["apply", "--no-index", "--directory=.local/board", "tools/board-ops.patch"], {cwd: root, stdio:"inherit"});
  for (const [part, name] of [["web", "board-backup-client.js"], ["server", "board-backup.mjs"]])
    writeFileSync(path.join(dir, "src", part, name), readFileSync(path.join(root, "pilot", name)));
  // 文字雲 QR 碼依分享區可用寬高縮放，沿用本版專用連結。
  const qrClient = path.join(dir, "src/web/word-cloud-client.js");
  writeFileSync(qrClient, readFileSync(qrClient, "utf8").replaceAll("\r\n", "\n"));
  execFileSync("git", ["apply", "--no-index", "--directory=.local/board", "tools/board-cloud-qr.patch"], {cwd: root, stdio:"inherit"});
  // 依登入身分選板，保留固定來源與既有備份的讀取能力。
  for (const file of ["src/web/Index.html","src/web/menu-client.js","src/web/styles.css","src/web/teacher-course-client.js","src/web/teacher-home-client.js","src/server/teacher-drive.mjs"]) {
    const full = path.join(dir, file);
    writeFileSync(full, readFileSync(full, "utf8").replaceAll("\r\n", "\n"));
  }
  execFileSync("git", ["apply", "--no-index", "--directory=.local/board", "tools/board-server-pad.patch"], {cwd:root, stdio:"inherit"});
  // 整機檔名前綴在主機驗證，保留原有看板檔名。
  for (const file of ["src/web/Index.html","src/web/teacher-drive-client.js","src/server/desktop-drive.mjs","src/server/drive-backups.mjs","src/server/server.mjs","src/server/teacher-drive.mjs"]) {
    const full = path.join(dir, file);
    writeFileSync(full, readFileSync(full, "utf8").replaceAll("\r\n", "\n"));
  }
  execFileSync("git", ["apply", "--no-index", "--directory=.local/board", "tools/board-host-prefix.patch"], {cwd:root, stdio:"inherit"});
  // 看板資料與整機備份分開，不共用對話框。
  for (const file of ["src/web/Index.html","src/web/teacher-drive-client.js"]) {
    const full = path.join(dir, file);
    writeFileSync(full, readFileSync(full, "utf8").replaceAll("\r\n", "\n"));
  }
  execFileSync("git", ["apply", "--no-index", "--directory=.local/board", "tools/board-pad-only.patch"], {cwd:root, stdio:"inherit"});
  // 看板資料與整機備份分開，不共用對話框。
  for (const file of ["src/web/Index.html","src/web/styles.css","src/web/teacher-drive-client.js","src/web/teacher-home-client.js","src/server/server.mjs"]) {
    const full = path.join(dir, file);
    writeFileSync(full, readFileSync(full, "utf8").replaceAll("\r\n", "\n"));
  }
  execFileSync("git", ["apply", "--no-index", "--directory=.local/board", "tools/board-web-board-only.patch"], {cwd:root, stdio:"inherit"});
  execFileSync("git", ["apply", "--no-index", "--directory=.local/board", "tools/board-box-erase.patch"], {cwd:root, stdio:"inherit"});
  for (const file of ["account-identity-client.js", "styles.css", "client.js", "teacher-home-client.js"]) {
    const full = path.join(dir, "src/web", file);
    writeFileSync(full, readFileSync(full, "utf8").replaceAll("\r\n", "\n"));
  }
  execFileSync("git", ["apply", "--no-index", "--directory=.local/board", "tools/board-account-rows.patch"], {cwd:root, stdio:"inherit"});
  execFileSync("git", ["apply", "--no-index", "--ignore-space-change", "--directory=.local/board", "tools/board-unsaved.patch"], {cwd:root, stdio:"inherit"});
  writeFileSync(path.join(dir, "src/web/unsaved-changes.js"), readFileSync(path.join(root, "pilot/unsaved-changes.js")));
  execFileSync("git", ["apply", "--no-index", "--ignore-space-change", "--directory=.local/board", "tools/board-participation.patch"], {cwd:root, stdio:"inherit"});
  execFileSync("git", ["apply", "--no-index", "--ignore-space-change", "--directory=.local/board", "tools/board-learning.patch"], {cwd:root, stdio:"inherit"});
  execFileSync("git", ["apply", "--no-index", "--ignore-space-change", "--directory=.local/board", "tools/board-model-key.patch"], {cwd:root, stdio:"inherit"});
  for (const file of ["participation.js", "participation-client.js", "participation-data.js", "participation-style.js", "learning-rules.js", "learning.js", "learning-client.js", "learning-style.js", "model-key.js", "ai-provider.js", "ai-schema.js"])
    writeFileSync(path.join(dir, "src/web", file), readFileSync(path.join(root, "pilot", file)));
  execFileSync("git", ["apply", "--no-index", "--ignore-space-change", "--directory=.local/board", "tools/classroom.patch"], {cwd:root, stdio:"inherit"});
  execFileSync("git", ["apply", "--no-index", "--ignore-space-change", "--directory=.local/board", "tools/phase-b.patch"], {cwd:root, stdio:"inherit"});
  writeFileSync(path.join(dir,"src/web/class-tools.js"),readFileSync(path.join(root,"pilot/class-tools.js")));
  execFileSync("git", ["apply", "--no-index", "--ignore-space-change", "--directory=.local/board", "tools/phase-c.patch"], {cwd:root, stdio:"inherit"});
  for(const name of ['lesson.js','lesson-client.js','lesson-rules.js'])
    writeFileSync(path.join(dir,'src/web',name),readFileSync(path.join(root,'pilot',name)));
  execFileSync(process.execPath, ["tools/build.mjs"], {
    cwd: dir,
    stdio: "inherit",
  });
  console.log("已建立 MyPad 看板。");
}
