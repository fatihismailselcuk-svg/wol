const assert=require('node:assert/strict');
const {parseZte,zteState}=require('../zte-state.js');
const now=Date.now(),ts=Math.floor(now/1000);
const data={v:1,ts,state:'online',auto_enabled:true,schedule:'04:00',last_attempt_ts:ts-3600,last_result:'success',next_restart_ts:ts+3600};
const parsed=parseZte(JSON.stringify(data));assert.deepEqual(parsed,data);
assert.equal(zteState(parsed,true,true,now).result,'Başarılı');
assert.equal(zteState(parsed,true,true,now).schedule,'04:00');
assert.equal(zteState({...parsed,ts:ts-91},true,true,now).fresh,false);
assert.equal(zteState({...parsed,ts:ts+31},true,true,now).fresh,false);
assert.equal(zteState(parsed,true,false,now).fresh,false);
assert.equal(zteState(null,true,true,now).schedule,'04:00 (plan)');
assert.equal(parseZte(JSON.stringify({...data,schedule:'25:00'})),null);
assert.equal(parseZte(JSON.stringify({...data,last_attempt_ts:ts+31})),null);
assert.equal(parseZte(JSON.stringify({...data,auto_enabled:false})),null);
assert.equal(parseZte(JSON.stringify({...data,state:'hacked'})),null);
assert.equal(parseZte('bad'),null);
console.log('ZTE status: 12 assertions passed');


const {canRestartZte,zteRestartPayload}=require('../zte-state.js');
const capable={...data,configured:true,manual_enabled:true,busy:false};
assert.equal(canRestartZte(capable,true,true,now),true);
assert.equal(canRestartZte(data,true,true,now),false);
assert.equal(canRestartZte({...capable,busy:true},true,true,now),false);
assert.equal(canRestartZte({...capable,last_attempt_ts:ts-599},true,true,now),false);
assert.equal(canRestartZte({...capable,ts:ts-91},true,true,now),false);
assert.equal(canRestartZte(capable,true,false,now),false);
assert.equal(canRestartZte({...capable,state:'verifying'},true,true,now),false);
assert.equal(parseZte(JSON.stringify({...capable,manual_enabled:'yes'})),null);
assert.equal(zteRestartPayload(now,'0123456789abcdef'),'RESTART:'+ts+':0123456789abcdef');
assert.throws(()=>zteRestartPayload(now,'abc'));
console.log('ZTE command: 10 assertions passed');

const newData={...data,today_restart_count:3,retry_count:2,internet_state:'online'};
const show=(v,at=now)=>zteState(parseZte(JSON.stringify(v)),true,true,at);
assert.equal(show(newData).today,'3');
assert.equal(show(newData).internet,'Erişim doğrulandı');
assert.equal(show(data).today,'—'); // legacy firmware
assert.equal(show(data).internet,'—');
assert.equal(show({...newData,today_restart_count:0}).today,'0');
assert.equal(show({...newData,today_restart_count:null}).today,'—');
assert.equal(parseZte(JSON.stringify({...newData,today_restart_count:-1})),null);
assert.equal(parseZte(JSON.stringify({...newData,retry_count:4})),null);
assert.equal(parseZte(JSON.stringify({...newData,internet_state:'invalid'})),null);
assert.equal(show({...newData,ts:ts-91}).today,'—');
const midnight=Date.parse('2026-12-22T00:00:00+03:00')/1000;
const prev={...newData,ts:midnight-1,last_attempt_ts:midnight-60,next_restart_ts:midnight+4*3600};
assert.equal(show(prev,midnight*1000).today,'—'); // never show yesterday's count as today's
assert.equal(show({...prev,ts:midnight,today_restart_count:0},midnight*1000).today,'0');
console.log('ZTE daily count + WAN telemetry: 12 assertions passed');
