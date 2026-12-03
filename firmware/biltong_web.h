// Biltong Box: control page, JSON API and 24 h history, served by the AtomS3 itself.
//
//   GET  /              control page (firmware/ui/index.html, gzipped into biltong_ui.h)
//   GET  /api/state     current state as JSON (built on the main loop every 2 s)
//   GET  /api/history   binary log, oldest first (format below)
//   POST /api/set       form fields key=<name>&value=<value>; applied on the main loop
//
// The HTTP server runs in its own task. It never touches ESPHome components directly:
// it reads a JSON snapshot and queues commands, both under a mutex. The main loop
// (YAML lambdas) builds the snapshot, writes history samples and applies the commands.
#pragma once

#include <cmath>
#include <cstring>
#include <algorithm>
#include <deque>
#include <mutex>
#include <string>
#include <utility>

#include "esphome/components/web_server_base/web_server_base.h"
#include "biltong_ui.h"

namespace biltong {

// ---- history ---------------------------------------------------------------------------------
// Header (12 bytes, little endian): u16 version=1, u16 count, u16 interval_s, u16 record_size,
//                                   u32 seconds since the newest record.
// Record (24 bytes): i16 t_in, h_in, t_out, h_out, t_min, t_max, h_min, h_max   (x10, -32768 = none)
//                    u16 rpm1, rpm2; u8 fan1 %, fan2 % (actual output, 0 = off); u8 flags; u8 pad
//                    flags: bit0 heater on, bit1 drying on, bit2 humid mode.
struct __attribute__((packed)) Sample {
  int16_t t_in, h_in, t_out, h_out, t_min, t_max, h_min, h_max;
  uint16_t rpm1, rpm2;
  uint8_t fan1, fan2, flags, pad;
};
static_assert(sizeof(Sample) == 24, "Sample must be 24 bytes");

static constexpr int HIST_N = 1440;          // 24 h at one sample per minute
static constexpr uint16_t HIST_INTERVAL_S = 60;
static Sample hist[HIST_N];
static volatile int hist_head = 0;            // next slot to write
static volatile int hist_count = 0;
static volatile uint32_t hist_last_ms = 0;

inline int16_t enc(float v) { return std::isnan(v) ? INT16_MIN : (int16_t) lroundf(v * 10.0f); }

inline void add_sample(const Sample &s) {
  hist[hist_head] = s;
  hist_head = (hist_head + 1) % HIST_N;
  if (hist_count < HIST_N)
    hist_count = hist_count + 1;
  hist_last_ms = esphome::millis();
}

// ---- snapshot + command queue ----------------------------------------------------------------
static std::mutex mtx;
static std::string state_json = "{}";
static std::deque<std::pair<std::string, std::string>> cmds;

inline void set_state(std::string s) {
  std::lock_guard<std::mutex> lock(mtx);
  state_json.swap(s);
}

inline bool pop_cmd(std::string &key, std::string &value) {
  std::lock_guard<std::mutex> lock(mtx);
  if (cmds.empty())
    return false;
  key = std::move(cmds.front().first);
  value = std::move(cmds.front().second);
  cmds.pop_front();
  return true;
}

// Last warnings/errors from the log, for the basic page (logger on_message can run on any task).
static std::deque<std::string> logs;
inline void add_log(int level, const char *tag, const char *message) {
  static const char *names[] = {"", "E", "W", "I", "C", "D", "V", "VV"};
  char b[160];
  snprintf(b, sizeof b, "%lus [%s][%s] %s", (unsigned long) (esphome::millis() / 1000),
           level >= 0 && level < 8 ? names[level] : "?", tag, message);
  // strip ANSI colour codes
  std::string line;
  for (const char *c = b; *c; c++) {
    if (*c == '\033') { while (*c && *c != 'm') c++; if (!*c) break; continue; }
    line += *c;
  }
  std::lock_guard<std::mutex> lock(mtx);
  logs.push_back(std::move(line));
  while (logs.size() > 40) logs.pop_front();
}
inline std::deque<std::string> get_logs() {
  std::lock_guard<std::mutex> lock(mtx);
  return logs;
}

// Small helper for building JSON on the main loop.
inline void jnum(std::string &out, const char *key, float v, int decimals = 1) {
  char b[48];
  if (std::isnan(v))
    snprintf(b, sizeof b, "\"%s\":null,", key);
  else
    snprintf(b, sizeof b, "\"%s\":%.*f,", key, decimals, v);
  out += b;
}
inline void jbool(std::string &out, const char *key, bool v) {
  out += '"';
  out += key;
  out += v ? "\":true," : "\":false,";
}
inline void jstr(std::string &out, const char *key, const std::string &v) {
  out += '"';
  out += key;
  out += "\":\"";
  for (char c : v) {
    if (c == '"' || c == '\\') out += '\\';
    if ((unsigned char) c >= 0x20) out += c;
  }
  out += "\",";
}

// ---- HTTP handler ----------------------------------------------------------------------------
class Handler : public AsyncWebHandler {
 public:
  bool canHandle(AsyncWebServerRequest *request) const override {
    char buf[AsyncWebServerRequest::URL_BUF_SIZE];
    request->url_to(buf);
    return strcmp(buf, "/") == 0 || strcmp(buf, "/index.html") == 0 || strcmp(buf, "/basic") == 0 ||
           strncmp(buf, "/api/", 5) == 0;
  }

