import { createHash } from "node:crypto";
import { digest, deny, proof, random } from "./broker.mjs";
import { loginManager } from "./roles.mjs";
const hash = (s) => createHash("sha256").update(s).digest("hex");
export function createPilot({ broker, auth, store }) {
  let owner = null;
  const ownerUrl = () => {
    if (auth.ready()) deny("教師已設定。");
    owner = { key: random(), expires: Date.now() + 600000 };
    return broker.origin + "/?view=home#pilotOwner=" + owner.key;
  };
  // 採用教師主機的來源、瀏覽器及分頁識別共同綁定登入。連結帳號還必須保留原登入者的工作階段。
  async function rpc(name, { boardId, browser, origin, args }) {
    if (
      origin !== broker.origin ||
      !browser ||
      !/^([a-f0-9]{64})?$/.test(boardId)
    )
      deny();
    const [tab, token, command, param] = args;
    if (!proof(tab) || (token !== null && !/^[a-f0-9]{64}$/.test(token)))
      deny();
    const context = { boardId, browser, tab, token };
    if (name === "beginSchoolLogin") {
      if (command === "owner") {
        if (
          token ||
          boardId ||
          auth.ready() ||
          !owner ||
          owner.expires < Date.now() ||
          owner.key !== param
        )
          deny("請在教師主機重新取得認領連結。");
        owner = null;
      } else if (!auth.ready()) deny("請先由教師在主機上建立教學空間。");
      else if (command === "link") {
        const account = auth.account(token);
        if (
          account.identity.authProvider !== "ntpc" ||
          account.linked.includes("google")
        )
          deny("請使用尚未連結 Google 的新北帳號。");
      } else if (command !== "login" || token) deny();
      return broker.begin(context, command);
    }
    if (name === "cancelSchoolLogin")
      return broker.finish(context, command, null);
    if (name !== "finishSchoolLogin" || !param) deny();
    // 從共用服務等候期間，原帳號可能登出或已連結完成。兌換後須重查認領與連結條件。
    const { mode, profile } = await broker.finish(context, command, param);
    const linking = mode === "link";
    if (
      linking !== Boolean(token) ||
      (mode === "owner" ? auth.ready() : !auth.ready())
    )
      deny();
    const current = linking ? auth.account(token) : null;
    if (
      linking &&
      (current.identity.authProvider !== "ntpc" ||
        current.linked.includes("google"))
    )
      deny();
    // Identity is local to the pilot host. Never match courses or staff by email.
    // 以主機與供應者識別碼共同建立身分。相同 Google 帳號在不同老師主機上的課程各自獨立。
    const subject = "google:" + hash(JSON.stringify([broker.id, profile.sub]));
    const display = {
      email: profile.email,
      name: profile.name || profile.email || "Google 使用者",
      picture: "",
      emailVerified: false,
    };
    const external = { provider: "google", subject, profile: display };
    const identity = auth.links.resolve("google", subject, display);
    const pending = {
      boardId,
      origin,
      kind: linking ? "link" : "login",
      ownerSetup: mode === "owner",
      view: "home",
      verifierHash: digest(tab),
      ...(linking
        ? { sessionHash: hash(token), sub: current.identity.sub }
        : {}),
    };
    const { url } = auth.handoff(pending, identity, external);
    const code = new URLSearchParams(new URL(url).hash.slice(1)).get("login");
    const result = auth.finish(boardId, code, tab);
    if (!linking) {
      const board = boardId && store.board(boardId)?.data;
      result.landingView =
        board &&
        (board.members || []).some(
          (m) => m.sub === identity.sub && m.status === "active",
        )
          ? "board"
          : "home";
    }
    return result;
  }
  return { ownerUrl, rpc, broker, roles: loginManager(store, auth.boards) };
}
