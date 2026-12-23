# MyPad｜Windows 主機與 iPad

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

## 啟動程式的「資料與備份」

新版側欄依序列出「教學空間」、「HTTPS 連線」、「登入身分」、「資料與備份」與「軟體更新」。原有登入方式、教師身分、教室網址、憑證與教材沿用原設定。

1. **本機備份**　啟動看板，以原教室擁有者登入。在「資料與備份」按「匯出完整備份 ZIP」。不用授權 Drive。檔案包含看板、貼文、留言、名單、附件與背景，請妥善保管。
2. **本機還原**　請先結束授課，保持看板運作。按「匯入備份 ZIP」選檔。程式檢查檔案與原教室擁有者後，請核對摘要。取消會保留現況。確認後看板停止，原教室另存於名稱含有 `-before-restore-` 的資料夾。重新啟動後登入並核對附件。換機後若身分識別碼不同，請改用教師課程 ZIP。
3. **雙份備份**　先授權 Google Drive，核對「已連接」旁的帳號，再按「匯出備份 ZIP 到 Google Drive」。等到檔案大小與 SHA-256 核對成功，才停止看板。
4. **更新前核對**　「軟體更新」的「開啟更新前備份」只會開啟本機備份資料夾。請先手動匯出 ZIP，確認檔名及日期。「開啟下載資料夾」則顯示更新安裝檔。

