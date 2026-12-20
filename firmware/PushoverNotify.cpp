#include "PushoverNotify.h"
#include "PushoverMessage.h"
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <time.h>
#include <cstring>

static bool validKey(const char* s) {
  if (!s || strlen(s)!=30) return false;
  for (; *s; ++s) if (!((*s>='a'&&*s<='z')||(*s>='A'&&*s<='Z')||(*s>='0'&&*s<='9'))) return false;
  return true;
}
static String encodeForm(const char* s) {
  static const char hex[]="0123456789ABCDEF";
  String out;
  for (const unsigned char* p=reinterpret_cast<const unsigned char*>(s); *p; ++p) {
    const uint8_t c=*p;
    if ((c>='A'&&c<='Z')||(c>='a'&&c<='z')||(c>='0'&&c<='9')||c=='-'||c=='_'||c=='.'||c=='~') out+=char(c);
    else { out+='%'; out+=hex[c>>4]; out+=hex[c&15]; }
  }
  return out;
}
static bool accepted(const String& body) {
  int i=body.indexOf("\"status\"");
  if (i<0) return false;
  i=body.indexOf(':',i+8);
  if (i<0) return false;
  for (++i;i<(int)body.length()&&(body[i]==' '||body[i]=='\t'||body[i]=='\r'||body[i]=='\n');++i) {}
  if (i>=(int)body.length()||body[i]!='1') return false;
  for (++i;i<(int)body.length()&&(body[i]==' '||body[i]=='\t'||body[i]=='\r'||body[i]=='\n');++i) {}
  return i<(int)body.length()&&(body[i]==','||body[i]=='}');
}
bool PushoverNotify::begin(const char* token,const char* key,const char* pem) {
  if(queue_) return true;
  if(!validKey(token)||!validKey(key)||!pem||!strstr(pem,"-----BEGIN CERTIFICATE-----")) return false;
  appToken_=token; userKey_=key; caPem_=pem;
  queue_=xQueueCreate(1,sizeof(Request));
  if(!queue_) return false;
  if(xTaskCreate(run,"pushover",8192,this,1,nullptr)!=pdPASS){
    vQueueDelete(queue_);queue_=nullptr;return false;
  }
  state_.store(static_cast<uint8_t>(State::Ready));
  return true;
}
bool PushoverNotify::request(Kind kind,uint32_t finishedAt) {
  if(!queue_||state()==State::Sending||WiFi.status()!=WL_CONNECTED||time(nullptr)<1735689600) return false;
  const uint32_t old=state_.exchange(static_cast<uint8_t>(State::Sending));
  const Request item{kind,kind==Kind::Clean?finishedAt:0};
  if(xQueueSend(queue_,&item,0)!=pdTRUE){state_.store(old);return false;}
  return true;
}
void PushoverNotify::run(void* ctx) {
  auto* self=static_cast<PushoverNotify*>(ctx);
  Request item{};
  while(true) {
    if(xQueueReceive(self->queue_,&item,portMAX_DELAY)==pdTRUE){
      const bool ok=self->send(item);
      self->state_.store(static_cast<uint8_t>(ok?State::Sent:State::Failed));
    }
  }
}
bool PushoverNotify::send(const Request& request) {
  httpCode_.store(0);
  if(WiFi.status()!=WL_CONNECTED||time(nullptr)<1735689600) return false;
  WiFiClientSecure tls;
  tls.setCACert(caPem_); // Never bypass certificate verification.
  tls.setHandshakeTimeout(5);
  tls.setTimeout(5);
  HTTPClient http;
  http.setConnectTimeout(5000);
  http.setTimeout(5000);
  http.setReuse(false);
  if(!http.begin(tls,"https://api.pushover.net/1/messages.json")) return false;
  http.addHeader("Content-Type","application/x-www-form-urlencoded");
  char msg[160];
  formatPushoverMessage(request.kind==Kind::Clean,request.finishedAt,msg,sizeof(msg));
  String body="token="+encodeForm(appToken_)+"&user="+encodeForm(userKey_)+"&title=Bosch&message="+encodeForm(msg);
  const int code=http.POST(body);
  httpCode_.store(code);
  // Never log the body: the request contains credentials.
  const bool ok=code==200&&accepted(http.getString());
  http.end();
  return ok;
}
const char* PushoverNotify::stateText() const {
  switch(state()){
    case State::Ready:return "ready";
    case State::Sending:return "sending";
    case State::Sent:return "sent";
    case State::Failed:return "failed";
    default:return "unconfigured";
  }
}
