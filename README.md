# MyPad 免啟用碼版 v1.0.72 · 文件修訂 1

## 第三階段課堂教學與學習回饋

[課堂教學研習講義](docs/WORKSHOP-C.html) · [第三階段需求與驗收](docs/SDD-CLASSROOM-C.md) · [課前檢查研習講義](docs/WORKSHOP-B.html)

[安裝檔](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.72/MyPad-School-Login-Setup-1.0.72-x64.exe) · [完整離線部署包](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.72/MyPad-School-Login-1.0.72-docs-r1.zip) · [校驗檔](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.72/MyPad-School-Login-1.0.72-docs-r1.sha256.txt)

1. **備課**　建立「我的觀察」「小組推論」「我想再問」三欄。在「教學階段」選「課前準備」。若要分組，先在學生分組中指定組員及對應討論欄。
2. **獨立作答**　選「學生作答」，再到「作品公開與分組」設定「我的觀察」。選「同欄先交再看」，學生交出通過審核的作品後才能看該欄其他學生的內容。教師教材仍可見。若原本有審核、隱藏或時間限制，仍然有效。定時公開使用臺北時間。
3. **設倒數**　在「課堂倒數」選「投稿」，按「3 分鐘」。也能選留言與按讚、投票、白板、同儕互評或離堂回饋。剩 30 秒會變色，提示音依裝置播放權限而定。到期後先保留草稿。老師可延長 1 分鐘或按「解除倒數限制」。暫停倒數時仍可作答。
4. **追蹤進度**　在「全班進度」點選欄位，查看完成率、待審及未交學生。點座號欄可填寫，點作品標題可定位，按「提醒未完成者」會在學生看板顯示提醒。投影時選「匿名投影」，結束投影後可匯出 Excel。近期連線反映兩分鐘內看板回應，不能作為出缺席證明。
5. **小組與分享**　選「小組討論」，確認受限欄位已指定組別。學生可看自己的討論欄及共用欄。「公開各組成果」解除小組閱讀限制，原有分組投稿規則仍保留。若要評閱同學作品，先建立互評任務，在「教學階段」選擇任務再按「同儕互評」。
6. **退回與重交**　選學生作品，填寫退回原因與具體建議，按「私下退回給作者」。學生按「修改並重交」，在原欄編輯後送出。老師可對照文字及時間，視需要先核准，開啟「AI 重新評量」，最後確認 1 至 10 分。原先未保存的舊稿無法回溯。
7. **收課**　開啟匿名或記名「離堂回饋」。學生填寫所學、疑惑、理解程度及提問。匿名模式分開保存完成名單和無署名答案，仍應提醒學生不要在回答中填入個資。教師可檢視歷次回饋。使用「AI 下堂課建議」前，請先設定本分頁共用金鑰並自行摘要概念。確認後才會把摘要和理解度統計送到所選服務，可能產生費用。最後選「課程結束」並備份。

下課後先備份，使用原版別的軟體更新，保留原網址、帳號與教學資料。






## 換網卡首次連線提示與 DNS 更新重試

換卡按下啟動就顯示完整提示。DNS 位址更新暫時失敗時倒數 10 秒再試，含首次最多 3 次，成功即停，可按「取消等待」。首次連線即顯示「換網卡重新連線，自動嘗試3次，可以按取消。第一次連接成功後，往後可加快速度，請耐心等待...」下方另列次數或倒數。例如第 25 秒遇到暫時失敗，約第 35 秒進行第 2 次。若網卡變動、限流、遭拒或結果不明，請依診斷處理。更新確認後等待 DNS 解析通常最多 75 秒，仍查到舊位址時可延至 120 秒。

同一台教師電腦、同一瀏覽器成功載入新版入口後，支援 Service Worker 的瀏覽器可在原分頁重試入口連線，含首次最多 3 次，每次失敗後等 10 秒。已交給瀏覽器時可停止載入或關閉分頁。若仍遭拒，請先核對網卡再按「開啟我的看板」。不必刪除教室，遇到憑證警告請停止登入。

保留原專屬網址、教師帳號、教材、附件及備份。真實 IP、虛擬 IP 均使用 Let’s Encrypt 公開憑證。學生請重掃當次新碼。

[Windows 安裝程式](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.72/MyPad-School-Login-Setup-1.0.72-x64.exe) · [完整離線部署包](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.72/MyPad-School-Login-1.0.72-docs-r1.zip) · [離線包 SHA-256](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.72/MyPad-School-Login-1.0.72-docs-r1.sha256.txt) · [操作說明](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/WINDOWS-PILOT.md) · [SDD](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/SDD-NET-07.md)

## 換網卡後約 8 秒就顯示「DNS 位址更新未通過」

先前共用登入站已修正 DNS 位址更新逾時。本次的拒絕連線重試功能需更新教師主機程式。

先前登入站向 DNS 業者查詢或寫入時，每次請求最多等 8 秒。業者即使已寫入，回覆較慢也可能顯示失敗。現在整段位址更新共用 25 秒上限，成功就往下進行。寫入結果不明時只讀回核對，不重送寫入。服務拒絕或限流仍可能提早結束。

1. 完成校園 Wi-Fi 認證並確認能上網。按「重新偵測」，選學生能連到的網卡，再按「啟動並開啟我的看板」。
2. 若「DNS 位址更新」未通過，展開「啟動診斷」，依提示稍後重試。持續失敗請複製診斷結果給維護人員，避免連續按啟動或刪除教室。
3. 若已進入「等待 DNS 更新」，這是另一個解析階段，通常最多 75 秒。換卡後仍查到舊位址時，最多等到 120 秒，可取消。持續失敗請資訊組檢查校內 DNS。
4. 保留真實 IP、虛擬 IP 與 Let’s Encrypt 公開憑證。請勿略過安全警告。確認 HTTPS 通過後，再讓學生掃描當次新碼。

四版相關自動測試 189 項全部通過（共用服務及 Windows 免啟用碼版 129、本機版 21、板橋國小版 21、macOS 版 18）。原登入站 8 項線上檢查在部署後兩輪均符合預期。校內實機、正式 DNS 寫入與同步、真人登入及受管 iPad 另列補測。

## 換網卡後重新連線與 DNS 等待改善

