# MyPad｜校方與維運人員操作手冊

## 共作白板六款圖章按鈕

開啟可書寫的共作白板，按「蓋章」。工具列會直接顯示好寶寶、冠軍、皇冠、太棒了、加油、創意六款圖章。

點選圖案，綠框會標出目前選擇。點畫布即可蓋印，連續點按可重複使用。要換章，直接點另一款。

切回畫筆會收起圖章。原有作品和小組權限保留，唯讀時隱藏繪圖工具。

## 自動停板與版本更新說明

在「軟體更新」檢視各版更新說明。檢查、下載及取消安裝時仍可繼續上課。

下課後先備份。確認安裝後，啟動程式會自動停止看板及學生連線，無須另外按停止。

可離線查閱自 v1.0.30 起的修正紀錄。

## 清空回收桶

在「我的看板」選「已刪除看板」，清除搜尋條件後按「清空回收桶」。只會刪除您擁有的已刪除看板，包含其中所有人的作品與教材。

只想清理貼文時，進入該看板，從「整理與回收」開啟「我的回收區」，按「清空回收桶」。這裡只處理您在這個看板的已刪除貼文。

請先備份並核對數量。按「取消」可保留內容，按「永久刪除」後無法還原。尚在共用的檔案、原始 Drive 教材與既有備份會保留。

## 校內 iPad 免裝憑證

1. 在「MyPad登入」開啟「教學空間」，選擇校內實體網卡。在「學生連線方式」選 **專屬網址 · iPad 免裝憑證**。
2. 閱讀並同意訂戶協議，按「啟動並開啟我的看板」。程式自動配發網址、設定 dynv6 並申請 Let’s Encrypt 憑證。公開 DNS 包含隨機名稱與所選內網 IP，教材仍保存在本機。
3. 看到「專屬網址已驗證」後，老師先在教師電腦登入。接著分享當次班級 QR，iPad 用 Safari 開啟，以 Google 或新北市教育帳號登入。換網卡或重開看板請重掃。
4. 原 IP 模式與教室資料保留。專屬網址自動檢查續期。校網須可解析內網 IP 並允許連到教師端 TCP 8943。遇憑證警告請停止，勿繼續輸入帳密。

**登入後沒有看板時**　兩種登入各有獨立身分。個人 Google 帳號不會自動取得教師權限。請主機管理者在「登入身分」核對授課教師，勾選可協同管理的看板並套用，再到「我的看板」按「重新整理」。不得把所有新登入者自動升為教師。

[查看專屬網址、續期與連線排除說明](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/LAN-HTTPS.md)

## iPhone Safari 登入與班級碼重試

用 iPhone 相機掃描老師投影的班級 QR 碼，在 Safari 依畫面提供的帳號選項登入。首次加入請輸入該看板的六位數班級代碼。

若輸入錯誤，提示會出現在表單內。核對代碼後直接再按「加入班級」，不必等提示消失或重新掃碼。

小螢幕也能看見便利貼張數。橫向使用時可滑動工具列選色。請勿公開班級連結或代碼。

## 共作白板底圖與單張便利貼刪除

授課教師在「功能開關」的「教學活動」開啟「共作白板」，按「畫筆」再選「共作白板」。按「上傳底圖」，選擇 100 MB 以內的 JPG、PNG、WebP、GIF 或 PDF。多頁 PDF 可預覽選頁，按「使用此頁」後只會上傳該頁的圖片。

滑桿可從 10% 調至 500%。按「移動底圖」拖曳，再按一次切回畫筆。「重設底圖」會置中並回到 100%。只有授課教師能設定底圖，更換或移除底圖會保留筆跡。按「收回並發文」後，組員依權限續畫。關閉共作仍可放大唯讀。

在貼文或便利貼白板按「刪除單張便利貼」，選取並核對內容，再按「確認刪除」。教師可以管理全部，學生只能刪除自己的便利貼。刪除最後一張仍保留原貼文、附件與留言。如需收起空白區，請編輯貼文並按「移除空白便利貼區」。

## 隱藏貼文與解除隱藏

備課時，按解答貼文上方的眼睛按鈕。授課教師與協同教師會看到霧化的卡片和「已隱藏」標示。

