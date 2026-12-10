#include <Arduino.h>
#if !CONFIG_IDF_TARGET_ESP32
#error "This GPIO32/33 edition is for the Freenove ESP32-WROVER-DEV, not ESP32-S3."
#endif
#include <WiFi.h>
#include "esp_random.h"
#include "LanMqtt.h"
#include "RangeGate.h"
#include "CamPhoto.h"

// ===== 每組要改的設定 =====
const char* WIFI_SSID = "YOUR_2G_WIFI";
const char* WIFI_PASSWORD = "";
const char* MQTT_HOST = "192.168.1.10";  // 改成老師電腦的區網 IP；不加 http:// 或路徑
const uint16_t MQTT_PORT = 1883;       // ESP32 的 TCP 入口，不是網頁的 WebSocket 9001
const char* MQTT_USER = "";           // 課堂 Broker 若有帳密才填
const char* MQTT_PASSWORD = "";
const char* ROOM = "mcu10";
const char* GROUP = "g01";

// ===== 硬體與行為 =====
constexpr uint8_t TRIG_GPIO = 32;
constexpr uint8_t ECHO_GPIO = 33;       // HC-SR04 的 5V Echo 不可直連，先用分壓
constexpr uint32_t SAMPLE_MS = 100;
constexpr size_t MAX_JPEG = 128 * 1024;

LanMqtt mqtt;
RangeGate gate;
char deviceId[20], eventTopic[96], photoBase[96];
uint32_t bootNonce, seq = 0;
uint32_t nextMqttAttempt = 0, lastSample = 0, lastLog = 0;
bool hadWifi = false, hadMqtt = false;
bool cameraReady = false;

bool settingsOK = false;

bool validSegment(const char* s) {
  size_t n = strlen(s);
  if (!n || n > 20) return false;
  for (; *s; s++) {
    if (!((*s >= 'a' && *s <= 'z') || (*s >= 'A' && *s <= 'Z') ||
          (*s >= '0' && *s <= '9') || *s == '-' || *s == '_')) return false;
  }
  return true;
}

float distanceCm() {
  digitalWrite(TRIG_GPIO, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG_GPIO, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG_GPIO, LOW);
  unsigned long t = pulseIn(ECHO_GPIO, HIGH, 25000);
  return t ? t * 0.01715f : -1.0f;  // 343 m/s，除以二是因為聲音來回
}

void networkTick() {
  if (WiFi.status() != WL_CONNECTED) {
    if (hadWifi) Serial.println("Wi-Fi disconnected");
    if (hadWifi || hadMqtt) mqtt.stop();
    hadWifi = hadMqtt = false;
    return;
  }

  if (!hadWifi) {
    hadWifi = true;
    nextMqttAttempt = millis();
    Serial.print("Wi-Fi IP: ");
    Serial.println(WiFi.localIP());
  }

  mqtt.service();
  if (hadMqtt && !mqtt.online()) {
    hadMqtt = false;
    Serial.println("MQTT disconnected; reconnecting");
  }
  if (!mqtt.online() && static_cast<int32_t>(millis() - nextMqttAttempt) >= 0) {
    bool ok = mqtt.connect(MQTT_HOST, MQTT_PORT, deviceId, MQTT_USER, MQTT_PASSWORD);
    nextMqttAttempt = millis() + 3000;
    hadMqtt = ok;
    Serial.printf("MQTT %s: %s:%u\n", ok ? "ready" : "connect failed",
                  MQTT_HOST, static_cast<unsigned>(MQTT_PORT));
  }
}

void onEnter(float cm) {
  int64_t triggeredAt = esp_timer_get_time();
  char id[40], body[100];
  snprintf(id, sizeof(id), "%s-%08lx-%lu", deviceId,
           static_cast<unsigned long>(bootNonce), static_cast<unsigned long>(++seq));
  // 先拍攝，再傳通知；沒有有效照片時仍發布純距離警報。
  if (!mqtt.online()) {
    Serial.printf("ENTER %.3f cm, %s, MQTT offline\n", cm, id);
    return;
  }
  camera_fb_t* frame = cameraReady ? frameAfter(triggeredAt) : nullptr;
  if (frame && (!frame->buf || frame->format != PIXFORMAT_JPEG ||
                frame->len < 4 || frame->len > MAX_JPEG ||
                frame->buf[0] != 0xff || frame->buf[1] != 0xd8 ||
                frame->buf[frame->len - 2] != 0xff || frame->buf[frame->len - 1] != 0xd9)) {
    Serial.printf("JPEG rejected: %u bytes or invalid format\n", static_cast<unsigned>(frame->len));
    esp_camera_fb_return(frame);
    frame = nullptr;
  }
  if (cameraReady && !frame) Serial.println("JPEG unavailable; event only");
  snprintf(body, sizeof(body), "{\"id\":\"%s\",\"cm\":%.3f,\"photo\":%s}",
           id, cm, frame ? "true" : "false");
  bool sent = mqtt.publish(eventTopic, reinterpret_cast<const uint8_t*>(body), strlen(body));
  Serial.printf("ENTER %.3f cm, %s, %s\n", cm, id, sent ? "sent" : "offline/send failed");
  if (!frame) return;
  if (!sent) { esp_camera_fb_return(frame); return; }
  size_t n = frame->len;
  char topic[140];
  snprintf(topic, sizeof(topic), "%s/%s", photoBase, id);
  bool imageSent = mqtt.publish(topic, frame->buf, n);
  esp_camera_fb_return(frame);
  Serial.printf("JPEG %s: %u bytes\n", imageSent ? "sent" : "send failed", static_cast<unsigned>(n));
}

void setup() {
  Serial.begin(115200);
  delay(100);
  if (!validSegment(ROOM) || !validSegment(GROUP) || !WIFI_SSID[0] ||
      strcmp(WIFI_SSID, "YOUR_2G_WIFI") == 0 || !MQTT_HOST[0]) {
    Serial.println("Set WIFI_SSID, MQTT_HOST, ROOM and GROUP in the sketch.");
    return;
  }
  settingsOK = true;
  pinMode(TRIG_GPIO, OUTPUT);
  digitalWrite(TRIG_GPIO, LOW);
  pinMode(ECHO_GPIO, INPUT);
  snprintf(deviceId, sizeof(deviceId), "R%012llX",
           static_cast<unsigned long long>(ESP.getEfuseMac() & 0xffffffffffffULL));
  snprintf(eventTopic, sizeof(eventTopic), "iot10/%s/%s/alarm/event", ROOM, GROUP);
  snprintf(photoBase, sizeof(photoBase), "iot10/%s/%s/alarm/photo", ROOM, GROUP);
  cameraReady = startCamera();
  Serial.println(eventTopic);
  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(true);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  bootNonce = esp_random();
  Serial.println("Starting Wi-Fi and range gate. First show a target >=15 cm to arm.");
}

void loop() {
  if (!settingsOK) { delay(250); return; }
  networkTick();
  uint32_t now = millis();
  if (now - lastSample < SAMPLE_MS) { delay(3); return; }
  lastSample = now;
  float cm = distanceCm();
  bool entered = gate.update(cm);
  if (entered) onEnter(cm);
  if (now - lastLog >= 1000) {
    lastLog = now;
    if (RangeGate::valid(cm)) Serial.printf("Range %.3f cm; %s\n", cm, gate.armed() ? "ARMED" : "WAIT_OUT");
    else Serial.println("Range invalid (no valid echo); not a trigger");
  }
}

