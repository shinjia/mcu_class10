#include <cassert>
#include <cstdio>
#include <limits>
#include "../03_Range_Alert/RangeGate.h"

int main() {
  RangeGate g;
  auto feed = [&](float cm, int samples) {
    int events = 0;
    for (int i = 0; i < samples; ++i) events += g.update(cm);
    return events;
  };
  assert(feed(8, 5) == 0 && !g.armed());
  assert(feed(14.999f, 5) == 0 && !g.armed());
  assert(feed(15, 2) == 0 && !g.armed());
  feed(-1, 1);
  assert(feed(15, 2) == 0 && !g.armed());
  assert(!g.update(15) && g.armed());
  assert(feed(10, 3) == 0 && g.armed());
  assert(feed(1.999f, 3) == 0 && g.armed());
  assert(feed(std::numeric_limits<float>::quiet_NaN(), 3) == 0);
  assert(feed(9.999f, 2) == 0);
  feed(-1, 1);
  assert(feed(8, 2) == 0);
  assert(g.update(8) && !g.armed());
  assert(feed(6, 6) == 0 && !g.armed());
  assert(feed(12, 5) == 0 && !g.armed());
  assert(feed(401, 3) == 0 && !g.armed());
  assert(feed(15, 3) == 0 && g.armed());
  assert(feed(2, 3) == 1 && !g.armed());
  std::puts("PASS: 2 <= d < 10 cm; re-arm >= 15 cm; no repeats and invalid readings ignored.");
}
