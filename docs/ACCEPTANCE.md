# 免啟用碼版 v1.0.9 · 文件修訂 3｜操作說明與驗收

## MyPad 免啟用碼版 v1.0.9 教師研習 · 文件修訂 3

[研習首頁](https://coollinyoung.github.io/cloudlogin-mypad/START-HERE.html) · [播放霧藍版](https://coollinyoung.github.io/cloudlogin-mypad/MyPad-Workshop.html) · [播放墨綠版](https://coollinyoung.github.io/cloudlogin-mypad/MyPad-Workshop-forest.html) · [程式下載區](https://coollinyoung.github.io/cloudlogin-mypad/START-HERE.html#download) · [Windows 安裝程式](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.9/MyPad-School-Login-Setup-1.0.9-x64.exe)

兩色各 53 頁。封面可直接下載本版的 Windows x64 安裝程式。按「開始研習」進入目錄，按「安裝教學」跳到第 4 頁。老師先用 Google 或新北市教育帳號登入，再邀請學員掃碼，一起完成第一面共學牆。

| 教材 | 下載 | 校驗 |
|---|---|---|
| 單檔 HTML | [霧藍版](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.9/MyPad-Workshop-blue-docs-r3.html) · [墨綠版](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.9/MyPad-Workshop-forest-docs-r3.html) | [發布驗收](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/releases/v1.0.9-docs-r3-publication.json) |
| 雙配色簡報 | [簡報 ZIP](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.9/MyPad-School-Login-Workshop-v1.0.9-docs-r3.zip) | [SHA-256](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.9/MyPad-School-Login-Workshop-v1.0.9-docs-r3.zip.sha256) |
| 完整離線部署包 | [離線 ZIP](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.9/MyPad-School-Login-1.0.9-docs-r3.zip) | [SHA-256](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.9/MyPad-School-Login-1.0.9-docs-r3.sha256.txt) |


**投影與分享**　點封面 QR 碼放大，掃描後開啟研習首頁。按「程式下載碼」或簡報工具列的「下載」，可複製安裝檔連結，或放大下載區的 QR 碼並另存 PNG。按 Esc 返回。學生用瀏覽器加入課程，只有教師電腦需要安裝程式。上課用的班級 QR 碼由教師主機另行產生。

**離線使用**　下載任一 HTML 即可播放，圖片與 QR 碼都隨檔保存。教師部署與完整離線包共用一個 ZIP，保留原版安裝程式及 15 頁 PowerPoint。完整解壓後開啟 START-HERE.html。對外下載與帳號登入需要網路。

本次為教材更新。正式程式、舊附件、原有網址與資料皆保留。[公開下載與 QR 碼驗收](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/releases/v1.0.9-docs-r3-publication.json) 獨立保存於離線包之外。

### 維護與回歸測試

教材來源在 tools/workshop/。編輯 lesson.html 後執行 node tools/workshop/render.mjs。不要只修改產生的 HTML。

測試兩種配色、單檔離線開啟、窄螢幕按鈕、圖片、複製、下載及 QR 解碼。只更新本版本的教材，不改動登入服務、程式簽章與資料。驗收時依本次獨立紀錄為準，舊驗收數字僅供比對。

## 歷次驗收與版本紀錄

## 四版本最終交付清單與 75 項公開回讀

2026 年 12 月 17 日同步手冊、交付清單與離線文件。免啟用碼版為文件修訂 2，雲端版、本機版及板橋國小版為文件修訂 3。沿用正式程式、網址、資料及安裝檔，舊附件繼續保留。

[分享首頁](https://coollinyoung.github.io/cloudlogin-mypad/delivery/) · [PDF 列印版](https://coollinyoung.github.io/cloudlogin-mypad/delivery/MyPad-20261216.pdf) · [HTML 網頁版](https://coollinyoung.github.io/cloudlogin-mypad/delivery/MyPad-20261216.html) · [TXT 網址清單](https://coollinyoung.github.io/cloudlogin-mypad/delivery/MyPad-20261216.txt) · [ZIP 三檔合集](https://coollinyoung.github.io/cloudlogin-mypad/delivery/MyPad-20261216.zip)

[四版本交付清單](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/FINAL-DELIVERY-ALL.md) · [逐項回讀紀錄](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/releases/2026-12-16-delivery-75.json) · [本次文件核對](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/releases/v1.0.9-docs-r2-handoff.json) · [前次文件核對](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/releases/v1.0.9-docs-r1-handoff.json)

四版交付清單同步後，75 項公開回讀全部相符，差異 0 項。免啟用碼版 12 項、雲端版 23 項、本機版 20 項、板橋國小版 20 項。按來源分為 GitHub main 檔案 47 項、GitHub Pages 21 項、學生操作說明 4 項、舊版 HTML 入口 3 項。四版共 16 份清單檔案與當時原檔一致。Chrome 與 WebKit 檢查 13 個 HTML 頁面，新增按鈕未見重疊。

這 75 項屬於前次清單同步，與程式發布及本次文件核對分開計算。清單 ZIP 只收錄 PDF、HTML 與 TXT。安裝程式及完整離線部署包請依版本下載並使用同修訂的獨立 SHA-256 校驗檔。

## 免啟用碼版文件修訂 2｜四版交接同步

[完整離線包](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.9/MyPad-School-Login-1.0.9-docs-r2.zip) · [獨立 SHA-256](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.9/MyPad-School-Login-1.0.9-docs-r2.sha256.txt)

[驗收紀錄](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/ACCEPTANCE.md) · [分組、移除與還原操作](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/TEST-STUDENTS.md) · [原正式發布驗收](https://github.com/coollinyoung/cloudlogin-mypad/releases/tag/v1.0.9) · [文件同步核對](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/releases/v1.0.9-docs-r2-handoff.json)

按「測試學生」→「測試學生分組」，或開啟「功能表」→「班級與資料」→「學生分組與欄位投稿權限」，選擇正式學生或測試學生。12 位測試學生使用獨立名單，可手動、順序或亂數分組。用「選擇測試學生」依分組名單試用，按「返回授課教師」結束。練習僅留於目前分頁，與正式名冊及作品隔離。

在學生總表按姓名旁的「移除」，核對身分與影響範圍後按「確認移除」。正式學生退出本看板及組別，不能以原班級代碼重加，帳號、作品與其他看板保留。測試學生只從本分頁練習名單移除，無法切換且不參與自動分組。展開「已移除的學生」或「已移除的測試學生」，按「還原」並確認，還原後為未分組，請重新指定組別。

### 原正式發布與文件修訂分開核對

89 項自動測試通過，46 項公開回讀相符，5 個 Release 附件下載、大小及 SHA-256 核對通過。共用登入 16 項、看板 30 項、Windows 43 項。main 及 v1.0.9 各回讀 23 份。原部署包 25 個檔案，內部 24 項及外部 4 項校驗相符。v1.0.8 至 v1.0.9 通過檢查、下載、校驗、快取、取消、安裝程式交付及最新版辨識。空白主機及兩面示範看板均使用隔離資料，主機身分、SQLite 和附件保留。

免啟用碼版 v1.0.9　自動測試 89 項，公開回讀 46 項，Release 附件 5 個。
雲端版 v0.2.99（工具 0.1.31）　自動測試 919 項，公開回讀 52 項，Release 附件 19 個。
本機版 v1.0.47　自動測試 275 項，公開回讀 46 項，Release 附件 7 個。
板橋國小版 v1.0.29　自動測試 279 項，公開回讀 46 項，Release 附件 7 個。

四版原正式發布合計 1,562 項自動測試通過，190 項公開回讀相符，38 個 Release 附件下載及 SHA-256 校驗通過。
這些數字屬於 2026 年 12 月 16 日原正式發布。文件修訂追加的附件與回讀另計，不重複累加。Windows 升級測試使用隔離資料，未在教師現場電腦執行覆蓋安裝。安裝檔未作 Authenticode 簽章，請核對來源及 SHA-256，保留原有更新驗證機制。

保留原網址與資料。海山版等待校方補齊權限，學生真人跨裝置測試維持略過，ilovecoollin 測試維持停止。

本次僅更新交接文件及相關封裝，保留原標籤、下載網址、安裝檔及更新機制。新 ZIP 請使用同修訂號的獨立校驗檔，追加核對見包外紀錄。

## 四版交接入口

### 雲端版 v0.2.99（工具 0.1.31） · 文件修訂 3

[完整離線包](https://github.com/coollinyoung/mypad/releases/download/v0.2.99/MyPad-Workshop-v0.2.99-docs-r3.zip) · [獨立 SHA-256](https://github.com/coollinyoung/mypad/releases/download/v0.2.99/MyPad-Workshop-v0.2.99-docs-r3.zip.sha256)

[分組、移除與還原操作](https://github.com/coollinyoung/mypad/blob/main/docs/TEST-STUDENTS.md) · [原正式發布驗收](https://github.com/coollinyoung/mypad/blob/main/docs/releases/v0.2.99-docs-r1-publication.json) · [文件同步核對](https://github.com/coollinyoung/mypad/blob/main/docs/releases/v0.2.99-docs-r3-handoff.json)

### 本機版 v1.0.47 · 文件修訂 3

[完整離線包](https://github.com/coollinyoung/mypad-standalone/releases/download/v1.0.47/MyPad-Standalone-Guide-1.0.47.docs.3.zip) · [獨立 SHA-256](https://github.com/coollinyoung/mypad-standalone/releases/download/v1.0.47/MyPad-Standalone-Guide-1.0.47.docs.3.sha256.txt) · [教師部署包](https://github.com/coollinyoung/mypad-standalone/releases/download/v1.0.47/MyPad-NTPC-IT-Deployment-1.0.47.docs.3.zip) · [部署包 SHA-256](https://github.com/coollinyoung/mypad-standalone/releases/download/v1.0.47/MyPad-NTPC-IT-Deployment-1.0.47.docs.3.sha256.txt)

[分組、移除與還原操作](https://github.com/coollinyoung/mypad-standalone/blob/main/docs/TEST-STUDENTS.md) · [原正式發布驗收](https://github.com/coollinyoung/mypad-standalone/blob/main/docs/releases/v1.0.47-publication.json) · [文件同步核對](https://github.com/coollinyoung/mypad-standalone/blob/main/docs/releases/v1.0.47-docs-r3-handoff.json)

### 板橋國小版 v1.0.29 · 文件修訂 3

[完整離線包](https://github.com/coollinyoung/pcps-mypad-standalone/releases/download/v1.0.29/MyPad-PCPS-Guide-1.0.29.docs.3.zip) · [獨立 SHA-256](https://github.com/coollinyoung/pcps-mypad-standalone/releases/download/v1.0.29/MyPad-PCPS-Guide-1.0.29.docs.3.sha256.txt) · [教師部署包](https://github.com/coollinyoung/pcps-mypad-standalone/releases/download/v1.0.29/MyPad-PCPS-IT-Deployment-1.0.29.docs.3.zip) · [部署包 SHA-256](https://github.com/coollinyoung/pcps-mypad-standalone/releases/download/v1.0.29/MyPad-PCPS-IT-Deployment-1.0.29.docs.3.sha256.txt)

[分組、移除與還原操作](https://github.com/coollinyoung/pcps-mypad-standalone/blob/main/docs/TEST-STUDENTS.md) · [原正式發布驗收](https://github.com/coollinyoung/pcps-mypad-standalone/blob/main/docs/releases/v1.0.29-publication.json) · [文件同步核對](https://github.com/coollinyoung/pcps-mypad-standalone/blob/main/docs/releases/v1.0.29-docs-r3-handoff.json)

## 本版操作與維護

按「測試學生」再選「測試學生分組」，獨立的 12 位測試學生可手動、依序或亂數分組。按「選擇測試學生」試用，再按「返回授課教師」。練習只留在目前分頁。教師可從「班級與資料」的學生總表按「移除」並確認，取消該生在此看板的資格與分組，保留帳號、作品及其他看板。在「已移除的學生」按「還原」後請重新分組。 [操作說明](TEST-STUDENTS.md)

2026 年 12 月 16 日　·　Windows x64　·　[正式發布與公開驗收](https://github.com/coollinyoung/cloudlogin-mypad/releases/tag/v1.0.9)　·　

## 在家備課或在校開課

開啟桌面的 MyPad，視窗顯示「MyPad登入」。在「教學空間」選取私人 IPv4 網卡，按「啟動並開啟我的看板」。新主機會自行建立身分，免啟用碼，無須申請 Google OAuth。教師核對 HTTPS 憑證後在主機先用 Google 或新北市教育帳號登入，取得預設看板後再分享給學員。

[Windows 和 iPad 操作](WINDOWS-PILOT.md) · [學校部署與公網限制](SCHOOL-ROLLOUT.md) · [30 分鐘研習](WORKSHOP.md) · [維運](PILOT.md)

- 新教室只在教師主機完成首次登入時授予首位教師。保留「登入身分」中的協同教師、指定看板及學生時段設定。
- 新主機按需提供同網段、有效 10 分鐘的公開憑證下載。平板安裝前核對完整指紋。看板仍使用 HTTPS，公網 IP 仍須原有核准。
- Google 使用原共用站 https://mypad-login-lab.pages.dev/ ，只取基本身分。原看板分頁需保留。新北沿用 OpenID。無法由共用站首頁直接進入教室。
- 更新前先停課並完整備份。以原 Windows 帳戶更新，沿用 %LOCALAPPDATA%\MyPadLoginPilot、host.bin、boards、主機識別碼、有效憑證、課程、作品、附件及班級代碼。原網址和回呼設定不變。IP 變更、限時 QR 到期時依原流程重新產生。
- 只更新 cloudlogin-mypad。其他版本不動。學生真人跨裝置測試仍略過，ilovecoollin 測試維持停止。

## 下載與核對

[Windows 安裝程式](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.9/MyPad-School-Login-Setup-1.0.9-x64.exe) · [完整離線部署包](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.9/MyPad-School-Login-1.0.9-docs-r2.zip) · [HTML](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.9/MyPad-Workshop.html) · [PowerPoint](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.9/MyPad-Workshop-1.0.9.pptx) · [獨立 SHA-256 校驗檔](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.9/MyPad-School-Login-1.0.9-docs-r2.sha256.txt)

安裝檔未簽章。核對來源與獨立 SHA-256 校驗檔後再使用。首次發布的完整部署包含 24 個內容檔與一份內部校驗清單。文件修訂 2 增收四版清單和驗收明細，請依新版 SHA256.txt 逐項核對，請解壓至同一資料夾，開啟 START-HERE.html。整包 SHA-256 只放在外部校驗檔及 GitHub 文件副本。

~~~text
401978E392273E795036A08BD033746C61822F8EC81D06763BFB0D4FE043C5E8  MyPad-School-Login-Setup-1.0.9-x64.exe
ADE81DC4B0248FC61395E3C4C22B6040691646EC902272F40A32937FBEFABC2B  MyPad-Workshop.html
2087983A904FBB90A16E0215ABED3352489FB1278051977D7050CA10F887A1F7  MyPad-Workshop-1.0.9.pptx
~~~

## 以 36 位學生為例

1. 老師開啟「功能表」→「班級與資料」→「學生分組與欄位投稿權限」。學生須登入並加入本看板，總表會在姓名旁顯示組別或「未分組」。教師不列入分組。
2. 輸入 6 組。選「順序分組」時，第 1 到 6 位加入的學生為第一組，第 7 到 12 位為第二組，依此類推。以首次加入本看板為準，重新登入不會改變順序。「亂數分組」會先打亂名單。兩種方式的人數差最多 1 人。
3. 保留「補齊各組專屬欄位」並按「自動分組」。已有分組時請先確認。若只想調整幾人，可勾選學生後手動套用。重新分組保留舊貼文與欄位。
4. 核對各欄的投稿權限。學生可以在自己組和全班共用欄位投稿。別組的「＋」會消失，新增和移動貼文時也不能選擇別組。若原有欄位明確設為全班共用，請依需求改為指定組別。教師仍可跨組投稿。

組數上限為已加入的學生人數，最多 50 組。

看板來源固定在 v1.0.44。維護分組時請同步核對 tools/board-groups.patch、tools/prepare-board.mjs 和 pilot-test/auto-groups.test.mjs。

## 本版發布前驗收

共用登入、看板與桌面版分別執行 npm test、npm run test:board 與 npm run test:windows。分別通過 16、30、43 項。公開下載與線上更新結果見本次 Release 追加驗收。

新版 HTML 共 53 頁，PowerPoint 共 15 頁，含測試學生分組及移除、還原實作。學生真人跨裝置測試略過，未重做真人登入。海山版等待校方補齊權限。

## 公開下載與線上更新

[查看本版 Release 的公開回讀及線上更新實測紀錄](https://github.com/coollinyoung/cloudlogin-mypad/releases/tag/v1.0.9)。公開後的結果記在這個固定網址，與整包校驗碼一樣獨立保存。更新器使用 GitHub 最新正式版、既有檔名及 SHA-256。請分別核對原有五個附件及各次文件修訂的 ZIP 和校驗檔、ZIP 內部清單，以及舊版交付安裝器和新版讀取原隔離資料的結果。切勿直接覆蓋任課教師的主機做測試。

[歷史交接與驗收（v1.0.5 文件修訂 3 及更早）](https://github.com/coollinyoung/cloudlogin-mypad/blob/4a09ef807455ff2e14257b7650298fb3056ad3ab/docs/ACCEPTANCE.md)
