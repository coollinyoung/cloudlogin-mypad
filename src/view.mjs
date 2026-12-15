const css = `
:root{font:17px/1.65 -apple-system,BlinkMacSystemFont,"Segoe UI","Microsoft JhengHei",sans-serif;color:#152e46;background:#edf5f6}
*{box-sizing:border-box}body{margin:0;padding:clamp(16px,5vw,54px) 16px;display:grid;min-height:100vh;min-height:100svh;place-items:center;background:radial-gradient(ellipse at 8% 18%,#daf3eb,transparent 52%),radial-gradient(ellipse at 95% 88%,#dae7fa,transparent 56%)}
main{background:white;border-radius:26px;width:min(100%,490px);min-width:0;padding:clamp(22px,5vw,40px);border:1px solid #dce7ef;box-shadow:0 18px 70px #344f6412;overflow-wrap:anywhere}
header,footer{display:flex;align-items:center;gap:12px;flex-wrap:wrap}header{margin-bottom:30px}b{font-size:22px;letter-spacing:-.6px}
.mark{display:inline-grid;place-items:center;background:#16344f;color:white;border-radius:13px;font:bold 25px/1 Arial;width:43px;height:43px;position:relative}
.mark:after{content:'';position:absolute;width:7px;height:7px;top:5px;right:5px;border-radius:50%;background:#ffcb61}
small{font-size:14px;color:#226458;background:#e5f5f0;border-radius:24px;padding:3px 12px;margin-left:auto;font-weight:600}
h1{font-size:clamp(23px,5vw,30px);line-height:1.35;letter-spacing:.02em;margin:0}
p{margin:14px 0 22px;color:#456076}a{color:#125770;text-underline-offset:4px}footer{border-top:1px solid #e3ebef;padding-top:15px;margin-top:22px;font-size:14px;gap:4px 18px}
footer a{display:flex;align-items:center;min-height:44px}form{margin:0;display:grid;gap:12px}button,.action{background:#106559;color:#fff;display:block;width:100%;font:inherit;font-weight:600;border:none;text-align:center;border-radius:13px;padding:14px 10px;text-decoration:none;cursor:pointer;min-height:48px}
:focus-visible{outline:3px solid #bf6900;outline-offset:3px}button:disabled{opacity:.55;cursor:wait}
aside{font-size:15px;line-height:1.65;padding:14px 16px;border-radius:12px;background:#eff5f8;color:#3e5a71;margin-top:18px}
.g_id_signin{min-height:48px}strong{color:#096456}output{display:block;margin-top:14px}
`;
export function html(title, content, head = "") {
  return `<!doctype html><html lang="zh-Hant-TW"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
 <title>${title} · MyPad 共用登入版</title><style>${css}</style>${head}</head>
 <body><main><header><span class="mark" aria-hidden="true">M</span><b>MyPad</b><small>校園共用登入</small></header>
 <h1>${title}</h1>${content}<footer><a href="/">登入首頁</a><a href="/privacy">隱私權政策</a><a href="/terms">使用條款</a></footer></main></body></html>`;
}
export const info = {
  "/privacy": [
    "隱私權政策",
    `<p>目前 Google 入口僅供受邀的成人帳號使用。從本站首頁開始只驗證 Google 登入，不建立校內帳號。從學校看板開始時，本站會先顯示學校與帳號，確認後才把加密的 Google 識別碼、姓名與信箱交回該校教師主機，用於登入或連結校內帳號。主機會保存教學身分與參與紀錄。請聯絡校方管理員要求查詢或刪除。</p>
    <p>本站不收密碼、不存 Google 權杖或使用者剖面、不讀取 Drive。臨時 Cookie 保存流程識別和加密結果，最長五分鐘。D1 中的登入請求包含主機代號、校內來源網址、臨時公鑰、隨機識別碼、雜湊、期限和狀態，五分鐘後失效，下一次建立同類請求時清理。</p>
    <p>提供短效憑證下載時，D1 暫存公開根憑證和下載碼雜湊，連結十分鐘後失效，逾期紀錄在下次上傳時清理。主機登記另保存學校、教室名稱、代號、憑證雜湊、啟用及停用狀態，留存至維運人員依校方要求移除。請勿以個人姓名命名教室。網路服務商仍可能依各自政策處理連線資訊。</p>
    <p>經核准使用公網 IP 的主機，共用登入服務另保存主機代號與指定的 IPv4，供偵測、啟動及運作期間核對。取消核准時由維運人員移除。核對授權時不會上傳整份網卡清單或指定的 iPad 位址。</p>`,
  ],
  "/terms": [
    "使用條款",
    `<p>此 Google 登入服務目前僅限受邀成人使用。請使用自己的帳號，勿使用學生帳號或向本站上傳教材。從本站首頁驗證帳號不會登入學校看板。</p><p>您可以隨時停止。服務可能因調整或額度限制而暫停。請勿轉傳校內連線網址。使用共用裝置後，請離開 Google 帳號。</p>`,
  ],
};
export const notice = `<aside>此頁僅驗證 Google 帳號，限受邀成人使用。驗證不會開啟班級看板或授權 Google Drive。</aside>`;