[霧藍版第 54 頁](https://coollinyoung.github.io/cloudlogin-mypad/MyPad-Workshop.html#54) · [墨綠版第 54 頁](https://coollinyoung.github.io/cloudlogin-mypad/MyPad-Workshop-forest.html#54)

## 在檔案總管找到安裝檔

開啟「MyPad登入」，選「軟體更新」，按 **開啟下載資料夾**。檔案總管會選取本次已核對的安裝檔。重新開啟 MyPad 後，即使未連網或已是最新版，也會選取最近下載的安裝檔。首次使用若沒有安裝檔，會開啟空的資料夾。

這個按鈕只查看檔案。教材備份請到「資料與備份」查看。要更新主機，請在課後備份並停止看板，再按「安裝更新」。

[霧藍版第 55 頁](https://coollinyoung.github.io/cloudlogin-mypad/MyPad-Workshop.html#55) · [墨綠版第 55 頁](https://coollinyoung.github.io/cloudlogin-mypad/MyPad-Workshop-forest.html#55)

## 欄寬隨欄名自動調整

在「欄位」版面，短欄名維持「看板外觀」選定的標準或寬版寬度。欄名太長時，只有該欄會自動加寬，讓標題、貼文數和操作按鈕都排在同一行。改回短名稱後就會縮回原寬。

1. 在「看板工具」選「增加欄位」，輸入「提問」。
2. 點欄名右側的「⋯」選「修改名稱」，試改成「結構化提示詞」或「各組討論結果與課堂心得分享」。
3. 左右滑動看板或按底部箭頭逐欄移動。鍵盤可用 Page Up 和 Page Down。若單欄比視窗寬，可分段捲動到欄尾。

v1.0.16 已修正窄螢幕放大至 150% 時的翻頁距離，欄位放得下時，按一次即可對準下一欄。長貼文與分組提示會留在欄內。其他版面、看板網址、教材及權限設定維持不變。

[霧藍版第 16 頁](https://coollinyoung.github.io/cloudlogin-mypad/MyPad-Workshop.html#16) · [墨綠版第 16 頁](https://coollinyoung.github.io/cloudlogin-mypad/MyPad-Workshop-forest.html#16)　可切換「自動欄寬」與「增加欄位」兩張示範圖。

## 核對協同管理的看板

在「登入身分」選擇帳號後，清單顯示「我的看板」使用的標題。「我擁有的」只供核對，無須勾選。已加入或已指派的看板可直接勾選，尚未加入的請展開「其他可指派的看板」。剛更改看板名稱後，按「重新整理名單」取得最新標題。

## 「我的看板」的 Google Drive 按鈕

在教師電腦登入「我的看板」。舊教室若顯示「確認授課教師」，請到啟動程式「資料與備份」核對本次登入的老師，按「授權 Google Drive」並確認。已有可用授權時可沿用。

切回原本的「我的看板」，核對備份帳號。按「備份 ZIP 到本機與 Google Drive」可保存兩份教材。要還原時按「從 Google Drive 匯入備份 ZIP」，核對檔名與日期，再按「匯入並檢查」。最後回教師主機確認還原。

若兩個按鈕仍呈灰色，請核對是否在教師主機使用剛才確認的登入視窗。重新登入、取消確認、變更角色或停止看板後，舊教室須重新確認。僅有相同信箱、另一台裝置或另一個登入工作階段都無法沿用。已有教室擁有者時，整機備份仍由原擁有者操作。看板歸屬與學生、協同教師的權限不變。

[霧藍版第 52 頁](https://coollinyoung.github.io/cloudlogin-mypad/MyPad-Workshop.html#52) · [墨綠版第 52 頁](https://coollinyoung.github.io/cloudlogin-mypad/MyPad-Workshop-forest.html#52)

教室擁有者在看板運作時開啟「資料與備份」或教師電腦的「我的看板」，另行授權 Google Drive。在啟動程式按「匯出備份 ZIP 到 Google Drive」，或在「我的看板」按「備份 ZIP 到本機與 Google Drive」，即可把同一份完整 ZIP 存到教師電腦和「我的雲端硬碟 → MyPad」。登入 MyPad 不會自動上傳教材。確認畫面顯示兩份檔案的大小和 SHA-256 相符後，再停止看板。若雲端上傳失敗，先按「開啟本機備份資料夾」確認備份。

還原前請結束授課，在原主機選「從 Google Drive 匯入備份 ZIP」。確認檔名與日期，再同意停止並還原。還原後請重新啟動、登入、檢查附件及授權 Drive。

啟動看板並完成教師登入後，在「教學空間」按「Google Drive 備份」，或從「資料與備份」進入。請先完成授權，再按「匯出備份 ZIP 到 Google Drive」。操作完成後再停止看板。[查看檔案位置、失敗處理及還原說明](GOOGLE-DRIVE.md)

## 在哪裡可以看到版權宣告

- **Windows 啟動器**　開啟「MyPad登入」，查看左下角版本號下方。視窗較矮時可向下捲動。
- **我的看板**　登入後往下捲到側欄底部，在帳號操作下方查看。
- **功能與設定**　進入看板後開啟功能表。電腦版署名位於左側選單下方，窄螢幕則位於設定視窗底部。

三處均顯示「© 2026 MyPad」、「MyPad由板橋國小 楊凱文製作」與 [coollinyoung@gmail.com](mailto:coollinyoung@gmail.com)。點選信箱可開啟預設郵件程式。若未設定郵件程式，可複製地址使用。寄信時請勿附上學生個資、班級連結或登入憑證。

在「MyPad登入」選「軟體更新」→「檢查更新」→「下載更新」。下課後先備份再停止看板，然後按「安裝更新」。若使用舊版且尚未連接 Drive，可先停止看板，再複製整個教室資料夾備份。用原 Windows 帳戶覆蓋安裝，不移除舊教室。重新開啟後確認 v1.0.35、原有看板與附件。主機位址與憑證設定沿用原值，重新啟動看板後請使用當次的班級連結。

[本機測試](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/releases/v1.0.35-validation.json) · [正式發布後公開下載與線上更新驗收](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/releases/v1.0.35-docs-r1-publication.json)

## 便利貼多人共貼與分組權限

老師在「功能表 → 功能開關 → 教學活動」開啟「多人共貼便利貼」。新增或打開一篇便利貼白板，確認「這篇開放多人共貼」已勾選。請同組學生各自打開同一篇白板，輸入想法並按「保存便利貼」。

指定組別的欄位只讓該組參與。共用欄位中，教師發的白板可供全班共貼，分組學生發的白板限本人和同組同學。已分組的看板上，未分組學生發的白板只限本人及教師操作。學生只能修改、移動、縮放或刪除自己的便利貼，教師可管理全部。

關閉單篇共貼後，僅教師和仍有投稿權的原作者可貼。關閉看板的「多人共貼便利貼」會套用到所有貼文。兩項預設開啟，仍受便利貼白板總開關、活動時間、欄位與投稿權限限制。

[專案](https://github.com/coollinyoung/cloudlogin-mypad) · [正式版](https://github.com/coollinyoung/cloudlogin-mypad/releases/tag/v1.0.35) · [Windows 安裝程式](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.35/MyPad-School-Login-Setup-1.0.35-x64.exe) · [安裝檔校驗](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.35/SHA256.txt) · [完整離線包](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.35/MyPad-School-Login-1.0.35-docs-r1.zip) · [獨立 SHA-256](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.35/MyPad-School-Login-1.0.35-docs-r1.sha256.txt) · [研習網站](https://coollinyoung.github.io/cloudlogin-mypad/START-HERE.html) · [藍色簡報](https://coollinyoung.github.io/cloudlogin-mypad/MyPad-Workshop.html) · [綠色簡報](https://coollinyoung.github.io/cloudlogin-mypad/MyPad-Workshop-forest.html) · [雙配色 HTML 下載](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.35/MyPad-School-Login-Workshop-v1.0.35-docs-r1.zip) · [簡報校驗](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.35/MyPad-School-Login-Workshop-v1.0.35-docs-r1.zip.sha256) · [PowerPoint（v1.0.10）](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.10/MyPad-Workshop-1.0.10.pptx) · [操作說明](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/WINDOWS-PILOT.md) · [共貼教學](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/STICKY-SHARING.md) · [驗收紀錄](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/ACCEPTANCE.md) · [公開驗收](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/releases/v1.0.35-docs-r1-publication.json)

[本版驗收範圍](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/releases/v1.0.35.md)

## MyPad 免啟用碼版 v1.0.35 教師研習 · 文件修訂 1

[研習首頁](https://coollinyoung.github.io/cloudlogin-mypad/START-HERE.html) · [播放霧藍版](https://coollinyoung.github.io/cloudlogin-mypad/MyPad-Workshop.html) · [播放墨綠版](https://coollinyoung.github.io/cloudlogin-mypad/MyPad-Workshop-forest.html) · [程式下載區](https://coollinyoung.github.io/cloudlogin-mypad/START-HERE.html#download) · [Windows 安裝程式](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.35/MyPad-School-Login-Setup-1.0.35-x64.exe)

兩色各 56 頁。封面可直接下載本版的 Windows x64 安裝程式。按「開始研習」進入目錄，按「安裝教學」跳到第 4 頁。老師先用 Google 或新北市教育帳號登入，再邀請學員掃碼，一起完成第一面共學牆。

| 教材 | 下載 | 校驗 |
|---|---|---|
| 單檔 HTML | [霧藍版](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.35/MyPad-Workshop-blue-docs-r1.html) · [墨綠版](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.35/MyPad-Workshop-forest-docs-r1.html) | [發布驗收](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/releases/v1.0.35-docs-r1-publication.json) |
| 雙配色簡報 | [簡報 ZIP](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.35/MyPad-School-Login-Workshop-v1.0.35-docs-r1.zip) | [SHA-256](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.35/MyPad-School-Login-Workshop-v1.0.35-docs-r1.zip.sha256) |
| 完整離線部署包 | [離線 ZIP](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.35/MyPad-School-Login-1.0.35-docs-r1.zip) | [SHA-256](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.35/MyPad-School-Login-1.0.35-docs-r1.sha256.txt) |

**投影與分享**　點封面 QR 碼放大，掃描後開啟研習首頁。按「程式下載碼」或簡報工具列的「下載」，可複製安裝檔連結，或放大下載區的 QR 碼並另存 PNG。按 Esc 返回。學生用瀏覽器加入課程，只有教師電腦需要安裝程式。上課用的班級 QR 碼由教師主機另行產生。

**離線使用**　下載任一 HTML 即可播放，圖片與 QR 碼都隨檔保存。教師部署與完整離線包共用一個 ZIP，內含 v1.0.35 安裝程式和前版 v1.0.10 的 15 頁 PowerPoint。完整解壓後開啟 START-HERE.html。對外下載與帳號登入需要網路。

本版支援 iPad 在 Safari 直接掃碼進入指定看板。保留舊附件、原有網址與資料。[公開下載與 QR 碼驗收](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/releases/v1.0.35-docs-r1-publication.json) 獨立保存於離線包之外。

**[歷史四版本交付清單](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/FINAL-DELIVERY-ALL.md)**　[PDF 列印版](https://raw.githubusercontent.com/coollinyoung/cloudlogin-mypad/main/docs/delivery/MyPad-20261216.pdf) · [HTML 網頁版](https://coollinyoung.github.io/cloudlogin-mypad/delivery/MyPad-20261216.html) · [TXT 純文字版](https://raw.githubusercontent.com/coollinyoung/cloudlogin-mypad/main/docs/delivery/MyPad-20261216.txt) · [ZIP 三檔合集](https://raw.githubusercontent.com/coollinyoung/cloudlogin-mypad/main/docs/delivery/MyPad-20261216.zip) · [HTML 原檔](https://raw.githubusercontent.com/coollinyoung/cloudlogin-mypad/main/docs/delivery/MyPad-20261216.html) · [測試學生分組、移除與還原學生](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/TEST-STUDENTS.md)

按「測試學生」再選「測試學生分組」，獨立的 12 位測試學生可手動、依序或亂數分組。按「選擇測試學生」試用，再按「返回授課教師」。練習只留在目前分頁。教師可從「班級與資料」的學生總表按「移除」並確認，取消該生在此看板的資格與分組，保留帳號、作品及其他看板。在「已移除的學生」按「還原」後請重新分組。 [操作說明](TEST-STUDENTS.md)

Windows x64 1.0.35　·　在家或在校可直接開啟教室

[下載安裝程式](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.35/MyPad-School-Login-Setup-1.0.35-x64.exe) · [完整離線部署包](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.35/MyPad-School-Login-1.0.35-docs-r1.zip) · [獨立 SHA-256 校驗檔](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.35/MyPad-School-Login-1.0.35-docs-r1.sha256.txt)

**免啟用碼**　使用家中或校內路由器分配的內網 IPv4 即可開課。舊版若卡在啟用畫面，請直接使用相同 Windows 帳戶安裝 v1.0.35，無須先啟用或移除舊版。若只看到未核准的公網 IP，請連上家用路由器或學校內網，按「重新偵測」。虛擬網卡與 VPN 不列入選項。

自己備課時只需要一台連網的 Windows 電腦。使用平板時可參考 [iPad 集中部署](SCHOOL-ROLLOUT.md)。

## 一、老師在 Windows 開啟 MyPad

1. 核對安裝程式來源與 SHA-256，執行 MyPad-School-Login-Setup-1.0.35-x64.exe。若已安裝舊版，請先停止看板、備份、關閉程式，以相同 Windows 帳戶覆蓋安裝。安裝檔未簽章。開啟藍色 MyPad 捷徑，確認視窗標題為「MyPad登入」。
2. 直接進入「教學空間」。第一次啟動時，程式在本機建立並加密保存主機識別資料，無須先申請或輸入任何主機代碼，也不用自行申請 Google OAuth。已使用的教室沿用原有主機設定與資料。
3. 使用 iPad 時，請讓 Windows 與 iPad 連上可互通的區域網路，且兩端都可上網。按「重新偵測」，在 **教學空間 → 選擇教師主機的 IP** 點選 iPad 可連到的位址。同一張網卡有多個 IPv4 時會分開列出。首次偵測若只有一個內網選項且沒有其他可選位址，程式會預選。以後會記住上次成功使用的內網網卡、IP 和網段長度。若原位址消失，須重新指定。
4. 若選擇教師主機的「真實IP」，全班學生使用同一個看板碼，畫面不會要求輸入學生 IP。若使用原 IP 同網段模式，請將「進階設定」內的「限定一台 iPad」留空，預設範圍為同一子網，最多 /24。內網的單台限制只供個別測試。
5. 按 **啟動並開啟我的看板**。已有授課教師的教室也可按 **啟動並產生 QR Code**。看見「看板運作中」後保持視窗開啟。程式只監聽選定的 IP 和 TCP 8943，主機 HTTPS 驗證通過且已完成首位教師登入，才會顯示看板碼。請勿將畫面、班級代碼或 QR Code 公開轉傳。

### 原 IP 模式的 Windows 信任

1. 啟動器只會開啟目前網卡的看板入口。首次使用若 Windows 尚未信任該根憑證，請核對名稱、IP、到期日、SHA-256 指紋及校方規定，再決定是否信任。Windows 可能另行詢問是否加入根憑證，範圍限目前使用者。若需比對，可先按「取消」，到左側 **HTTPS 連線** 核對後按「設定 Windows 信任」。取消不會停止班級看板。
2. 在預設瀏覽器選 Google 或新北市教育帳號登入。**全新教室由講師先在教師主機完成登入，第一個成功登入的帳號會成為授課教師並擁有預設看板。** 此前學員裝置尚不能進入教室，啟動器暫不提供看板碼與複製網址。取消或驗證失敗可以重試。請先確認「我的看板」上顯示的登入身分。若瀏覽器仍顯示憑證警告，請勿繼續，請資訊組檢查信任設定。
3. 關閉瀏覽器後，在「教學空間」按 **開啟我的看板** 可重新開啟，無須停止或重新發碼。授課期間可將啟動器最小化。關閉運作中的啟動器會詢問是否停止，選「繼續授課」保留連線。
4. **資料與備份** 可查本機保存的看板總數、啟動器版本、看板版本及資料夾。需要另外複製資料夾時先按「停止看板」，再複製完整教室資料夾至校方核准位置。請勿公開上傳教室資料，或混入其他版本的資料。

![首次登入前的主機畫面，圖中資料為示意](first-teacher.png)

### 登入身分與上課時間

全新教室只會自動指定一次。原教室升級、保留資料重裝、重新開機或手動更換身分，都不會重選首位教師。若舊教室需要指定講師，請在下方選「授課教師」並勾選需要管理的看板。

1. 先啟動看板，請授課教師與協同教師各自登入。回到 Windows 啟動器左側按 **登入身分**，再按 **重新整理名單**。這項功能限教師電腦操作。請勿把解鎖的主機交給學生，管理名單時請暫停投影。
2. 在 **登入帳號** 選擇帳號，核對登入方式、姓名、信箱及識別碼末八碼。未指派的帳號須在登入有效期間選取。姓名相同不代表同一帳號。
3. 選擇身分及看板，按 **套用身分 → 確認套用**。該使用者在「我的看板」重新整理即可查看，已受時間限制的登入仍維持學生身分。

| 身分 | 可以做什麼 |
| --- | --- |
| 授課教師 | 建立課程、管理自己擁有的看板。要共同管理既有的預設看板或其他教師看板，請一併勾選。 |
| 協同教師 | 至少勾選一個看板，可協助管理指定看板的欄位與貼文。不能建立、複製或刪除看板，也不能指定其他教師。 |
| 學生 | 以班級代碼加入看板，依課程設定參與活動。手動改成學生會撤銷協同管理權，保留原有課程和作品。 |

**全班上課時**，先確認老師已登入，再按 **新登入一律為學生 → 從現在起**，或按 **指定時間**，填寫未來的臺北日期與時間，再按 **套用時間**。例如設定上午 8 點，7 點 59 分登入的老師可以繼續教學，8 點整起才完成登入的人都會以學生身分進入，包括重新登入的老師。Google 與新北市教育帳號都適用。時間依教師電腦判斷，請保持主機時間正確。

**下課時**，若下一班需要依帳號權限登入，按 **解除限制**。先前被限定為學生的使用者須登出 MyPad 再登入才會恢復。關閉啟動器或重新開機不會自動解除。時間限制只影響新登入，不會重設已指派的身分或更換看板擁有者。

### 指定電腦的真實 IP

1. 選擇 **已核准公網 IP · 全班掃碼**，按 **啟動並產生 QR Code**。核准對象是教師電腦。不同平板可以來自不同可互通網段，也能共用學校的網路出口。
2. 第一次使用時，到 **HTTPS 連線** 按 **匯出全班憑證描述檔** 交資訊組派送 14 天 MyPad 憑證。若沒有 MDM，可依下一節用憑證下載碼個別安裝。已信任同一張有效憑證的裝置可直接繼續。
3. 想讓學生選課時，請回到啟動程式的「教學空間」，按 **放大看板碼** 投影。學生掃碼後可從「我的看板」選課。
4. 想讓學生直接進入某堂課時，請以該看板的教師身分開啟 **功能與設定 → 班級 QR 碼**。學生用 iPad 相機掃碼，在 Safari 用 Google 或新北市教育帳號登入，無須先掃啟動程式的碼。首次加入請輸入這張 QR 碼旁的六位數代碼。啟動程式顯示的代碼可能屬於另一個看板。
5. 按 **停止看板** 便會讓當次入口和瀏覽器通行憑證失效。重新啟動後請重新開啟班級 QR 碼，若使用下載的圖片或 PDF，也請重新下載。原課程與班級資料保留。

網卡名稱可以自訂，能否使用以教師主機登記與實際位址為準。若顯示未核准或公網 IP 已變更，請資訊組聯絡維運人員。無法核對時先確認網路，再按「重新偵測」。公網運作期間約每兩分鐘重新核對，失去核准或核對逾時會停止看板。程式不會設定防火牆或路由器。

### 複製網址或換網卡

啟動程式的 **複製連線網址** 對應「我的看板」入口。要分享指定課程，請由老師在該看板的 **分享與匯出 → 複製看板連結** 取得完整連結。公網連結包含當次班級入口，請只分享給班級成員。開啟後 Safari 會移除入口資訊，直接複製瀏覽器網址列無法讓新裝置加入。

需要改用另一張網卡時，先告知已連線的使用者，再按 **切換網卡 → 停止並選擇網卡**。選好後重新啟動。取消會保持原連線。若 IP 改變，原網址不再適用，請重新核對憑證、派送 iPad 描述檔及更新捷徑。更換網卡不會清除教室資料。

## 二、原 IP 模式在 iPad 首次設定 HTTPS

使用專屬網址請跳過本節。

1. 只在需要設定平板時，到「HTTPS 連線」按「產生下載碼」。新主機只在同一區域網路提供短效 HTTP 下載，僅傳送公開憑證，實際看板仍使用 HTTPS。舊主機可繼續使用 mypad-login-lab.pages.dev 的下載連結。請用 iPad 掃教師電腦顯示的下載碼，有效 10 分鐘。重新產生或停止看板會撤銷原連結。安裝前務必完成下一步核對，無法核對時取消。
2. 到 iPad「設定 → 已下載描述檔」檢視詳細資料，核對名稱 `MyPad School CA …`（舊憑證可能顯示 `MyPad Pilot CA …`） 和完整 SHA-256 指紋。核對無誤才安裝。依 [Apple 的描述檔安裝說明](https://support.apple.com/zh-tw/102400)，須在下載後 8 分鐘內完成安裝。若 iPad 沒有提供核對資訊或由學校管理，請交資訊組處理，可從「顯示憑證檔」取得公開 .cer。
3. 到「設定 → 一般 → 關於本機 → 憑證信任設定」，僅對本次核對過的根憑證開啟完整信任。參見 [Apple 手動信任憑證說明](https://support.apple.com/zh-tw/102390)。這是裝置層級的信任設定。若裝置管理政策禁止安裝、名稱或指紋不符、Safari 仍有警告，請停止操作，勿略過警告。
4. 同一 IP、同一張有效憑證已受信任時，下次可直接掃看板碼。伺服器憑證綁定 IP，一般模式約 14 天，固定內網 IP 模式可選 180 天。切換模式、IP 變更或到期後請核對新憑證，交資訊組更新受管設定，手動安裝者請移除舊描述檔。

## 三、掃看板碼實測兩個入口

使用 Safari 一般分頁，掃「教學空間」的看板碼或投影上的放大碼。公網入口先核對本次邀請，再到 `https://所選IP:8943/?view=home`。每位使用者須各自登入。若班級頁要求代碼，用 Windows 畫面當下的六位數班級代碼。請依學校規定使用個人帳號。

| 測試 | 請在 iPad 操作 | 通過條件 |
| --- | --- | --- |
| Google 帳號 | 按「Google 帳號」，使用已獲准的成人帳號，確認學校、教室與帳號。保留原分頁，若沒有自動返回，切回原分頁按「接回登入」。 | Safari 進入「我的看板」，確認登入身分正確。Windows 的 Google 欄顯示登入時間。 |
| 新北市教育帳號 | 先登出 MyPad，回到雙入口，選「新北市教育帳號」，在新北官方頁面完成登入。 | Safari 回到「我的看板」，核對身分。Windows 的新北欄顯示登入時間。 |

兩個入口分別驗證，不會因姓名或信箱相同而合併。桌面時間表示伺服器已建立工作階段，還需要在 iPad 確認畫面。Google 登入只要求基本身分權限，學校 Workspace 管理限制仍適用。首次實測不需連結帳號、授權 Drive 或操作正式課程。

## 四、排除問題與結束

- **已下載憑證、看板打不開**　請確認看板仍在運作，掃描最新看板碼，核對憑證與教師主機 IP。請資訊組檢查 Wi-Fi 隔離、跨網段路由，以及平板是否能連到教師主機 TCP 8943。啟動器不會更改 Windows 防火牆，只有在使用者確認後才會加入本次 MyPad 憑證。
- **登入未完成**　檢查 iPad 與主機能否上網，確認系統時間和使用中的教師帳號。若有校方政策提示，請見[學校帳號登入受阻](SCHOOL-ROLLOUT.md#學校帳號登入受阻)。保留錯誤文字及卡住的步驟即可，勿傳送密碼、驗證碼、完整回傳網址或憑證私鑰。
- **完成後**　登出 MyPad，結束共用 iPad 上的第三方帳號工作階段。按「停止看板」或關閉 Windows 程式。仍需使用的憑證請保留。停用主機時，請資訊組在 iPad「設定 → 一般 → VPN 與裝置管理」移除該主機的描述檔，並在 Windows 目前使用者的受信任根憑證中核對指紋後移除對應憑證。請保留校方原有設定。

## 軟體更新

1. v1.0.0 與更早版本沒有軟體更新按鈕。首次請在課後停止看板、備份並關閉啟動器，再用原 Windows 帳戶覆蓋安裝 v1.0.35。請保留教室資料、主機登記和原有憑證。
2. 在啟動器左側選 **軟體更新 → 檢查更新**。也能從「資料與備份」直接檢查。請從 Windows 啟動程式更新，看板內不提供更新選項。「HTTPS 連線」中的「更新下載碼」只會換發憑證下載連結。
3. 公開新版可用時按「下載更新」。可繼續授課或取消。程式會核對檔案大小及 SHA-256。重新開啟程式後可再檢查更新，已核對且仍符合最新版本的檔案不必重新下載。
4. 課後先匯出完整備份，確認檔案後按「停止看板」，再按「安裝更新 → 關閉並安裝」。若取消確認，啟動器會保持開啟。完成後從桌面捷徑開啟，再確認版本。
5. 「尚未發布」表示目前沒有公開的正式版可下載。若顯示「無法確認」，請檢查網路後重試。這兩種情況都可以繼續使用現有看板。

要手動查找更新檔，可在檔案總管網址列輸入 `%LOCALAPPDATA%\MyPadLoginPilot\updates`。網頁瀏覽器另行下載的檔案，請從瀏覽器的下載紀錄開啟。

## 給維運人員

Windows 啟動器只查詢 https://github.com/coollinyoung/cloudlogin-mypad/releases 的最新正式版。版本標籤使用 vX.Y.Z，附件名稱使用 MyPad-School-Login-Setup-X.Y.Z-x64.exe。發布前請確認 GitHub 已提供檔案大小及 SHA-256。程式不會跨版本系列下載其他 MyPad 產品。

- [建置步驟](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/README.md#開發與測試) 會把安裝程式放在 `results/windows/`。離線時可參考 第 19 節。使用獨立應用程式識別碼 `tw.mypad.school.login.pilot` 與 `%LOCALAPPDATA%\MyPadLoginPilot`，看板存放在 `boards`。移除應用程式不會清除資料目錄。請勿匯入其他版本的資料。
- 請參考 [教室部署](SCHOOL-ROLLOUT.md)。使用原本的 Windows 帳戶，勿複製其他主機的身分或金鑰。
- 根簽發私鑰只在記憶體使用，簽發完成後不保存。伺服器私鑰和主機認證分別用 Windows 使用者加密保存。只有公開根憑證經由短效連結發送。請勿提交主機設定、憑證、資料庫或測試紀錄中的識別資訊。
- [驗收紀錄](ACCEPTANCE.md) 區分模擬登入、線上服務檢查及 iPad 真人結果。跨校講師另見[教師研習教案](WORKSHOP.md)。

## 以 36 位學生為例

1. 老師開啟「功能表」→「班級與資料」→「學生分組與欄位投稿權限」。學生須登入並加入本看板，總表會在姓名旁顯示組別或「未分組」。教師不列入分組。
2. 輸入 6 組。選「順序分組」時，第 1 到 6 位加入的學生為第一組，第 7 到 12 位為第二組，依此類推。以首次加入本看板為準，重新登入不會改變順序。「亂數分組」會先打亂名單。兩種方式的人數差最多 1 人。
3. 保留「補齊各組專屬欄位」並按「自動分組」。已有分組時請先確認。若只想調整幾人，可勾選學生後手動套用。重新分組保留舊貼文與欄位。
4. 核對各欄的投稿權限。學生可以在自己組和全班共用欄位投稿。別組的「＋」會消失，新增和移動貼文時也不能選擇別組。若原有欄位明確設為全班共用，請依需求改為指定組別。教師仍可跨組投稿。

組數上限為已加入的學生人數，最多 50 組。
