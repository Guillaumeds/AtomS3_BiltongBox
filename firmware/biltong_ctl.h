#pragma once
#include <cstdint>
// Heater relay: shortest on/off piece and lockout after OFF, ms (session param sw, default 30 s).
// Expands inside ESPHome lambdas, where id() is available.
#define SWMS ((uint32_t) (id(p_sw) * 1000.0f))
