/* Read-only MQTT presentation. No appliance command or credentials. */
(function(root){
  const PROGRAMS={8192:'Yoğun 70°C',8195:'Otomatik',8196:'Eco 50°C',8197:'Cam 40°C',8199:'Hızlı 45°C',8203:'Hızlı 65°C',8215:'Makine bakımı',8225:'Kısa hijyen',8226:'Yoğun Super',32828:'Favori'};
  const PHASES={none:'—',pre_rinse:'Ön durulama',main_wash:'Ana yıkama',final_rinse:'Son durulama',drying:'Kurutma'};
  const validInt=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
  function parseDishwasher(raw){
    try{
      const d=JSON.parse(raw);
      if(!d||d.v!==1||!validInt(d.ts,1700000000,Number.MAX_SAFE_INTEGER))return null;
      if(!['unknown','idle','running','finished'].includes(d.state)||
         !['unknown','open','closed'].includes(d.door)||
         typeof d.clean_pending!=='boolean'||
         !['unconfigured','ready','sending','sent','failed'].includes(d.pushover))return null;
      for(const k of ['power_on','machine_care','filter_cleaning'])
        if(d[k]!=null&&typeof d[k]!=='boolean')return null;
      if('source_online' in d&&typeof d.source_online!=='boolean')return null;
      for(const [k,max] of [['program_id',2147483647],['progress',100],['remaining_s',86400],['program_count',2147483647]])
        if(d[k]!=null&&!validInt(d[k],0,max))return null;
      if(d.phase!=null&&!Object.hasOwn(PHASES,d.phase))return null;
      if(d.error_codes!=null&&(typeof d.error_codes!=='string'||d.error_codes.length>95||/[^\x20-\x7e]/.test(d.error_codes)))return null;
      return d;
    }catch{return null;}
  }
  function empty(){return {state:'Güncel veri bekleniyor',door:'—',pending:'—',push:'—',program:'—',progress:null,remaining:'—',phase:'—',power:'—',care:'—',filter:'—',errors:'—',count:'—',fresh:false};}
  function dishwasherState(data,connected,espOnline,now=Date.now()){
    if(!connected||espOnline!==true||!data||now-data.ts*1000>90000||data.ts*1000-now>30000)return empty();
    const states={unknown:'Makine verisi bekleniyor',idle:'Beklemede',running:'Çalışıyor',finished:'Program bitti'};
    const doors={unknown:'Bilinmiyor',open:'Açık',closed:'Kapalı'};
    const pushes={unconfigured:'Kurulum gerekli',ready:'Hazır',sending:'Gönderiliyor',sent:'Son gönderim onaylandı',failed:'Son gönderim başarısız'};
    const out={...empty(),state:states[data.state],door:doors[data.door],push:pushes[data.pushover],fresh:true};
    if(data.source_online===false){out.state='Makine verisi bekleniyor';out.door='—';out.pending='—';return out;}
    out.pending=data.state==='unknown'?'—':data.clean_pending?'Boşaltılmayı bekliyor':'Hatırlatma yok';
    out.power=data.power_on===true?'Açık':data.power_on===false?'Kapalı':'—';
    const active=data.state==='running'||data.state==='finished';
    if(active){
      if(data.program_id>0)out.program=PROGRAMS[data.program_id]||('Program '+data.program_id);
      if(data.progress!=null)out.progress=data.progress;
      if(data.remaining_s!=null)out.remaining=Math.ceil(data.remaining_s/60)+' dk';
      if(data.phase!=null)out.phase=PHASES[data.phase];
    }
    out.care=data.machine_care===true?'Bakım gerekli':data.machine_care===false?'Uyarı yok':'—';
    out.filter=data.filter_cleaning===true?'Temizlik gerekli':data.filter_cleaning===false?'Uyarı yok':'—';
    if(typeof data.error_codes==='string'){
      try{const codes=JSON.parse(data.error_codes);out.errors=Array.isArray(codes)&&codes.length===0?'Yok':data.error_codes;}
      catch{out.errors=data.error_codes;}
    }
    if(data.program_count!=null)out.count=String(data.program_count);
    return out;
  }
  if(typeof module!=='undefined')module.exports={parseDishwasher,dishwasherState};
  else Object.assign(root,{parseDishwasher,dishwasherState});
})(typeof window!=='undefined'?window:globalThis);
