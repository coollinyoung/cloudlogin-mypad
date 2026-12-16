# MyPad v1.0.7｜操作說明與驗收

2026 年 12 月 16 日　·　Windows x64　·　[正式發布與公開驗收](https://github.com/coollinyoung/cloudlogin-mypad/releases/tag/v1.0.7)　·　

## 在家備課或在校開課

開啟桌面的 MyPad，視窗顯示「MyPad登入」。在「教學空間」選取私人 IPv4 網卡，按「啟動並開啟我的看板」。新主機會自行建立身分，免啟用碼，無須申請 Google OAuth。教師核對 HTTPS 憑證後在主機先用 Google 或新北市教育帳號登入，取得預設看板後再分享給學員。

[Windows 和 iPad 操作](WINDOWS-PILOT.md) · [學校部署與公網限制](SCHOOL-ROLLOUT.md) · [30 分鐘研習](WORKSHOP.md) · [維運](PILOT.md)

- 新教室只在教師主機完成首次登入時授予首位教師。保留「登入身分」中的協同教師、指定看板及學生時段設定。
- 新主機按需提供同網段、有效 10 分鐘的公開憑證下載。平板安裝前核對完整指紋。看板仍使用 HTTPS，公網 IP 仍須原有核准。
- Google 使用原共用站 https://mypad-login-lab.pages.dev/ ，只取基本身分。原看板分頁需保留。新北沿用 OpenID。無法由共用站首頁直接進入教室。
- 更新前先停課並完整備份。以原 Windows 帳戶更新，沿用 %LOCALAPPDATA%\MyPadLoginPilot、host.bin、boards、主機識別碼、有效憑證、課程、作品、附件及班級代碼。原網址和回呼設定不變。IP 變更、限時 QR 到期時依原流程重新產生。
- 只更新 cloudlogin-mypad。其他版本不動。學生真人跨裝置測試仍略過，ilovecoollin 測試維持停止。

## 下載與核對

[Windows 安裝程式](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.7/MyPad-School-Login-Setup-1.0.7-x64.exe) · [完整離線部署包](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.7/MyPad-School-Login-1.0.7.zip) · [HTML](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.7/MyPad-Workshop.html) · [PowerPoint](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.7/MyPad-Workshop-1.0.7.pptx) · [獨立 SHA-256 校驗檔](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.7/SHA256.txt)

安裝檔未簽章。核對來源與獨立 SHA-256 校驗檔後再使用。完整部署包有 23 個檔案，含 22 個內容檔與一份內部校驗清單，請解壓至同一資料夾，開啟 START-HERE.html。整包 SHA-256 只放在外部校驗檔及 GitHub 文件副本。

~~~text
FDFFF913ED166624EFBBB7242B7C91346C27F844D8FD9547AC7AF249F58D76AF  MyPad-School-Login-Setup-1.0.7-x64.exe
7CF32B61804F0C7B17055B5ECEF5EDB904A56A0A90E428E6BC8A27D3EFDBC723  MyPad-Workshop.html
DE2C8313EA05E7E6C1B0D1A1657A198F175B88482A92E958A42906C1DCA90A44  MyPad-Workshop-1.0.7.pptx
~~~

## 以 36 位學生為例

1. 老師開啟「功能表」→「班級與資料」→「學生分組與欄位投稿權限」。學生須登入並加入本看板，總表會在姓名旁顯示組別或「未分組」。教師不列入分組。
2. 輸入 6 組。選「順序分組」時，第 1 到 6 位加入的學生為第一組，第 7 到 12 位為第二組，依此類推。以首次加入本看板為準，重新登入不會改變順序。「亂數分組」會先打亂名單。兩種方式的人數差最多 1 人。
3. 保留「補齊各組專屬欄位」並按「自動分組」。已有分組時請先確認。若只想調整幾人，可勾選學生後手動套用。重新分組保留舊貼文與欄位。
4. 核對各欄的投稿權限。學生可以在自己組和全班共用欄位投稿。別組的「＋」會消失，新增和移動貼文時也不能選擇別組。若原有欄位明確設為全班共用，請依需求改為指定組別。教師仍可跨組投稿。

組數上限為已加入的學生人數，最多 50 組。

看板來源固定在 v1.0.44。維護分組時請同步核對 tools/board-groups.patch、tools/prepare-board.mjs 和 pilot-test/auto-groups.test.mjs。

## 本版發布前驗收

共 81 項自動測試通過。共用登入 16 項、看板 20 項、Windows 及教材 45 項。涵蓋免碼啟動、第一位教師、雙登入、分組、投稿權限及更新器。

50 頁 HTML 在 Chromium 和 WebKit 各檢查 8 種尺寸，列印共 50 頁。PowerPoint 共 12 頁，第 10 頁示範分組。學生真人跨裝置測試略過，本次未重做真人帳號登入。海山版等待校方補齊權限。

## 公開下載與線上更新

[查看本版 Release 的公開回讀及線上更新實測紀錄](https://github.com/coollinyoung/cloudlogin-mypad/releases/tag/v1.0.7)。公開後的結果記在這個固定網址，與整包校驗碼一樣獨立保存。更新器使用 GitHub 最新正式版、既有檔名及 SHA-256。請分別核對五個附件、ZIP 內部清單，以及舊版交付安裝器和新版讀取原隔離資料的結果。切勿直接覆蓋任課教師的主機做測試。

[歷史交接與驗收（v1.0.5 文件修訂 3 及更早）](https://github.com/coollinyoung/cloudlogin-mypad/blob/4a09ef807455ff2e14257b7650298fb3056ad3ab/docs/ACCEPTANCE.md)
