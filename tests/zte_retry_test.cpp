#include "../firmware/ZteRetry.h"
#include "../firmware/ZteLogic.h"
#include <cassert>
#include <iostream>
int main(){
 using namespace ZteRetry;
 Series s;
 s.begin();assert(s.used()==0&&!s.pending());
 for(unsigned i=0;i<MaxExtra;i++){
   const uint32_t t=1000+i*200000;
   assert(s.schedule(t));
   assert(!s.ready(t+RetryWaitMs-1)&&!s.claim(t+RetryWaitMs-1));
   assert(s.claim(t+RetryWaitMs)&&s.used()==i+1&&!s.pending());
 }
 assert(!s.schedule(900000)&&s.used()==3);
 s.begin();s.schedule(1000);assert(s.expired(1000+RetryExpiryMs));
 assert(!s.claim(1000+RetryExpiryMs));s.cancel();assert(!s.pending());
 s.begin();s.schedule(UINT32_MAX-100);assert(s.claim(UINT32_MAX-100+RetryWaitMs));
 assert(!elapsed(179999,0,VerifyAfterMs)&&elapsed(180000,0,VerifyAfterMs));
 assert(ConfirmGapMs==15000);
 uint32_t savedDay=0,daily=0,total=42;
 const uint32_t midnight=21000*ZteLogic::kDay-ZteLogic::kOffset;
 countVerified(ZteLogic::day(midnight+1),savedDay,daily,total);
 countVerified(ZteLogic::day(midnight+100),savedDay,daily,total);
 assert(countToday(ZteLogic::day(midnight+86399),savedDay,daily)==2&&total==44);
 assert(countToday(ZteLogic::day(midnight+86400),savedDay,daily)==0);
 countVerified(ZteLogic::day(midnight+86400),savedDay,daily,total);
 assert(daily==1&&total==45);
 std::cout<<"PASS: 3 additional retries, delays, expiry, wrap, verified daily count and TRT midnight\n";
}
