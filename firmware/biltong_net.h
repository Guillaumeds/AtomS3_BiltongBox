// Biltong Box: the cloud link (POST /api/ingest every minute) in its own FreeRTOS task, with a backlog.
//
// Why: on weak Wi-Fi (about -87 dBm at the box) an HTTPS request can stall for minutes. ESPHome's
// http_request action runs on the main loop, so a stalled post froze the heater relay, the fans and the
// sensors with it (8-11 Dec: the heater stayed on for minutes, the box overheated by up to 5 °C, and the
// watchdog or a crash restarted it dozens of times). Here the main loop only hands over the newest reading
// and picks up the reply; this task does the network work with short timeouts and retries. Control never
// waits on Wi-Fi: when the cloud is quiet the box runs its own loops, as before.
//
// Backlog: a reading that doesn't get through is kept as a compact record in a ring (6 h at one a minute)
// and rides along with the next posts, oldest first, 20 at a time; the Worker dates each one by its age.
// Records leave the ring only when the Worker has answered 200. The ring lives in RAM that a restart doesn't
// clear (__NOINIT_ATTR), so it survives a software restart, watchdog or crash; a power cut empties it.
//
// Threading: the task never touches ESPHome components. It shares the newest reading, the reply and the ring
// with the main loop under a mutex, and a few atomics (Wi-Fi state, statistics).
#pragma once

#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <mutex>
#include <string>

#include "esp_attr.h"
#include "esp_err.h"
#include "esp_heap_caps.h"
#include "esp_http_client.h"
#include "esp_system.h"
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#if CONFIG_MBEDTLS_CERTIFICATE_BUNDLE
#include "esp_crt_bundle.h"
#endif

#include "esphome/components/json/json_util.h"
#include "esphome/core/hal.h"
#include "esphome/core/log.h"

