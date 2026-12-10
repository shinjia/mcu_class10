<div class="eyebrow">銘傳大學物聯網｜第十堂</div>

# MQTT 四個實驗

手機、電腦和 ESP32 怎麼互傳訊息？四個實驗先用網頁確認訊息會走，再讓感測器送警報，最後把警報和相片配成同一筆事件。

![四個實驗的路線圖](figures/01-lesson.svg)

| 實驗 | 開啟資料夾 | 完成時要看見 |
|---|---|---|
| **一｜區網聊天室與共筆白板** | `01_LAN_Chat_Whiteboard` | 同組同步文字、筆畫，清空只影響本組 |
| **二｜雲端聊天室與共筆白板** | `02_Cloud_Chat_Whiteboard` | 手機用行動網路，仍能和教室電腦互傳 |
| **三｜超音波測距警報** | `03_Range_Alert` ＋ `05_Alarm_Web` | 物體進到 2 公分以上、未滿 10 公分，只跳一次通知 |
| **四｜超音波拍照警報** | `04_Range_Photo` ＋ `05_Alarm_Web` | 同樣的距離條件，拍一張 JPEG，再發出附圖警報 |

## 先認識這四個詞

- **發布（Publish）**：把一則訊息交給 Broker，例如發一句話或送出一筆距離。
- **訂閱（Subscribe）**：告訴 Broker 想接收哪個主題。網頁訂閱警報主題後，才會看見板子的回報。
- **主題（Topic）**：訊息的路徑，例如 `iot10/mcu10/g01/chat`。換組別就換路徑；這只是分流，權限要在 Broker 另外設定。
- **Broker**：負責把訊息轉給訂閱者。**Apache** 只負責提供 HTML、CSS 和 JavaScript，兩者不是同一個服務。

> **硬體版本**：第三、四個實驗採用 Freenove ESP32-WROVER-DEV、標準 5V HC-SR04。TRIG 是 GPIO32，ECHO 分壓後進 GPIO33。GPIO13、14 保留給六軸，可不拆線。

<!-- page -->

<div class="eyebrow">實驗一｜區域網路</div>

# 區網聊天室與共筆白板

**目標：** 用兩台裝置驗證「訂閱同一個主題，就能收到同一則訊息」。

![Apache 和 Mosquitto 分工圖](figures/02-local-topology.svg)

## 操作

1. **老師先開服務。** 讓電腦與手機連到可互通的教學區網。XAMPP 只啟動 Apache；Mosquitto 用 `06_Teacher_Setup/setup-mosquitto.cmd` 啟動。用 `ipconfig` 查老師電腦的 IPv4。
2. **開啟網頁。** 若整包解壓到 `C:\xampp\htdocs\mqtt10\`，手機和電腦開 `http://老師電腦IP/mqtt10/01_LAN_Chat_Whiteboard/`。不要雙擊 HTML 用 `file://` 開。
3. **設定同組。** Broker 填 `ws://老師電腦IP:9001/mqtt`，班級填 `mcu10`，組別都填 `g01`，暱稱各自取。按連線後，先互傳一句話，再各畫一筆。
4. **換組比較。** 開第三個頁面加入 `g02` 並畫一筆，回 `g01` 按「清空本組白板」。`g01` 的兩個畫面一起清，`g02` 不變，聊天訊息也不會被清除。

## 看懂這個路徑

`iot10/mcu10/g01/chat` 傳文字，`iot10/mcu10/g01/board` 傳筆畫和清空指令。同一組別可以有不同功能主題。

> **驗收**：兩台裝置都能收發，而且「清除白板」沒有清到別組。看得到網頁卻顯示未連線，先查 Mosquitto、9001 和 `/mqtt`，不用重裝 XAMPP。

<!-- page -->

<div class="eyebrow">實驗二｜雲端</div>

# 雲端聊天室與共筆白板

**目標：** 將 Broker 換到雲端，驗證不在同一個區網也能共用聊天室和白板。

![教室電腦與行動網路手機連到同一雲端 Broker](figures/06-cloud.svg)

## 操作

1. **準備兩個網址。** 第一個是手機用行動網路也開得到的 HTTPS 靜態網頁，內容為 `02_Cloud_Chat_Whiteboard`；第二個是私有 Broker 提供的 **WSS 端點**。網頁網址不是 Broker 網址。
2. **填入已授權的資料。** 兩端填同一 WSS 端點、班級和組別，使用老師分配的測試帳密。WSS 的網域、埠、路徑都照後台顯示，不把帳密放進程式或壓縮檔。
3. **用不同網路驗證。** 電腦留在教室 Wi-Fi；手機關掉 Wi-Fi，改用行動網路。讓手機發文字、電腦畫一筆，再交換操作。確認清空仍只影響本組。

## 跟實驗一做比較

網頁功能和 Topic 觀念不變；改的是網頁所連的 Broker。**只有教室內可達的 Apache 網址，不能直接拿來給行動網路上的手機開**。不要為了本實驗把教室內網或匿名 Broker 開到公網。

> **驗收**：手機用行動網路時可雙向傳字、畫線、清空本組。若失敗，先分辨是手機開不了網頁，還是網頁開了卻連不上 WSS。

<!-- page -->

<div class="eyebrow">實驗三｜ESP32-CAM＋HC-SR04</div>

# 超音波測距警報

**目標：** 物體進入 **2 cm ≤ 距離 < 10 cm** 時，板子透過 MQTT 發一則距離警報。此實驗不啟動相機。

![標準 5V HC-SR04 接 GPIO32、33 的接線與分壓](figures/04-wiring.svg)

