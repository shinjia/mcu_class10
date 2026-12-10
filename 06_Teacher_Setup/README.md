# 教師備課：區網、網站、雲端

## A. 課前把兩個服務跑起來

1. **讓三種裝置能互通。** 準備隔離的 2.4GHz 教學區網，讓電腦、手機、ESP32-CAM 能直接連老師電腦。Windows 的 `ipconfig` 顯示目前使用網卡的 IPv4，例如 `192.168.50.20`；例子不是你的實際 IP。若 Windows 應用程式跳出防火牆提示，只限受控的私人網路。不要在校園公用網路開匿名服務，也不要在路由器做連接埠轉送。
2. **Apache 提供課程網頁。** 在 Windows 的 XAMPP 開啟 Apache，把解壓後的整套資料夾複製到 `C:\xampp\htdocs\mqtt10`。本機打開 `http://localhost/mqtt10/01_LAN_Chat_Whiteboard/`，手機打開 `http://老師電腦的IPv4/mqtt10/01_LAN_Chat_Whiteboard/`。若 Apache 用 8080，在 HTTP 網址加 `:8080`，MQTT 連接埠不變。不要用 `file://` 直接開。
3. **Mosquitto 傳遞訊息。** 由 [Eclipse 官方下載頁](https://mosquitto.org/download/) 安裝 Windows 版。雙擊 `setup-mosquitto.cmd`。若連接埠已被舊服務使用，先確認是否已有 Mosquitto 在執行，再由電腦管理者暫停其服務或調整連接埠；不是直接關閉整個防火牆。
4. **核對兩種 MQTT 入口。** 網頁是 `ws://老師電腦的IPv4:9001/mqtt`，ESP32 的 `MQTT_HOST` 只填 IP、不含協定和路徑，TCP 埠填 1883。老師電腦若打開 `localhost` 網頁可以用 `ws://localhost:9001/mqtt`，但手機要填真實的老師電腦 IP。
5. **對照配置。** `mosquitto-class.conf` 使用匿名 MQTT，僅限獨立教學網路。所有網頁及板子要用相同課堂代號和組別；組別不同時不會顯示對方事件。組別是主題區隔，不是存取權限，正式部署要由 Broker 加上權限控制。

## B. 雲端版：先備好私有的 WSS 端點

此包不代開帳號、不租用雲端伺服器，也不在教材硬編任何密碼。使用已有的私有 Broker；要從零建立，可參考 [EMQX Cloud 私有部署](https://docs.emqx.com/en/cloud/latest/create/serverless.html) 及 [WSS 連線指南](https://docs.emqx.com/en/cloud/latest/deployments/port_guide_serverless.html)。以控制台顯示的 WSS 位址、連接埠及路徑為準（常見形式 `wss://你的服務網域:8084/mqtt`），並預先確認方案費用與上課時間。不要把公開測試 Broker 用在學生資料或拍照。

1. 老師先在控制台建立只供上課且可撤銷的 MQTT 帳密。權限允許教學主題 `iot10/<room>/<group>/chat` 與 `/board` 的讀寫；可為各組各給一組帳密。不要用雲端管理者帳密。
2. 把 `02_Cloud_Chat_Whiteboard` 整個資料夾放到可從手機行動網路開啟的 **HTTPS 靜態網站**。已有的 XAMPP HTTPS 網站可用，前提是手機不用連教室 Wi-Fi 也能開到，且 TLS 憑證受信任。如果只放在老師筆電的區網網址，手機跳到行動網路後就讀不到網頁。
3. 另開電腦和手機，兩邊填相同 WSS 端點及課堂／組別。用手機行動網路先發文字，再畫一筆；電腦反過來畫、清空本組。從第三個不同組別網頁確認白板沒被清除。
4. 雲端版需要 `wss://`，不要把 `https://` 的網頁網址或 8883 的原生 MQTT TLS 埠填進 WebSocket 欄位。若憑證錯誤，先修正網域／憑證／日期，不要求學生停用瀏覽器的安全檢查。
5. 課程結束撤銷示範帳號。本課實驗三、四的 ESP32-CAM 與照片回到受控區網，不必把相機影像傳到雲端。

## C. 開課前驗收

- 手機先能開 `01`，再能成功連到 MQTT。若能開網頁但不能連 Broker，只查 Mosquitto、9001、WebSocket 路徑和受控網路防火牆；若連網頁也開不了，優先查 IPv4、Apache 埠及裝置隔離。
- 開三個瀏覽器頁面：同組 A、同組 B、別組 C。A 打字與畫筆，B 收得到；清空本組後 A／B 白板皆清空、聊天保留，C 白板不變。
- 確認 Freenove WROVER 的 TRIG 32、ECHO 分壓到 33，再燒錄兩支 ESP32 範例各一次，並驗收感測器電壓、串列監控、相機與電源；測距動作選 **20 → 8 → 6 → 20 → 8 公分**，停留各段片刻讓濾波完成。第一次靠近一次、留在裡面不重送、離開後第二次靠近再送一次。
- 如果 Cloud 無法連線，保留區網操作並讓學生檢查如何更換接點，明確區分「區網驗收」和「真實跨網路驗收」。如果 MQTT 異常，不使用來路不明的公開服務補救。
- 授課後關閉本機示範 Broker 與網站，移除只供此堂使用的防火牆放行規則。

官方參考：[Mosquitto 參數](https://mosquitto.org/man/mosquitto-conf-5.html)｜[OASIS MQTT 3.1.1 規格](https://docs.oasis-open.org/mqtt/mqtt/v3.1.1/os/mqtt-v3.1.1-os.html)｜[Apache Friends：XAMPP](https://www.apachefriends.org/)
