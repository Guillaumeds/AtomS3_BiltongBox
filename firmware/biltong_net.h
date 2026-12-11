// Biltong Box: the cloud link (POST /api/ingest every minute) in its own FreeRTOS task.
//
// Why: on weak Wi-Fi (about -87 dBm at the box) an HTTPS request can stall for minutes. ESPHome's
// http_request action runs on the main loop, so a stalled post froze the heater relay, the fans and the
// sensors with it (8-11 Dec: the heater stayed on for minutes, the box overheated by up to 5 °C, and the
// watchdog or a crash restarted it dozens of times). Here the main loop only hands over the newest reading
// and picks up the reply; this task does the network work with short timeouts and retries. Control never
// waits on Wi-Fi: when the cloud is quiet the box runs its own loops, as before.
//
// Threading: the task never touches ESPHome components. It shares two strings with the main loop under a
// mutex (the newest reading out, the newest reply in) and a few atomics (Wi-Fi state, statistics).
#pragma once

#include <algorithm>
#include <atomic>
#include <cstdint>
#include <mutex>
#include <string>

#include "esp_err.h"
#include "esp_heap_caps.h"
#include "esp_http_client.h"
#include "esp_system.h"
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#if CONFIG_MBEDTLS_CERTIFICATE_BUNDLE
#include "esp_crt_bundle.h"
#endif

#include "esphome/core/hal.h"
#include "esphome/core/log.h"

namespace biltong_net {

static const char *const TAG = "cloud";
static constexpr int TIMEOUT_MS = 15000;       // per network step (connect, TLS, send, receive); was 180 s
static constexpr uint32_t RETRY_MS = 15000;    // after a failed post, try again this soon (newest reading)
static constexpr size_t MAX_REPLY = 1024;      // the plan line is well under 512 bytes
static constexpr uint32_t STACK = 10240;       // TLS handshake + certificate bundle check

static std::mutex mtx;
static std::string out_body;   // newest reading waiting to be posted       (mtx)
static uint32_t out_seq = 0;   // bumped for each new reading               (mtx)
static std::string in_body;    // newest reply                              (mtx)
static int in_status = 0;      //                                           (mtx)
static bool in_ready = false;  // a reply is waiting for the main loop      (mtx)
static std::string url, auth;  // set once, before the task starts
static TaskHandle_t task = nullptr;

static std::atomic<bool> wifi_ok{false};        // written by the main loop every second
// since boot, sent with each reading (diagnostics for weak Wi-Fi)
static std::atomic<uint32_t> n_ok{0}, n_fail{0}, post_ms{0}, wifi_drops{0};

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

inline void run_(void *) {
  uint32_t sent_seq = 0, failed_seq = 0, retry_at = 0;
  for (;;) {
    ulTaskNotifyTake(pdTRUE, pdMS_TO_TICKS(1000));  // woken by a new reading, or once a second
    if (!wifi_ok.load())
      continue;
    std::string body;
    uint32_t seq;
    {
      std::lock_guard<std::mutex> lock(mtx);
      seq = out_seq;
      if (seq == sent_seq || out_body.empty())
        continue;  // nothing new to send
      if (seq == failed_seq && (int32_t) (esphome::millis() - retry_at) < 0)
        continue;  // this reading just failed: wait a little before trying again
      body = out_body;
    }
    int status = 0;
    std::string reply;
    esp_err_t err = ESP_OK;
    const uint32_t t0 = esphome::millis();
    const bool ok = post_(body, status, reply, err);
    const uint32_t dt = esphome::millis() - t0;
    if (ok) {
      n_ok++;
      post_ms = dt;
      sent_seq = seq;
      std::lock_guard<std::mutex> lock(mtx);
      in_body.swap(reply);
      in_status = status;
      in_ready = true;
    } else {
      n_fail++;
      failed_seq = seq;
      retry_at = esphome::millis() + RETRY_MS;
      ESP_LOGW(TAG, "Cloud post failed after %u ms: %s", (unsigned) dt, esp_err_to_name(err));
    }
  }
}

// ---- main loop side ----------------------------------------------------------------------------

inline void start(const char *ingest_url, const char *authorization) {
  if (task != nullptr)
    return;
  url = ingest_url;
  auth = authorization;
  if (xTaskCreate(run_, "cloud_link", STACK, nullptr, 1, &task) != pdPASS) {
    task = nullptr;
    ESP_LOGE(TAG, "Could not start the cloud link task");
  }
}

// Hand over the newest reading (replaces one that hasn't gone yet).
inline void submit(std::string body) {
  {
    std::lock_guard<std::mutex> lock(mtx);
    out_body.swap(body);
    out_seq++;
  }
  if (task != nullptr)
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

// Diagnostics for the reading.
inline int reset_reason() { return (int) esp_reset_reason(); }  // 1 power-on, 3 software, 4 crash, 6 task watchdog, 9 brownout
inline uint32_t heap_free() { return (uint32_t) heap_caps_get_free_size(MALLOC_CAP_INTERNAL); }
inline uint32_t heap_min() { return (uint32_t) heap_caps_get_minimum_free_size(MALLOC_CAP_INTERNAL); }
inline uint32_t heap_block() { return (uint32_t) heap_caps_get_largest_free_block(MALLOC_CAP_INTERNAL); }

}  // namespace biltong_net