1. **斷電接線。** HC-SR04 的 VCC 接 5V、GND 共地，TRIG 接 GPIO32。ECHO 經 10 kΩ 接分壓節點，節點再以 15 kΩ 接 GND；GPIO33 接節點。約 3.0V，**不要把 5V 的 ECHO 直接接 GPIO33**。
2. **燒錄通知版。** 開 `03_Range_Alert/03_Range_Alert.ino`。填 2.4 GHz Wi-Fi、老師電腦 IP、班級和組別。Arduino IDE 選 `ESP32 Wrover Module`，序列監控設 115200。相機可留在板上，不用 SD 卡。
3. **從網頁收訊息。** 開啟 `05_Alarm_Web/`，用 `ws://老師電腦IP:9001/mqtt`，班級與組別要和板子一樣；ESP32 連同一 Broker 的 TCP 1883。
4. **用平紙板驗收。** 先在 20 cm 讓序列監控顯示 `ARMED`；移到 8 cm，應新增一則警報。停在 6 cm 不重複；退回 20 cm，再進到 8 cm，應新增下一則。

**判斷規則：** 連續 3 筆落在 **2 cm ≤ 距離 < 10 cm** 才觸發；離開後連續 3 筆量到 **15 cm 以上**才再次待命。正好 10 cm 不觸發。低於 2 cm 或無回波都不是有效距離，也不能當成離開。開機先看到外側，才開始等待靠近。

> **板型限制**：這份 32／33 配置只供 Freenove ESP32-WROVER-DEV。AI-Thinker 的 GPIO32 是相機 PWDN；ESP32-S3 相機板也不是同一組腳位，不要直接套用。

<!-- page -->

<div class="eyebrow">實驗四｜觸發拍照與 MQTT</div>

# 超音波拍照警報

**目標：** 保留實驗三的接線和距離判斷，只在觸發時取一張 JPEG，再送出警報。

![警報的距離區間與重新待命](figures/05-trigger.svg)

## 操作

1. **改燒拍照版。** 開 `04_Range_Photo/04_Range_Photo.ino`，沿用實驗三的 GPIO32／33、Wi-Fi、Broker、班級和組別。序列監控先確認 `Camera ready`、`MQTT ready`。
2. **重做同一次靠近。** 將相機對著紙板或玩具。先放在 20 cm 等待命，再把物體移到 8 cm。板子先取得觸發後的 JPEG，接著發布通知和 JPEG，網頁把同一事件的文字與照片放在一起。
3. **分辨拍照和傳送。** 若相機初始化、取像或照片檢查失敗，仍發布純距離警報。若通知已送、JPEG 傳輸失敗，網頁會顯示未收到照片。先看序列監控，不用重做聊天室。

## 兩則訊息怎麼對上？

| 主題末段 | 內容 |
|---|---|
| `/alarm/event` | JSON：`{"id":"demo-7","cm":8.0,"photo":true}`。只有成功取得合格影像才標示有圖；不代表網頁已收到。 |
| `/alarm/photo/demo-7` | 原始 JPEG 位元組。照片路徑最後一節的 ID，和事件中的 ID 相同。 |

> **驗收**：8 cm 只有一則通知配一張圖；停在 6 cm 不續拍；退到 20 cm，再進到 8 cm，才會有第二則。影像為 320×240、上限 128 KiB，只在受控區網用無個資的示範物測試。

<!-- page -->

<div class="eyebrow">教師備查｜分段排錯</div>

# 哪一步沒有成功？

| 你看到的情況 | 從這裡查 |
|---|---|
| 手機打不開區網網頁 | 看老師電腦 IP、Apache 是否啟動、手機和電腦是否能互通。 |
| 網頁能開，但 Broker 連不上 | 檢查 9001、WebSocket 路徑和教學區網防火牆。ESP32 用 TCP 1883，不能照抄網頁的 9001。 |
| 範例三或四沒有有效距離 | 檢查 VCC 5V、共地、TRIG 32 和 ECHO 分壓後到 33。用大而平的紙板；無回波不等於 0 cm。 |
| 能讀距離，但不顯示警報 | 先在 15 cm 以上等 `ARMED`，再到 8 cm。核對網頁有先連上，以及兩邊班級、組別一致。 |
| 有警報但沒有圖 | 看序列監控的相機初始化、JPEG 錯誤與送出結果。確認是 Freenove WROVER 相機腳位、供電穩定，且沒有使用 SD。 |

## 不接板子，先驗警報網頁

老師電腦先啟動課堂 Broker；警報網頁連入 `mcu10`、`g01`。切到 `90_Tests` 資料夾，在 Windows PowerShell 執行：

```powershell
py simulate_alarm.py 127.0.0.1
py simulate_alarm.py 127.0.0.1 --photo
```

兩行是兩種測法，各自可獨立執行。第一行送 **8.0 cm 的模擬警報**；第二行加教材附的測試照片。這只驗證 Broker、網頁和照片 ID 配對，**不表示感測器或相機已通過實板測試**。

## 實作用檔案

- `06_Teacher_Setup/`：老師端 Apache、Mosquitto、WSS 和教學網路設定。
- `03_Range_Alert/RangeGate.h`、`04_Range_Photo/RangeGate.h`：相同的距離門檻和狀態判斷。
- 此教材無需 npm、CDN 或額外的 MQTT Arduino 程式庫；相機使用 Arduino-ESP32 所附驅動。

原廠參考：[Freenove FNK0060 腳位](https://docs.freenove.com/projects/fnk0060/en/latest/fnk0060/codes/C/Preface.html#cam-pin)｜[Mosquitto 設定](https://mosquitto.org/man/mosquitto-conf-5.html)｜[OASIS MQTT 3.1.1](https://docs.oasis-open.org/mqtt/mqtt/v3.1.1/os/mqtt-v3.1.1-os.html)
