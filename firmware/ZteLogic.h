#pragma once
#include <stdint.h>
#include <stddef.h>
#include <string.h>
namespace ZteLogic {
constexpr uint32_t kMinEpoch=1735689600u, kOffset=10800u, kDay=86400u;
constexpr uint32_t kCooldown=600u, kFresh=45u, kWindow=900u;
inline uint32_t day(uint32_t t){return (t+kOffset)/kDay;}
inline uint32_t secOfDay(uint32_t t){return (t+kOffset)%kDay;}
inline bool due(uint32_t t,uint16_t minute,uint32_t lastDay) {
  if(t<kMinEpoch||minute>=1440||lastDay>=day(t))return false;
  const uint32_t start=uint32_t(minute)*60, s=secOfDay(t);
  return s>=start&&s-start<kWindow;
}
inline uint32_t next(uint32_t t,uint16_t minute,uint32_t lastDay){
  if(t<kMinEpoch||minute>=1440)return 0;
  const uint32_t d=day(t), start=d*kDay-kOffset+uint32_t(minute)*60;
  if(lastDay<d&&t<start)return start;
  if(due(t,minute,lastDay))return t;
  return (lastDay>d?lastDay+1:d+1)*kDay-kOffset+uint32_t(minute)*60;
}
inline bool cooled(uint32_t t,uint32_t last){return !last||(t>=last&&t-last>=kCooldown);}
inline bool command(const char* p,size_t n,uint32_t now,uint32_t last,uint32_t& ts){
  // RESTART:<10 decimal Unix seconds>:<16 lowercase hex>; no whitespace.
  if(!p||n!=35||memcmp(p,"RESTART:",8)!=0||p[18]!=':')return false;
  uint64_t t=0;
  for(size_t i=8;i<18;i++){if(p[i]<'0'||p[i]>'9')return false;t=t*10+(p[i]-'0');}
  for(size_t i=19;i<35;i++)if(!((p[i]>='0'&&p[i]<='9')||(p[i]>='a'&&p[i]<='f')))return false;
  if(now<kMinEpoch||t<kMinEpoch||t>uint64_t(now)+5||uint64_t(now)>t+kFresh||t<=last)return false;
  ts=uint32_t(t);return true;
}
}
