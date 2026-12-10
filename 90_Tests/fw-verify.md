# ESP32-CAM 驗證紀錄｜GPIO32／33 版

| Arduino-ESP32 3.3.12 目標 | 範例 | 編譯結果 |
|---|---|---:|
| `esp32:esp32:esp32wrover` | 03 測距警報 | 通過：910,332／1,310,720 bytes |
| `esp32:esp32:esp32wrover` | 04 測距拍照警報 | 通過：999,105／1,310,720 bytes |

兩份 `RangeGate.h` 完全相同。這版只支援 Freenove WROVER 腳位，不沿用舊版的 AI-Thinker 配置。

```bash
g++ -std=c++17 -Wall -Wextra -Werror fw-gate-test.cpp -o /tmp/fw-gate
/tmp/fw-gate
```

測試涵蓋 2 公分包含、10 公分不包含、15 公分重新待命、無回波與超出量測範圍、連續讀值中斷、區間內停留不重複。未實板驗證距離、觸發拍攝、Wi-Fi 或教室 Broker。
