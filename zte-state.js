/* ZTE modem telemetry and manual-command validation. Router credentials remain on ESP32. */
(function(root){
  const validTime=v=>Number.isInteger(v)&&v>=1700000000;
  function parseZte(raw){
    try{
      const d=JSON.parse(raw);
      if(d.v!==1||!validTime(d.ts)||
         !['unknown','online','offline','restarting','verifying'].includes(d.state)||
         (d.auto_enabled!==null&&typeof d.auto_enabled!=='boolean')||
         (d.schedule!==null&&(typeof d.schedule!=='string'||!/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(d.schedule)))||
         (d.last_attempt_ts!==null&&(!validTime(d.last_attempt_ts)||d.last_attempt_ts>d.ts+30))||
         (d.next_restart_ts!==null&&(!validTime(d.next_restart_ts)||d.next_restart_ts<d.ts-30))||
         !['unknown','none','pending','success','failed'].includes(d.last_result))return null;
      if(d.auto_enabled===true&&d.schedule===null)return null;
      for(const k of ['configured','manual_enabled','busy'])if(k in d&&typeof d[k]!=='boolean')return null;
      for(const k of ['restart_count','recovery_ms'])if(k in d&&(!Number.isSafeInteger(d[k])||d[k]<0))return null;
      if(d.today_restart_count!=null&&(!Number.isSafeInteger(d.today_restart_count)||d.today_restart_count<0||d.today_restart_count>4294967295))return null;
      if('retry_count' in d&&(!Number.isInteger(d.retry_count)||d.retry_count<0||d.retry_count>3))return null;
      if('internet_state' in d&&!['unknown','checking','online','offline'].includes(d.internet_state))return null;
      if('error' in d&&(typeof d.error!=='string'||!/^([a-z0-9_]{1,64})$/.test(d.error)))return null;
      if(d.auto_enabled!==true&&d.next_restart_ts!==null)return null;
      return d;
    }catch{return null;}
  }
  const fmt=t=>new Intl.DateTimeFormat('tr-TR',{timeZone:'Europe/Istanbul',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(t*1000));
  function zteState(data,connected,espOnline,now=Date.now()){
    if(!connected||espOnline!==true||!data||now-data.ts*1000>90000||data.ts*1000-now>30000)
      return {state:'Güncel veri bekleniyor',auto:'—',schedule:'04:00 (plan)',last:'—',result:'—',next:'—',today:'—',internet:'—',fresh:false};
    const states={unknown:'Bilinmiyor',online:'Çevrimiçi',offline:'Çevrimdışı',restarting:'Restart sürüyor',verifying:'Bağlantı doğrulanıyor'};
    const results={unknown:'Bilinmiyor',none:'Henüz denenmedi',pending:'Bekleniyor',success:'Başarılı',failed:'Başarısız'};
    const wan={unknown:'Bilinmiyor',checking:'Kontrol ediliyor',online:'Erişim doğrulandı',offline:'Erişim yok'};
    const localDay=t=>Math.floor((t+10800)/86400);
    const today=data.today_restart_count!=null&&localDay(data.ts)===localDay(Math.floor(now/1000))?String(data.today_restart_count):'—';
    return {today,internet:wan[data.internet_state]||'—',state:states[data.state],auto:data.auto_enabled===null?'Bilinmiyor':data.auto_enabled?'Etkin':'Kapalı',
      schedule:data.schedule===null?'—':data.schedule,last:data.last_attempt_ts===null?'—':fmt(data.last_attempt_ts),
      result:results[data.last_result],next:data.next_restart_ts===null?'—':fmt(data.next_restart_ts),fresh:true};
  }
  function canRestartZte(data,connected,espOnline,now=Date.now()){
    const z=zteState(data,connected,espOnline,now);
    return !!(z.fresh&&data.manual_enabled===true&&data.configured===true&&data.busy===false&&data.state==='online'&&
      (data.last_attempt_ts===null||Math.floor(now/1000)-data.last_attempt_ts>=600));
  }
  function zteRestartPayload(now,nonce){
    const ts=Math.floor(now/1000);
    if(!validTime(ts)||String(ts).length!==10||!/^([0-9a-f]{16})$/.test(nonce))throw Error('Geçersiz restart kimliği');
    return 'RESTART:'+ts+':'+nonce;
  }
  if(typeof module!=='undefined')module.exports={parseZte,zteState,canRestartZte,zteRestartPayload};
  else Object.assign(root,{parseZte,zteState,canRestartZte,zteRestartPayload});
})(typeof window!=='undefined'?window:globalThis);

