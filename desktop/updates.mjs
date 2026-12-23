import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { lstat, mkdir, readdir, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";

const repo = "coollinyoung/cloudlogin-mypad";
const api = "https://api.github.com/repos/" + repo + "/releases";
const headers = { "User-Agent": "MyPad-School-Login-Windows" };
const limit = 512 * 1024 * 1024;
const badFile = "安裝檔的大小或 SHA-256 不符。已停止更新，請重新檢查。";
const versionPattern = /^(0|[1-9]\d{0,7})\.(0|[1-9]\d{0,7})\.(0|[1-9]\d{0,7})$/;

export function selectRelease(release, current) {
  // 依正式標籤選定同版本的 Windows 安裝檔。文件修訂或同名 ZIP 更新不代表桌面程式需要升級。
  const tag = release?.tag_name;
  const version = typeof tag === "string" ? tag.replace(/^v/, "") : "";
  if (
    release?.draft !== false ||
    release.prerelease !== false ||
    !versionPattern.test(version) ||
    !versionPattern.test(current)
  )
    throw Error("無法確認 MyPad 的正式版號。");
  const parts = version.split(".").map(Number);
  const installed = current.split(".").map(Number);
  const i = parts.findIndex((n, k) => n !== installed[k]);
  if (i === -1 || parts[i] < installed[i]) return { version, state: "current" };
  const name = "MyPad-School-Login-Setup-" + version + "-x64.exe";
  const url =
    "https://github.com/" + repo + "/releases/download/" + tag + "/" + name;
  const file = release.assets?.find((a) => a.name === name);
  if (
    !file ||
    file.state !== "uploaded" ||
    file.browser_download_url !== url ||
    !Number.isSafeInteger(file.size) ||
    file.size < 1 ||
    file.size > limit ||
    !/^sha256:[a-f0-9]{64}$/i.test(file.digest)
  )
    throw Error("新版尚未提供可核對的 Windows x64 安裝檔，請稍後再試。");
  return {
    version,
    state: "available",
    name,
    url,
    size: file.size,
    sha: file.digest.slice(7).toLowerCase(),
  };
}

async function latest(request, current, signal) {
  const opts = { headers, signal, redirect: "error" };
  const result = await request(api + "/latest", opts);
  if (result.status === 404) {
    // A missing or private repository must not be reported as up to date.
    const list = await request(api + "?per_page=1", opts);
    if (list.ok) {
      const data = await list.json();
      if (Array.isArray(data) && (!data.length || data[0].prerelease === true))
        return { state: "empty" };
    }
  }
  if (result.status === 403 || result.status === 429)
    throw Error("檢查更新次數已達限制，請稍後再試。");
  if (!result.ok) throw Error("無法讀取 MyPad 的發布資訊，請稍後再試。");
  return selectRelease(await result.json(), current);
}

async function verify(file, target) {
  // 串流計算檔案大小與雜湊，不必把整份安裝檔放進記憶體。使用已下載檔時也要核對。
  const sha = createHash("sha256");
  let bytes = 0;
  for await (const chunk of createReadStream(file)) {
    bytes += chunk.length;
    if (bytes > target.size) throw Error(badFile);
    sha.update(chunk);
  }
  if (bytes !== target.size || sha.digest("hex") !== target.sha)
    throw Error(badFile);
}

// Only the main process handles release metadata, file paths and installer launch.
export function desktopUpdates({
  current,
  directory,
  request = fetch,
  progress,
  running,
  stop,
  confirm,
  launch,
}) {
  let target, file, task;
  const cachePath = (release) =>
    path.join(directory, release.sha, release.name);
  async function findInstaller() {
    // 只看快取內的雜湊子目錄。離線或已升級時，仍能找到上次下載的安裝檔。
    let recent;
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      if (!entry.isDirectory() || !/^[a-f0-9]{64}$/.test(entry.name)) continue;
      const folder = path.join(directory, entry.name);
      for (const name of await readdir(folder)) {
        if (!/^MyPad-School-Login-Setup-\d+\.\d+\.\d+-x64\.exe$/.test(name))
          continue;
        const candidate = path.join(folder, name);
        const info = await lstat(candidate).catch(() => null);
        if (!info?.isFile() || !info.size) continue;
        if (candidate === file) return candidate;
        if (!recent || info.mtimeMs > recent.time)
          recent = { path: candidate, time: info.mtimeMs };
      }
    }
    return recent?.path;
  }
  async function openFolder(shell) {
    // 只在檔案總管中選取，不將歷史檔案設為可安裝，也不接受畫面指定路徑。
    try {
      await mkdir(directory, { recursive: true });
      if (!(await lstat(directory)).isDirectory()) throw Error();
      const installer = await findInstaller();
      if (installer) shell.showItemInFolder(installer);
      else if (await shell.openPath(directory)) throw Error();
      return {};
    } catch {
      throw Error("無法開啟下載資料夾，請確認 Windows 資料夾權限後再試。");
    }
  }
  async function download(signal) {
    // 接收途中與驗證完成的檔案要分開，避免中斷時留下看似可執行的半份安裝程式。
    const res = await request(target.url, {
      headers,
      signal,
      redirect: "follow",
    });
    if (
      !res.ok ||
      !res.body ||
      !/^https:\/\/(github\.com|release-assets\.githubusercontent\.com|objects\.githubusercontent\.com)\//.test(
        res.url,
      )
    )
      throw Error("無法下載更新安裝檔，請稍後重試。");
    const complete = cachePath(target);
    await mkdir(path.dirname(complete), { recursive: true });
    const dest = complete + ".partial";
    await rm(dest, { force: true });
    try {
      async function* chunks() {
        let received = 0,
          last = -1;
        for await (const chunk of res.body) {
          received += chunk.length;
          if (received > target.size) throw Error(badFile);
          const percent = Math.floor((100 * received) / target.size);
          if (percent !== last) progress(percent);
          last = percent;
          yield chunk;
        }
      }
      await writeFile(dest, chunks(), { flag: "wx", signal });
      await verify(dest, target);
      signal.throwIfAborted();
      await rename(dest, complete);
      file = complete;
    } catch (e) {
      await rm(dest, { force: true }).catch(() => {});
      throw e;
    }
  }
  async function run(cmd) {
    if (task) throw Error("正在處理軟體更新，請稍候。");
    const controller = new AbortController();
    task = controller;
    const signal = AbortSignal.any([
      controller.signal,
      AbortSignal.timeout(cmd === "updateCheck" ? 15000 : 600000),
    ]);
    try {
      if (cmd === "updateCheck") {
        target = file = undefined;
        const next = await latest(request, current, signal);
        signal.throwIfAborted();
        // A previous class may have downloaded the same release. Recheck its bytes.
        if (next.sha) {
          const cached = cachePath(next);
          try {
            await verify(cached, next);
            file = cached;
          } catch {
            /* No valid cached installer. Offer a fresh download. */
          }
          signal.throwIfAborted();
        }
        target = next;
      } else if (!target?.url) {
        throw Error("請先檢查更新。");
      } else if (cmd === "updateDownload") {
        if (!file) await download(signal);
      } else if (cmd === "updateInstall") {
        if (!file) throw Error("請先下載更新。");
        if (await confirm(target.version)) {
          try {
            await verify(file, target);
          } catch {
            file = undefined;
            throw Error(badFile);
          }
          signal.throwIfAborted();
          if (running()) {
            await stop();
            signal.throwIfAborted();
            if (running()) throw Error("看板尚未停止，已取消安裝。");
            await verify(file, target);
          }
          if (running() || signal.aborted)
            throw Error("已取消安裝。");
          await launch(file);
          return { state: "installing", version: target.version };
        }
      } else throw Error("不支援此更新操作。");
      return {
        state: file ? "ready" : target.state,
        version: target.version,
        size: target.size,
      };
    } catch (e) {
      if (controller.signal.aborted) return { state: "cancelled" };
      if (signal.aborted) throw Error("更新連線逾時，請檢查網路後再試。");
      if (/^[\u3400-\u9fff]/.test(e.message) && !/https?:\/\/|github|coollinyoung\//i.test(e.message)) throw e;
      throw Error(
        cmd === "updateCheck"
          ? "無法連線到更新服務，請檢查網路後再試。"
          : "更新未完成，請確認網路與磁碟空間後再試。",
      );
    } finally {
      task = undefined;
    }
  }
  return { run, openFolder, cancel: () => task?.abort() };
}
