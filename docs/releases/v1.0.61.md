# MyPad Windows 免啟用碼版 v1.0.61

## AI 學習評量與 AI 即時學習引導

教師從「功能與設定」→「看板工具」→「學生參與統計」開啟「AI 學習評量」。設定學習目標、選擇作品，預覽送出內容後再執行。模型預設關閉，使用外部模型會傳送預覽文字，請先依校方規範核對資料與費用。

檢視每件作品的 1～10 分建議、總評語與異常標記。教師可定位原文、調整分數、確認或撤回，選擇只給學生本人查看。修改後重新讀取並重評，可匯出 Excel。缺乏評分依據時請人工檢視。

「即時學習引導」預設為課後分析。可改為溫和提醒或提醒並列入教師檢視。送出前只用裝置上的規則提醒，不外送草稿，學生可修改或照常送出。標記供教師覆核，請勿直接用來處分學生。

[評量操作說明](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/AI-LEARNING.md) · [需求與驗收](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/SDD-ACT-08.md)

## 安裝與更新

先匯出完整備份，課後從「軟體更新」檢查、下載及安裝。沿用原 Windows 帳戶、專屬網址、教師身分、權限及資料目錄，不要先移除舊版。Windows 安裝檔未簽署，執行前請先核對 SHA-256。離線包須完整解壓，登入、DNS 和公開憑證作業仍需網路。

管理者須事先確認 Let’s Encrypt 訂戶協議及公開 DNS 授權。真實 IP 及虛擬 IP 均使用公開憑證。公開 DNS 記錄隨機名稱及所選 IP。教師依原帳號登入，學生重掃本次邀請。

安裝檔 SHA-256　7972fcf87027f9badf59ebd094a0ab7a133d0dd5779e03c4c115656bb1fd0be1

## 下載與教學

- [Windows 安裝程式](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.61/MyPad-School-Login-Setup-1.0.61-x64.exe)
- [完整離線部署包](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.61/MyPad-School-Login-1.0.61-docs-r1.zip)
- [離線包 SHA-256](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.61/MyPad-School-Login-1.0.61-docs-r1.sha256.txt)
- [研習網站](https://coollinyoung.github.io/cloudlogin-mypad/START-HERE.html)
- [藍色簡報](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.61/MyPad-Workshop.html)
- [綠色簡報](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.61/MyPad-Workshop-forest.html)
- [雙配色 HTML 下載](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.61/MyPad-School-Login-Workshop-v1.0.61-docs-r1.zip)
- [簡報 SHA-256](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.61/MyPad-School-Login-Workshop-v1.0.61-docs-r1.zip.sha256)
- [操作說明](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/WINDOWS-PILOT.md)
- [下載校驗清單](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.61/SHA256.txt)

## 發布前驗收

本版通過 236 項自動測試，0 失敗、0 略過。另通過五組 iPhone WebKit 共 25 次模擬。Windows 安裝程式解包核對通過，隔離測試重開後保留原教師身分與三面看板。ACT-08 以合成資料及模擬模型驗證權限、資料預覽、分項計分、標記、教師覆核、撤回、重評、提醒及匯出。每版另檢查 Chrome 和 WebKit 觸控各 11 個操作，驗證 2 份 Excel 的內容及公式安全。

另列真實模型評量與費用、成人教師真人登入、校內受管 iPad、實機安裝與升級、Excel 開檔、跨裝置同步、Drive 真人授權及雲端備份還原。只用隔離教室，不測正式學生或既有部署。另測校內換卡、DNS 與公開憑證。
