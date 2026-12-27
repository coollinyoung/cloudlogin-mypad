# MyPad Windows 免啟用碼版 v1.0.63

## AI 共用金鑰新增「查看 API 金鑰申請圖解」

教師開啟「功能與設定 → 看板工具 → AI 共用金鑰」，選 Gemini 或 OpenAI，按「查看 API 金鑰申請圖解」另開教學分頁。Gemini 從第 2 頁開始，OpenAI 從第 4 頁開始。切回原分頁即可繼續填寫或套用，已設定後也能查看。在同一分頁、同一看板與同一教師帳號下，AI 助教和 AI 學習評量共用這個設定。

兩個工具的「設定共用金鑰」都開啟同一個遮蔽欄位。金鑰只暫存在記憶體，切換服務或重新整理後須重新設定。請勿把金鑰貼到貼文、投影或傳給他人。設定時不呼叫模型，使用前請確認校方規範、預覽內容和費用。

[API 串接圖解 PDF](https://github.com/coollinyoung/cloudlogin-mypad/blob/v1.0.63/docs/MyPad-AI-API.pdf) · [操作說明](https://github.com/coollinyoung/cloudlogin-mypad/blob/v1.0.63/docs/AI-LEARNING.md) · [需求與驗收](https://github.com/coollinyoung/cloudlogin-mypad/blob/v1.0.63/docs/SDD-ACT-08.md)

## 安裝與更新

先匯出完整備份，課後從「軟體更新」檢查、下載及安裝。沿用原 Windows 帳戶、專屬網址、教師身分、權限及資料目錄，不要先移除舊版。Windows 安裝檔未簽署，執行前請先核對 SHA-256。離線包須完整解壓，登入、DNS 和公開憑證作業仍需網路。

管理者須事先確認 Let’s Encrypt 訂戶協議及公開 DNS 授權。真實 IP 及虛擬 IP 均使用公開憑證。公開 DNS 記錄隨機名稱及所選 IP。教師依原帳號登入，學生重掃本次邀請。

安裝檔 SHA-256　680a5bfe6728628e079227dfdadc2ee8ddac40e7f798324766e18f52c571d1f2

## 下載與教學

- [Windows 安裝程式](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.63/MyPad-School-Login-Setup-1.0.63-x64.exe)
- [完整離線部署包](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.63/MyPad-School-Login-1.0.63-docs-r1.zip)
- [離線包 SHA-256](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.63/MyPad-School-Login-1.0.63-docs-r1.sha256.txt)
- [研習網站](https://coollinyoung.github.io/cloudlogin-mypad/START-HERE.html)
- [藍色簡報](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.63/MyPad-Workshop.html)
- [綠色簡報](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.63/MyPad-Workshop-forest.html)
- [雙配色 HTML 下載](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.63/MyPad-School-Login-Workshop-v1.0.63-docs-r1.zip)
- [簡報 SHA-256](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.63/MyPad-School-Login-Workshop-v1.0.63-docs-r1.zip.sha256)
- [操作說明](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/WINDOWS-PILOT.md)
- [下載校驗清單](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.63/SHA256.txt)

## 發布前驗收

本版通過 241 項自動測試，0 失敗、0 略過。另通過五組 iPhone WebKit 共 25 次模擬。Windows 安裝程式解包核對通過，隔離測試重開後保留原教師身分與三面看板。ACT-08 驗證圖解另開分頁、依服務定位及保留輸入。以合成資料和模擬回覆驗證共用金鑰設定、工具切換與清除，未使用真實 API 金鑰。

另列真實 Gemini 與 OpenAI API 授權、評量與費用、成人教師真人登入、校內受管 iPad、實機安裝與升級、Excel 開檔、跨裝置同步、Drive 真人授權及雲端備份還原。只用隔離教室，不測正式學生或既有部署。另測校內換卡、DNS 與公開憑證。
