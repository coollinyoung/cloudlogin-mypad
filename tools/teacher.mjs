// 這個命令修改指定主機的建課名單。既有看板的擁有者與協同名單另存於看板，變更建課資格時要分開核對。
import { DatabaseSync } from "node:sqlite";
const [id, action, sub] = process.argv.slice(2);
if (
  !/^[a-z][a-z0-9-]{2,39}$/.test(id || "") ||
  !["grant", "revoke"].includes(action) ||
  !/^google:[a-f0-9]{64}$/.test(sub || "")
)
  throw Error(
    "用法：node tools/teacher.mjs 主機代號 grant 或 revoke Google 帳號識別碼",
  );
const db = new DatabaseSync(".local/data/" + id + "/mypad.sqlite");
try {
  db.exec("BEGIN IMMEDIATE");
  const subjects = new Set(
    JSON.parse(
      db.prepare("SELECT value FROM settings WHERE key='pilotTeachers'").get()
        ?.value || "[]",
    ),
  );
  if (action === "grant") subjects.add(sub);
  else subjects.delete(sub);
  db.prepare(
    "INSERT OR REPLACE INTO settings (key,value) VALUES ('pilotTeachers',?)",
  ).run(JSON.stringify([...subjects]));
  db.exec("COMMIT");
  console.log(
    "已更新此教師主機的建課名單。既有看板所有權及協同教師權限另行管理。",
  );
} finally {
  db.close();
}
