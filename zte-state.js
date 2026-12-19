/* Read-only modem telemetry. No login, credentials or restart command. */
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
      if(d.auto_enabled!==true&&d.next_restart_ts!==null)return null;
      return d;
    }catch{return null;}
  }
  const fmt=t=>new Intl.DateTimeFormat('tr-TR',{timeZone:'Europe/Istanbul',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(t*1000));
  function zteState(data,connected,espOnline,now=Date.now()){
    if(!connected||espOnline!==true||!data||now-data.ts*1000>90000||data.ts*1000-now>30000)
      return {state:'Güncel veri bekleniyor',auto:'—',schedule:'04:00 (plan)',last:'—',result:'—',next:'—',fresh:false};
    const states={unknown:'Bilinmiyor',online:'Çevrimiçi',offline:'Çevrimdışı',restarting:'Restart sürüyor',verifying:'Bağlantı doğrulanıyor'};
    const results={unknown:'Bilinmiyor',none:'Henüz denenmedi',pending:'Bekleniyor',success:'Başarılı',failed:'Başarısız'};
    return {state:states[data.state],auto:data.auto_enabled===null?'Bilinmiyor':data.auto_enabled?'Etkin':'Kapalı',
      schedule:data.schedule===null?'—':data.schedule,last:data.last_attempt_ts===null?'—':fmt(data.last_attempt_ts),
      result:results[data.last_result],next:data.next_restart_ts===null?'—':fmt(data.next_restart_ts),fresh:true};
  }
  if(typeof module!=='undefined')module.exports={parseZte,zteState};
  else Object.assign(root,{parseZte,zteState});
})(typeof window!=='undefined'?window:globalThis);
