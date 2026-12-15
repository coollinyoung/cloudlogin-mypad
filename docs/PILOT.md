# 校方與維運人員試辦手冊

0.4 起，新學校請優先使用[資訊組核發教室啟用碼與 MDM 部署](SCHOOL-ROLLOUT.md)。後文的固定主機登記方式保留給舊版或命令列環境。新增校方與教室授權時，D1 另存代號、標籤、金鑰及啟用碼的雜湊與啟停狀態。登記紀錄獨立於五分鐘的登入請求。

使用 Windows 安裝程式的老師請讀 [iPad 試辦操作說明](WINDOWS-PILOT.md)。以下為維運人員的固定網址主機與命令列流程。Windows 桌面試辦版會自行準備 HTTPS、產生兩張 QR Code，並使用獨立的試辦教室。請勿同時在同一 IP、連接埠啟動兩個服務。

## 校方準備

Windows 0.4.3 以上若已核准教師主機真實 IP，請使用[公網全班掃碼流程](WINDOWS-PILOT.md#指定電腦的真實-ip)。以下固定內網和命令列設定只適用於舊版命令列主機。

- 先取得校方同意，由資訊組指定測試教師、主機固定內網 IPv4、連接埠及准許的教學網段。只使用受邀成人測試帳號與合成教材。
- 平板要能連到教師主機，並信任該內網 IP 的 HTTPS 憑證。請檢查 Wi-Fi 裝置隔離及 Windows 防火牆。不要將校內服務開放到公網，不要略過憑證警告。
- Google 路徑需要瀏覽器可連線到登入站及 Google，教師主機可向登入站發出 HTTPS 請求。新北路徑需要瀏覽器及主機能連到新北官方服務。Workspace 若受限制，請資訊組核對 MyPad Login Lab 網頁用戶端的基本登入權限。
- 由維運方管理共用 Google 用戶端。學校取得的是本機專用註冊檔，教師無須申請 Google OAuth 或提供密碼。試辦停用正式版更新與 Drive 授權入口。

## 教師主機啟動

先依 [README](../README.md) 完成建置。以下為校內示例，`school-a-01` 與網段須改成校方核准值。將維運人員交付的專屬設定安全存放在 `.local/hosts/school-a-01.json`。限制 Windows 檔案權限，只開放給試辦管理者與執行服務的帳號。憑證私鑰與主機設定都不可加入 Git 或交給學生。

```powershell
$env:LAB_CERT = 'C:\MyPadPilot\private\school.crt'
$env:LAB_TLS_KEY = 'C:\MyPadPilot\private\school.key'
$env:LAB_CLIENT_CIDRS = '192.168.20.0/24,192.168.21.0/24'
npm.cmd run lan -- school-a-01
```

主機只監聽設定檔中的介面，並依實際連線來源檢查網段。憑證需包含登記的 IP。沒有憑證時只允許 `127.0.0.1` 產生臨時開發憑證，用於本機程式檢查。登入前請提供受信任的憑證。示範代號 `campus-a` 僅限本機，不可在 iPad 輸入教師電腦的 127.0.0.1。

首次執行時，主機終端機會顯示一般看板網址，以及 **兩條僅供首位教師使用的認領連結**。由校方核定的教師在可信任的裝置挑一條使用，10 分鐘內發起，請勿分享、截圖或將終端輸出寫入紀錄。Google 認領需完成本人確認。新北認領需取得教師資格。認領開始後連結即消耗，若中途取消且尚無擁有者，停止並重新啟動試辦主機取得新連結。完成後只分享一般看板網址。

其他 Google 教師須先登入，由管理者當面核對本人及「登入帳號資訊」內的試辦身分識別碼。停止主機後可用下列指令授予或撤銷建課資格，再重新啟動。撤銷額外建課資格不改變既有看板所有權或協同教師權限，相關權限請另行核對。

```powershell
node tools/teacher.mjs school-a-01 grant 'google:替換成64位識別碼'
node tools/teacher.mjs school-a-01 revoke 'google:替換成64位識別碼'
```

每台試辦主機資料位於 `.local/data/主機代號/`。請勿填入正式資料路徑或導入正式備份。試辦結束後按 Ctrl+C 停止主機，依校方規定保存或清除試辦資料與憑證。正式版的設定、課程與網址各自保留。

## 共用服務維運

下列操作僅限獨立測試站維運人員。正式環境不使用此設定。

1. 在獨立 Cloudflare Pages 專案 `mypad-login-lab` 使用 D1 綁定 `DB`。已有設定時保留受管的 `wrangler.jsonc` 和原登記表。首次建置才複製 `wrangler.example.jsonc`，填入測試用 D1 ID 和 Google 網頁用戶端 ID。檔案請保持標準 JSON。第一階段舊版配對的選用設定 `LAB_KEY_SHA256` 及其本機密鑰需另行安全保管。
2. Google 測試專案使用外部測試模式及 [Google Identity Services](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token)。來源為 `https://mypad-login-lab.pages.dev`，固定 POST 回傳網址為 `https://mypad-login-lab.pages.dev/auth/google/callback`。服務以 Google 公鑰驗證身分，這條路徑不需要在教師主機放置 Google 用戶端密鑰。
3. 核對學校與主機後，為每一台建立不同代號。以下為示例，並未登記真實校園。

```powershell
node tools/register.mjs school-a-01 https://192.168.20.10:8943 '示範學校' '電腦教室'
```

產生的 `.local/hosts/school-a-01.json` 含主機密鑰，只交付給該台主機。登記表 `PILOT_HOSTS` 保存核准的來源、學校、教室及密鑰雜湊。相同內網位址可出現在不同學校，主機代號與密鑰須各自獨立。系統以主機代號區隔 Google 作者，保留資料時勿變更主機代號。

4. 確認測試專案、D1 綁定及登記表無誤，測試通過後再部署。只上傳 `out` 中的共用服務。D1 初始化腳本只建立缺少的資料表及索引。

```powershell
npm.cmd run build
npm.cmd test
npx.cmd wrangler d1 execute mypad-login-lab --remote --file=schema.sql --yes
npx.cmd wrangler pages deploy out --project-name mypad-login-lab --branch lab --no-bundle
```

5. 停辦時先確認現有使用者仍有可用的登入方式。執行 `node tools/register.mjs school-a-01 --disable` 後重新部署共用站，可停止這台主機新建與兌換 Google 請求。已登入的本機工作階段會獨立存在。遇到錯誤身分應立即停止試辦主機、保護資料並核對紀錄。

## 登入結果如何回到校內

- 教師主機建立短效金鑰對及一次性挑戰，將身分交接綁定原主機、原看板、瀏覽器 Cookie 與分頁亂數。連結帳號時另外綁定新北登入狀態。
- 登入站核對 Google 簽章、簽發者、用戶端、時間、nonce 與防偽欄位，並顯示登記的學校與帳號。使用者確認後，登入站才將加密封包透過 [postMessage](https://developer.mozilla.org/en-US/docs/Web/API/Window/postMessage) 傳給指定來源。原分頁核對視窗、來源與請求編號。
- 原主機向外兌換加密封包的雜湊，成功後才使用暫存私鑰解密並建立校內工作階段。兌換只可成功一次。登入站不會向內網發送請求。過期、取消、錯誤分頁及停用主機均須重新開始。
- 共用站的 D1 只保留短效流程資料，不寫入 Google 權杖、姓名、電子郵件或教材。交接有效期五分鐘，過期資料在下次建立同類請求時清理。教學身分、課程及附件留在校內試辦主機。瀏覽器與主機不得記錄密鑰或完整請求本文。
- 桌面版另有 10 分鐘的公開憑證下載。共用站存放公開憑證、主機代號、登記資料雜湊、下載碼雜湊及效期。每台主機只有一個有效下載碼。更新碼會取代舊碼，停止服務時嘗試撤銷，逾時一律拒絕下載。新的上傳會清理過期紀錄。