請選學生可連到的實體網卡。若專屬網址更新未確認，請先看啟動診斷，確認網路已連線。若換卡後已確認更新但仍查到舊位址，會從 75 秒延長至最多 120 秒，只重查 DNS，可取消。

私有 IP 更新若尚未建立連線，可在核對原網卡後重連一次。送出結果不明、拒絕或限流時不自動重送。等滿仍未解析成功時，保持程式開啟，約一分鐘後再按啟動。原教室及相同私有網卡兩分鐘內首次手動重試可只重查 DNS。若仍失敗，請資訊組核對校內 DNS，並請維護人員比對權威 DNS。

保留原專屬網址、教師帳號、教材及備份。真實 IP 和虛擬 IP 均核對 DNS、公開憑證及 HTTPS。學生請掃當次新碼。不要略過安全警告。

[本版驗收](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/releases/v1.0.72-docs-r1-publication.json)

## 教師研習｜校園裡，哪裡最涼快？

五年級自然課比較樹下與操場的氣溫。教師選用 OpenAI 或 Gemini，從設定金鑰、預覽三欄六篇，到改寫第一題並核對發布紀錄。沒有金鑰也能匯入範例練習。

[下載 PowerPoint](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.72/MyPad-Teacher-Workshop.pptx) · [三欄六篇操作說明](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/AI-LESSON.md) · [霧藍簡報](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.72/MyPad-Workshop.html) · [森林綠簡報](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.72/MyPad-Workshop-forest.html) · [完整離線部署包](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.72/MyPad-School-Login-1.0.72-docs-r1.zip) · [部署包 SHA-256](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.72/MyPad-School-Login-1.0.72-docs-r1.sha256.txt)

PowerPoint 第 14～27 頁是五版共用課例。前 13 頁示範 Windows 免啟用碼版的登入操作。本次升級保留教室、網址與資料。研習請使用成人教師練習板，範例畫面採模擬回覆。真實 API 可能收費。

## OpenAI 與 Gemini 生成及預覽修正

在「看板工具 → AI 共用金鑰」選擇服務並套用金鑰。「已設定」只代表本分頁已暫存金鑰。開啟「AI 助教 → 生成貼文」，先試一篇不含個資的題目，按「生成並預覽」，核對後再發布。

展開「指定模型」，留白使用預設值。OpenAI 改用 gpt-6.1-terra，Gemini 使用 gemini-4-hydrogen。若專案無權使用，請改選可用型號。費率依模型而異。失敗會保留題目，請依提示核對權限、額度或服務狀態後再手動重試。

## 畫筆、步驟與蓋章後，背景維持滿版

在內容較少的看板開啟「畫筆」，畫第一筆、放置步驟編號或蓋章時，背景會持續覆蓋整個視窗。按「復原」「重做」或「完成」後，底部也不會露出底色。

若筆跡超出視窗，仍可用「移動」捲動查看。既有背景、貼文及畫記都會保留，無須重新設定。更新完成後，請先儲存工作再重新整理原看板。

## AI 共用金鑰新增「查看 API 金鑰申請圖解」

教師開啟「功能與設定 → 看板工具 → AI 共用金鑰」，選 Gemini 或 OpenAI，按「查看 API 金鑰申請圖解」另開教學分頁。Gemini 見第 2 頁，OpenAI 見第 4 頁。切回原分頁即可繼續設定。在同一分頁、同一看板與同一教師帳號下，AI 助教和 AI 學習評量共用這個設定。

兩個工具的「設定共用金鑰」都開啟同一個遮蔽欄位。金鑰只暫存在記憶體，切換服務或重新整理後須重新設定。請勿把金鑰貼到貼文、投影或傳給他人。設定時不呼叫模型，使用前請確認校方規範、預覽內容和費用。

## AI 學習評量與 AI 即時學習引導

教師從「功能與設定」→「看板工具」→「學生參與統計」開啟「AI 學習評量」。設定學習目標、選擇作品，預覽送出內容後再執行。模型預設關閉，使用外部模型會傳送預覽文字，請先依校方規範核對資料與費用。

檢視每件作品的 1～10 分建議、總評語與異常標記。教師可定位原文、調整分數、確認或撤回，選擇只給學生本人查看。修改後重新讀取並重評，可匯出 Excel。缺乏評分依據時請人工檢視。

「即時學習引導」預設為課後分析。可改為溫和提醒或提醒並列入教師檢視。送出前只用裝置上的規則提醒，不外送草稿，學生可修改或照常送出。標記供教師覆核，請勿直接用來處分學生。

[教師操作說明](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/AI-LEARNING.md) · [ACT-08 需求與驗收](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/SDD-ACT-08.md)

## 學生參與統計

教師開啟「功能與設定」→「看板工具」→「學生參與統計」，即可查看全班的貼文、便利貼、按讚、留言及收到的讚與留言。零參與的學生也會列出。

停在數字上預覽明細，點選可定位原貼文、回覆或便利貼。觸控裝置先點數字，再選「查看原文」。可依姓名、組別或次數排序，依欄位、活動、指定貼文和表情篩選。

按「匯出 Excel」下載統計、明細與範圍。投影前先開啟「匿名投影」，只顯示代號與數字，匯出也會隱藏姓名、組別和原文。報表限授課與協同教師查閱，按「重新整理」可更新資料。

## 尚未儲存內容的離開提醒

貼文還沒發布、附件尚未上傳，或留言、白板和活動內容還沒儲存時，離開看板前會提醒。按「取消」可留在原畫面繼續編輯。

縮小貼文框可保留草稿。儲存失敗時仍會提醒，儲存成功或復原原文後不再提醒。重新整理、關閉分頁時由瀏覽器決定是否顯示警告，手機強制關閉可能無法提醒。未上傳的附件離開後可能要重新選取，請先確認送出成功。

## 教師換網卡後自動恢復連線

看板運作中改選網卡後，MyPad 會重新驗證並恢復連線。原卡離線時，只自動切換到本次執行中唯一已驗證且硬體相符的替代網卡。無法判定時，請按「重新偵測」再選卡。

沿用原專屬網址及資料。切換會更新公開 DNS 中的 IP，核對原網址、網卡、DNS、Let’s Encrypt 公開憑證及 HTTPS 後才發出新邀請。教師權限仍依有效登入帳號及各看板授權，學生須重掃新 QR 碼。取消等待或停止看板後不會自行重開。

