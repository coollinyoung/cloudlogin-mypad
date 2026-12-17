// Run only on the operator's computer with existing Wrangler D1 permissions.
import { spawnSync } from "node:child_process";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { makeInvitation, makeID } from "../tools/legacy-registration.mjs";
import { publicSite } from "../pilot/broker.mjs";

export const root = path.resolve(import.meta.dirname, "..");
const config = JSON.parse(
  readFileSync(path.join(root, "wrangler.jsonc"), "utf8"),
);
if (
  config.name !== "mypad-login-lab" ||
  config.vars.PUBLIC_ORIGIN !== publicSite ||
  !config.d1_databases.some(
    (d) => d.binding === "DB" && d.database_name === "mypad-login-lab",
  )
)
  throw Error("僅限共用登入服務。");
export function execute(sql) {
  const proc = spawnSync(
    process.execPath,
    [
      path.join(root, "node_modules/wrangler/bin/wrangler.js"),
      "d1",
      "execute",
      "mypad-login-lab",
      "--remote",
      "--command",
      sql,
      "--json",
    ],
    {
      cwd: root,
      windowsHide: true,
      encoding: "utf8",
      timeout: 45000,
      env: {
        ...process.env,
        npm_config_prefix: root,
        WRANGLER_SEND_METRICS: "false",
      },
    },
  );
  if (proc.status !== 0)
    throw Error("D1 操作未確認，請核對登入、連線、資料表及學校狀態。");
  const result = JSON.parse(proc.stdout);
  if (!result[0]?.success) throw Error("未確認寫入。");
  return result[0];
}
export function provision(name, existing) {
  // 這條路徑保留給集中管理的既有學校。調整管理設定時也要檢查一般教師的免碼啟動路徑仍可獨立工作。
  const school = name?.trim();
  if (existing && !/^sch-[a-f0-9]{24}$/.test(existing))
    throw Error("無效的學校代號。");
  if (!existing && (!school || school.length > 50 || /[\p{C}<>]/u.test(school)))
    throw Error("請輸入核准的校名，最多 50 字。");
  const id = existing || makeID("sch");
  const { code, setup } = makeInvitation("IT");
  const expires = Math.floor(Date.now() / 1000) + 86400;
  const op = existing
    ? `UPDATE pilot_campuses SET setup_hash='${setup}',expires=${expires}, manager_hash=NULL WHERE id='${id}' AND enabled=1`
    : `INSERT INTO pilot_campuses(id,school,setup_hash,expires) VALUES ('${id}', CAST(X'${Buffer.from(school).toString("hex")}' AS TEXT),'${setup}',${expires})`;
  return { op, code, id, expires };
}
if (
  process.argv[1] &&
  fileURLToPath(import.meta.url) === path.resolve(process.argv[1])
) {
  const [command, arg] = process.argv.slice(2);
  if (command === "disable" && /^sch-[a-f0-9]{24}$/.test(arg)) {
    const result = execute(
      `UPDATE pilot_campuses SET enabled=0 WHERE id='${arg}' AND enabled=1`,
    );
    if (result.meta.changes !== 1) throw Error("無法停用指定學校。");
    console.log("已停用該校的共用登入及授權。");
  } else if (command === "create" || (command === "rotate" && arg)) {
    const invitation = provision(
      command === "create" ? arg : null,
      command === "rotate" ? arg : null,
    );
    const file = path.join(
      root,
      ".local",
      "invitations",
      invitation.id + "-" + Date.now() + ".activation.txt",
    );
    mkdirSync(path.dirname(file), { recursive: true });
    // Save privately first so a write failure cannot strand an already issued school.
    const until = new Date(invitation.expires * 1000).toLocaleString("zh-TW", {
      timeZone: "Asia/Taipei",
    });
    writeFileSync(
      file,
      "\uFEFFMyPad　" +
        (command === "create" ? arg : "管理啟用碼重發") +
        "\r\n學校代號　" +
        invitation.id +
        "\r\n有效至　" +
        until +
        "（臺灣時間）\r\n\r\n" +
        invitation.code +
        "\r\n\r\n限交指定校方管理者。請在資訊組專用電腦開啟「資訊組管理」輸入這組代碼，只能使用一次。完成後請移除本檔及傳遞副本。請勿傳給教師或學生。",
      { flag: "wx", mode: 0o600 },
    );
    const result = execute(invitation.op);
    if (result.meta.changes !== 1)
      throw Error("未核發，請確認代號及學校狀態。");
    console.log(
      "已核發 24 小時有效的單次管理啟用碼。請安全交付下列檔案並移除副本。",
    );
    console.log(file);
  } else
    throw Error(
      "用法：node tools/school.mjs create 校名 | rotate 學校代號 | disable 學校代號",
    );
}
