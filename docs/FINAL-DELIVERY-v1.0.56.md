# MyPad 免啟用碼版 v1.0.56 · 文件修訂 1

## 斷線後如何恢復看板

網卡或憑證異常造成停板時，啟動程式會亮紅燈並顯示「已停止，請重新偵測網路」。舊的等待秒數、班級代碼和邀請 QR 會清除。較晚收到的啟動或開啟瀏覽器回覆不會把畫面改回運作中。

1. 先恢復網路，按「重新偵測」。若沒有可用網卡，啟動按鈕會維持停用。
2. 確認學生能連到的網卡，按「啟動並開啟我的看板」。計時從 0 秒開始。藍燈表示啟動中，橘燈表示等待 DNS，取消後恢復灰燈。
3. 確認專屬網址與 HTTPS 驗證完成，教師以原帳號登入，學生重掃當次邀請。遇憑證警告請停止登入。原網址、教師權限和教材保留。

## 選好網卡即可啟動，進度與秒數一目了然

選擇學生可以連到的網卡，按「啟動並開啟我的看板」。網卡下方會顯示目前步驟，每秒更新已等待時間。

換步驟會繼續計時。等待 DNS 更新時可按「取消等待」，重新啟動從 0 秒開始。DNS 的等待上限與整次啟動時間分開顯示。

部署方統一管理專屬網址，教師無須勾選。真實 IP 和虛擬 IP 都使用 Let’s Encrypt 公開憑證。原網址、教師帳號、看板、附件和備份保留。遇憑證警告請停止登入。

部署前，管理者須確認訂戶協議與公開 DNS 授權。隨機名稱和所選 IP 會寫入公開 DNS，系統自動申請及續期。

## 換網卡後以教師帳號開啟看板

換網卡後，請等專屬網址就緒，從啟動程式按「開啟我的看板」。教師不用掃學生 QR 碼。

看板依已登入的帳號和每個看板的授權顯示。若登入逾期，請以原本的教師帳號重新登入。學生請掃本次新碼。真實 IP、虛擬 IP 都沿用原專屬網址與 Let’s Encrypt 公開憑證。若連到舊網卡，等 DNS 生效再重開看板。遇到憑證警告請停止登入。

## 啟動進度、DNS 等待及重試

網卡下方會顯示目前步驟與已等待秒數。換卡後先更新指向，等 DNS 生效最多 75 秒，可按「取消等待」再選網卡。取消不會撤銷已送出的 DNS 更新。首次申請憑證另需時間。

若看板已啟動，瀏覽器卻顯示「拒絕連線」，請稍候重新載入或按「開啟我的看板」，不用停板。啟動器會再核對連線。遇憑證警告請停止登入。

## 真實 IP 與虛擬 IP 都能啟用專屬網址

在「教學空間」選擇學生能連到的實體 Wi-Fi 或有線網卡。真實 IP 是公網 IPv4，虛擬 IP 是私有 IPv4。兩者均使用同一專屬網址與 Let’s Encrypt 憑證，不直接用 IP 登入。請保留原 Windows 帳戶、主機識別與教材。

確認網卡後按「啟動並開啟我的看板」。公網位址可能從校外連到。請限制防火牆範圍，僅向班級分享當次邀請。系統會核對公網連線來源，若因代理、位址轉換或路由無法核對，請改選學生可連到的私有 IP。切換網卡後請等候 DNS 生效，再掃新碼。

- [Windows x64 安裝程式](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.56/MyPad-School-Login-Setup-1.0.56-x64.exe) · [SHA-256 清單](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.56/SHA256.txt)
- [教師完整離線部署包](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.56/MyPad-School-Login-1.0.56-docs-r1.zip) · [獨立校驗檔](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.56/MyPad-School-Login-1.0.56-docs-r1.sha256.txt)
- [研習首頁](https://coollinyoung.github.io/cloudlogin-mypad/START-HERE.html) · [霧藍簡報](https://coollinyoung.github.io/cloudlogin-mypad/MyPad-Workshop.html#6) · [墨綠簡報](https://coollinyoung.github.io/cloudlogin-mypad/MyPad-Workshop-forest.html#6) · [雙配色 HTML ZIP](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.56/MyPad-School-Login-Workshop-v1.0.56-docs-r1.zip) · [簡報校驗檔](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.56/MyPad-School-Login-Workshop-v1.0.56-docs-r1.zip.sha256)
- [Google Drive 授權、雙份備份與還原說明](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/GOOGLE-DRIVE.md) · [主機操作](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/WINDOWS-PILOT.md) · [驗收紀錄](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/ACCEPTANCE.md)

## 一律使用 Let’s Encrypt 公開憑證

在教學空間選擇有線網路或 Wi-Fi 的私有或公網 IPv4，按啟動按鈕，在網卡下方查看進度及已等待秒數。

隨機子網域和所選 IP 會寫入公開 DNS，教材留在教師主機。驗證通過再登入並分享本次 QR 碼，無須安裝根憑證。

憑證自動續期。無有效憑證時暫停連線，請檢查網路、DNS 和系統時間後重試。原有專屬網址和教材保留，舊 IP 書籤請改掃新碼。

## 校內 iPad 免裝憑證

1. 在「MyPad登入」的「教學空間」選家中或學校的實體網卡，使用學生能連到的私有或公網 IPv4。啟動時須連網，校內須允許 DNS 解析至所選位址、跨網段路由及 TCP 8943。
2. 確認網卡後按「啟動並開啟我的看板」。隨機子網域與所選 IP 會寫入 dynv6 公開 DNS，憑證名稱也會公開。教材仍留在教師電腦。
3. 只使用 Let’s Encrypt 專屬網址，無須安裝根憑證。驗證通過後，教師先以 Google 或新北市教育帳號登入，再請學生掃當次 QR 碼。
4. 換網卡請停止看板並重新選擇。舊 IP 書籤請改掃新碼。系統自動續期，無有效憑證時暫停連線，請檢查時間和 DNS 後再試，請勿略過警告。

**登入後沒有看板時**　兩種登入各有獨立身分。個人 Google 帳號不會自動取得教師權限。請主機管理者在「登入身分」核對授課教師，勾選可協同管理的看板並套用，再到「我的看板」按「重新整理」。不得把所有新登入者自動升為教師。

[查看專屬網址、續期與連線排除說明](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/LAN-HTTPS.md)

## 安裝與驗收

Windows 免啟用碼版 210 項自動測試通過，0 失敗、0 略過。另以五種 iPhone WebKit 設定模擬 25 次。從安裝檔解出並核對 80 個檔案與 app.asar。隔離教室保留原教師和三面測試看板。模擬斷線停板時顯示紅燈，清除舊秒數及邀請，重新偵測後可手動啟動。未操作正式教室或改寫 DNS。真人登入、校內受管 iPad、實體斷網換卡、正式簽發續期、Drive 授權與備份還原、實機更新另列補測。

請在 Windows 啟動程式「軟體更新」檢查更新。下課後先匯出完整備份，按「安裝更新」並確認，自動停止看板。沿用原 Windows 帳戶安裝。保留主機識別、原專屬網址及資料。Windows 安裝程式未簽署，請核對 SHA-256。

安裝檔 SHA-256　1ccd4675fc0cc328ee62afff121ca726215ee1ed810f10fabd8754c5311f7031
