#pragma once
#include <stdint.h>
#include <stddef.h>
#include <stdio.h>

// UTC Unix seconds -> Türkiye local clock (TRT, UTC+03:00).
// Never substitute the delivery time for an unknown completion.
inline void formatPushoverMessage(bool clean,uint32_t finishedAt,char* out,size_t capacity) {
  if(!clean){
    snprintf(out,capacity,"Pushover test bildirimi. Makine durumu değişmedi.");
    return;
  }
  if(finishedAt<1735689600UL){
    snprintf(out,capacity,"Bulaşıklar temiz.\nBitiş saati: Bilinmiyor\nMakineyi boşaltmayı unutmayın.");
    return;
  }
  const unsigned hour=unsigned((finishedAt/3600UL+3UL)%24UL);
  const unsigned minute=unsigned((finishedAt/60UL)%60UL);
  snprintf(out,capacity,"Bulaşıklar temiz.\nBitiş saati: %02u:%02u\nMakineyi boşaltmayı unutmayın.",hour,minute);
}