namespace biltong_net {

static const char *const TAG = "cloud";
static constexpr int TIMEOUT_MS = 15000;       // per network step (connect, TLS, send, receive); was 180 s
static constexpr uint32_t RETRY_MS = 15000;    // after a failed post, try again this soon (newest reading)
static constexpr uint32_t BACKLOG_GAP_MS = 2000;  // between posts that only carry backlog
static constexpr size_t MAX_REPLY = 1024;      // the plan line is well under 512 bytes
static constexpr uint32_t STACK = 10240;       // TLS handshake + certificate bundle check
static constexpr int QN = 360;                 // backlog ring: 6 h at one reading a minute
static constexpr int QBATCH = 20;              // backlog records per post

// ---- backlog record (56 bytes) ------------------------------------------------------------------
static constexpr int16_t NO16 = INT16_MIN;
static constexpr uint16_t NOU16 = 0xFFFF;
static constexpr uint8_t NOU8 = 0xFF;
static constexpr int8_t NO8 = INT8_MIN;
struct __attribute__((packed)) Rec {
  uint32_t seq;                    // order, from 1
  uint32_t clock;                  // store clock when taken, s (see clock_now)
  int16_t t[5], h[5];              // front, mid, back, out, avg; x100
  int16_t h_target, h_ctl, t_set;  // x100
  uint16_t duty;                   // x10, %
  uint16_t rpm1, rpm2;
  uint32_t relays, uptime_s;
  uint8_t fan1, fan2, f2_set, ctrl;
  int8_t rssi;
  uint8_t flags;  // bit 0 heater, 1 humid, 2 drying, 3 manual, 4 rh_mode, 5 f1_trial, 6 cloud, 7 f1_trial/cloud valid
  uint16_t pad;
};
static_assert(sizeof(Rec) == 56, "Rec must be 56 bytes");

// Kept through a software restart. Bump MAGIC when the layout changes.
static constexpr uint32_t MAGIC = 0xB17E5001;
struct Store {
  uint32_t magic, size;
  uint32_t head, count, next_seq;
  uint32_t clock;      // store clock at the last tick, s
  uint32_t cur_valid;  // cur: the newest reading, not yet confirmed by the Worker
  Rec cur;
  Rec rec[QN];
  uint32_t magic2;
};
static __NOINIT_ATTR Store store;

static std::mutex mtx;
static std::string cur_json;   // the newest reading as JSON (goes with store.cur)    (mtx)
static std::string in_body;    // newest reply                                         (mtx)
static int in_status = 0;      //                                                      (mtx)
static bool in_ready = false;  // a reply is waiting for the main loop                 (mtx)
static std::string url, auth, fw;  // set once, before the task starts
static TaskHandle_t task = nullptr;
static uint32_t clock_base = 0;    // set once in start()

static std::atomic<bool> wifi_ok{false};        // written by the main loop every second
// since boot, sent with each reading (diagnostics for weak Wi-Fi)
static std::atomic<uint32_t> n_ok{0}, n_fail{0}, post_ms{0}, wifi_drops{0}, n_lost{0};

// Store clock, s: carries across software restarts (the Worker only needs ages, not wall time).
inline uint32_t clock_now() { return clock_base + esphome::millis() / 1000; }

inline void push_(const Rec &r) {  // mtx held
  if (store.count == (uint32_t) QN) {  // full: drop the oldest
    store.head = (store.head + 1) % QN;
    store.count--;
    n_lost++;
  }
  store.rec[(store.head + store.count) % QN] = r;
  store.count++;
}

// ---- JSON for backlog records -------------------------------------------------------------------
static const char *const QKEYS =
    "\"qk\":[\"age\",\"t_front\",\"t_mid\",\"t_back\",\"t_out\",\"t_avg\",\"h_front\",\"h_mid\",\"h_back\",\"h_out\","
    "\"h_avg\",\"h_target\",\"h_ctl\",\"t_set\",\"duty\",\"rpm1\",\"rpm2\",\"relays\",\"uptime_s\",\"fan1\",\"fan2\","
    "\"f2_set\",\"ctrl\",\"rssi\",\"heater\",\"humid\",\"drying\",\"manual\",\"rh_mode\",\"f1_trial\",\"cloud\"]";

inline void app_(std::string &s, const char *fmt, double v) {
  char b[24];
  snprintf(b, sizeof b, fmt, v);
  s += b;
  s += ',';
}
inline void x100_(std::string &s, int16_t v) {
  if (v == NO16) s += "null,";
  else app_(s, "%.2f", v / 100.0);
}
inline void encode_(std::string &s, const Rec &r, uint32_t now_clock) {
  s += '[';
  app_(s, "%.0f", (double) (now_clock >= r.clock ? now_clock - r.clock : 0));
  for (int i = 0; i < 5; i++) x100_(s, r.t[i]);
  for (int i = 0; i < 5; i++) x100_(s, r.h[i]);
  x100_(s, r.h_target);
  x100_(s, r.h_ctl);
  x100_(s, r.t_set);
  app_(s, "%.1f", r.duty / 10.0);
  if (r.rpm1 == NOU16) s += "null,"; else app_(s, "%.0f", r.rpm1);
  if (r.rpm2 == NOU16) s += "null,"; else app_(s, "%.0f", r.rpm2);
  app_(s, "%.0f", (double) r.relays);
  app_(s, "%.0f", (double) r.uptime_s);
  app_(s, "%.0f", r.fan1);
  app_(s, "%.0f", r.fan2);
  if (r.f2_set == NOU8) s += "null,"; else app_(s, "%.0f", r.f2_set);
  if (r.ctrl == NOU8) s += "null,"; else app_(s, "%.0f", r.ctrl);
  if (r.rssi == NO8) s += "null,"; else app_(s, "%.0f", r.rssi);
  for (int b = 0; b < 5; b++) s += (r.flags >> b) & 1 ? "1," : "0,";
  const bool rh = r.flags & 0x80;
  s += rh ? ((r.flags >> 5) & 1 ? "1," : "0,") : "null,";
  s += rh ? ((r.flags >> 6) & 1 ? "1" : "0") : "null";
  s += ']';
}

// ---- one POST -------------------------------------------------------------------------------------
inline esp_err_t on_event_(esp_http_client_event_t *e) {
  if (e->event_id == HTTP_EVENT_ON_DATA && e->user_data != nullptr && e->data_len > 0) {
    auto *s = static_cast<std::string *>(e->user_data);
    size_t room = s->size() < MAX_REPLY ? MAX_REPLY - s->size() : 0;
    s->append(static_cast<const char *>(e->data), std::min<size_t>(room, (size_t) e->data_len));
  }
  return ESP_OK;
}

// One POST with a fresh connection. True when the exchange completed (any HTTP status).
inline bool post_(const std::string &body, int &status, std::string &reply, esp_err_t &err) {
  esp_http_client_config_t cfg = {};
  cfg.url = url.c_str();
  cfg.method = HTTP_METHOD_POST;
  cfg.timeout_ms = TIMEOUT_MS;
  cfg.event_handler = on_event_;
  cfg.user_data = &reply;
  cfg.buffer_size = 1024;
  cfg.buffer_size_tx = 1024;
  cfg.disable_auto_redirect = true;
#if CONFIG_MBEDTLS_CERTIFICATE_BUNDLE
  cfg.crt_bundle_attach = esp_crt_bundle_attach;
#endif
  esp_http_client_handle_t c = esp_http_client_init(&cfg);
  if (c == nullptr) {
    err = ESP_ERR_NO_MEM;
    return false;
  }
  esp_http_client_set_header(c, "Content-Type", "application/json");
  esp_http_client_set_header(c, "Authorization", auth.c_str());
  esp_http_client_set_post_field(c, body.data(), (int) body.size());
  err = esp_http_client_perform(c);
  status = err == ESP_OK ? esp_http_client_get_status_code(c) : 0;
  esp_http_client_cleanup(c);
  return err == ESP_OK;
}

// ---- the task -------------------------------------------------------------------------------------
inline void run_(void *) {
  static Rec batch[QBATCH];  // only this task uses it
  bool failed = false;
  uint32_t retry_at = 0, backlog_at = 0;
  for (;;) {
    ulTaskNotifyTake(pdTRUE, pdMS_TO_TICKS(1000));  // woken by a new reading, or once a second
    if (!wifi_ok.load())
      continue;
    const uint32_t now = esphome::millis();
    if (failed && (int32_t) (now - retry_at) < 0)
      continue;  // just failed: wait a little before trying again
    std::string live_json;
    bool live = false;
    uint32_t live_seq = 0, live_clock = 0, last_q = 0;
    int k = 0;
    {
      std::lock_guard<std::mutex> lock(mtx);
      live = store.cur_valid && !cur_json.empty();
      if (!live && (store.count == 0 || (int32_t) (now - backlog_at) < 0))
        continue;  // nothing to send yet
      if (live) {
        live_json = cur_json;
        live_seq = store.cur.seq;
        live_clock = store.cur.clock;
      }
      k = std::min<int>(QBATCH, (int) store.count);
      for (int i = 0; i < k; i++)
        batch[i] = store.rec[(store.head + i) % QN];
      if (k > 0)
        last_q = batch[k - 1].seq;
    }
    const uint32_t clk = clock_now();
    std::string q;
    if (k > 0) {
      q.reserve(64 + k * 180);
      q += QKEYS;
      q += ",\"q\":[";
      for (int i = 0; i < k; i++) {
        if (i) q += ',';
        encode_(q, batch[i], clk);
      }
      q += ']';
    }
    std::string body;
    if (live && live_json.back() == '}') {
      body = live_json.substr(0, live_json.size() - 1);
      char b[32];
      snprintf(b, sizeof b, ",\"age\":%u", (unsigned) (clk >= live_clock ? clk - live_clock : 0));
      body += b;
      if (k > 0) {
        body += ',';
        body += q;
      }
      body += '}';
    } else if (live) {
      body = live_json;
    } else {
      body = "{\"bk\":1,\"fw\":\"" + fw + "\"," + q + "}";
    }

    int status = 0;
    std::string reply;
    esp_err_t err = ESP_OK;
    const uint32_t t0 = esphome::millis();
    const bool ok = post_(body, status, reply, err);
    const uint32_t dt = esphome::millis() - t0;
    if (ok)
      post_ms = dt;
    if (ok && status == 200) {
      n_ok++;
      failed = false;
      std::lock_guard<std::mutex> lock(mtx);
      if (live && store.cur_valid && store.cur.seq == live_seq)
        store.cur_valid = 0;  // confirmed
      while (k > 0 && store.count > 0 && store.rec[store.head].seq <= last_q) {  // confirmed
        store.head = (store.head + 1) % QN;
        store.count--;
      }
      backlog_at = esphome::millis() + BACKLOG_GAP_MS;
      if (live) {
        in_body.swap(reply);
        in_status = status;
        in_ready = true;
      }
    } else {
      // nothing is dropped: the live reading and the backlog go again with the next try
      n_fail++;
      failed = true;
      retry_at = esphome::millis() + RETRY_MS;
      if (ok) {
        ESP_LOGW(TAG, "Cloud post: HTTP %d", status);
        if (live) {
          std::lock_guard<std::mutex> lock(mtx);
          in_body.swap(reply);
          in_status = status;
          in_ready = true;
        }
      } else {
        ESP_LOGW(TAG, "Cloud post failed after %u ms: %s", (unsigned) dt, esp_err_to_name(err));
      }
    }
  }
}

// ---- main loop side ------------------------------------------------------------------------------

inline bool store_ok_() {
  const int rr = (int) esp_reset_reason();
  const bool soft = rr == ESP_RST_SW || rr == ESP_RST_PANIC || rr == ESP_RST_INT_WDT || rr == ESP_RST_TASK_WDT ||
                    rr == ESP_RST_WDT;
  return soft && store.magic == MAGIC && store.magic2 == MAGIC && store.size == sizeof(Store) &&
         store.head < (uint32_t) QN && store.count <= (uint32_t) QN && store.next_seq > 0;
}

inline void start(const char *ingest_url, const char *authorization, const char *version) {
  if (task != nullptr)
    return;
  url = ingest_url;
  auth = authorization;
  fw = version;
  {
    std::lock_guard<std::mutex> lock(mtx);
    if (store_ok_()) {
      clock_base = store.clock + 1;  // the restart took about a second plus the boot (counted by millis)
      if (store.cur_valid)  // the newest reading before the restart never got through: keep it
        push_(store.cur);
      store.cur_valid = 0;
      ESP_LOGI(TAG, "Backlog kept through the restart: %u readings", (unsigned) store.count);
    } else {
      memset(&store, 0, sizeof store);
      store.magic = store.magic2 = MAGIC;
      store.size = sizeof(Store);
      store.next_seq = 1;
      clock_base = 0;
    }
  }
  if (xTaskCreate(run_, "cloud_link", STACK, nullptr, 1, &task) != pdPASS) {
    task = nullptr;
    ESP_LOGE(TAG, "Could not start the cloud link task");
  }
}

// Every second from the main loop: Wi-Fi state, and the clock that carries across restarts.
inline void tick(bool wifi_connected) {
  wifi_ok = wifi_connected;
  if (task != nullptr)
    store.clock = clock_now();  // a single aligned word; only the main loop writes it after start()
}

// The compact record for a reading, from the JSON built for it (one source for both).
inline Rec make_rec(JsonObject root) {
  Rec r;
  memset(&r, 0, sizeof r);
  auto f = [&](const char *k) -> float {  // read through the proxy: never adds a key
    return root[k].isNull() ? NAN : root[k].as<float>();
  };
  auto i100 = [](float v) -> int16_t {
    if (std::isnan(v)) return NO16;
    return (int16_t) lroundf(std::max(-32767.0f, std::min(32767.0f, v * 100.0f)));
  };
  const char *tk[5] = {"t_front", "t_mid", "t_back", "t_out", "t_avg"};
  const char *hk[5] = {"h_front", "h_mid", "h_back", "h_out", "h_avg"};
  for (int i = 0; i < 5; i++) {
    r.t[i] = i100(f(tk[i]));
    r.h[i] = i100(f(hk[i]));
  }
  r.h_target = i100(f("h_target"));
  r.h_ctl = i100(f("h_ctl"));
  r.t_set = i100(f("t_set"));
  const float duty = f("duty");
  r.duty = std::isnan(duty) ? 0 : (uint16_t) lroundf(std::max(0.0f, std::min(100.0f, duty)) * 10.0f);
  const float r1 = f("rpm1"), r2 = f("rpm2");
  r.rpm1 = std::isnan(r1) ? NOU16 : (uint16_t) lroundf(std::max(0.0f, std::min(65534.0f, r1)));
  r.rpm2 = std::isnan(r2) ? NOU16 : (uint16_t) lroundf(std::max(0.0f, std::min(65534.0f, r2)));
  r.relays = root["relays"].as<uint32_t>();
  r.uptime_s = root["uptime_s"].as<uint32_t>();
  auto u8 = [&](const char *k, uint8_t none) -> uint8_t {
    const float v = f(k);
    return std::isnan(v) ? none : (uint8_t) lroundf(std::max(0.0f, std::min(254.0f, v)));
  };
  r.fan1 = u8("fan1", 0);
  r.fan2 = u8("fan2", 0);
  r.f2_set = u8("f2_set", NOU8);
  r.ctrl = u8("ctrl", NOU8);
  const float rs = f("rssi");
  r.rssi = std::isnan(rs) ? NO8 : (int8_t) lroundf(std::max(-127.0f, std::min(0.0f, rs)));
  const char *fk[7] = {"heater", "humid", "drying", "manual", "rh_mode", "f1_trial", "cloud"};
  for (int b = 0; b < 7; b++)
    if (root[fk[b]].as<int>() != 0) r.flags |= 1 << b;
  if (!root["f1_trial"].isNull()) r.flags |= 0x80;
  return r;
}

// Hand over the newest reading. One that hasn't got through yet goes to the backlog.
inline void submit(std::string body, Rec r) {
  if (task == nullptr)
    return;  // not started (no ingest token): the store was never set up
  {
    std::lock_guard<std::mutex> lock(mtx);
    if (store.cur_valid)
      push_(store.cur);
    r.seq = store.next_seq++;
    r.clock = clock_now();
    store.cur = r;
    store.cur_valid = 1;
    cur_json.swap(body);
  }
  xTaskNotifyGive(task);
}

// The newest reply, once. False when none is waiting.
inline bool take_reply(int &status, std::string &body) {
  std::lock_guard<std::mutex> lock(mtx);
  if (!in_ready)
    return false;
  in_ready = false;
  status = in_status;
  body.swap(in_body);
  return true;
}

// Readings waiting in the backlog.
inline uint32_t pending() {
  if (task == nullptr)
    return 0;
  std::lock_guard<std::mutex> lock(mtx);
  return store.count;
}

// Diagnostics for the reading.
inline int reset_reason() { return (int) esp_reset_reason(); }  // 1 power-on, 3 software, 4 crash, 6 task watchdog, 9 brownout
inline uint32_t heap_free() { return (uint32_t) heap_caps_get_free_size(MALLOC_CAP_INTERNAL); }
inline uint32_t heap_min() { return (uint32_t) heap_caps_get_minimum_free_size(MALLOC_CAP_INTERNAL); }
inline uint32_t heap_block() { return (uint32_t) heap_caps_get_largest_free_block(MALLOC_CAP_INTERNAL); }

}  // namespace biltong_net
