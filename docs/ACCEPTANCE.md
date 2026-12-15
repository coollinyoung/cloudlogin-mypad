# MyPad v1.0.5｜操作說明與驗收（文件修訂 3）

## 文件修訂 3 的下載與校驗

本次將修訂 2 的追加驗收、更新判斷和歷史校驗檔連結同步至兩份交接文件及離線包。程式仍為 v1.0.5，現有教室不需重新安裝。安裝程式、簡報、登入網址和教室資料保持不變。

1. 下載[完整離線部署包](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.5/MyPad-School-Login-1.0.5.zip)及包外的 [SHA256.txt](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.5/SHA256.txt)。如需核對特定版本，請使用 [GitHub 文件修訂 3 校驗檔](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/SHA256-v1.0.5-doc3.txt)。
2. 在下載目錄以 PowerShell 執行 `Get-FileHash -Algorithm SHA256 -LiteralPath .\MyPad-School-Login-1.0.5.zip`。將結果與校驗檔中同名 ZIP 的一行比對。校驗不符時先停止安裝，核對下載版本。
3. 通過後解壓縮，再用包內的 `SHA256.txt` 檢查 22 個檔案。包外的校驗檔、[發布頁](https://github.com/coollinyoung/cloudlogin-mypad/releases/tag/v1.0.5)另行記錄整包雜湊。發布後的回讀結果也以發布頁為準，避免為了追加驗收紀錄而改動已驗證的 ZIP。

## v1.0.5 名稱與教材

Windows 安裝程式的產品名稱、桌面與開始功能表捷徑、左側品牌均為「MyPad」。主視窗標題固定顯示「MyPad登入」。教師研習僅用於課程及教學內容。主程式為 MyPad.exe。桌面與安裝圖示使用亮藍底、白色 M 和淺藍色圓點。

[50 頁 HTML 功能教學](MyPad-Workshop.html) · [11 頁 PowerPoint 快速導覽](MyPad-Workshop-1.0.5.pptx) · [研習教案](WORKSHOP.md) · [操作單](START-HERE.html)

舊版更新器依既有命名尋找 MyPad-School-Login-Setup-1.0.5-x64.exe，因此保留安裝檔名格式、原安裝識別碼、教室資料路徑與登入站網址。升級前停止看板、備份並關閉啟動器，使用原 Windows 帳戶覆蓋安裝。請勿移除舊資料或重設教師。

[v1.0.5 正式發布與線上更新驗收](https://github.com/coollinyoung/cloudlogin-mypad/releases/tag/v1.0.5) · [Windows 安裝檔](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.5/MyPad-School-Login-Setup-1.0.5-x64.exe) · [完整離線部署包](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.5/MyPad-School-Login-1.0.5.zip) · [HTML](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.5/MyPad-Workshop.html) · [PowerPoint](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.5/MyPad-Workshop-1.0.5.pptx) · [SHA-256](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.5/SHA256.txt)

發布頁記錄正式上線後的下載結果與更新測試範圍。下列本機驗收使用隔離環境，未變更校內資料。

### v1.0.5 本機驗收

- v1.0.5 自動測試 70/70 通過，涵蓋兩個登入入口、首位授課教師、身分切換、40 個同 IP 模擬帳號、舊資料保留、軟體更新與按鈕間距。
- 在隔離的 Windows 使用者資料目錄啟動封裝程式。讀回產品名稱 MyPad 及主視窗標題 MyPad登入。一般與全班模式均通過 HTTPS、QR Code 和身分功能檢查。另核對「使用說明」開啟的簡報路徑。
- 解開安裝檔，主程式、app.asar、HTML 和圖示均與待測檔案一致。安裝程式未簽章，SHA-256 為 `14030F778BE09B88BC274384D8CED176D9DD79DECA17F687AF627BBB6B6179C1`。
- Chrome 和 WebKit 離線檢查 8 種視窗尺寸、50 頁翻頁和版面、搜尋與圖像放大。Chrome 列印為 50 頁。11 頁 PowerPoint 通過結構與版面檢查，封面及安裝頁已換用新版畫面。
- 未在現役電腦覆蓋安裝，未重新部署共用登入站或調整 Google 設定。本次使用模擬身分，未執行真人登入、學生跨裝置或實體 iPad 驗收。

### v1.0.5 正式發布後驗收

2026 年 12 月 15 日，GitHub 將 v1.0.5 列為 Latest。發布標籤對應程式提交 `bf545f960cef12881d19f4a0ebf0107560357bbf`。後續交接文件由 main 接續，保留原發布標籤。以下為當次正式發布後的實測結果，對應第 20 至 22 節。

| 驗收項目 | 實際結果 |
| --- | --- |
| 公開下載 5/5 | 未登入 GitHub，從 Latest 進入正式頁並下載 Windows 安裝程式、ZIP、HTML、PowerPoint 和 SHA256.txt。五個附件的大小及 SHA-256 均相符。 |
| 離線包 22/22 | 逐檔核對包內校驗表，共 22 個檔案，加上 SHA256.txt 共 23 項。安裝程式、HTML 與 PowerPoint 均與獨立下載版相同。 |
| v1.0.3 → v1.0.5 | 用實際封裝的舊版啟動器查到新版並從 GitHub 下載。SHA-256 驗證通過，重新檢查可沿用已下載的檔案，取消安裝後可繼續。 |
| v1.0.4 → v1.0.5 | 另一個隔離目錄的舊版啟動器同樣找到新版、完成下載及驗證。重新檢查、取消與繼續安裝流程均通過。 |
| 安裝交接 | 測試程式模擬安裝確認，攔截 Windows 安裝程式啟動，驗證兩版交付的路徑與關閉請求。未在現役教室主機執行覆蓋安裝。 |
| 封裝比對 79/79 | 解開線上更新下載的安裝檔，逐檔比對 Windows 建置成品。一般及全班模式均通過 HTTPS、QR Code 與登入身分自測。 |
| 舊資料與最新版本 | 使用兩組舊版測試資料啟動新版，均顯示「MyPad登入」與「目前已是最新版本」。每組各讀到 2 個看板。主機登記檔、資料庫及範例附件的雜湊均未變。 |

### 文件修訂 1 追加驗收結果

[修訂 1 提交](https://github.com/coollinyoung/cloudlogin-mypad/commit/2a3e3a2ad1660bba45702e2987d7a222ab8791f4) 的舊包為 157,073,011 位元組。歷史雜湊請查閱[發布頁的舊包紀錄](https://github.com/coollinyoung/cloudlogin-mypad/releases/tag/v1.0.5)，勿用於其他修訂包。

- **公開下載與離線校驗**　重新下載 5/5 個 Release 附件，包內 22/22 個檔案符合校驗表。Windows 安裝程式、HTML 和 PowerPoint 的 SHA-256 與首發相同，五個原下載網址、v1.0.5 標籤和 Latest 均保留。
- **更新相容性**　以正式 Release 資料執行更新器的版本判斷，v1.0.3、v1.0.4 均提示更新至 v1.0.5，v1.0.5 顯示已是最新版本。安裝檔網址和雜湊維持不變。舊程式實際下載與模擬安裝交接是上方首發時的測試，文件修訂未在現役教室覆蓋安裝。

### 文件修訂 2 追加驗收結果

[修訂 2 提交](https://github.com/coollinyoung/cloudlogin-mypad/commit/8f41547a7c9bb72f6935111183bd53bfc2060416) 的 ZIP 為 157,085,804 位元組，保留[修訂 2 獨立校驗檔](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/SHA256-v1.0.5-doc2.txt)。這份紀錄對應。

- **公開下載與檔案核對**　5/5 個 Release 附件重新公開下載通過，ZIP 大小與獨立校驗值相符，GitHub 和 Release 校驗檔的四筆紀錄一致。22/22 個檔案符合包內清單，加上清單共 23 項。安裝程式、HTML、PowerPoint、五個原下載網址及 v1.0.5 標籤均保留。
- **更新相容性**　以正式 Release 資料驗證更新器。v1.0.3、v1.0.4 均回報 `available`，目標 v1.0.5。v1.0.5 回報 `current`。安裝檔網址與 SHA-256 未變，現有使用者無需重裝。舊版實際下載及模擬安裝交接屬首發測試，文件修訂沒有在現役主機執行覆蓋安裝。

### 交接與資料保留

- 本手冊同步收錄上述結果。GitHub 上的 Markdown 和離線包內的 Markdown、Windows TXT 內容相同，TXT 採 UTF-8 BOM 和 Windows 換行。
- 驗證整個 ZIP 時，請在正式發布頁另外下載 [SHA256.txt](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.5/SHA256.txt)，找到與 ZIP 同名的項目。解壓後再用包內同名校驗檔核對 22 個檔案。文件修訂後的 ZIP 沿用原網址，請勿拿首發舊包的雜湊核對修訂包。
- 只更新文件及校驗資料。安裝程式與兩份簡報維持原檔。保留原共用登入站、OAuth 回呼、主機登記、安裝識別碼、有效憑證及 `%LOCALAPPDATA%\MyPadLoginPilot` 內的帳號、班級、看板、課程、貼文與附件。既有主機請於下課後停止看板、備份完整教室並以原 Windows 帳戶升級。切勿清空教室或重設首位教師。
- Google 基本登入與新北市教育帳號雙入口均從教師主機開啟。共用登入站首頁僅驗證 Google。既有實體 iPad 回報屬歷史紀錄。本次未使用真人學生、未操作現役教室、未改登入站或 Google 設定，其他 MyPad 版本維持原狀。

## v1.0.4 歷史交付與驗收

2026 年 12 月 15 日　·　Windows x64 正式版　·　校內看板 v1.0.4

### 交付內容

[正式發布與公開下載驗收](https://github.com/coollinyoung/cloudlogin-mypad/releases/tag/v1.0.4) · [研習教案](WORKSHOP.md) · [11 頁講師簡報](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.4/MyPad-Workshop-1.0.4.pptx)

- Windows 安裝程式為 `MyPad-School-Login-Setup-1.0.4-x64.exe`，共 149,501,201 位元組，未簽章。SHA-256 為 `0B1D27041A23DD6126D1D514CA9D5CBA9D426DD176E2557DACEEE15B9C292ECA`。
- 學校部署包為 `MyPad-School-Login-1.0.4.zip`。請先開啟 `START-HERE.html`，核對 `SHA256.txt` 後再安裝。教師主機與資訊組管理電腦使用同一份安裝程式，啟用碼另行交付。
- 原服務網址為 [MyPad 共用登入站](https://mypad-login-lab.pages.dev/)，Cloudflare Pages 部署代號為 `fb86f4f7`。從教師主機開啟「我的看板」，或使用教學空間提供的看板碼。登入站首頁只驗證 Google 帳號。
- [Windows 與 iPad 操作](WINDOWS-PILOT.md)　·　[學校啟用與部署](SCHOOL-ROLLOUT.md)　·　[維運手冊](PILOT.md)

### 版本與升級

該版仍使用舊名稱。共用服務保留既有網址、回呼路徑、主機登記與識別碼。啟用過的電腦請使用原 Windows 帳戶覆蓋安裝。

- v1.0.4 更新教師登入站、看板、啟動器、簡報及說明，提供免邀請登入指引和學校帳號被擋時的處理方式，保留基本登入與既有權限檢查。
- v1.0.3 起供跨校教師研習。桌面捷徑、主程式與安裝程式使用主機版的深藍底、白色 M 與金色圓點。全新 Windows 教室只接受講師在主機先登入，首個成功帳號獲授課教師及預設看板。登入成功才提供看板碼與複製網址。原教室不變。
- v1.0.0 及更早版本首次須以原 Windows 使用者覆蓋安裝。v1.0.1 在啟動器左側加入「軟體更新」，「資料與版本」也可檢查更新。教師可從「我的看板」和課程功能表進入。
- v1.0.2 在啟動器新增「登入身分」。教師先登入，在 Windows 主機選帳號，指定授課教師、協同教師或學生並確認。協同教師須選擇看板。主機設定只適用於這間教室。
- 可按「從現在起」或指定臺北時間，讓所有新完成的登入一律為學生，包括教師重新登入。先前登入不受影響。限制會保留至解除，受限者須在解除後登出再登入。未指派帳號只從有效登入列出。操作詳見 Windows 主機與 iPad 手冊。
- 保留 Windows 安裝識別碼、原資料目錄及 iPad 描述檔識別碼。原憑證在有效期間沿用，名稱與指紋不改寫。新憑證採用 MyPad School CA，下載檔名為 `MyPad-School.cer`。切換 IP、憑證模式或到期換證時需重新核對與部署。
- 不會自動信任根憑證、變更防火牆、擴大 Google 權限或重設既有教室的授課教師。雲端版、通用本機版、板橋與海山版本均未變更。

### 驗收結果

| 項目 | 結果及範圍 |
| --- | --- |
| 自動測試 | 66/66 通過。涵蓋正式版版號與文字、舊主機預設名稱、新憑證與描述檔、啟用、帳號驗證、取消登入、網卡選擇、班級入口、跨校隔離及資料保留。 |
| Windows x64 | 已從安裝程式解出 app.asar，與實測的封裝程式逐位元組核對雜湊一致。使用隔離設定啟動並從兩個桌面入口查詢 GitHub，均能顯示版本狀態並回到教學空間。發布後結果另記在正式發布頁。 |
| 軟體更新 | 模擬可用新版、取消、重試、限流、拒絕錯誤附件、重新核對及授課時禁止安裝。v1.0.0 本身沒有更新按鈕。未覆蓋現役主機。 |
| 首位教師 | 兩個登入入口均以模擬帳號確認，檢查成功交接、失敗重試、非主機請求、保留班級代碼、重新開啟資料庫及舊教室不重授。 |
| 教師教材 | 11 頁簡報已通過檔案及版面檢查，並以 Windows PowerPoint 逐頁開啟檢視。畫面與帳號均為示範。 |
| 登入身分 | 模擬授課教師建課、協同教師管理指定看板、改回學生及恢復權限。核對所有權及資料保留、同信箱不同帳號、瀏覽器無法自行升權。 |
| 時間限制 | 模擬 Google 與新北教師，核對預約、準點、登入交接、原有登入、重新整理、解除後再次登入及資料庫重新開啟。40 個同 IP 的模擬帳號均以受限身分登入。 |
| 封裝檢查 | 使用獨立資料夾在本機回送位址分別啟動一般和全班模式。核對首位教師待登入狀態、HTTPS、QR Code 和版本。另確認 Windows 啟動器可開啟「登入身分」及待機提示。 |
| 看板權限 | 模擬管理教師從課程和「我的看板」開啟更新頁。學生不顯示更新入口，伺服器拒絕學生開啟、跨來源請求和直接安裝要求。 |
| 啟動器 | Chrome、WebKit 檢查 760×610、940×685、1160×810 的按鈕間距。確認投影的 QR Code、畫面及複製的網址一致，切換頁面與重新開啟瀏覽器不會重啟班級入口。信任確認及呼叫瀏覽器採模擬測試。 |
| 全班連線 | 共用同一來源 IP 的 40 組模擬身分各自登入並加入同班。舊公網邀請在重新啟動後失效。教師未逐台輸入平板 IP。 |
| 共用登入站 | 部署後 15 項線上檢查通過，包含首頁、隱私權與條款、D1、Google 基本登入、固定回呼、主機配對與拒絕未授權請求。WebKit 模擬兩種 iPad 尺寸，均成功載入 Google 按鈕，展開資訊組說明後未偵測到重疊。 |
| 跨校教師 | 模擬個人帳號及兩個不同學校網域的 Google 身分，均能在無名單下完成登入交接。未代替教師進行真人授權。 |
| iPad | WebKit 模擬 iPad Mini 與 iPad Pro。先前使用者回報實體 iPad 的 Google 及新北登入皆可進入「我的看板」。本版未重新執行真人登入、全班實機或校方 MDM 派送。 |

### 維運交接

v1.0.4 使用正式版號。Google Cloud 主控台顯示外部、測試中，核對時測試名單為 0。共用登入站只用 Sign in with Google，依 [Google 基本登入例外](https://support.google.com/cloud/answer/15549945?hl=zh-Hant) 各校教師免事先邀請。校方 Workspace 政策仍適用。Google 正式環境、品牌驗證及學生使用另行評估。新北市教育帳號入口沿用原驗證流程。

跨校推廣前需確認各校工作區政策、教師資格、平板信任及裝置網路。更新時保留原教室資料與教師主機登記。請勿將密鑰、啟用碼、校內 IP、教室資料庫或含有效邀請的截圖放進安裝包或公開儲存庫。

[歷次版本驗收明細](https://github.com/coollinyoung/cloudlogin-mypad/blob/158c3299e0022a3559d533f5b194f0e9d1600045/docs/ACCEPTANCE.md) 僅供追溯舊版紀錄。
