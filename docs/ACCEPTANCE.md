# MyPad v1.0.6｜操作說明與驗收

2026 年 12 月 16 日　·　Windows x64　·　[正式發布與公開驗收](https://github.com/coollinyoung/cloudlogin-mypad/releases/tag/v1.0.6)　·　

## 在家備課或在校開課

開啟桌面的 MyPad，視窗顯示「MyPad登入」。在「教學空間」選取私人 IPv4 網卡，按「啟動並開啟我的看板」。新主機會自行建立身分，免啟用碼，無須申請 Google OAuth。教師核對 HTTPS 憑證後在主機先用 Google 或新北市教育帳號登入，取得預設看板後再分享給學員。

[Windows 和 iPad 操作](WINDOWS-PILOT.md) · [學校部署與公網限制](SCHOOL-ROLLOUT.md) · [30 分鐘研習](WORKSHOP.md) · [維運](PILOT.md)

- 新教室只在教師主機完成首次登入時授予首位教師。保留「登入身分」中的協同教師、指定看板及學生時段設定。
- 新主機按需提供同網段、有效 10 分鐘的公開憑證下載。平板安裝前核對完整指紋。看板仍使用 HTTPS，公網 IP 仍須原有核准。
- Google 使用原共用站 https://mypad-login-lab.pages.dev/ ，只取基本身分。原看板分頁需保留。新北沿用 OpenID。無法由共用站首頁直接進入教室。
- 更新前先停課並完整備份。以原 Windows 帳戶更新，沿用 %LOCALAPPDATA%\MyPadLoginPilot、host.bin、boards、主機識別碼、有效憑證、課程、作品、附件及班級代碼。原網址和回呼設定不變。IP 變更、限時 QR 到期時依原流程重新產生。
- 只更新 cloudlogin-mypad。其他版本不動。學生真人跨裝置測試仍略過，ilovecoollin 測試維持停止。

## 下載與核對

[Windows 安裝程式](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.6/MyPad-School-Login-Setup-1.0.6-x64.exe) · [完整離線部署包](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.6/MyPad-School-Login-1.0.6.zip) · [HTML](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.6/MyPad-Workshop.html) · [PowerPoint](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.6/MyPad-Workshop-1.0.6.pptx) · [獨立 SHA-256 校驗檔](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.6/SHA256.txt)

安裝檔未簽章。核對來源與獨立 SHA-256 校驗檔後再使用。完整部署包有 23 個檔案，含 22 個內容檔與一份內部校驗清單，請解壓至同一資料夾，開啟 START-HERE.html。整包 SHA-256 只放在外部校驗檔及 GitHub 文件副本。

~~~text
A837A98957F35C841DBEA7C2DBEAE90C7CA0E30AB5E6616B48D414ADFAC01519  MyPad-School-Login-Setup-1.0.6-x64.exe
581EB15CB01D6E0EF8AE5812166C9E5A5790329E5226EB9CF70A95FBAFE3EC0B  MyPad-Workshop.html
ACC1E1ED065F90B9EEEF98064779697EFC65F12DF3E8313B0FA1ABE8CD66608B  MyPad-Workshop-1.0.6.pptx
~~~

## 本版發布前驗收

共 76 項自動測試通過。共用登入 16 項、看板 15 項、Windows 及教材 45 項。包含空白主機免碼啟動與重開、首位教師、同來源 40 個模擬學員、雙登入、憑證撤銷及更新器。
從正式安裝檔解出 MyPad.exe、app.asar 和內建 HTML，逐一核對建置檔。新舊教室兩種封裝自測通過。HTML 在 Chromium、WebKit 各 8 組尺寸檢查 50 頁，列印 50 頁。PowerPoint 共 11 頁。
原共用站首頁、建立登入請求、Google 確認頁與取消均回應 HTTP 200。使用合成身分，未重做真人 Google、新北或 iPad 測試。
驗收機沒有合格私人實體網卡，空白設定的網卡診斷只看到被擋的未核准公網 IP。家用內網由隔離測試驗證，未在使用者家中實機登入。

## 公開下載與線上更新

[查看本版 Release 的公開回讀及線上更新實測紀錄](https://github.com/coollinyoung/cloudlogin-mypad/releases/tag/v1.0.6)。公開後的結果記在這個固定網址，與整包校驗碼一樣獨立保存。更新器使用 GitHub 最新正式版、既有檔名及 SHA-256。請分別核對五個附件、ZIP 內部清單，以及舊版交付安裝器和新版讀取原隔離資料的結果。切勿直接覆蓋任課教師的主機做測試。

[歷史交接與驗收（v1.0.5 文件修訂 3 及更早）](https://github.com/coollinyoung/cloudlogin-mypad/blob/4a09ef807455ff2e14257b7650298fb3056ad3ab/docs/ACCEPTANCE.md)
