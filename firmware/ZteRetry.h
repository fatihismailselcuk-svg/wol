#pragma once
#include <stdint.h>

namespace ZteRetry {
constexpr uint8_t MaxExtra=3;
constexpr uint32_t VerifyAfterMs=180000u, ConfirmGapMs=15000u;
constexpr uint32_t RetryWaitMs=15000u, RetryExpiryMs=180000u;
inline bool elapsed(uint32_t now,uint32_t since,uint32_t delay){return uint32_t(now-since)>=delay;}
class Series {
public:
  void begin(){used_=0;waiting_=false;}
  bool schedule(uint32_t now){
    if(used_>=MaxExtra)return false;
    waiting_=true;since_=now;return true;
  }
  bool pending()const{return waiting_;}
  bool ready(uint32_t now)const{return waiting_&&elapsed(now,since_,RetryWaitMs);}
  bool expired(uint32_t now)const{return waiting_&&elapsed(now,since_,RetryExpiryMs);}
  bool claim(uint32_t now){
    if(!ready(now)||expired(now))return false;
    waiting_=false;++used_;return true;
  }
  void cancel(){waiting_=false;}
  uint8_t used()const{return used_;}
private:
  uint8_t used_=0;bool waiting_=false;uint32_t since_=0;
};
// Count only a locally confirmed reboot; use Türkiye day at confirmation.
inline void countVerified(uint32_t today,uint32_t& savedDay,uint32_t& daily,uint32_t& total){
  if(savedDay!=today){savedDay=today;daily=0;}
  if(daily!=UINT32_MAX)++daily;
  if(total!=UINT32_MAX)++total;
}
inline uint32_t countToday(uint32_t today,uint32_t savedDay,uint32_t daily){
  return today==savedDay?daily:0;
}
}
