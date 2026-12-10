# 04｜接近警報＋一張照片（ESP32-CAM）

開啟本資料夾的 `04_Range_Photo.ino`。與它並排的 `.h` 檔是範例的一部分，不須安裝 MQTT 函式庫；相機驅動由 Espressif 的 Arduino ESP32 核心提供。建議採用前一堂已使用的 Arduino ESP32 核心 3.3.12，序列監控 115200。不要在這裡啟用 microSD。

## 斷電接線

| HC-SR04 | 接到板子 | 備註 |
|---|---|---|
| VCC | 5V | 感測器需要 5V；不可拿 110V 或 3V3 供給這顆 5V 模組 |
| GND | GND | 若感測器另供電，須與 ESP32 共地 |
| Trig | GPIO32 | ESP32 輸出；多數 HC-SR04 能辨識 3.3V 短脈衝。完全沒回波時確認模組規格，必要時用 3.3→5V 邏輯轉換 |
| Echo | GPIO33（經分壓） | **絕不能把 5V Echo 直接接上 ESP32** |

`Echo ── 10 kΩ ──●── 15 kΩ ── GND`，把 **●** 接 GPIO33。5V × 15/(10+15) 約 3.0V。兩個電阻不要接反，勿讓感測器與板子分開浮地。

本版只對應 **Freenove ESP32-WROVER-DEV（FNK0060）**，Arduino IDE 選 `ESP32 Wrover Module`。GPIO13／14 留給六軸。AI-Thinker 的 GPIO32 是相機 PWDN，S3 的腳位也不同，不可直接使用本版。相機板不使用 microSD。

相機初始化、取像或驗證失敗時仍送純距離警報，事件的 `photo` 為 `false`。先用官方 CameraWebServer 單獨確認相機及供電。

## 設定與測試

1. 在 `.ino` 開頭填 `WIFI_SSID`、`WIFI_PASSWORD`（2.4GHz），並把 `MQTT_HOST` 改為老師電腦的區網 IP，例如 `192.168.1.10`。ESP32 用 **TCP 1883**；網頁用 **WebSocket 9001**，同一個 Broker。若課堂配置有登入帳密才填 `MQTT_USER`／`MQTT_PASSWORD`。本版不連公開 MQTT TCP 服務，不把密碼提交到程式庫。
2. 校對 `ROOM`、`GROUP` 與 `05_Alarm_Web/index.html` 網頁設定相同（預設 `mcu10`／`g01`，換組別就改 `g02` 等）。先開網頁、確認已訂閱，再測硬體；本教學使用即時訊息，不會補送給晚開網頁的人。
3. 序列監控看到 `Wi-Fi IP` 與 `MQTT ready` 後，先在 **20 cm** 放一塊大而平的紙板，讓感測器確實量到外面，等顯示 `ARMED`。移另一物體進入約 **8 cm** 停一下，先取得觸發後的一張 JPEG；接著送出事件與照片，序列監控可看到 `ENTER` 與 `JPEG sent`。
4. 停留在 8 cm，約數秒內不得再新增事件。移開讓紙板回波又回到 20 cm，再靠近一次，才有第二則事件。若移開後收不到回波，`WAIT_OUT` 不會變成 `ARMED`；超時不能當成「外面」，也可能是未接、歪斜或物件反射太弱。
5. 斷開 Wi-Fi 時，序列埠仍可看到量測（連線重試時可能短暫停頓），網頁收不到該次通知。重連不重送舊事件，從外面再進來測下一次。

每 100 毫秒量一次；從 `WAIT_OUT` 連續 3 次 ≥15 cm 才準備好，準備好後連續 3 次 落在 2 cm 以上、未滿 10 cm（10 cm 整不觸發） 才觸發，數值還須在 2–400 cm 範圍內。門檻中間留 5 cm 防止數值在邊界來回時洗版。不要對著人演示；課堂用紙杯、玩具或紙板，照片只在教室測試用區網流通，請勿發布含人物或個資的影像；分組主題不等於存取控制。

## 訊息格式

- `iot10/mcu10/g01/alarm/event`：`{"id":"RDEMO-00000001-1","cm":8.0,"photo":true}`（`photo: true` 表示已有合格影像預備傳送，不代表網頁已收到）。
- `iot10/mcu10/g01/alarm/photo/<id>`：和前一則事件用同一 `id`，直接送 **JPEG 位元組**，不轉 Base64、不開串流、不寫 SD。影像為 320×240，限制 128 KiB。Broker 限制的是完整封包時，要比 128 KiB 多留主題與協定標頭的空間。拍攝失敗只傳距離；若事件已發布但照片未傳到，網頁等待後顯示未收到。
- 兩個主題都是 MQTT 3.1.1、QoS 0、不保留。序列埠的 `sent` 只代表已交給網路端寫出，不是接收者已確認。

參考：[Freenove FNK0060 原廠腳位圖](https://docs.freenove.com/projects/fnk0060/en/latest/fnk0060/codes/C/Preface.html#cam-pin)、[Espressif 相機腳位](https://github.com/espressif/arduino-esp32/blob/3.3.12/libraries/ESP32/examples/Camera/CameraWebServer/camera_pins.h)。

