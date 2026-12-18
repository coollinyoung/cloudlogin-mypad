# MyPad 免啟用碼版 v1.0.16 · 文件修訂 1

## 欄寬隨欄名自動調整

在「欄位」版面，短欄名維持「看板外觀」選定的標準或寬版寬度。欄名太長時，只有該欄會自動加寬，讓標題、貼文數和操作按鈕都排在同一行。改回短名稱後就會縮回原寬。

1. 在「看板工具」選「增加欄位」，輸入「提問」。
2. 點欄名右側的「⋯」選「修改名稱」，試改成「結構化提示詞」或「各組討論結果與課堂心得分享」。
3. 左右滑動看板或按底部箭頭逐欄移動。鍵盤可用 Page Up 和 Page Down。若單欄比視窗寬，可分段捲動到欄尾。

這次修正窄螢幕放大至 150% 時的翻頁距離，欄位放得下時，按一次即可對準下一欄。長貼文與分組提示會留在欄內。其他版面、看板網址、教材及權限設定維持不變。

[霧藍版第 16 頁](https://coollinyoung.github.io/cloudlogin-mypad/MyPad-Workshop.html#16) · [墨綠版第 16 頁](https://coollinyoung.github.io/cloudlogin-mypad/MyPad-Workshop-forest.html#16)　可切換「自動欄寬」與「增加欄位」兩張示範圖。

## 「我的看板」的 Google Drive 按鈕

在教師電腦登入「我的看板」。舊教室若顯示「確認授課教師」，請到啟動程式「資料與版本」核對本次登入的老師，按「授權 Google Drive」並確認。已有可用授權時可沿用。

切回原本的「我的看板」，核對備份帳號。按「備份 ZIP 到本機與 Google Drive」可保存兩份教材。要還原時按「從 Google Drive 匯入備份 ZIP」，核對檔名與日期，再按「匯入並檢查」。最後回教師主機確認還原。

若兩個按鈕仍呈灰色，請核對是否在教師主機使用剛才確認的登入視窗。重新登入、取消確認、變更角色或停止看板後，舊教室須重新確認。僅有相同信箱、另一台裝置或另一個登入工作階段都無法沿用。已有教室擁有者時，整機備份仍由原擁有者操作。看板歸屬與學生、協同教師的權限不變。

[霧藍版第 52 頁](https://coollinyoung.github.io/cloudlogin-mypad/MyPad-Workshop.html#52) · [墨綠版第 52 頁](https://coollinyoung.github.io/cloudlogin-mypad/MyPad-Workshop-forest.html#52)

## 協同管理看板

在「登入身分」選擇帳號，依「我的看板」上的名稱核對課程。「我擁有的」免勾選，已加入或已指派的看板可直接勾選。需要加入其他課程時，展開「其他可指派的看板」。改名後請按「重新整理名單」。

[霧藍版第 11 頁](https://coollinyoung.github.io/cloudlogin-mypad/MyPad-Workshop.html#11) · [墨綠版第 11 頁](https://coollinyoung.github.io/cloudlogin-mypad/MyPad-Workshop-forest.html#11) 示範如何依看板名稱指派協同教師。

## 教材備份與下載

教室擁有者在看板運作時開啟「資料與版本」或教師電腦的「我的看板」，另行授權 Google Drive。按「備份 ZIP 到本機與 Google Drive」，即可把同一份完整 ZIP 存到教師電腦和「我的雲端硬碟 → MyPad」。登入 MyPad 不會自動上傳教材。

雲端檔名依臺灣日期從 MyPad-YYYYMMDD-1.zip 開始。同一天新增備份會依序編號。上傳失敗時保留已完成的本機備份。請在原主機核對教室擁有者或本次確認的授課教師後還原，確認後會停止看板並另存原教室。

- [Windows x64 安裝程式](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.16/MyPad-School-Login-Setup-1.0.16-x64.exe) · [SHA-256 清單](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.16/SHA256.txt)
- [教師完整離線部署包](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.16/MyPad-School-Login-1.0.16-docs-r1.zip) · [獨立校驗檔](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.16/MyPad-School-Login-1.0.16-docs-r1.sha256.txt)
- [研習首頁](https://coollinyoung.github.io/cloudlogin-mypad/START-HERE.html) · [霧藍簡報](https://coollinyoung.github.io/cloudlogin-mypad/MyPad-Workshop.html#52) · [墨綠簡報](https://coollinyoung.github.io/cloudlogin-mypad/MyPad-Workshop-forest.html#52) · [雙配色 HTML ZIP](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.16/MyPad-School-Login-Workshop-v1.0.16-docs-r1.zip) · [簡報校驗檔](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.16/MyPad-School-Login-Workshop-v1.0.16-docs-r1.zip.sha256)
- [Google Drive 授權、雙份備份與還原說明](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/GOOGLE-DRIVE.md) · [主機操作](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/WINDOWS-PILOT.md) · [驗收紀錄](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/ACCEPTANCE.md)

v1.0.15 使用者請在課後停止看板，先複製整個教室資料夾備份，再從「軟體更新」檢查、下載並確認安裝。沿用原 Windows 帳戶、主機登記、網址、教室資料與憑證，重新啟動後使用本次的班級連結。安裝檔未簽章，請核對 SHA-256。

安裝檔 SHA-256　`747d28e01e06dfd13afd77be363b01f581b723afd09a7d0958d6f1b0845123c7`

[安裝前驗收](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/releases/v1.0.16-validation.json) · [公開下載及線上更新驗收](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/releases/v1.0.16-docs-r1-publication.json)
