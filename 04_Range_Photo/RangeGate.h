#pragma once
#include <stdint.h>

// 不依賴硬體的判斷，方便用一串距離值測試。
// 無效回波不視為「離開」。開機先量到外面，才准第一次觸發。
class RangeGate {
 public:
  static constexpr float MIN_CM = 2.0f;
  static constexpr float MAX_CM = 400.0f;
  static constexpr float IN_CM = 10.0f;
  static constexpr float OUT_CM = 15.0f;
  static constexpr uint8_t REQUIRED = 3;

  static bool valid(float cm) { return cm >= MIN_CM && cm <= MAX_CM; }

  bool update(float cm) {
    if (!valid(cm)) {
      hits_ = 0;
      return false;
    }
    if (!armed_) {
      if (cm < OUT_CM) hits_ = 0;
      else if (++hits_ >= REQUIRED) { armed_ = true; hits_ = 0; }
      return false;
    }
    if (cm >= IN_CM) { hits_ = 0; return false; }
    if (++hits_ < REQUIRED) return false;
    armed_ = false;
    hits_ = 0;
    return true;
  }
  bool armed() const { return armed_; }

 private:
  bool armed_ = false;
  uint8_t hits_ = 0;
};