## 啟動失敗自動診斷

按啟動後，展開「啟動診斷」，查看已等待秒數，以及教師主機、網卡與 IP、專屬網址、DNS 解析、公開憑證、HTTPS 連線和教師瀏覽器七項結果。遇到紅色叉號，先依下方提示處理。標示「未執行」的步驟尚未檢查。

- 等待 DNS 更新時可按「取消等待」。先核對網卡，重試會清除上次結果。遇到憑證警告請停止登入。
- 若看板仍在運作，只有瀏覽器尚未連線，請重新載入或按「開啟我的看板」，不用停板。瀏覽器連上後仍需完成登入。
- 需要協助時，按「複製診斷結果」。若無法自動複製，請手動複製已選取的文字。只提供版本、等待秒數、各步驟狀態與固定提示，不含 IP 位址、網址、帳號、邀請碼或原始錯誤，程式不會自動上傳。

## 斷線後如何恢復看板

網卡或憑證異常造成停板時，啟動程式會亮紅燈並顯示「已停止，請重新偵測網路」。舊的等待秒數、班級代碼和邀請 QR 會清除。較晚收到的啟動或開啟瀏覽器回覆不會把畫面改回運作中。

1. 先恢復網路，按「重新偵測」。若沒有可用網卡，啟動按鈕會維持停用。
2. 確認學生能連到的網卡，按「啟動並開啟我的看板」。計時從 0 秒開始。藍燈表示啟動中，橘燈表示等待 DNS，取消後恢復灰燈。
3. 確認專屬網址與 HTTPS 驗證完成，教師以原帳號登入，學生重掃當次邀請。遇憑證警告請停止登入。原網址、教師權限和教材保留。

## 啟動方式與部署前準備

選好網卡後按啟動按鈕。網卡下方會顯示目前步驟和已等待秒數。換卡時若需等待 DNS 更新，可在同一處取消。

