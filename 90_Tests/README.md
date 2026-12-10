# 課前檢查用：不接相機也能測網頁

這個模擬工具只用 Python 標準函式庫，不是學生要寫的第五個範例。先開老師的區網 Mosquitto 和警報網頁，填課堂 `mcu10`、組別 `g01` 並連線。再在 Windows PowerShell 切到本資料夾：

```powershell
py simulate_alarm.py 127.0.0.1
py simulate_alarm.py 127.0.0.1 --photo
```

第一個發出 8.0 cm 的模擬距離；第二個也會顯示寫著 SAMPLE PHOTO 的測試圖。遠端測試應把 `127.0.0.1` 改成真正的老師電腦 IP。此工具只對教室測試 Broker 使用；**模擬資料不代表 ESP32-CAM、超音波或相機已通過實機驗收**。

`fw-verify.md` 與 `web-verify.md` 紀錄交付時完成的編譯與模擬檢查。教室區網、實體感測器、相機和私人雲端 Broker 仍以實際架設後的驗收為準。