學生端同步後，整篇貼文會消失，原作者也看不到。已開啟的閱讀畫面會關閉，原附件連結暫時無法使用。

討論後，再按一次同一個按鈕。貼文會在原位恢復，保留留言、附件和便利貼。原有的審核與顯示時間仍然有效。

## 布景、貼文與便利貼的鮮豔配色

開啟「看板外觀」，在「純色」或「漸層」的鮮豔配色中各有 6 款可選。試試「南島晴空」漸層，讓作品在投影時更醒目。

編輯貼文時在顏色選單選擇「鮮豔配色」。便利貼也能選向日黃、莓果紅、亮海藍、鮮翠綠、電光紫和蜜橙橘。可用向日黃標示提問、亮海藍標示解法，並加上文字標籤。

原有布景和淡色仍可使用，更新不會改動舊作品。儲存後可重新整理核對顏色。搬移課程時，請在新電腦上先更新 MyPad，再匯入 ZIP。

## 共作白板關閉後仍可放大唯讀檢視

授課教師可在「功能與設定 → 功能開關 → 教學活動」切換「共作白板」，每個看板預設關閉。關閉後，原本看得到白板貼文的師生仍可點縮圖或「開啟白板 · 唯讀」放大檢視，按「關閉」返回。

關閉時，已開啟的作品也會轉為唯讀。師生都不能新增白板或修改筆跡，畫筆、橡皮擦、復原、清空及共作範圍等工具會隱藏。原有作品與貼文可見範圍不變。牆面畫筆仍可獨立使用。

要繼續共作，請由授課教師重新開啟功能。按「畫筆 → 共作白板」，選欄位及共作範圍，按「收回並發文」。指定小組的白板只讓該組和有權限的教師書寫，學生仍須符合投稿權限及活動時間。等「已儲存」再匯出課程 ZIP，匯入後核對作品並重新指定共作範圍。

## 單列工具列與全頁畫布

看板上方的功能按鈕排成一列。姓名在上、帳號在下。信箱太長時，將滑鼠停在帳號上或開啟功能選單，就能查看完整內容。窄螢幕會收起帳號，部分按鈕移到「⋯」選單。

按右上角「畫筆」，從頁首、標題到頁尾留白都能畫記。先在標題下畫線，再從標題旁拖曳箭頭指向貼文。按「移動」可捲動看板，按「完成」可收起工具列。

頁首和留白的筆跡跟著頁面捲動，貼文標記跟著貼文。等「已儲存」再離開。跨裝置接續教學或匯入含全頁筆跡的課程 ZIP 前，請先更新接收端。

## 電子白板畫筆

教師在看板功能表旁按「畫筆」，從下方選擇畫筆、螢光筆、步驟、箭頭或圖章。點一下放一個編號，拖曳可畫箭頭。六款圖章可重複蓋印。

iPad 可用 Apple Pencil。開啟「只用觸控筆書寫」後用手指捲動。授課教師可設定協同教師畫記與學生顯示。學生只能觀看，前景看板通常數秒內更新。

等候顯示「已儲存」再換頁。完整備份與課程 ZIP 都包含筆跡。暫時隱藏不會刪除，舊備份沒有筆跡仍可匯入。

### 課堂示範

1. 在功能表旁按「畫筆」。下方可選畫筆、螢光筆、顏色、粗細或橡皮擦。用「移動」捲動，按「完成」收起工具列。
2. 選「步驟」，每點一下自動加 1。需要重新編號時可從 1 開始。「箭頭」可單點或從起點拖至目標。選「蓋章」後點選好寶寶、冠軍、皇冠、太棒了、加油或創意，再點牆面。
3. iPad 使用 Safari。開啟畫筆設定的「只用觸控筆書寫」，用 Apple Pencil 畫記，手指移動。未開啟時可用手指或滑鼠。
4. 授課教師可在畫筆設定切換「允許協同教師畫記」及「學生端同步顯示」，兩項預設開啟。學生只有檢視權。每次放筆後自動儲存，學生端依看板重新整理頻率同步，前景通常約 3 秒，實際依網路而定。
5. 「此裝置顯示筆跡」只影響自己的畫面。可復原、重做，或確認後清除全部。每板上限 800 筆、24,000 個座標點及序列化資料 55 萬字元，先達者為準。
6. 等「已儲存」再切換看板或關閉。若提示未儲存，請連線後重試。兩位教師同時改動時，先寫入的內容保留，另一端會提示重新畫記。
7. 筆跡隨看板保存。課程 ZIP 可攜帶筆跡、編號與設定，匯入後會重新對應欄位及貼文。隱藏筆跡也會進入教師匯出檔，分享前請先核對內容。舊版備份可正常開啟。

