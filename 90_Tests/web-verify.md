# 網頁驗收紀錄｜四個實驗版

- 區網、雲端聊天室／白板原始程式未更動。
- 警報頁已檢查 JavaScript 語法及執行 `node 90_Tests/web_node_check.cjs`，驗證 8.0 cm 通知、低於 10 cm 的邊界顯示、照片 ID 配對及重複事件過濾。測試以模擬網頁元件進行。
- `90_Tests/web_wire_check.cjs` 是選用的 WebSocket 測試客戶端，需自行提供測試用 WS／WSS Broker 端點，不能用它代替正式的課堂網路驗收。
- 本次沒有連接銘傳教室、實際手機、私人雲端 Broker 或 ESP32-CAM 實板。
