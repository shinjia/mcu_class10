# 銘傳大學物聯網｜第十堂 MQTT 四個實驗

請先開 `00_Handout/銘傳物聯網第10堂_MQTT四個實驗講義.pdf`。資料夾中也有 Markdown 及圖檔。

| 實驗 | 資料夾 | 驗收 |
|---|---|---|
| 一｜區網聊天室與共筆白板 | `01_LAN_Chat_Whiteboard` | 同組互傳；清空只影響本組 |
| 二｜雲端聊天室與共筆白板 | `02_Cloud_Chat_Whiteboard` | 手機用行動網路與教室電腦互傳 |
| 三｜超音波測距警報 | `03_Range_Alert` ＋ `05_Alarm_Web` | 進入 2 cm 以上、未滿 10 cm，只報一次 |
| 四｜超音波拍照警報 | `04_Range_Photo` ＋ `05_Alarm_Web` | 同樣的門檻，先拍照，再發布通知及 JPEG |

兩支 Arduino 程式均採 **Freenove ESP32-WROVER-DEV**：TRIG **GPIO32**，ECHO **分壓後進 GPIO33**；GPIO13／14 留給六軸。退到 15 cm 以上才重新待命；無回波不觸發，也不當成離開。AI-Thinker 的 32 腳用於相機，S3 的腳位也不同，請勿套用。

老師設定在 `06_Teacher_Setup/`；測警報網頁的模擬工具在 `90_Tests/`。Apache 提供原生 HTML、CSS 和 JavaScript，Mosquitto／雲端 Broker 轉送 MQTT。兩種服務用途不同，不需 SMTP、XMPP、PHP 或 npm。

課堂只用無個資示範物；匿名設定只限受控隔離區網，不把教室 Broker、相機影像或私人雲端帳密公開。
