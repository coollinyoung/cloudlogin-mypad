# MyPad 免啟用碼版 v1.0.54 · 文件修訂 1

## 換網卡後以教師帳號開啟看板

換網卡後，請等專屬網址就緒，從啟動程式按「開啟我的看板」。教師不用掃學生 QR 碼。

看板依已登入的帳號和每個看板的授權顯示。若登入逾期，請以原本的教師帳號重新登入。學生請掃本次新碼。真實 IP、虛擬 IP 都沿用原專屬網址與 Let’s Encrypt 公開憑證。若連到舊網卡，等 DNS 生效再重開看板。遇到憑證警告請停止登入。

## 啟動進度、DNS 等待及重試

啟動器會依序顯示網卡、主機登記、專屬網址、憑證及 HTTPS 檢查進度。換卡後先更新指向，等 DNS 生效最多 75 秒，可按「取消等待」再選網卡。取消不會撤銷已送出的 DNS 更新。首次申請憑證另需時間。

若看板已啟動，瀏覽器卻顯示「拒絕連線」，請稍候重新載入或按「開啟我的看板」，不用停板。啟動器會再核對連線。遇憑證警告請停止登入。

## 真實 IP 與虛擬 IP 都能啟用專屬網址

在「教學空間」選擇學生能連到的實體 Wi-Fi 或有線網卡。真實 IP 是公網 IPv4，虛擬 IP 是私有 IPv4。兩者均使用同一專屬網址與 Let’s Encrypt 憑證，不直接用 IP 登入。請保留原 Windows 帳戶、主機識別與教材。

核對所選 IP、公開 DNS 說明及訂戶協議後按「啟動並開啟我的看板」。公網位址可能從校外連到，每次啟動都須確認。請限制防火牆範圍，僅向班級分享當次邀請。系統會核對公網連線來源，若因代理、位址轉換或路由無法核對，請改選學生可連到的私有 IP。切換網卡後請等候 DNS 生效，再掃新碼。

- [Windows x64 安裝程式](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.54/MyPad-School-Login-Setup-1.0.54-x64.exe) · [SHA-256 清單](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.54/SHA256.txt)
- [教師完整離線部署包](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.54/MyPad-School-Login-1.0.54-docs-r1.zip) · [獨立校驗檔](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.54/MyPad-School-Login-1.0.54-docs-r1.sha256.txt)
- [研習首頁](https://coollinyoung.github.io/cloudlogin-mypad/START-HERE.html) · [霧藍簡報](https://coollinyoung.github.io/cloudlogin-mypad/MyPad-Workshop.html#6) · [墨綠簡報](https://coollinyoung.github.io/cloudlogin-mypad/MyPad-Workshop-forest.html#6) · [雙配色 HTML ZIP](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.54/MyPad-School-Login-Workshop-v1.0.54-docs-r1.zip) · [簡報校驗檔](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.54/MyPad-School-Login-Workshop-v1.0.54-docs-r1.zip.sha256)
- [Google Drive 授權、雙份備份與還原說明](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/GOOGLE-DRIVE.md) · [主機操作](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/WINDOWS-PILOT.md) · [驗收紀錄](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/ACCEPTANCE.md)

## 一律使用 Let’s Encrypt 公開憑證

在教學空間選擇有線網路或 Wi-Fi 的私有或公網 IPv4，首次使用請閱讀訂戶協議並同意啟用專屬網址。

隨機子網域和所選 IP 會寫入公開 DNS，教材留在教師主機。驗證通過再登入並分享本次 QR 碼，無須安裝根憑證。

憑證自動續期。無有效憑證時暫停連線，請檢查網路、DNS 和系統時間後重試。原有專屬網址和教材保留，舊 IP 書籤請改掃新碼。

## 校內 iPad 免裝憑證

1. 在「MyPad登入」的「教學空間」選家中或學校的實體網卡，使用學生能連到的私有或公網 IPv4。啟動時須連網，校內須允許 DNS 解析至所選位址、跨網段路由及 TCP 8943。
2. 首次啟用請閱讀訂戶協議。確認同意後，按「啟動並開啟我的看板」。隨機子網域與所選 IP 會寫入 dynv6 公開 DNS，憑證名稱也會公開。教材仍留在教師電腦。
3. 只使用 Let’s Encrypt 專屬網址，無須安裝根憑證。驗證通過後，教師先以 Google 或新北市教育帳號登入，再請學生掃當次 QR 碼。
4. 換網卡請停止看板並重新選擇。舊 IP 書籤請改掃新碼。系統自動續期，無有效憑證時暫停連線，請檢查時間和 DNS 後再試，請勿略過警告。

**登入後沒有看板時**　兩種登入各有獨立身分。個人 Google 帳號不會自動取得教師權限。請主機管理者在「登入身分」核對授課教師，勾選可協同管理的看板並套用，再到「我的看板」按「重新整理」。不得把所有新登入者自動升為教師。

[查看專屬網址、續期與連線排除說明](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/LAN-HTTPS.md)

## 安裝與驗收

免啟用碼版 207 項自動測試通過。解開安裝程式核對 79 個檔案及 app.asar。五種 iPhone WebKit 設定共 25 次模擬通過。隔離教室保留原教師與三面看板，實體網卡顯示公網及私有 IPv4。模擬 Google 與新北教師換卡後開啟原看板，驗證舊邀請失效、權限撤銷與遠端限制。正式 DNS 未改寫。真人教師登入與校內受管 iPad 雙登入依本次安排另列補測。

請在 Windows 啟動程式「軟體更新」檢查更新。下課後先匯出完整備份，按「安裝更新」並確認，自動停止看板。沿用原 Windows 帳戶安裝。保留主機識別、原專屬網址及資料。安裝程式未加 Windows 程式碼簽章，請核對 SHA-256。

安裝檔 SHA-256　a7b23b0c6fda677d6dae1084804300b8921a468fa5b9ca7f9b54dc31ce239634