  void handleRequest(AsyncWebServerRequest *request) override {
    char buf[AsyncWebServerRequest::URL_BUF_SIZE];
    request->url_to(buf);

    if (strcmp(buf, "/") == 0 || strcmp(buf, "/index.html") == 0) {
      auto *res = request->beginResponse(200, "text/html", BILTONG_UI_GZ, BILTONG_UI_GZ_LEN);
      res->addHeader("Content-Encoding", "gzip");
      res->addHeader("Cache-Control", "no-cache");
      request->send(res);
      return;
    }
    if (strcmp(buf, "/basic") == 0) {
      auto *res = request->beginResponse(200, "text/html", BILTONG_BASIC_GZ, BILTONG_BASIC_GZ_LEN);
      res->addHeader("Content-Encoding", "gzip");
      res->addHeader("Cache-Control", "no-cache");
      request->send(res);
      return;
    }
    if (strcmp(buf, "/api/state") == 0) {
      std::string copy;
      {
        std::lock_guard<std::mutex> lock(mtx);
        copy = state_json;
      }
      auto *res = request->beginResponse(200, "application/json", copy);
      res->addHeader("Cache-Control", "no-store");
      request->send(res);
      return;
    }
    if (strcmp(buf, "/api/history") == 0) {
      send_history_(request);
      return;
    }
    if (strcmp(buf, "/api/set") == 0) {
      if (request->method() != HTTP_POST || !request->hasArg("key")) {
        request->send(400, "application/json", "{\"ok\":false,\"error\":\"POST key and value\"}");
        return;
      }
      {
        std::lock_guard<std::mutex> lock(mtx);
        if (cmds.size() < 32)
          cmds.emplace_back(request->arg("key"), request->arg("value"));
      }
      request->send(200, "application/json", "{\"ok\":true}");
      return;
    }
    request->send(404, "application/json", "{\"ok\":false,\"error\":\"not found\"}");
  }

 protected:
  static void send_history_(AsyncWebServerRequest *request) {
    httpd_req_t *r = *request;
    const int count = hist_count, head = hist_head;
    const uint32_t age = count ? (esphome::millis() - hist_last_ms) / 1000 : 0;
    uint8_t hdr[12];
    const uint16_t ver = 1, cnt = (uint16_t) count, iv = HIST_INTERVAL_S, rs = sizeof(Sample);
    memcpy(hdr + 0, &ver, 2);
    memcpy(hdr + 2, &cnt, 2);
    memcpy(hdr + 4, &iv, 2);
    memcpy(hdr + 6, &rs, 2);
    memcpy(hdr + 8, &age, 4);

    httpd_resp_set_status(r, "200 OK");
    httpd_resp_set_type(r, "application/octet-stream");
    httpd_resp_set_hdr(r, "Cache-Control", "no-store");
    httpd_resp_send_chunk(r, (const char *) hdr, sizeof hdr);
    const int start = (head - count + HIST_N) % HIST_N;
    const int first = std::min(count, HIST_N - start);
    if (first > 0)
      httpd_resp_send_chunk(r, (const char *) &hist[start], first * sizeof(Sample));
    if (count > first)
      httpd_resp_send_chunk(r, (const char *) &hist[0], (count - first) * sizeof(Sample));
    httpd_resp_send_chunk(r, nullptr, 0);
  }
};

inline void start_web() {
  auto *base = esphome::web_server_base::global_web_server_base;
  if (base == nullptr)
    return;
  base->add_handler(new Handler());  // NOLINT(cppcoreguidelines-owning-memory)
  base->init();
}

}  // namespace biltong
