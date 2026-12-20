/* Read-only MQTT presentation. No appliance command or credentials. */
(function(root){
  const PROGRAMS={8192:'Yoğun 70°C',8195:'Otomatik',8196:'Eco 50°C',8197:'Cam 40°C',8199:'Hızlı 45°C',8203:'Hızlı 65°C',8215:'Makine bakımı',8225:'Kısa hijyen',8226:'Yoğun Super',32828:'Favori'};
  const PHASES={none:'—',pre_rinse:'Ön durulama',main_wash:'Ana yıkama',final_rinse:'Son durulama',drying:'Kurutma'};
  const validInt=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
  const validEpoch=t=>validInt(t,1700000000,253402300799);
  const finishFmt=new Intl.DateTimeFormat('tr-TR',{timeZone:'Europe/Istanbul',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  function errorText(raw){
    if(typeof raw!=='string')return '—';
    let value;
    try{value=JSON.parse(raw);}catch{return 'Hata verisi okunamadı';}
    const list=Array.isArray(value)?value:value?.list;
    if(!Array.isArray(list)||(!Array.isArray(value)&&(!Number.isInteger(value.length)||value.length!==list.length)))return 'Hata verisi okunamadı';
    if(!list.length)return 'Hata yok';
    const readable=list.map(entry=>{
      if(typeof entry==='number'||typeof entry==='string')return String(entry).trim()||'Bilinmeyen kod';
      if(entry&&typeof entry==='object'){
        const code=entry.errorCode??entry.code??entry.error??entry.value;
        if(typeof code==='number'||typeof code==='string')return String(code).trim()||'Bilinmeyen kod';
        const fields=Object.entries(entry).filter(([,v])=>typeof v==='string'||typeof v==='number').map(([k,v])=>k+': '+v);
        if(fields.length)return fields.join(', ');
      }
      return 'Bilinmeyen kod';
    });
    return readable.join(' · ');
  }
  function parseDishwasher(raw){
    try{
      const d=JSON.parse(raw);
      if(!d||d.v!==1||!validEpoch(d.ts))return null;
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
      if(d.finished_at_ts!=null&&(!validEpoch(d.finished_at_ts)||d.finished_at_ts>d.ts))return null;
      return d;
    }catch{return null;}
  }
  function empty(){return {state:'Güncel veri bekleniyor',door:'—',pending:'—',push:'—',program:'—',progress:null,remaining:'—',finish:'—',finishLabel:'Bitiş saati',phase:'—',power:'—',care:'—',filter:'—',errors:'—',count:'—',fresh:false};}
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
    if(data.state==='running'){
      out.finishLabel='Tahmini bitiş';
      if(data.remaining_s>0){
        const estimated=data.ts+data.remaining_s;
        if(validEpoch(estimated)&&estimated*1000>=now)out.finish=finishFmt.format(new Date(estimated*1000));
      }
    }else if(data.state==='finished'||data.state==='idle'){
      if(data.state==='idle')out.finishLabel='Son bitiş saati';
      if(validEpoch(data.finished_at_ts)&&data.finished_at_ts<=data.ts)out.finish=finishFmt.format(new Date(data.finished_at_ts*1000));
    }
    out.care=data.machine_care===true?'Bakım gerekli':data.machine_care===false?'Uyarı yok':'—';
    out.filter=data.filter_cleaning===true?'Temizlik gerekli':data.filter_cleaning===false?'Uyarı yok':'—';
    out.errors=errorText(data.error_codes);
    if(data.program_count!=null)out.count=String(data.program_count);
    return out;
  }
  if(typeof module!=='undefined')module.exports={parseDishwasher,dishwasherState};
  else Object.assign(root,{parseDishwasher,dishwasherState});
})(typeof window!=='undefined'?window:globalThis);
