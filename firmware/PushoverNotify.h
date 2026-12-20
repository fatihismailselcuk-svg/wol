#pragma once
#include <Arduino.h>
#include <atomic>
#include <freertos/FreeRTOS.h>
#include <freertos/queue.h>
#include <freertos/task.h>

class PushoverNotify {
public:
  enum class State : uint8_t { Unconfigured, Ready, Sending, Sent, Failed };
  enum class Kind : uint8_t { Test, Clean };
  bool begin(const char* appToken, const char* userKey, const char* caPem);
  // Only the main loop calls request(); no network operation in the caller.
  bool request(Kind kind,uint32_t finishedAt=0);
  State state() const { return static_cast<State>(state_.load()); }
  int lastHttpCode() const { return httpCode_.load(); }
  const char* stateText() const;
private:
  static void run(void* ctx);
  struct Request { Kind kind; uint32_t finishedAt; };
  bool send(const Request& request);
  const char *appToken_=nullptr, *userKey_=nullptr, *caPem_=nullptr;
  QueueHandle_t queue_=nullptr;
  std::atomic<uint32_t> state_{static_cast<uint32_t>(State::Unconfigured)};
  std::atomic<int> httpCode_{0};
};
