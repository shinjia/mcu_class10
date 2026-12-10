#pragma once
#include <Arduino.h>
#include <WiFi.h>

// 課堂用的 MQTT 3.1.1 發布端：CONNECT、QoS 0 PUBLISH、PING。
// 使用區網 TCP，不是 WebSocket，不提供 TLS、訂閱、保留訊息或離線補送。
class LanMqtt {
 public:
  bool online() { return ready_ && socket_.connected(); }

  void stop() {
    socket_.stop();
    ready_ = false;
    pingPending_ = false;
    gotPingType_ = false;
  }

  bool connect(const char* host, uint16_t port, const char* id,
               const char* user, const char* password) {
    stop();
    if (!socket_.connect(host, port, 1000)) return false;
    socket_.setNoDelay(true);
    constexpr uint8_t KEEP_ALIVE = 20;
    uint8_t body[256] = {0, 4, 'M', 'Q', 'T', 'T', 4, 2, 0, KEEP_ALIVE};
    size_t used = 10;
    bool useLogin = user[0] != 0;
    if (useLogin) body[7] |= 0xc0;  // 使用者名稱、密碼旗標；原本的 0x02 是 clean session
    if (!addText(body, sizeof(body), used, id) ||
        (useLogin && (!addText(body, sizeof(body), used, user) ||
                      !addText(body, sizeof(body), used, password))) ||
        !sendHeader(0x10, used) || !writeAll(body, used)) {
      stop();
      return false;
    }
    uint8_t ack[4];
    if (!readExact(ack, sizeof(ack), 1400) ||
        ack[0] != 0x20 || ack[1] != 2 || ack[2] != 0 || ack[3] != 0) {
      stop();
      return false;
    }
    ready_ = true;
    lastOut_ = millis();
    return true;
  }

  bool publish(const char* topic, const uint8_t* payload, size_t bytes) {
    size_t topicBytes = strlen(topic);
    if (!online() || topicBytes == 0 || topicBytes > 160 || bytes > 128 * 1024) return false;
    uint8_t topicLen[2] = {static_cast<uint8_t>(topicBytes >> 8), static_cast<uint8_t>(topicBytes)};
    // 同一個 MQTT 封包可拆成多次 TCP write，JPEG 不用再複製或做 Base64。
    if (!sendHeader(0x30, 2 + topicBytes + bytes) ||
        !writeAll(topicLen, sizeof(topicLen)) ||
        !writeAll(reinterpret_cast<const uint8_t*>(topic), topicBytes) ||
        !writeAll(payload, bytes)) {
      stop();
      return false;
    }
    lastOut_ = millis();
    return true;
  }

  void service() {
    if (!online()) return;
    // 此端沒有訂閱；連線成功後預期只收到 PINGRESP (D0 00)。
    while (socket_.available() > 0) {
      int b = socket_.read();
      if (b < 0) break;
      if (!pingPending_ || b != (gotPingType_ ? 0x00 : 0xd0)) {
        stop();
        return;
      }
      if (gotPingType_) {
        pingPending_ = gotPingType_ = false;
      } else {
        gotPingType_ = true;
      }
    }
    uint32_t now = millis();
    if (pingPending_ && now - lastPing_ >= 3000) {
      stop();
    } else if (!pingPending_ && now - lastOut_ >= 10000) {
      const uint8_t ping[] = {0xc0, 0};
      if (!writeAll(ping, sizeof(ping))) {
        stop();
        return;
      }
      pingPending_ = true;
      lastPing_ = lastOut_ = millis();
    }
  }

 private:
  WiFiClient socket_;
  bool ready_ = false, pingPending_ = false, gotPingType_ = false;
  uint32_t lastOut_ = 0, lastPing_ = 0;

  static bool addText(uint8_t* out, size_t cap, size_t& offset, const char* value) {
    size_t n = strlen(value);
    if (n > 65535 || offset + 2 + n > cap) return false;
    out[offset++] = static_cast<uint8_t>(n >> 8);
    out[offset++] = static_cast<uint8_t>(n);
    memcpy(out + offset, value, n);
    offset += n;
    return true;
  }

  bool writeAll(const uint8_t* data, size_t n) {
    while (n) {
      const size_t chunk = n < 1400 ? n : 1400;
      size_t sent = socket_.write(data, chunk);
      if (!sent || sent > chunk) return false;
      data += sent;
      n -= sent;
    }
    return true;
  }

  bool sendHeader(uint8_t type, size_t remaining) {
    uint8_t bytes[5] = {type};
    size_t used = 1;
    do {
      if (used == sizeof(bytes)) return false;
      uint8_t digit = remaining % 128;
      remaining /= 128;
      bytes[used++] = digit | (remaining ? 0x80 : 0x00);
    } while (remaining);
    return writeAll(bytes, used);
  }

  bool readExact(uint8_t* out, size_t n, uint32_t timeoutMs) {
    uint32_t started = millis();
    while (n && socket_.connected() && millis() - started < timeoutMs) {
      int b = socket_.read();
      if (b < 0) {
        delay(1);
        continue;
      }
      *out++ = static_cast<uint8_t>(b);
      --n;
    }
    return n == 0;
  }
};

