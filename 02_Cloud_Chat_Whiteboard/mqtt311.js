/* MQTT 3.1.1 over WebSocket: classroom subset, QoS 0, clean session.
   Native browser APIs only. Authors may consult the OASIS MQTT 3.1.1 standard. */
"use strict";
(() => {
  const utf8 = new TextEncoder();
  const decode = new TextDecoder("utf-8", { fatal: true });
  const MAX_BODY = 192 * 1024;
  const KEEP_ALIVE = 25;
  const hexId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)),
    n => n.toString(16).padStart(2, "0")).join("");

  function join(...parts) {
    const out = new Uint8Array(parts.reduce((n, a) => n + a.length, 0));
    let at = 0;
    for (const part of parts) { out.set(part, at); at += part.length; }
    return out;
  }

  function string(s) {
    const bytes = utf8.encode(s);
    if (s.includes("\0") || bytes.length > 65535) throw Error("MQTT 字串不合法");
    return join([bytes.length >> 8, bytes.length & 255], bytes);
  }

  function packet(header, ...parts) {
    let remaining = parts.reduce((n, a) => n + a.length, 0);
    if (remaining > MAX_BODY) throw Error("MQTT 訊息太大");
    const lengthBytes = [];
    do {
      const digit = remaining % 128;
      remaining = Math.floor(remaining / 128);
      lengthBytes.push(digit | (remaining ? 128 : 0));
    } while (remaining);
    return join([header], lengthBytes, ...parts);
  }

  window.Mqtt311 = class Mqtt311 {
    constructor({ url, username = "", password = "", topics, onState, onMessage }) {
      this.onState = onState;
      this.onMessage = onMessage;
      this.connected = false;
      this.closed = false;
      this.buffer = new Uint8Array();
      this.pingAt = 0;
      this.lastSend = 0;
      if (password && !username) throw Error("有密碼時也要填帳號");
      const uri = new URL(url);
      if (!["ws:", "wss:"].includes(uri.protocol) || uri.username || uri.password || uri.hash)
        throw Error("Broker 要填完整 ws:// 或 wss:// 網址，帳密請另填");
      if (location.protocol === "https:" && uri.protocol !== "wss:")
        throw Error("HTTPS 網頁必須連 wss://，不能連 ws://");
      const flags = 2 | (username ? 128 : 0) | (password ? 64 : 0);
      const credentials = [];
      if (username) credentials.push(string(username));
      if (password) credentials.push(string(password));
      const connect = packet(0x10, string("MQTT"), [4, flags, 0, KEEP_ALIVE],
        string("web" + hexId()), ...credentials);
      // Packet ID 1; we send just one SUBSCRIBE per connection. Request QoS 0.
      const subscribe = packet(0x82, [0, 1], ...topics.flatMap(t => [string(t), [0]]));
      const websocket = this.ws = new WebSocket(uri.href, "mqtt");
      websocket.binaryType = "arraybuffer";
      this.onState("connecting", "正連線至 Broker…");
      this.deadline = setTimeout(() => this.finish("Broker 無回應：檢查網址、WebSocket 埠與帳密"), 9000);
      this.timer = setInterval(() => {
        if (!this.connected || this.closed) return;
        const now = Date.now();
        if (this.pingAt && now - this.pingAt > 9000) this.finish("Broker 心跳逾時，請重新連線");
        else if (!this.pingAt && now - this.lastSend >= 15000 && this.send(packet(0xc0)))
          this.pingAt = now;
      }, 1500);

      let gotConnack = false;
      websocket.onopen = () => this.send(connect);
      websocket.onerror = () => this.finish("WebSocket 連線失敗：檢查網址、憑證、網路或防火牆");
      websocket.onclose = () => this.finish("與 Broker 的連線已中斷");
      websocket.onmessage = e => {
        try {
          if (!(e.data instanceof ArrayBuffer)) throw Error("Broker 沒有送來 MQTT 二進位封包");
          this.receive(new Uint8Array(e.data), (header, body) => {
            if (header === 0x20 && body.length === 2 && !gotConnack) {
              const errors = {1:"Broker 不支援 MQTT 3.1.1", 2:"Broker 拒絕用戶端 ID",
                3:"Broker 無法提供服務", 4:"Broker 拒絕帳號或密碼", 5:"Broker 未授權"};
              if (body[1]) throw Error(errors[body[1]] || "Broker 拒絕連線");
              if (body[0] !== 0) throw Error("MQTT 連線回覆格式錯誤");
              gotConnack = true;
              this.send(subscribe);
            } else if (header === 0x90 && gotConnack && !this.connected) {
              if (body.length !== topics.length + 2 || body[0] !== 0 || body[1] !== 1 ||
                  body.subarray(2).some(n => n !== 0))
                throw Error("訂閱未獲准：請檢查 Broker 的主題權限");
              clearTimeout(this.deadline);
              this.connected = true;
              this.onState("ready", "已連線並訂閱");
            } else if (header === 0xd0 && body.length === 0) {
              this.pingAt = 0;
            } else if ((header >> 4) === 3 && this.connected && (header & 6) === 0) {
              if (body.length < 2) throw Error("MQTT 發布封包太短");
              const n = body[0] * 256 + body[1];
              if (!n || n + 2 > body.length) throw Error("MQTT 主題長度不合法");
              // 聊天、白板、警報都只處理即時訊息，不重播 Broker 的保留訊息。
              if ((header & 1) === 0)
                this.onMessage(decode.decode(body.subarray(2, 2 + n)), body.subarray(2 + n));
            }
          });
        } catch (error) {
          this.finish(error.message || "MQTT 封包無法處理");
        }
      };
    }

    receive(incoming, handle) {
      if (incoming.length + this.buffer.length > MAX_BODY * 2)
        throw Error("WebSocket 資料超出本範例上限");
      const bytes = join(this.buffer, incoming);
      let at = 0;
      while (bytes.length - at >= 2) {
        let size = 0, multiplier = 1, i = at + 1, done = false;
        // MQTT 的剩餘長度可用 1 至 4 個位元組，WebSocket 和 MQTT 邊界不必重合。
        for (; i < bytes.length && i <= at + 4; i++) {
          const b = bytes[i];
          size += (b & 127) * multiplier;
          if (!(b & 128)) { done = true; i++; break; }
          multiplier *= 128;
        }
        if (!done) {
          if (i > at + 4) throw Error("MQTT 剩餘長度格式錯誤");
          break;
        }
        if (size > MAX_BODY) throw Error("Broker 訊息超出本範例上限");
        if (i + size > bytes.length) break;
        handle(bytes[at], bytes.subarray(i, i + size));
        at = i + size;
      }
      this.buffer = bytes.slice(at);
    }

    send(bytes) {
      if (this.closed || this.ws.readyState !== WebSocket.OPEN || this.ws.bufferedAmount > MAX_BODY)
        return false;
      this.ws.send(bytes);
      this.lastSend = Date.now();
      return true;
    }

    publish(topic, payload) {
      if (!this.connected || /[+#]/.test(topic)) return false;
      const bytes = typeof payload === "string" ? utf8.encode(payload) : payload;
      return this.send(packet(0x30, string(topic), bytes));
    }

    finish(reason) {
      if (this.closed) return;
      this.closed = true;
      this.connected = false;
      clearInterval(this.timer);
      clearTimeout(this.deadline);
      if (this.ws.readyState < WebSocket.CLOSING) this.ws.close();
      this.onState("closed", reason);
    }

    disconnect() {
      this.send(packet(0xe0));
      this.finish("已中斷連線");
    }
  };
})();

