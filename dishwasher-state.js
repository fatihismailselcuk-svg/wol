/* Read-only MQTT presentation. No appliance command and no credentials. */
(function(root){
  function parseDishwasher(raw){
    try {
      const d=JSON.parse(raw);
      if(d.v!==1 || !Number.isInteger(d.ts) || d.ts<1700000000) return null;
      if(!['unknown','idle','running','finished'].includes(d.state) ||
         !['unknown','open','closed'].includes(d.door) ||
         typeof d.clean_pending!=='boolean' ||
         !['unconfigured','ready','sending','sent','failed'].includes(d.pushover)) return null;
      return d;
    } catch {return null;}
  }
  function dishwasherState(data, connected, espOnline, now=Date.now()){
    if(!connected || espOnline!==true || !data ||
       now-data.ts*1000>90000 || data.ts*1000-now>30000){
      return {state:'Güncel veri bekleniyor', door:'—', pending:'—', push:'—', fresh:false};
    }
    const states={unknown:'Makine verisi bekleniyor',idle:'Beklemede',running:'Yıkanıyor',finished:'Program bitti'};
    const doors={unknown:'Bilinmiyor',open:'Açık',closed:'Kapalı'};
    const pushes={unconfigured:'Kurulum gerekli',ready:'Hazır',sending:'Gönderiliyor',sent:'Son gönderim onaylandı',failed:'Son gönderim başarısız'};
    return {state:states[data.state],door:doors[data.door],
      pending:data.state==='unknown'?'—':data.clean_pending?'Boşaltılmayı bekliyor':'Hatırlatma yok',
      push:pushes[data.pushover],fresh:true};
  }
  if(typeof module!=='undefined')module.exports={parseDishwasher,dishwasherState};
  else Object.assign(root,{parseDishwasher,dishwasherState});
})(typeof window!=='undefined'?window:globalThis);