## 影音貼文與看板容量

新增貼文時按「影音檔案」，選擇 MP4（建議 H.264／AAC）或 MP3，先預覽再發佈。按播放後可快轉、調速及全螢幕播放。

影音單檔最多 1 GB，每個看板共用 3 GB。教師可在「功能開關」查看容量、整理未引用的檔案或取消未完成的上傳。

預設允許教師上傳。學生上傳及下載須分別開啟，仍依原有分組及投稿權限。下載開關僅管理下載按鈕，無法防止錄製。

每篇附件合計最多 1 GB，非影音單檔維持 100 MB。1 GB 以 1,024³ 位元組計算。附件、背景、回收區和上傳預留共用看板額度。達 80% 及 90% 時提示，超額不接受新檔，既有資料保留。可按容量排序，確認後釋放未引用項目。釋放只取消看板引用，不會清除歷史備份、共用的原始檔或直接回收電腦及雲端硬碟空間。

搬移教材請匯出課程 ZIP，匯入時會檢查檔案大小及摘要，重建影音關聯和權限。舊課程未設定影音權限時，學生上傳和下載預設關閉。請保留原始檔，確認新看板能播放後再交接。課程分享包僅供教學交流，請勿公開含個資的檔案。

首次使用建議先試播一段短片。不同裝置可解碼的影片格式不同。若遇播放問題，請改用 H.264 影像與 AAC 音訊的 MP4，音訊可單獨使用 MP3。

## 軟體更新與使用說明

在授課電腦的 Windows 啟動程式按「軟體更新」，檢查更新並在下課後安裝。沿用原有網址與資料，不必移除舊版。

## iPad 掃碼直達指定看板

1. 老師登入後開啟要上課的看板，在 **功能與設定 → 班級 QR 碼** 按 **全螢幕投影**。啟動程式的 QR 碼也可以繼續使用，適合讓學生自行選課。
2. 學生用 iPad 相機掃描，點選連結，在 Safari 以 Google 或新北市教育帳號登入。首次加入時請輸入**這張看板 QR 碼旁的六位數班級代碼**。不用先掃啟動程式的碼。
3. 公網 IP 模式下，停止再啟動看板後，請重新開啟投影，並換掉先前下載的 PNG 或 PDF。分享指定課程時，用 **分享與匯出 → 複製看板連結**。連結只供本次上課使用，請勿公開張貼。

