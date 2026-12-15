# MyPad 校園共用登入版

在 Windows 教師主機上，讓校內瀏覽器使用 **Google 帳號** 或 **新北市教育帳號** 進入「我的看板」。以 [MyPad 通用本機版 v1.0.44](https://github.com/coollinyoung/mypad-standalone/tree/ae4e3f9fb008848136db457431b194a7e239992b) 為基礎，在獨立資料夾建置，使用獨立資料庫。

**Windows x64 共用登入版 1.0.0**　[學校啟用與 iPad 集中部署](docs/SCHOOL-ROLLOUT.md) · [選擇連線網卡、複製網址與 iPad 手動操作](docs/WINDOWS-PILOT.md)。學校共用現有 Google 登入服務。資訊組以 IT 碼啟用管理功能，再核發每台教師電腦專用的 PC 碼。已登記的舊主機可以直接更新。

安裝檔為 `MyPad-School-Login-Setup-1.0.0-x64.exe`，學校部署包為 `MyPad-School-Login-1.0.0.zip`。舊版使用者先停止看板並關閉啟動器，再以相同 Windows 使用者覆蓋安裝。請保留原有憑證、登記、資料及啟用設定。

**教師啟動器**　從「教學空間」選取網卡，按「啟動並開啟我的看板」。第一次使用時，核對MyPad 憑證並確認是否信任。已在授課時按「開啟我的看板」可重新開啟瀏覽器，班級連線保持不變。左側「HTTPS 連線」提供 Windows 信任設定、iPad 下載碼與集中派送。「資料與版本」可查看本機看板數量與開啟教室資料夾。

**全班 iPad 連線**　選擇已核准的教師主機「真實 IP」，按「啟動並產生 QR Code」及「放大看板碼」。全班掃同一個碼，各自登入。老師免填學生 IP，即使平板共用學校的出口 IP 也可以使用。按「複製連線網址」可分享同一個班級入口。停止看板後入口失效。詳見[教師主機核准方式](docs/SCHOOL-ROLLOUT.md#指定主機使用公網-ip)。

v1.0.0 通過 48 項自動測試，其中包含 40 個模擬瀏覽器從同一來源 IP 登入及加入同班。實際校園 iPad 群組仍待驗收。[查看測試範圍和限制](docs/ACCEPTANCE.md)。

**Google 入口目前僅限受邀成人。** [共用登入站](https://mypad-login-lab.pages.dev/) 用來確認 Google 登入是否正常。要看見兩個入口、回到班級和測試連結帳號，請從已登記的教師主機開啟。公開站不提供班級看板。安裝檔不含主機密鑰。本版本獨立安裝及更新，沿用舊有教室資料。

[維運及命令列手冊](docs/PILOT.md) · [驗收紀錄及交接事項](docs/ACCEPTANCE.md) · [隱私權說明](https://mypad-login-lab.pages.dev/privacy)

## 使用方式

1. 在教師主機開啟「我的看板」。個人 Google 帳號與學校 Workspace 共用同一個入口，程式不限制網域。學校管理政策及 Google 測試專案的存取限制仍適用。新北市教育帳號可直接走原有 OpenID 流程。
2. 選擇 Google 時，保留看板分頁。在新分頁確認學校、教室和帳號。若 Safari 沒有自動返回，切回原分頁按「接回登入」。若原分頁已關閉，重新開始，無須傳送驗證碼。
3. 第一次加入課程時輸入教師提供的六位數班級代碼。Google 登入不會授權 Drive，也不會因為使用校方信箱而取得教師權限。
4. 教師主機上已有新北課程的使用者，先用新北入口登入，在「登入帳號資訊」選「連結 Google 帳號」。完成 Google 驗證後，再確認兩個身分。相同姓名或信箱不會自動合併，有課程或作品的另一個身分會停止連結。
5. 共用平板用畢要登出 MyPad，並依校方規定結束 Google 帳號工作階段。

## 登入畫面

以下是 WebKit 自動測試截圖，使用合成身分。

| 校內看板雙入口 | Google 驗證後的確認頁 |
| --- | --- |
| ![看板的兩個登入按鈕](docs/dual-login.png) | ![核對示範校、教室、姓名與帳號](docs/confirm.png) |

## 開發與測試

使用 Node.js 24、npm、Git、tar。以下指令可在 Windows PowerShell 執行。測試使用本機產生的身分與臨時資料，不需要學校憑證或登入 Google。第一次下載依賴及看板來源需要連網。

```powershell
npm.cmd ci
npx.cmd playwright install webkit
npm.cmd run build
npm.cmd test
npm.cmd run prepare:board
npm.cmd run test:board
npm.cmd run test:windows
npm.cmd run build:windows
```

看板建置程式優先使用同層的 `mypad-standalone` 或 `MYPAD_SOURCE` 指定的 Git 儲存庫。找不到指定提交時會在 `.local/` 內從 GitHub 取得並核對標籤。只匯出建置需要的檔案，不切換原始分支。共用服務由 `src/worker.mjs` 提供，教師主機由 `pilot/start.mjs` 啟動。平台管理者另行登記主機後才能連接共用登入站。