部署前，請由有權代表部署單位的管理者確認並接受 [Let’s Encrypt 訂戶協議](https://letsencrypt.org/documents/LE-SA-v1.8-July-06-2026.pdf)，確認獲准公開所選 IP 並自動申請與續期。啟動時，隨機名稱與所選 IP 會寫入公開 DNS，憑證名稱也會公開。教材留在教師主機。程式不會代個別教師建立同意紀錄。

## 換網卡後以教師帳號開啟看板

換網卡後，請等專屬網址就緒，從啟動程式按「開啟我的看板」。教師不用掃學生 QR 碼。

看板依已登入的帳號和每個看板的授權顯示。若登入逾期，請以原本的教師帳號重新登入。學生請掃本次新碼。真實 IP、虛擬 IP 都沿用原專屬網址與 Let’s Encrypt 公開憑證。若連到舊網卡，等 DNS 生效再重開看板。遇到憑證警告請停止登入。

## 啟動進度、DNS 等待及重試

網卡下方會顯示目前步驟與已等待秒數。換卡後先更新指向，等 DNS 生效一般最多 75 秒，舊值可續查至 120 秒，可按「取消等待」再選網卡。取消不會撤銷已送出的 DNS 更新。首次申請憑證另需時間。

若看板已啟動，瀏覽器卻顯示「拒絕連線」，請稍候重新載入或按「開啟我的看板」，不用停板。啟動器會再核對連線。遇憑證警告請停止登入。

## 真實 IP 與虛擬 IP 都能啟用專屬網址

在「教學空間」選擇學生能連到的實體 Wi-Fi 或有線網卡。真實 IP 是公網 IPv4，虛擬 IP 是私有 IPv4。兩者均使用同一專屬網址與 Let’s Encrypt 憑證，不直接用 IP 登入。請保留原 Windows 帳戶、主機識別與教材。

確認網卡後按「啟動並開啟我的看板」。公網位址可能從校外連到。請限制防火牆範圍，僅向班級分享當次邀請。系統會核對公網連線來源，若因代理、位址轉換或路由無法核對，請改選學生可連到的私有 IP。切換網卡後請等候 DNS 生效，再掃新碼。

## 一律使用 Let’s Encrypt 公開憑證

在教學空間選擇有線網路或 Wi-Fi 的私有或公網 IPv4，按啟動按鈕。網卡下方會顯示進度和已等待秒數。

隨機子網域和所選 IP 會寫入公開 DNS，教材留在教師主機。驗證通過再登入並分享本次 QR 碼，無須安裝根憑證。

憑證自動續期。無有效憑證時暫停連線，請檢查網路、DNS 和系統時間後重試。原有專屬網址和教材保留，舊 IP 書籤請改掃新碼。

## 畫筆與共作白板九種工具統一紫色指標

在畫筆或共作白板上，畫筆、螢光筆、步驟、直線、箭頭、圖形、蓋章、橡皮擦和框選擦除都使用紫色箭頭。

用箭頭尖端對準要畫、蓋章或擦除的位置。移動畫面時顯示手型，移動底圖時保留移動指標，切回繪圖工具就恢復紫色箭頭。

網頁只備份單板 MyPad/Pad。整機由啟動程式或雲端工具操作，保留 MyPad/Server、612-MyPad-YYYYMMDD-1 及舊備份。本機 ZIP 與已授權的 Drive 同結構，換機請匯入整機 ZIP。

## 登入帳號與 Google Drive 分列對齊

看板上方顯示姓名。連接 Google Drive 後，「登入帳號」與「Google Drive」上下分列，標籤與信箱起點各自對齊。

長信箱可從功能表查看完整內容。切換身分或中斷連接時會更新顯示，原有登入與授權方式不變。

網頁只備份單板 MyPad/Pad。整機由啟動程式或雲端工具操作，保留 MyPad/Server、612-MyPad-YYYYMMDD-1 及舊備份。本機 ZIP 與已授權的 Drive 同結構，換機請匯入整機 ZIP。

## 畫筆與共作白板直線及框選擦除

在看板畫筆或共作白板選「直線」，拖曳預覽，放開即畫出直線。可調整顏色與粗細。

選「框選擦除」並拖出矩形，放開後會整筆移除碰到選框範圍且有權刪除的筆跡與圖形。框在空心圖形內不碰邊線就會保留。原本的橡皮擦仍可擦除單筆。

網頁只備份單板 MyPad/Pad。整機由啟動程式或雲端工具操作，保留 MyPad/Server、612-MyPad-YYYYMMDD-1 及舊備份。本機 ZIP 與已授權的 Drive 同結構，換機請匯入整機 ZIP。

## 畫筆與共作白板幾何及文具圖形

按「畫筆」再選「圖形」。點選矩形、梯形、星形等 12 種幾何圖形，或鉛筆、橡皮擦、圓規、兩款三角板、量角器、直尺等 7 種文具圖形。

點一下放置，或拖曳預覽大小，放開完成。可換顏色和粗細。共作白板依權限同步，兩指平移不誤畫。文具是插圖，橡皮擦圖形不會擦除筆跡。

網頁只備份單板 MyPad/Pad。整機由啟動程式或雲端工具操作，保留 MyPad/Server、612-MyPad-YYYYMMDD-1 及舊備份。本機 ZIP 與已授權的 Drive 同結構，換機請匯入整機 ZIP。

## 看板分區捲動與共作白板多指平移

在長欄位上滾動滑鼠只捲該欄。要捲整頁，將游標移到視窗最右側再滾動。用兩指或三指左右拖曳，看板和下方捲軸會一起移動。

在共作白板上用兩指或三指向任意方向平移。滾輪以游標為中心縮放 10%～600%，按「回復原點」回到 100%。每人視角獨立，唯讀也可操作。

網頁只備份單板 MyPad/Pad。整機由啟動程式或雲端工具操作，保留 MyPad/Server、612-MyPad-YYYYMMDD-1 及舊備份。本機 ZIP 與已授權的 Drive 同結構，換機請匯入整機 ZIP。

## 共作白板縮放、手型平移與回復原點

所有共作者可用畫面滑桿縮放 10%～600%。選手型向四方拖曳，再選畫筆即可在原框外書寫。按「回復原點」回到初始 100%。

每人獨立檢視，底圖、筆跡一起移動。底圖本身仍可另調 10%～500%。唯讀可移動畫面，不可書寫。

網頁只備份單板 MyPad/Pad。整機由啟動程式或雲端工具操作，保留 MyPad/Server、612-MyPad-YYYYMMDD-1 及舊備份。本機 ZIP 與已授權的 Drive 同結構，換機請匯入整機 ZIP。

## 看板首頁與選單全面移除整機備份

「我的看板」、齒輪「看板資料」、Drive 管理及貼文都不提供整機操作、前綴、結果或連結。保留 Drive 授權及教材。

看板資料只提供「備份看板」與「匯入看板」。只列自己擁有的看板，存入 MyPad/Pad，匯入建立副本。

整機僅用啟動程式或雲端工具「資料與備份」。保留 MyPad/Server、612-MyPad-YYYYMMDD-1 及舊備份。本機 ZIP 與已授權的 Drive 同結構，換機請匯入整機 ZIP。

## 看板選單僅備份及匯入單一看板

齒輪「看板資料」只提供「備份看板」與「匯入看板」。只列登入帳號擁有的看板，匯入建立副本，原看板不變。

單一看板存入 MyPad/Pad。選單不顯示整機操作、前綴、狀態及連結。

整機請從啟動程式或雲端工具的「資料與備份」操作，MyPad/Server 和 612-MyPad-YYYYMMDD-1 等自訂命名保留。本機 ZIP 與已授權的 Drive 同結構，換機請匯入整機 ZIP。

## 整機備份自訂檔名前綴

在「資料與備份」選整機備份，輸入班級或科目作為檔名前綴，留空沿用原名。存放位置為 MyPad/Server。

例如填入 612，第一份為 612-MyPad-YYYYMMDD-1，同日再備份為 -2。依臺灣日期及前綴分別編號。

看板資料仍存 MyPad/Pad，原備份可以繼續匯入。本機 ZIP 與已授權的 Drive 同結構，換機請匯入整機 ZIP。

## 整機備份與看板資料分流

啟動程式「資料與備份」分為整機備份與看板備份。整機使用 MyPad/Server，名稱為 MyPad-YYYYMMDD-1。

看板選單開啟「看板資料」，按「備份看板」選擇自己擁有的看板，或按「匯入看板」選取備份另建副本。

單板存入 MyPad/Pad，以看板名稱-YYYYMMDD-1 命名。臺灣日期，同日序號遞增。本機 ZIP 與已授權的 Drive 同結構，換機請匯入整機 ZIP。

## 文字雲 QR 碼自動縮放

開啟「文字雲」並選擇活動，按「QR 碼／分享」。畫面會自動移到完整的 QR 碼，班級代碼及操作按鈕另行排列。

瀏覽器縮放、調整視窗或旋轉手機後，QR 碼會依可用寬高重新置中，保留四周白邊。

學生掃碼進入同一活動。按「下載 QR 碼圖片」可保存原解析度 PNG，顯示縮放不影響圖片或活動網址。

## 活動捷徑、試教補欄與看板備份

在齒輪的功能開關分別啟用文字雲和老師抽籤，即可從上方直接開啟。學生只能使用文字雲。

測試學生自動分組時勾選「補齊各組專屬欄位」，教師看板會補欄並限制各組投稿。測試身分不加入正式名冊。

看板擁有者從齒輪的「看板資料」選「備份看板」或「匯入看板」。匯入為獨立看板，保留原板。MyPad 下分「Server」及「Pad」，單板按看板名稱、臺灣日期及序號保存。本機先保存 ZIP，已連接 Google Drive 時同步上傳。完整教室請從啟動程式備份或還原。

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

MyPad 免啟用碼版｜在 Windows 電腦開啟共學牆，師生以 Google 或新北市教育帳號登入。新版啟動程式整合本機 ZIP 與 Google Drive 備份，可分別開啟教材備份及更新下載資料夾。

[備份與還原教學](docs/GOOGLE-DRIVE.md) · [本版下載清單](docs/FINAL-DELIVERY-v1.0.72.md)

[原發行驗收](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/releases/v1.0.72-docs-r1-publication.json) · [註解發布後核對](docs/maintenance/handoff-20261217.json)

[專案](https://github.com/coollinyoung/cloudlogin-mypad) · [正式版](https://github.com/coollinyoung/cloudlogin-mypad/releases/tag/v1.0.72) · [Windows 安裝程式](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.72/MyPad-School-Login-Setup-1.0.72-x64.exe) · [安裝檔校驗](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.72/SHA256.txt) · [完整離線包](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.72/MyPad-School-Login-1.0.72-docs-r1.zip) · [獨立 SHA-256](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.72/MyPad-School-Login-1.0.72-docs-r1.sha256.txt) · [研習網站](https://coollinyoung.github.io/cloudlogin-mypad/START-HERE.html) · [藍色簡報](https://coollinyoung.github.io/cloudlogin-mypad/MyPad-Workshop.html) · [綠色簡報](https://coollinyoung.github.io/cloudlogin-mypad/MyPad-Workshop-forest.html) · [雙配色 HTML 下載](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.72/MyPad-School-Login-Workshop-v1.0.72-docs-r1.zip) · [簡報校驗](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.72/MyPad-School-Login-Workshop-v1.0.72-docs-r1.zip.sha256) · [PowerPoint（v1.0.10）](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.10/MyPad-Workshop-1.0.10.pptx) · [操作說明](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/WINDOWS-PILOT.md) · [共貼教學](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/STICKY-SHARING.md) · [驗收紀錄](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/ACCEPTANCE.md) · [公開驗收](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/releases/v1.0.72-docs-r1-publication.json)

[搜尋免啟用碼版程式註解](https://coollinyoung.github.io/cloudlogin-mypad/MyPad-source-index.html?edition=F) · [四版維護導讀](docs/MyPad-maintenance.md) · [1,577 項測試紀錄](docs/maintenance/annotations-20261217.json)

[背景照片與插畫商用授權查核報告](https://coollinyoung.github.io/cloudlogin-mypad/MyPad-background-licenses.html) · [HTML 原檔](docs/MyPad-background-licenses.html) · [授權紀錄與新增範本](docs/BACKGROUND-LICENSES.md)

新增或替換內建背景圖片前，須逐張確認可供商用及隨軟體散布，並保存來源與授權證明。

## 校內 iPad 免裝憑證

1. 在「MyPad登入」的「教學空間」選家中或學校的實體網卡，使用學生能連到的私有或公網 IPv4。啟動時須連網，校內須允許 DNS 解析至所選位址、跨網段路由及 TCP 8943。
2. 按「啟動並開啟我的看板」，在網卡下方查看進度與已等待秒數。隨機子網域與所選 IP 會寫入 dynv6 公開 DNS，憑證名稱也會公開。教材仍留在教師電腦。
3. 只使用 Let’s Encrypt 專屬網址，無須安裝根憑證。驗證通過後，教師先以 Google 或新北市教育帳號登入，再請學生掃當次 QR 碼。
4. 換網卡請停止看板並重新選擇。舊 IP 書籤請改掃新碼。系統自動續期，無有效憑證時暫停連線，請檢查時間和 DNS 後再試，請勿略過警告。

**登入後沒有看板時**　兩種登入各有獨立身分。個人 Google 帳號不會自動取得教師權限。請主機管理者在「登入身分」核對授課教師，勾選可協同管理的看板並套用，再到「我的看板」按「重新整理」。不得把所有新登入者自動升為教師。

[查看專屬網址、續期與連線排除說明](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/LAN-HTTPS.md)

## iPhone Safari 登入與班級碼重試

用 iPhone 相機掃描老師投影的班級 QR 碼，在 Safari 依畫面提供的帳號選項登入。首次加入請輸入該看板的六位數班級代碼。

若輸入錯誤，提示會出現在表單內。核對代碼後直接再按「加入班級」，不必等提示消失或重新掃碼。

小螢幕也能看見便利貼張數。橫向使用時可滑動工具列選色。請勿公開班級連結或代碼。

### 發布前固定驗收 · iPhone Safari

安裝相依套件及對應版本的 Playwright WebKit，執行 `npm run prepare:board`，再執行 `npm run test:iphone`。每次正式發布前均須通過，缺少引擎、漏跑或失敗時暫停發布。

- 使用 iPhone SE、13 Mini、15、15 Pro Max 直向及 15 橫向的 WebKit 設定，從乾淨工作階段開啟解碼後的看板網址。
- 本版以隔離資料模擬Google 與新北市教育帳號登入。檢查取消與重試、回到指定看板、錯碼不加入、正確碼加入及課堂操作。
- 保留每種設定的通過與失敗數。實機相機掃碼、第三方正式授權及真人跨裝置驗證需另外註明結果。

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
3. 停止再啟動看板後，請重新開啟投影，並換掉先前下載的 PNG 或 PDF。分享指定課程時，用 **分享與匯出 → 複製看板連結**。連結只供本次上課使用，請勿公開張貼。

[霧藍版第 13 頁](https://coollinyoung.github.io/cloudlogin-mypad/MyPad-Workshop.html#13) · [墨綠版第 13 頁](https://coollinyoung.github.io/cloudlogin-mypad/MyPad-Workshop-forest.html#13)

## 啟動程式的「資料與備份」

新版側欄依序列出「教學空間」、「HTTPS 連線」、「登入身分」、「資料與備份」與「軟體更新」。原有登入方式、教師身分、教室網址、憑證與教材沿用原設定。

1. **本機備份**　啟動看板，以原教室擁有者登入。在「資料與備份」按「匯出完整備份 ZIP」。不用授權 Drive。檔案包含看板、貼文、留言、名單、附件與背景，請妥善保管。
2. **本機還原**　請先結束授課，保持看板運作。按「匯入備份 ZIP」選檔。程式檢查檔案與原教室擁有者後，請核對摘要。取消會保留現況。確認後看板停止，原教室另存於名稱含有 `-before-restore-` 的資料夾。重新啟動後登入並核對附件。換機後若身分識別碼不同，請改用教師課程 ZIP。
3. **雙份備份**　先授權 Google Drive，核對「已連接」旁的帳號，再按「整機備份到本機與 Google Drive」。等到檔案大小與 SHA-256 核對成功，才停止看板。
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

## 「我的看板」的 Google Drive 按鈕

在教師電腦登入「我的看板」。舊教室若顯示「確認授課教師」，請到啟動程式「資料與備份」核對本次登入的老師，按「授權 Google Drive」並確認。已有可用授權時可沿用。

整機操作只在啟動程式「資料與備份」。核對帳號後選「整機備份到本機與 Google Drive」或「從 Google Drive 匯入備份 ZIP」。網頁的「看板資料」只負責單一看板。

若兩個按鈕仍呈灰色，請核對是否在教師主機使用剛才確認的登入視窗。重新登入、取消確認、變更角色或停止看板後，舊教室須重新確認。僅有相同信箱、另一台裝置或另一個登入工作階段都無法沿用。已有教室擁有者時，整機備份仍由原擁有者操作。看板歸屬與學生、協同教師的權限不變。

[霧藍版第 52 頁](https://coollinyoung.github.io/cloudlogin-mypad/MyPad-Workshop.html#52) · [墨綠版第 52 頁](https://coollinyoung.github.io/cloudlogin-mypad/MyPad-Workshop-forest.html#52)

## 協同管理看板

在「登入身分」選擇帳號，依「我的看板」上的名稱核對課程。「我擁有的」免勾選，已加入或已指派的看板可直接勾選。需要加入其他課程時，展開「其他可指派的看板」。改名後請按「重新整理名單」。

[霧藍版第 11 頁](https://coollinyoung.github.io/cloudlogin-mypad/MyPad-Workshop.html#11) · [墨綠版第 11 頁](https://coollinyoung.github.io/cloudlogin-mypad/MyPad-Workshop-forest.html#11) 示範如何依看板名稱指派協同教師。

## 在哪裡可以看到版權宣告

- **Windows 啟動器**　開啟「MyPad登入」，查看左下角版本號下方。視窗較矮時可向下捲動。
- **我的看板**　登入後往下捲到側欄底部，在帳號操作下方查看。
- **功能與設定**　進入看板後開啟功能表。電腦版署名位於左側選單下方，窄螢幕則位於設定視窗底部。

三處均顯示「© 2026 MyPad」、「MyPad由板橋國小 楊凱文製作」與 [coollinyoung@gmail.com](mailto:coollinyoung@gmail.com)。點選信箱可開啟預設郵件程式。若未設定郵件程式，可複製地址使用。寄信時請勿附上學生個資、班級連結或登入憑證。

在「MyPad登入」選「軟體更新」→「檢查更新」→「下載更新」。下課後先備份再停止看板，然後按「安裝更新」。若使用舊版且尚未連接 Drive，可先停止看板，再複製整個教室資料夾備份。用原 Windows 帳戶覆蓋安裝，不移除舊教室。重新開啟後確認 v1.0.72、原有看板與附件。主機位址與憑證設定沿用原值，重新啟動看板後請使用當次的班級連結。

[本機測試](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/releases/v1.0.72-validation.json) · [正式發布後公開下載與線上更新驗收](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/releases/v1.0.72-docs-r1-publication.json)

## 便利貼多人共貼與分組權限

老師在「功能表 → 功能開關 → 教學活動」開啟「多人共貼便利貼」。新增或打開一篇便利貼白板，確認「這篇開放多人共貼」已勾選。請同組學生各自打開同一篇白板，輸入想法並按「保存便利貼」。

指定組別的欄位只讓該組參與。共用欄位中，教師發的白板可供全班共貼，分組學生發的白板限本人和同組同學。已分組的看板上，未分組學生發的白板只限本人及教師操作。學生只能修改、移動、縮放或刪除自己的便利貼，教師可管理全部。

關閉單篇共貼後，僅教師和仍有投稿權的原作者可貼。關閉看板的「多人共貼便利貼」會套用到所有貼文。兩項預設開啟，仍受便利貼白板總開關、活動時間、欄位與投稿權限限制。

## Google Drive 教材備份

第 52 頁示範授權，第 53 頁核對本機與雲端備份，第 54 頁說明本機 ZIP 匯出與還原。第 55 頁示範如何核對備份與開啟下載資料夾。

啟動看板後，在「資料與備份」或「我的看板」授權 Google Drive。教室擁有者可將同一份完整 ZIP 同時存到教師電腦及自己的 Drive／MyPad。[備份、校驗與還原步驟](docs/GOOGLE-DRIVE.md)

## 使用與更新

啟動「MyPad登入」後使用「軟體更新」。教師主機免啟用碼，沿用原本的 Google 或新北市教育帳號及教室。安裝前先備份，覆蓋更新後檢查原班級、作品及附件。

[PDF](https://coollinyoung.github.io/cloudlogin-mypad/delivery/MyPad-20261216.pdf) · [HTML](https://coollinyoung.github.io/cloudlogin-mypad/delivery/MyPad-20261216.html) · [TXT](https://coollinyoung.github.io/cloudlogin-mypad/delivery/MyPad-20261216.txt) · [ZIP](https://coollinyoung.github.io/cloudlogin-mypad/delivery/MyPad-20261216.zip) · [四版交付清單](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/FINAL-DELIVERY-ALL.md)

[本版驗收範圍](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/releases/v1.0.72.md)

## MyPad 免啟用碼版 v1.0.72 教師研習 · 文件修訂 1

[研習首頁](https://coollinyoung.github.io/cloudlogin-mypad/START-HERE.html) · [播放霧藍版](https://coollinyoung.github.io/cloudlogin-mypad/MyPad-Workshop.html) · [播放墨綠版](https://coollinyoung.github.io/cloudlogin-mypad/MyPad-Workshop-forest.html) · [程式下載區](https://coollinyoung.github.io/cloudlogin-mypad/START-HERE.html#download) · [Windows 安裝程式](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.72/MyPad-School-Login-Setup-1.0.72-x64.exe)

兩色各 56 頁。封面可直接下載本版的 Windows x64 安裝程式。按「開始研習」進入目錄，按「安裝教學」跳到第 4 頁。老師先用 Google 或新北市教育帳號登入，再邀請學員掃碼，一起完成第一面共學牆。

| 教材 | 下載 | 校驗 |
|---|---|---|
| 單檔 HTML | [霧藍版](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.72/MyPad-Workshop-blue-docs-r1.html) · [墨綠版](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.72/MyPad-Workshop-forest-docs-r1.html) | [發布驗收](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/releases/v1.0.72-docs-r1-publication.json) |
| 雙配色簡報 | [簡報 ZIP](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.72/MyPad-School-Login-Workshop-v1.0.72-docs-r1.zip) | [SHA-256](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.72/MyPad-School-Login-Workshop-v1.0.72-docs-r1.zip.sha256) |
| 完整離線部署包 | [離線 ZIP](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.72/MyPad-School-Login-1.0.72-docs-r1.zip) | [SHA-256](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.72/MyPad-School-Login-1.0.72-docs-r1.sha256.txt) |

**投影與分享**　點封面 QR 碼放大，掃描後開啟研習首頁。按「程式下載碼」或簡報工具列的「下載」，可複製安裝檔連結，或放大下載區的 QR 碼並另存 PNG。按 Esc 返回。學生用瀏覽器加入課程，只有教師電腦需要安裝程式。上課用的班級 QR 碼由教師主機另行產生。

**離線使用**　下載任一 HTML 即可播放，圖片與 QR 碼都隨檔保存。教師部署與完整離線包共用一個 ZIP，內含 v1.0.72 安裝程式和前版 v1.0.10 的 15 頁 PowerPoint。完整解壓後開啟 START-HERE.html。對外下載與帳號登入需要網路。

本版支援 iPad 在 Safari 直接掃碼進入指定看板。保留舊附件、原有網址與資料。[公開下載與 QR 碼驗收](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/releases/v1.0.72-docs-r1-publication.json) 獨立保存於離線包之外。

**免啟用碼版 v1.0.72 · 文件修訂 1**

**[歷史四版本交付清單](https://github.com/coollinyoung/cloudlogin-mypad/blob/main/docs/FINAL-DELIVERY-ALL.md)**　[PDF 列印版](https://raw.githubusercontent.com/coollinyoung/cloudlogin-mypad/main/docs/delivery/MyPad-20261216.pdf) · [HTML 網頁版](https://coollinyoung.github.io/cloudlogin-mypad/delivery/MyPad-20261216.html) · [TXT 純文字版](https://raw.githubusercontent.com/coollinyoung/cloudlogin-mypad/main/docs/delivery/MyPad-20261216.txt) · [ZIP 三檔合集](https://raw.githubusercontent.com/coollinyoung/cloudlogin-mypad/main/docs/delivery/MyPad-20261216.zip) · [HTML 原檔](https://raw.githubusercontent.com/coollinyoung/cloudlogin-mypad/main/docs/delivery/MyPad-20261216.html)

[完整離線包](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.72/MyPad-School-Login-1.0.72-docs-r1.zip) · [獨立 SHA-256](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.72/MyPad-School-Login-1.0.72-docs-r1.sha256.txt)

按「測試學生」再選「測試學生分組」，獨立的 12 位測試學生可手動、依序或亂數分組。按「選擇測試學生」試用，再按「返回授課教師」。練習只留在目前分頁。教師可從「班級與資料」的學生總表按「移除」並確認，取消該生在此看板的資格與分組，保留帳號、作品及其他看板。在「已移除的學生」按「還原」後請重新分組。 [操作說明](docs/TEST-STUDENTS.md)

講師用一台 Windows 電腦開課，學員用 iPad 的 Safari 或電腦瀏覽器加入。看板與作品保存在教師主機，登入需連網。

## 安裝後就能在家備課

**v1.0.72 免啟用碼。** 在 Windows 電腦選擇家中或校內網路，按「啟動並開啟我的看板」。初次啟動會在這台電腦建立主機身分。核對 HTTPS 憑證後，用 Google 或新北市教育帳號登入。只提供經過驗證的 Let’s Encrypt 專屬網址。

[第一次開課與 iPad 設定](docs/WINDOWS-PILOT.md) · [完整部署包使用說明](docs/START-HERE.html)

## [MyPad v1.0.72 正式版](https://github.com/coollinyoung/cloudlogin-mypad/releases/tag/v1.0.72)

[Windows x64 安裝程式](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.72/MyPad-School-Login-Setup-1.0.72-x64.exe) · [完整離線部署包](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.72/MyPad-School-Login-1.0.72-docs-r1.zip) · [SHA-256 校驗碼](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.72/MyPad-School-Login-1.0.72-docs-r1.sha256.txt)

只需安裝時直接下載 EXE。若要保留全套教材，請將 ZIP 完整解壓縮，開啟 `START-HERE.html`。安裝程式未簽章，請依學校規範核對 SHA-256。只要參加研習的學員可直接用瀏覽器加入，不必安裝主機程式。

## 教師研習與操作說明

[下載 56 頁 HTML 功能教學](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.72/MyPad-Workshop-blue-docs-r1.html) · [下載 15 頁 PowerPoint 快速導覽（v1.0.10）](https://github.com/coollinyoung/cloudlogin-mypad/releases/download/v1.0.10/MyPad-Workshop-1.0.10.pptx) · [30 分鐘教案](docs/WORKSHOP.md)

**v1.0.72** 的桌面和開始功能表捷徑叫做「MyPad」，圖示是亮藍底、白色 M 和淺藍圓點。開啟後，視窗最上方顯示「MyPad登入」。教師研習是課程名稱。

下載 HTML 後用瀏覽器開啟，也可以在新版主程式選「使用說明 → 開啟教師研習簡報」。第 19 頁可比較五種看板版面。簡報能離線閱讀，使用外部服務時仍須連網。

## 以 36 位學生為例

1. 老師開啟「功能表」→「班級與資料」→「學生分組與欄位投稿權限」。學生須登入並加入本看板，總表會在姓名旁顯示組別或「未分組」。教師不列入分組。
2. 輸入 6 組。選「順序分組」時，第 1 到 6 位加入的學生為第一組，第 7 到 12 位為第二組，依此類推。以首次加入本看板為準，重新登入不會改變順序。「亂數分組」會先打亂名單。兩種方式的人數差最多 1 人。
3. 保留「補齊各組專屬欄位」並按「自動分組」。已有分組時請先確認。若只想調整幾人，可勾選學生後手動套用。重新分組保留舊貼文與欄位。
4. 核對各欄的投稿權限。學生可以在自己組和全班共用欄位投稿。別組的「＋」會消失，新增和移動貼文時也不能選擇別組。若原有欄位明確設為全班共用，請依需求改為指定組別。教師仍可跨組投稿。

組數上限為已加入的學生人數，最多 50 組。

## 升級到 v1.0.72

v1.0.1 至 v1.0.32 請選「軟體更新 → 檢查更新 → 下載更新」。課後先匯出完整 ZIP，再停止看板，再選「安裝更新」。v1.0.0 及更早版本請直接下載安裝程式。使用相同 Windows 帳戶覆蓋安裝，保留原主機登記、教室和憑證。若已下載舊版，請先重新檢查更新。

[歷次發布](https://github.com/coollinyoung/cloudlogin-mypad/releases) · [下載與更新驗收](https://github.com/coollinyoung/cloudlogin-mypad/releases/tag/v1.0.72) · [升級操作](docs/WINDOWS-PILOT.md#軟體更新)

## 各校教師如何加入

講師已開好看板時，直接掃現場看板碼，按「使用 Google 帳號登入」，核對教師主機網址與身分後回到「我的看板」。學員無須申請 OAuth 或提供信箱名單。自行開課請使用 v1.0.8 以上的安裝程式。登入本身不會授予其他教室的管理權。

[研習前驗證 Google 帳號](https://mypad-login-lab.pages.dev/) · [學校帳號登入受阻](docs/SCHOOL-ROLLOUT.md#學校帳號登入受阻)

## 開課前請確認

- **自行開課**　第一次啟動時自動在本機建立主機身分。登入可用個人 Google、學校 Google Workspace 或新北市教育帳號。學校帳號仍依校方政策使用。
- **首次登入**　新教室請講師先在 Windows 主機完成 Google 或新北登入。第一個成功登入的帳號自動成為授課教師並擁有預設看板，之後才開放學員看板碼與複製網址。取消或失敗可重試。
- **舊主機升級**　先停止看板、備份完整教室並關閉啟動器，以相同 Windows 使用者覆蓋安裝。保留原有主機登記、資料、有效憑證、教師與班級代碼。既有教室不會重新指派首位教師。需要指定講師時，請使用「登入身分」。

[教室開課與 iPad 集中部署](docs/SCHOOL-ROLLOUT.md) · [Windows 與 iPad 操作](docs/WINDOWS-PILOT.md) · [操作說明與驗收](docs/ACCEPTANCE.md)

![講師與學員共用的研習示範看板](docs/workshop-board.png)

## 教室操作

**教師啟動器**　從「教學空間」選取實體網卡，按「啟動並開啟我的看板」。

**登入身分**　先讓老師登入，再從 Windows 啟動器選擇授課教師、協同教師或學生。按「從現在起」或指定臺北時間，之後新登入者一律為學生，先前登入者不受影響。[身分權限與解除方式](docs/WINDOWS-PILOT.md#登入身分與上課時間)

**軟體更新**　v1.0.0 與更早版本首次需覆蓋安裝。v1.0.1 起，從 Windows 啟動器選「軟體更新 → 檢查更新」。有新版時可先下載，停止看板並確認後才開啟安裝程式。[查看更新步驟](docs/WINDOWS-PILOT.md#軟體更新)

**全班 iPad 連線**　等候專屬網址驗證通過，老師登入後再按「放大看板碼」。請使用本次 QR 碼。

v1.0.72 的自動測試與公開下載結果分開記錄。詳見[操作說明與驗收紀錄](docs/ACCEPTANCE.md)。

**教師研習前可先自行驗證帳號。** [共用登入站](https://mypad-login-lab.pages.dev/) 用來確認 Google 登入是否正常。要看見兩個入口、回到班級和測試連結帳號，請從已啟動的教師主機開啟。公開站不提供班級看板。安裝檔不含主機密鑰。本版本獨立安裝及更新，沿用舊有教室資料。

[維運及命令列手冊](docs/PILOT.md) · [驗收紀錄及交接事項](docs/ACCEPTANCE.md) · [隱私權說明](https://mypad-login-lab.pages.dev/privacy)

## 使用方式

1. 在教師主機開啟「我的看板」。個人 Google 帳號與學校 Workspace 共用同一個入口，程式不限制網域。若學校帳號顯示政策限制，請將登入頁「學校帳號被擋？」內的公開用戶端 ID 和錯誤代碼交給校方資訊組。請勿轉傳回呼網址或驗證碼。新北市教育帳號可直接走原有 OpenID 流程。
2. 選擇 Google 時，保留看板分頁。在新分頁核對教師主機網址、教室和帳號。若 Safari 沒有自動返回，切回原分頁按「接回登入」。若原分頁已關閉，重新開始，無須傳送驗證碼。
3. 第一次加入課程時輸入教師提供的六位數班級代碼。Google 登入不會授權 Drive，也不會因為使用校方信箱而取得教師權限。
4. 教師主機上已有新北課程的使用者，先用新北入口登入，在「登入帳號資訊」選「連結 Google 帳號」。完成 Google 驗證後，再確認兩個身分。相同姓名或信箱不會自動合併，有課程或作品的另一個身分會停止連結。
5. 共用平板用畢要登出 MyPad，並依校方規定結束 Google 帳號工作階段。

## 登入畫面

以下畫面使用示範帳號。

| 校內看板雙入口 | Google 驗證後的確認頁 |
| --- | --- |
| ![看板的兩個登入按鈕](docs/dual-login.png) | ![核對主機網址、教室、姓名與帳號](docs/confirm.png) |

## 開發與測試

以 [MyPad 通用本機版 v1.0.51](https://github.com/coollinyoung/mypad-standalone/tree/ae4e3f9fb008848136db457431b194a7e239992b) 為基礎，獨立建置及保存資料。使用 Node.js 24、npm、Git、tar。以下指令可在 Windows PowerShell 執行。測試使用本機產生的身分與臨時資料，不需要學校憑證或登入 Google。第一次下載依賴及看板來源需要連網。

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

看板建置程式優先使用同層的 `mypad-standalone` 或 `MYPAD_SOURCE` 指定的 Git 儲存庫。找不到指定提交時會在 `.local/` 內從 GitHub 取得並核對標籤。只匯出建置需要的檔案，不切換原始分支。共用服務由 `src/worker.mjs` 提供，教師主機由 `pilot/start.mjs` 啟動。Windows 新安裝使用自動建立的本機身分。舊有主機和命令列部署的相容流程請見維運手冊。