[霧藍版第 13 頁](https://coollinyoung.github.io/cloudlogin-mypad/MyPad-Workshop.html#13) · [墨綠版第 13 頁](https://coollinyoung.github.io/cloudlogin-mypad/MyPad-Workshop-forest.html#13)

欄位版面會隨欄名自動加寬。[霧藍版第 16 頁](https://coollinyoung.github.io/cloudlogin-mypad/MyPad-Workshop.html#16) · [墨綠版第 16 頁](https://coollinyoung.github.io/cloudlogin-mypad/MyPad-Workshop-forest.html#16)　可切換「自動欄寬」與「增加欄位」兩張示範圖。

## 教材雙份備份與還原

教室擁有者在看板運作時開啟「資料與備份」或教師電腦的「我的看板」，另行授權 Google Drive。在啟動程式按「匯出備份 ZIP 到 Google Drive」，或在「我的看板」按「備份 ZIP 到本機與 Google Drive」，即可把同一份完整 ZIP 存到教師電腦和「我的雲端硬碟 → MyPad」。登入 MyPad 不會自動上傳教材。 [Google Drive 授權、雙份備份與還原說明](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/GOOGLE-DRIVE.md)

第 52 頁示範授權，第 53 頁核對本機與雲端備份，第 54 頁說明本機 ZIP 匯出與還原。第 55 頁示範如何核對備份與開啟下載資料夾。 [霧藍版](https://coollinyoung.github.io/cloudlogin-mypad/MyPad-Workshop.html#52) · [墨綠版](https://coollinyoung.github.io/cloudlogin-mypad/MyPad-Workshop-forest.html#52)

## 便利貼多人共貼與分組權限

老師在「功能表 → 功能開關 → 教學活動」開啟「多人共貼便利貼」。新增或打開一篇便利貼白板，確認「這篇開放多人共貼」已勾選。請同組學生各自打開同一篇白板，輸入想法並按「保存便利貼」。

指定組別的欄位只讓該組參與。共用欄位中，教師發的白板可供全班共貼，分組學生發的白板限本人和同組同學。已分組的看板上，未分組學生發的白板只限本人及教師操作。學生只能修改、移動、縮放或刪除自己的便利貼，教師可管理全部。

關閉單篇共貼後，僅教師和仍有投稿權的原作者可貼。關閉看板的「多人共貼便利貼」會套用到所有貼文。兩項預設開啟，仍受便利貼白板總開關、活動時間、欄位與投稿權限限制。

[專案](https://github.com/coollinyoung/cloudlogin-mypad) · [正式版](https://github.com/coollinyoung/cloudlogin-mypad/releases/tag/v1.0.36) · [Windows 安裝程式](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.36/MyPad-School-Login-Setup-1.0.36-x64.exe) · [安裝檔校驗](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.36/SHA256.txt) · [完整離線包](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.36/MyPad-School-Login-1.0.36-docs-r1.zip) · [獨立 SHA-256](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.36/MyPad-School-Login-1.0.36-docs-r1.sha256.txt) · [研習網站](https://coollinyoung.github.io/cloudlogin-mypad/START-HERE.html) · [藍色簡報](https://coollinyoung.github.io/cloudlogin-mypad/MyPad-Workshop.html) · [綠色簡報](https://coollinyoung.github.io/cloudlogin-mypad/MyPad-Workshop-forest.html) · [雙配色 HTML 下載](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.36/MyPad-School-Login-Workshop-v1.0.36-docs-r1.zip) · [簡報校驗](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.36/MyPad-School-Login-Workshop-v1.0.36-docs-r1.zip.sha256) · [PowerPoint（v1.0.10）](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.10/MyPad-Workshop-1.0.10.pptx) · [操作說明](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/WINDOWS-PILOT.md) · [共貼教學](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/STICKY-SHARING.md) · [驗收紀錄](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/ACCEPTANCE.md) · [公開驗收](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/releases/v1.0.36-docs-r1-publication.json)

[本版驗收範圍](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/releases/v1.0.36.md)

按「測試學生」再選「測試學生分組」，獨立的 12 位測試學生可手動、依序或亂數分組。按「選擇測試學生」試用，再按「返回授課教師」。練習只留在目前分頁。教師可從「班級與資料」的學生總表按「移除」並確認，取消該生在此看板的資格與分組，保留帳號、作品及其他看板。在「已移除的學生」按「還原」後請重新分組。 [操作說明](TEST-STUDENTS.md)

Windows v1.0.36 請直接使用[本機啟動及 iPad 部署](SCHOOL-ROLLOUT.md)。新主機用本機隨機金鑰的雜湊建立識別碼，僅允許私人 IPv4 的 HTTPS 看板。Google 登入時核對實際來源，確認後才回傳加密身分。這類主機不能代管憑證、冒用舊校名或取得公網授權。以下登記與認領流程只供舊版或命令列主機維護。

使用 Windows 安裝程式的老師請讀 [iPad 操作說明](WINDOWS-PILOT.md)。以下為維運人員的固定網址主機與命令列流程。Windows 主機安裝 MyPad v1.0.36 後，開啟「MyPad」捷徑，能在「MyPad登入」視窗設定 HTTPS。全新教室由講師在教師主機先登入，首個成功登入的帳號會成為授課教師。之後才開放學員看板碼。下方認領連結僅適用於命令列主機。請勿同時在同一 IP、連接埠啟動兩個服務。

## 校方準備

Windows 主機若已有核准的真實 IP，請使用[公網全班掃碼流程](WINDOWS-PILOT.md#指定電腦的真實-ip)。以下固定內網和命令列設定只適用於舊版命令列主機。

- 先取得校方同意，由資訊組指定測試教師、主機固定內網 IPv4、連接埠及准許的教學網段。驗收請使用成年教師本人的帳號與合成教材。
- 平板要能連到教師主機，並信任該內網 IP 的 HTTPS 憑證。請檢查 Wi-Fi 裝置隔離及 Windows 防火牆。不要將校內服務開放到公網，不要略過憑證警告。
- Google 路徑需要瀏覽器可連線到登入站及 Google，教師主機可向登入站發出 HTTPS 請求。新北路徑需要瀏覽器及主機能連到新北官方服務。Workspace 若受限制，請資訊組核對 MyPad Login Lab 網頁用戶端的基本登入權限。
- 由維運方管理共用 Google 用戶端。學校取得的是本機專用註冊檔，教師無須申請 Google OAuth 或提供密碼。共用登入服務只負責確認身分。Windows 主機另行取得 Drive 授權並備份。Windows 啟動器可手動檢查、下載及確認安裝更新。

## 教師主機啟動

先依 [README](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/README.md#開發與測試) 完成建置。離線時可參考 第 19 節。以下為校內示例，`school-a-01` 與網段須改成校方核准值。將維運人員交付的專屬設定安全存放在 `.local/hosts/school-a-01.json`。限制 Windows 檔案權限，只開放給校方管理者與執行服務的帳號。憑證私鑰與主機設定都不可加入 Git 或交給學生。

```powershell
$env:LAB_CERT = 'C:\MyPadSchool\private\school.crt'
$env:LAB_TLS_KEY = 'C:\MyPadSchool\private\school.key'
$env:LAB_CLIENT_CIDRS = '192.168.20.0/24,192.168.21.0/24'
npm.cmd run lan -- school-a-01
```

主機只監聽設定檔中的介面，並依實際連線來源檢查網段。憑證需包含登記的 IP。沒有憑證時只允許 `127.0.0.1` 產生臨時開發憑證，用於本機程式檢查。登入前請提供受信任的憑證。示範代號 `campus-a` 僅限本機，不可在 iPad 輸入教師電腦的 127.0.0.1。

Windows 教師主機請直接使用啟動器的「登入身分」。本機指派優先於自動辨識資格，時間限制優先於指派。設定以主機為單位，會隨教室資料保留。詳見[登入身分與上課時間](WINDOWS-PILOT.md#登入身分與上課時間)。

以下僅供命令列主機使用。首次執行時，主機終端機會顯示一般看板網址，以及 **兩條僅供首位教師使用的認領連結**。由校方核定的教師在可信任的裝置挑一條使用，10 分鐘內發起，請勿分享、截圖或將終端輸出寫入紀錄。Google 認領需完成本人確認。新北認領需取得教師資格。認領開始後連結即消耗，若中途取消且尚無擁有者，停止並重新啟動教師主機取得新連結。完成後只分享一般看板網址。

其他 Google 教師須先登入，由管理者當面核對本人及「登入帳號資訊」內的帳號識別碼。停止主機後可用下列指令授予或撤銷建課資格，再重新啟動。撤銷額外建課資格不改變既有看板所有權或協同教師權限，相關權限請另行核對。

```powershell
node tools/teacher.mjs school-a-01 grant 'google:替換成64位識別碼'
node tools/teacher.mjs school-a-01 revoke 'google:替換成64位識別碼'
```

每台教師主機資料位於 `.local/data/主機代號/`。請勿使用其他版本的資料路徑或備份。停用服務後按 Ctrl+C 停止主機，依校方規定保存或清除教室資料與憑證。其他版本的設定、課程與網址各自保留。

## 共用服務維運

下列操作僅限共用登入站維運人員。請勿變更其他版本的部署。

1. 在獨立 Cloudflare Pages 專案 `mypad-login-lab` 使用 D1 綁定 `DB`。已有設定時保留受管的 `wrangler.jsonc` 和原登記表。首次建置才複製 `wrangler.example.jsonc`，填入測試用 D1 ID 和 Google 網頁用戶端 ID。檔案請保持標準 JSON。第一階段舊版配對的選用設定 `LAB_KEY_SHA256` 及其本機密鑰需另行安全保管。
2. 現行 Google 專案目標對象為外部，發布狀態為測試。此站只用基本登入，依 [Google 的基本登入例外](https://support.google.com/cloud/answer/15549945?hl=zh-Hant) 無須加入測試名單。若日後要求其他 OAuth 範圍，需重新評估。校方 Workspace 政策仍適用。跨校全面正式部署前請依 [OAuth 政策](https://developers.google.com/identity/protocols/oauth2/policies) 備妥獨立正式環境與品牌、網域驗證，切勿將測試狀態描述為 Google 已核准正式發布。驗證採用 [Google Identity Services](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token)。來源為 `https://mypad-login-lab.pages.dev`，固定 POST 回傳網址為 `https://mypad-login-lab.pages.dev/auth/google/callback`。服務以 Google 公鑰驗證身分，這條路徑不需要在教師主機放置 Google 用戶端密鑰。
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

5. 停辦時先確認現有使用者仍有可用的登入方式。執行 `node tools/register.mjs school-a-01 --disable` 後重新部署共用站，可停止這台主機新建與兌換 Google 請求。已登入的本機工作階段會獨立存在。遇到錯誤身分應立即停止教師主機、保護資料並核對紀錄。

## 登入結果如何回到校內

- 教師主機建立短效金鑰對及一次性挑戰，將身分交接綁定原主機、原看板、瀏覽器 Cookie 與分頁亂數。連結帳號時另外綁定新北登入狀態。
- 登入站核對 Google 簽章、簽發者、用戶端、時間、nonce 與防偽欄位，並顯示登記的學校與帳號。使用者確認後，登入站才將加密封包透過 [postMessage](https://developer.mozilla.org/en-US/docs/Web/API/Window/postMessage) 傳給指定來源。原分頁核對視窗、來源與請求編號。
- 原主機向外兌換加密封包的雜湊，成功後才使用暫存私鑰解密並建立校內工作階段。兌換只可成功一次。登入站不會向內網發送請求。過期、取消、錯誤分頁及停用主機均須重新開始。
- 共用站的 D1 只保留短效流程資料，不寫入 Google 權杖、姓名、電子郵件或教材。交接有效期五分鐘，過期資料在下次建立同類請求時清理。教學身分、課程及附件留在校內主機。瀏覽器與主機不得記錄密鑰或完整請求本文。
- 舊主機另有 10 分鐘的公開憑證下載。共用站存放公開憑證、主機代號、登記資料雜湊、下載碼雜湊及效期。每台主機只有一個有效下載碼。更新碼會取代舊碼，停止服務時嘗試撤銷，逾時一律拒絕下載。新的上傳會清理過期紀錄。

## 以 36 位學生為例

1. 老師開啟「功能表」→「班級與資料」→「學生分組與欄位投稿權限」。學生須登入並加入本看板，總表會在姓名旁顯示組別或「未分組」。教師不列入分組。
2. 輸入 6 組。選「順序分組」時，第 1 到 6 位加入的學生為第一組，第 7 到 12 位為第二組，依此類推。以首次加入本看板為準，重新登入不會改變順序。「亂數分組」會先打亂名單。兩種方式的人數差最多 1 人。
3. 保留「補齊各組專屬欄位」並按「自動分組」。已有分組時請先確認。若只想調整幾人，可勾選學生後手動套用。重新分組保留舊貼文與欄位。
4. 核對各欄的投稿權限。學生可以在自己組和全班共用欄位投稿。別組的「＋」會消失，新增和移動貼文時也不能選擇別組。若原有欄位明確設為全班共用，請依需求改為指定組別。教師仍可跨組投稿。

組數上限為已加入的學生人數，最多 50 組。
