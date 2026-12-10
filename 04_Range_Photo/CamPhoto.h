#pragma once
#include <Arduino.h>
#include "esp_camera.h"
#include "esp_timer.h"

// Freenove FNK0060: GPIO32/33 不在相機腳位表內。
// AI-Thinker 的 GPIO32 是相機 PWDN，本版不提供該配置。
inline bool startCamera() {
  camera_config_t cfg = {};
  cfg.ledc_channel = LEDC_CHANNEL_0;
  cfg.ledc_timer = LEDC_TIMER_0;
  cfg.pin_pwdn = -1; cfg.pin_xclk = 21;
  cfg.pin_d0 = 4; cfg.pin_d1 = 5; cfg.pin_d2 = 18; cfg.pin_d3 = 19;
  cfg.xclk_freq_hz = 10000000;
  cfg.pin_reset = -1;
  cfg.pin_sccb_sda = 26;
  cfg.pin_sccb_scl = 27;
  cfg.pin_pclk = 22;
  cfg.pin_vsync = 25;
  cfg.pin_href = 23;
  cfg.pin_d4 = 36; cfg.pin_d5 = 39; cfg.pin_d6 = 34; cfg.pin_d7 = 35;
  cfg.pixel_format = PIXFORMAT_JPEG;
  cfg.frame_size = FRAMESIZE_QVGA;  // 320 × 240
  cfg.jpeg_quality = 16;           // 數字越大，JPEG 品質越低、一般也越小
  cfg.fb_count = 1;
  cfg.grab_mode = CAMERA_GRAB_WHEN_EMPTY;
  cfg.fb_location = psramFound() ? CAMERA_FB_IN_PSRAM : CAMERA_FB_IN_DRAM;

  esp_err_t error = esp_camera_init(&cfg);
  if (error != ESP_OK) {
    Serial.printf("Camera init failed: 0x%x. Continuing without photos.\n", (unsigned)error);
    return false;
  }
  sensor_t* sensor = esp_camera_sensor_get();
  if (sensor && sensor->id.PID == OV3660_PID) sensor->set_vflip(sensor, 1);
  Serial.printf("Camera ready: QVGA, PSRAM %s\n", psramFound() ? "on" : "off");
  return true;
}

inline camera_fb_t* frameAfter(int64_t triggerUs) {
  // 驅動程式可能已有較早的緩衝影像；捨棄，不把觸發前的畫面當這次照片。
  for (int i = 0; i < 3; ++i) {
    camera_fb_t* frame = esp_camera_fb_get();
    if (!frame) return nullptr;
    int64_t startUs = static_cast<int64_t>(frame->timestamp.tv_sec) * 1000000 +
                      frame->timestamp.tv_usec;
    if (startUs >= triggerUs) return frame;
    esp_camera_fb_return(frame);
  }
  return nullptr;
}

