# MyPad 免啟用碼版 v1.0.51 · 文件修訂 1

## 修正升級後無法登入

已登記的舊教室可沿用原主機識別及帳號，無須重新註冊。請在「教學空間」選擇學生能連到的實體內網，核對專屬網址與公開 DNS 說明。首次啟用請閱讀並同意訂戶協議，再按「啟動並開啟我的看板」。

啟動時會核對原登記，專屬網址通過憑證驗證後即可登入。若原登記已停用，請先確認登記狀態，勿刪除原教室或重設資料。

- [Windows x64 安裝程式](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.51/MyPad-School-Login-Setup-1.0.51-x64.exe) · [SHA-256 清單](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.51/SHA256.txt)
- [教師完整離線部署包](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.51/MyPad-School-Login-1.0.51-docs-r1.zip) · [獨立校驗檔](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.51/MyPad-School-Login-1.0.51-docs-r1.sha256.txt)
- [研習首頁](https://coollinyoung.github.io/cloudlogin-mypad/START-HERE.html) · [霧藍簡報](https://coollinyoung.github.io/cloudlogin-mypad/MyPad-Workshop.html#6) · [墨綠簡報](https://coollinyoung.github.io/cloudlogin-mypad/MyPad-Workshop-forest.html#6) · [雙配色 HTML ZIP](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.51/MyPad-School-Login-Workshop-v1.0.51-docs-r1.zip) · [簡報校驗檔](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.51/MyPad-School-Login-Workshop-v1.0.51-docs-r1.zip.sha256)
- [Google Drive 授權、雙份備份與還原說明](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/GOOGLE-DRIVE.md) · [主機操作](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/WINDOWS-PILOT.md) · [驗收紀錄](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/ACCEPTANCE.md)

## 一律使用 Let’s Encrypt 公開憑證

在教學空間選擇有線網路或 Wi-Fi 的內網 IPv4，首次使用請閱讀訂戶協議並同意啟用專屬網址。

隨機子網域和內網 IP 會寫入公開 DNS，教材留在教師主機。驗證通過再登入並分享本次 QR 碼，無須安裝根憑證。

憑證自動續期。無有效憑證時暫停連線，請檢查網路、DNS 和系統時間後重試。原有專屬網址和教材保留，舊 IP 書籤請改掃新碼。

## 校內 iPad 免裝憑證

1. 在「MyPad登入」的「教學空間」選家中或學校的實體網卡，使用學生能連到的內網 IPv4。啟動時須連網，校內須允許 DNS 解析至內網、跨網段路由及 TCP 8943。
2. 首次啟用請閱讀訂戶協議。確認同意後，按「啟動並開啟我的看板」。隨機子網域與所選內網 IP 會寫入 dynv6 公開 DNS，憑證名稱也會公開。教材仍留在教師電腦。
3. 只使用 Let’s Encrypt 專屬網址，無須安裝根憑證。驗證通過後，教師先以 Google 或新北市教育帳號登入，再請學生掃當次 QR 碼。
4. 換網卡請停止看板並重新選擇。舊 IP 書籤請改掃新碼。系統自動續期，無有效憑證時暫停連線，請檢查時間和 DNS 後再試，請勿略過警告。

**登入後沒有看板時**　兩種登入各有獨立身分。個人 Google 帳號不會自動取得教師權限。請主機管理者在「登入身分」核對授課教師，勾選可協同管理的看板並套用，再到「我的看板」按「重新整理」。不得把所有新登入者自動升為教師。

[查看專屬網址、續期與連線排除說明](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/LAN-HTTPS.md)

## 安裝與驗收

免啟用碼版 190 項自動測試通過。從 Windows 安裝程式解開後核對 80 個檔案。五種 iPhone WebKit 設定共 25 次模擬通過。隔離舊教室的原登記、三面看板、同意勾選與啟動按鈕通過，模擬 Google 回呼對應原使用者，停權後拒絕登入。真人教師 Google 與新北市教育帳號、校內受管 iPad 排定 2026-12-26 補測。未使用真實學生或正式教室。

請在 Windows 啟動程式「軟體更新」檢查更新。下課後先匯出完整備份，按「安裝更新」並確認，自動停止看板。沿用原 Windows 帳戶安裝。保留主機識別、原專屬網址及資料。安裝程式未加 Windows 程式碼簽章，請核對 SHA-256。

安裝檔 SHA-256　55148117f34d0d9e990f540c0033cbbacb63a3a35ebda0dd5b8a56283686817e
