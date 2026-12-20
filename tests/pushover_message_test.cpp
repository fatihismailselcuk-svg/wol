#include "../firmware/PushoverMessage.h"
#include <cassert>
#include <cstring>
#include <iostream>
int main(){
 char message[160], repeat[160];
 // UTC 2025-01-01 00:00:00 -> TRT 03:00.
 const uint32_t epoch=1735689600UL;
 formatPushoverMessage(true,epoch+13*3600+47*60,message,sizeof(message));
 assert(!strcmp(message,"Bulaşıklar temiz.\nBitiş saati: 16:47\nMakineyi boşaltmayı unutmayın."));
 formatPushoverMessage(true,epoch+13*3600+47*60,repeat,sizeof(repeat));
 assert(!strcmp(message,repeat));
 formatPushoverMessage(true,epoch+21*3600+5*60,message,sizeof(message));
 assert(strstr(message,"00:05"));
 formatPushoverMessage(true,0,message,sizeof(message));
 assert(strstr(message,"Bilinmiyor"));
 formatPushoverMessage(false,epoch,message,sizeof(message));
 assert(!strcmp(message,"Pushover test bildirimi. Makine durumu değişmedi."));
 std::cout<<"PASS: TRT, midnight, stable repeat, missing time and unchanged test message\n";
}
