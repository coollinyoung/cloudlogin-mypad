# MyPad Windows 免啟用碼版 v1.0.58 · 文件修訂 1

## 教師換網卡後自動恢復連線

看板運作中改選網卡後，MyPad 會重新驗證並恢復連線。原卡離線時，只自動切換到本次執行中唯一已驗證且硬體相符的替代網卡。無法判定時，請按「重新偵測」再選卡。

沿用原專屬網址及資料。切換會更新公開 DNS 中的 IP，核對原網址、網卡、DNS、Let’s Encrypt 公開憑證及 HTTPS 後才發出新邀請。教師權限仍依有效登入帳號及各看板授權，學生須重掃新 QR 碼。取消等待或停止看板後不會自行重開。

## 啟動失敗自動診斷

按啟動後，展開「啟動診斷」，查看已等待秒數，以及教師主機、網卡與 IP、專屬網址、DNS 解析、公開憑證、HTTPS 連線和教師瀏覽器七項結果。遇到紅色叉號，先依下方提示處理。標示「未執行」的步驟尚未檢查。

- 等待 DNS 更新時可按「取消等待」。先核對網卡，重試會清除上次結果。遇到憑證警告請停止登入。
- 若看板仍在運作，只有瀏覽器尚未連線，請重新載入或按「開啟我的看板」，不用停板。瀏覽器連上後仍需完成登入。
- 需要協助時，按「複製診斷結果」。若無法自動複製，請手動複製已選取的文字。只提供版本、等待秒數、各步驟狀態與固定提示，不含 IP 位址、網址、帳號、邀請碼或原始錯誤，程式不會自動上傳。

## 安裝與更新

先匯出完整備份，課後從「軟體更新」檢查、下載及安裝。沿用原 Windows 帳戶、專屬網址、教師身分、權限及資料目錄，不要先移除舊版。Windows 安裝檔未簽署，執行前請先核對 SHA-256。離線包須完整解壓，登入、DNS 和公開憑證作業仍需網路。

管理者須事先確認 Let’s Encrypt 訂戶協議及公開 DNS 授權。真實 IP 及虛擬 IP 均使用公開憑證。公開 DNS 記錄隨機名稱及所選 IP。教師依原帳號登入，學生重掃本次邀請。

安裝檔 SHA-256　c41aea21170d27f419d388c8d6c65c34acf46b8b58dc34d5038550b7b050a220

## 下載與教學

- [Windows 安裝程式](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.58/MyPad-School-Login-Setup-1.0.58-x64.exe)
- [完整離線部署包](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.58/MyPad-School-Login-1.0.58-docs-r1.zip)
- [離線包 SHA-256](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.58/MyPad-School-Login-1.0.58-docs-r1.sha256.txt)
- [研習網站](https://coollinyoung.github.io/cloudlogin-mypad/START-HERE.html)
- [藍色簡報](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.58/MyPad-Workshop.html)
- [綠色簡報](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.58/MyPad-Workshop-forest.html)
- [雙配色 HTML 下載](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.58/MyPad-School-Login-Workshop-v1.0.58-docs-r1.zip)
- [簡報 SHA-256](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.58/MyPad-School-Login-Workshop-v1.0.58-docs-r1.zip.sha256)
- [操作說明](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/WINDOWS-PILOT.md)
- [下載校驗清單](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.58/SHA256.txt)

## 發布前驗收

Windows 免啟用碼版 216 項自動測試通過，0 失敗、0 略過。五種 iPhone WebKit 設定共 25 次模擬通過。解包核對安裝程式、版本及程式碼，隔離測試保留原教師和三面看板。換卡測試涵蓋原網址、實體網卡識別、舊邀請失效、唯一替代卡、取消及不重複啟動。未操作正式教室或改寫 DNS。真人登入、校內受管 iPad、實體換卡、正式簽發續期、Drive 授權與備份還原、實機更新另列補測。

[正式版](https://github.com/coollinyoung/cloudlogin-mypad/releases/tag/v1.0.58) · [發布前驗收](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/releases/v1.0.58-validation.json) · [發布後公開下載與線上更新驗收](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/releases/v1.0.58-docs-r1-publication.json)
