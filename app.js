'use strict';
const $=id=>document.getElementById(id);
const BROKER='mfc1e7d3.ala.us-east-1.emqxsl.com';
const WSS_URL=`wss://${BROKER}:8084/mqtt`;
const SETTINGS_KEY='pc-wake-mqtt-settings-v1';
const TOPIC_WAKE='ev/wol/command';
const TOPIC_PC='ev/wol/pc/status';
const TOPIC_CHECK='ev/wol/pc/check';
const TOPIC_ESP='ev/wol/esp/status';
const TOPIC_DISHWASHER='ev/wol/dishwasher/status';
const TOPIC_ZTE='ev/wol/zte/status';
const TOPIC_ZTE_COMMAND='ev/wol/zte/command';
let zteCommandAt=0,zteSending=false;
let zteData=null,zteDenied=false,zteEnabled=false;
let dishwasherData=null, dishwasherDenied=false, boschEnabled=false;
let saved={},credentials=null,client=null,pcStatus=null,espOnline=null,rssi=null;
let connected=false,waking=false,lastReceived=0,lastStatusRetained=false,clientSerial=0;
let pcFresh=false,lastPcReplyAt=0,checkTimer=null;
try{saved=JSON.parse(localStorage.getItem(SETTINGS_KEY)||'{}');}catch{}
// The old Apps Script API token should not remain at rest in the site's storage.
try{localStorage.removeItem('pc-wake-settings-v1');}catch{}
$('broker').textContent=BROKER;
$('username').value=saved.username||'iphone_wol';
$('remember').checked=saved.remember===true;
boschEnabled=saved.boschEnabled===true;
$('boschEnabled').checked=boschEnabled;
zteEnabled=saved.zteEnabled===true;
$('zteEnabled').checked=zteEnabled;
$('password').placeholder=saved.remember&&saved.password?'Şifre kayıtlı (değiştirmek için yaz)':'EMQX iphone_wol şifresi';
function message(text,error=false){$('message').textContent=text;$('message').classList.toggle('error',error);}
function formVisible(show){$('configForm').hidden=!show;$('settings').setAttribute('aria-expanded',String(show));}
function formatTime(ms){return new Date(ms).toLocaleTimeString('tr-TR',{hour:'2-digit',minute:'2-digit',second:'2-digit'});}
function render(){
  const s=deviceState({connected,espOnline,pcStatus:pcFresh?pcStatus:null,rssi});
  $('pcCircle').classList.toggle('online',s.pc);
  $('espCircle').classList.toggle('online',s.esp);
  $('pcCircle').setAttribute('aria-label','PC: '+s.pcText);
  $('espCircle').setAttribute('aria-label','ESP32: '+s.espText+(s.rssi===null?'':', '+s.rssi+' dBm'));
  $('pcState').textContent=s.pcText;
  $('espState').textContent=s.espText;
  $('rssi').textContent=s.espMetric;
  $('espMetricLabel').textContent=s.espUnit;
  $('wake').disabled=!connected||!s.esp||!pcFresh||!s.known||s.pc||waking||navigator.onLine===false;
  $('wakeText').textContent=waking?'Gönderiliyor…':'Wake';
  $('updated').textContent=pcFresh?
    'Son PC ping yanıtı · '+formatTime(lastPcReplyAt):
    connected?'Güncel PC ping yanıtı bekleniyor':'MQTT bağlantısı yok';
  $('connection').textContent=connected?'MQTT bağlı':credentials?(navigator.onLine===false?'Telefon çevrimdışı':'MQTT bağlanıyor…'):'MQTT ayarları gerekli';
  $('connection').classList.toggle('live',connected);
  const dw=dishwasherState(boschEnabled&&!dishwasherDenied?dishwasherData:null,connected,espOnline);
  $('dwState').textContent=!boschEnabled?'Takip kapalı (Ayarlar)':dishwasherDenied?'MQTT izni gerekli':dw.state;
  $('dwDoor').textContent=dw.door;
  $('dwPending').textContent=dw.pending;
  $('dwPush').textContent=dw.push;
  $('dwProgram').textContent=dw.program;
  $('dwRemaining').textContent=dw.remaining;
  $('dwFinishLabel').textContent=dw.finishLabel;
  $('dwFinish').textContent=dw.finish;
  $('dwProgressText').textContent=dw.progress===null?'—':'%'+dw.progress;
  $('dwProgress').hidden=dw.progress===null;
  $('dwProgress').value=dw.progress===null?0:dw.progress;
  $('dwPhase').textContent=dw.phase;
  $('dwPower').textContent=dw.power;
  $('dwCare').textContent=dw.care;
  $('dwFilter').textContent=dw.filter;
  $('dwErrors').textContent=dw.errors;
  $('dwCount').textContent=dw.count;
  const z=zteState(zteData,connected,espOnline);
  $('zteState').textContent=!zteEnabled?'Takip kapalı (Ayarlar)':zteDenied?'MQTT izni gerekli':z.state;
  $('zteAuto').textContent=z.auto;
  $('zteSchedule').textContent=z.schedule;
  $('zteLast').textContent=z.last;
  $('zteResult').textContent=z.result;
  $('zteToday').textContent=z.today;
  $('zteInternet').textContent=z.internet;
  $('zteNext').textContent=z.next;
  const now=Date.now();
  if(z.fresh&&zteData.configured===false)$('zteCommandMessage').textContent='ESP32 üzerinde modem yapılandırması gerekli.';
  else if(z.fresh&&zteData.manual_enabled!==true)$('zteCommandMessage').textContent='Manuel restart için yeni ESP32 firmware gerekli.';
  else if(zteCommandAt){
    if(z.fresh&&zteData.last_attempt_ts!==null&&zteData.last_attempt_ts>=Math.floor(zteCommandAt/1000)-5){
      $('zteCommandMessage').textContent='ESP32 restart denemesini kaydetti. Sonucu yukarıdan takip edin.';
      zteCommandAt=0;
    }else if(now-zteCommandAt>90000){
      $('zteCommandMessage').textContent='ESP32 onayı alınamadı; komutu otomatik tekrarlamıyoruz.';
      zteCommandAt=0;
    }
  }else if(!zteSending&&z.fresh&&zteData.last_attempt_ts!==null&&Math.floor(now/1000)-zteData.last_attempt_ts<600){
    $('zteCommandMessage').textContent='Yeni restart için 10 dakika güvenlik aralığı.';
  }
  $('zteRestart').disabled=!zteEnabled||zteDenied||zteSending||!!zteCommandAt||!canRestartZte(zteData,connected,espOnline,now);
}
function parseEspStatus(value){
  const txt=value.trim().toLowerCase();
  if(txt==='online'){espOnline=true;rssi=null;return;}
  if(txt==='offline'){espOnline=false;rssi=null;return;}
  try{
    const obj=JSON.parse(value);
    if(typeof obj.online==='boolean'){
      espOnline=obj.online;
      rssi=Number.isFinite(obj.rssi)?obj.rssi:null;
    }
  }catch{}
}
function randomClientId(){
  const v=new Uint8Array(6);crypto.getRandomValues(v);
  return 'EV_WOL_IPHONE_'+Array.from(v,b=>b.toString(16).padStart(2,'0')).join('');
}
function stopChecking(){if(checkTimer!==null){clearInterval(checkTimer);checkTimer=null;}}
function requestPcCheck(){
  if(!client||!connected||document.hidden)return;
  // QoS 1, retain=false. Sonuc broker PUBACK degil, ESP32'nin status mesajidir.
  client.publish(TOPIC_CHECK,'CHECK').catch(err=>message('PC sorgusu gonderilemedi: '+err.message,true));
}
function closeClient(){
  stopChecking();
  clientSerial++;
  if(client){client.stop();client=null;}
  dishwasherData=null;dishwasherDenied=false;zteData=null;zteDenied=false;
  connected=false;espOnline=null;pcStatus=null;rssi=null;lastReceived=0;lastStatusRetained=false;pcFresh=false;lastPcReplyAt=0;
  render();
}
function startClient(){
  closeClient();
  if(!credentials||!credentials.password||document.hidden||navigator.onLine===false)return;
  if(typeof MqttWssClient!=='function'){message('MQTT istemcisi yüklenemedi.',true);return;}
  const serial=clientSerial;
  const instance=new MqttWssClient({
    url:WSS_URL,username:credentials.username,password:credentials.password,clientId:randomClientId(),
    onConnect(){
      if(serial!==clientSerial)return;
      dishwasherData=null;dishwasherDenied=false;zteData=null;zteDenied=false;
      connected=true;pcStatus=null;espOnline=null;rssi=null;pcFresh=false;lastPcReplyAt=0;
      message('MQTT baglandi. PC icin ilk ping kontrolu isteniyor…');
      instance.subscribe([TOPIC_PC,TOPIC_ESP]);
      if(boschEnabled)instance.subscribe([TOPIC_DISHWASHER],ok=>{
        if(serial!==clientSerial)return;
        dishwasherDenied=!ok;
        render();
      });
      if(zteEnabled)instance.subscribe([TOPIC_ZTE],ok=>{
        if(serial!==clientSerial)return;
        zteDenied=!ok;
        render();
      });
      requestPcCheck();
      stopChecking();
      checkTimer=setInterval(()=>{
        if(lastPcReplyAt && Date.now()-lastPcReplyAt>25000){pcFresh=false;render();}
        requestPcCheck();
        render(); // Expire stale dishwasher status even without new MQTT messages.
      },10000);
      render();
    },
    onDisconnect(reason){
      if(serial!==clientSerial)return;
      dishwasherData=null;dishwasherDenied=false;zteData=null;zteDenied=false;
      stopChecking();connected=false;pcStatus=null;espOnline=null;rssi=null;pcFresh=false;lastPcReplyAt=0;
      message(reason||'MQTT bağlantısı kesildi; tekrar bağlanılıyor.',true);
      render();
    },
    onMessage(topic,payload,meta){
      if(serial!==clientSerial)return;
      if(topic===TOPIC_PC){
        const value=payload.trim().toUpperCase();
        pcStatus=['ON','OFF','UNKNOWN'].includes(value)?value:null;
        // Retained = onceki ping sonucu; canli yayin = yeni CHECK'in yaniti.
        if(meta?.retain||!['ON','OFF'].includes(value))pcFresh=false;
        else {pcFresh=true;lastPcReplyAt=Date.now();}
      } else if(topic===TOPIC_ESP){parseEspStatus(payload);}
      else if(topic===TOPIC_DISHWASHER){dishwasherData=parseDishwasher(payload);render();return;}
      else if(topic===TOPIC_ZTE){zteData=parseZte(payload);render();return;}
      else return;
      lastReceived=Date.now();lastStatusRetained=!!meta?.retain;
      if(!waking){
        const s=deviceState({connected,espOnline,pcStatus:pcFresh?pcStatus:null,rssi});
        if(s.esp&&s.pc)message('PC açık. Güncel ping yanıtı alındı.');
        else if(s.esp&&s.known)message('PC kapalı. Açmak için Wake düğmesine dokun.');
        else if(espOnline===false)message('ESP32 çevrimdışı. Wake komutu gönderilemez.',true);
      }
      render();
    },
    onError(text){if(serial===clientSerial){message(text,true);render();}}
  });
  client=instance;
  instance.start();
  message('Güvenli MQTT bağlantısı kuruluyor…');render();
}
$('wake').addEventListener('click',async()=>{
  if(waking||!client||!connected||espOnline!==true||pcStatus!=='OFF')return;
  waking=true;render();message('WAKE komutu MQTT brokerına gönderiliyor…');
  try{
    await client.publish(TOPIC_WAKE,'WAKE');
    message('WAKE komutu broker tarafından onaylandı. PC’nin ping yanıtı bekleniyor.');
  }catch(err){message('WAKE sonucu kesinleşmedi: '+err.message,true);}
  finally{waking=false;render();}
});
$('zteRestart').addEventListener('click',async()=>{
  if(!zteEnabled||zteDenied||zteSending||zteCommandAt||!client||!canRestartZte(zteData,connected,espOnline))return;
  if(!window.confirm('Modemi yeniden başlatmak istiyor musunuz? Ev interneti geçici olarak kesilir.'))return;
  if(!client||!connected||!canRestartZte(zteData,connected,espOnline))return;
  const nonce=Array.from(crypto.getRandomValues(new Uint8Array(8)),b=>b.toString(16).padStart(2,'0')).join('');
  const now=Date.now();
  zteSending=true;zteCommandAt=now;render();
  $('zteCommandMessage').textContent='Restart isteği gönderiliyor…';
  try{
    await client.publish(TOPIC_ZTE_COMMAND,zteRestartPayload(now,nonce));
    if(zteCommandAt)$('zteCommandMessage').textContent='Broker komutu aldı. ESP32 onayı bekleniyor; bu henüz restart başarısı değil.';
  }catch(err){
    if(zteCommandAt)$('zteCommandMessage').textContent='Gönderim kesinleşmedi. Durumu kontrol edin; otomatik tekrar yok.';
  }finally{zteSending=false;render();}
});
$('settings').addEventListener('click',()=>formVisible($('configForm').hidden));
$('configForm').addEventListener('submit',e=>{
  e.preventDefault();
  const username=$('username').value.trim();
  const entered=$('password').value;
  const fallback=(credentials?.username===username?credentials.password:null)||
    (saved.username===username?saved.password:null);
  const password=entered||fallback;
  if(!username||!password){message('MQTT kullanıcı adı ve şifresini gir.',true);return;}
  credentials={username,password};
  boschEnabled=$('boschEnabled').checked;
  zteEnabled=$('zteEnabled').checked;
  saved={username,remember:$('remember').checked,boschEnabled,zteEnabled};
  if(saved.remember)saved.password=password;
  try{localStorage.setItem(SETTINGS_KEY,JSON.stringify(saved));}
  catch{message('Bilgiler cihazda saklanamadı; bu oturumda kullanılacak.',true);}
  $('password').value='';
  $('password').placeholder=saved.remember?'Şifre kayıtlı (değiştirmek için yaz)':'EMQX iphone_wol şifresi';
  formVisible(false);startClient();
});
$('forget').addEventListener('click',()=>{
  boschEnabled=false;zteEnabled=false;zteCommandAt=0;zteSending=false;closeClient();credentials=null;saved={username:'iphone_wol',remember:false,boschEnabled:false,zteEnabled:false};
  try{localStorage.removeItem(SETTINGS_KEY);}catch{}
  $('username').value='iphone_wol';$('password').value='';$('password').placeholder='EMQX iphone_wol şifresi';
  $('remember').checked=false;$('boschEnabled').checked=false;$('zteEnabled').checked=false;formVisible(true);message('Bu cihazdaki MQTT giriş bilgileri silindi.');render();
});
$('refresh').addEventListener('click',()=>{
  if(!credentials){formVisible(true);message('Önce MQTT bağlantı bilgilerini gir.');return;}
  if(client&&connected){
    message('PC icin yeni ping kontrolu istendi…');requestPcCheck();
  }else startClient();
});
window.addEventListener('online',()=>{if(credentials)startClient();});
window.addEventListener('offline',()=>{closeClient();message('Telefonun internet bağlantısı yok.',true);});
document.addEventListener('visibilitychange',()=>{
  // iOS background WebSockets are not reliable; reconnect and fetch retained state upon return.
  if(document.hidden){closeClient();return;}
  if(credentials)startClient();
});
credentials=saved.remember&&saved.password?{username:saved.username,password:saved.password}:null;
formVisible(!credentials);render();
if(credentials)startClient();
if('serviceWorker'in navigator&&location.protocol==='https:')navigator.serviceWorker.register('./service-worker.js').catch(()=>{});

