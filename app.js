'use strict';
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem('ridekit:'+key))??fallback}catch{return fallback}};
const store=(key,v)=>{try{localStorage.setItem('ridekit:'+key,JSON.stringify(v));return true}catch{$('status').textContent='Lokalno shranjevanje ni na voljo.';return false}};
const categories={base:'Podmajica',jersey:'Dres',jacket:'Zimska jakna',shell:'Zaščitna jakna',legs:'Hlače',shoes:'Čevlji',socks:'Nogavice',gloves:'Rokavice',head:'Glava',neck:'Vrat'};
const paths={neck:'M16 8 Q35 2 54 8 L50 59 Q35 67 20 59Z M17 10 Q35 19 53 10 M19 38 Q35 44 51 38 M20 58 Q35 51 50 58',base:'M23 12 L13 16 L3 43 L12 47 L22 25 V59 H48 V25 L58 47 L67 43 L57 16 L47 12 Q35 25 23 12Z',jersey:'M23 12 L9 18 L2 31 L15 38 L21 28 V59 H49 V28 L55 38 L68 31 L61 18 L47 12 Q35 24 23 12Z M35 22 V59 M25 48 H45',longjersey:'M25 10 L14 16 L3 53 L13 57 L22 28 V60 H48 V28 L57 57 L67 53 L56 16 L45 10 Q35 20 25 10Z M35 20 V60 M26 49 H44',jacket:'M26 6 H44 L46 13 L58 19 L68 54 L56 59 L48 30 V64 H22 V30 L14 59 L2 54 L12 19 L24 13Z M35 6 V64 M25 45 L31 49 M45 45 L39 49',shell:'M26 17 Q18 6 35 3 Q52 6 44 17 L58 21 L67 54 L56 58 L48 30 V64 H22 V30 L14 58 L3 54 L12 21Z M35 18 V64',legs:'M20 3 H27 L30 21 H40 L43 3 H50 L48 25 L51 67 H40 L35 39 L30 67 H19 L22 25Z M21 26 H49',shorts:'M20 5 H27 L30 24 H40 L43 5 H50 L48 28 L53 60 H38 L35 42 L32 60 H17 L22 28Z M20 29 H50',shoes:'M8 32 Q13 32 17 20 L31 25 L35 35 L49 42 Q64 43 65 54 V59 H5 V43Z M6 54 H65 M20 29 L32 33 M17 35 L34 39',heater:'M9 10 H29 L31 32 L47 42 Q65 43 66 54 V60 H5 V43 L9 32Z M8 19 H30 M9 27 H29 M6 54 H65 M20 35 L35 39',socks:'M20 5 H43 V36 Q44 43 55 47 Q66 52 59 61 Q55 66 43 65 L21 57 Q15 54 17 44Z M20 12 H43 M20 19 H43',gloves:'M22 64 L17 47 L5 32 Q2 25 8 25 L19 35 L17 10 Q18 4 23 9 L27 28 L29 5 Q34 1 36 7 L36 27 L41 8 Q47 4 48 11 L45 30 L52 17 Q57 13 59 20 L54 46 L47 64Z M22 55 H49',head:'M10 45 V32 Q10 8 35 8 Q60 8 60 32 V45Z M10 35 H60 M8 45 H62 V55 H8Z'};
const icon=x=>'<div class="ico"><svg viewBox="0 0 70 70" aria-hidden="true"><path d="'+(paths[x.id==='edr'?'longjersey':x.id]||paths[x.category]||paths.base)+'" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg></div>';
const LJ={name:'Ljubljana',lat:46.0569,lon:14.5058,elevation:295};
let shared=read('shared',null),overrides=read('overrides',{}),prefs=read('prefs',{}),logs=read('logs',[]),favorites=read('favorites',[]),quick=read('quick',{location:LJ,duration:2,terrain:'rolling',effort:'moderate',sun:'mixed'}),weatherCache=read('weather',{}),tab='quick',quickToken=0,tourToken=0,lastQuick=null,lastTour=null,context=null,editId=null;
let stops=[{location:quick.location,query:'',offset:0,phase:'auto',same:false},{location:null,query:'',offset:3,phase:'auto',same:false},{location:quick.location,query:'',offset:5,phase:'auto',same:true}];
const localTime=(date=new Date())=>{const x=new Date(date.getTime()-date.getTimezoneOffset()*60000);return x.toISOString().slice(0,16)};
const timeLabel=t=>new Date(t*1000).toLocaleTimeString('sl-SI',{hour:'2-digit',minute:'2-digit'});
const tempLabel=t=>Number.isFinite(t)?(t>0?'+':'')+Math.round(t)+' °C':'—';
const clone=x=>JSON.parse(JSON.stringify(x));
const config=()=>shared?{...shared,items:[...shared.items.map(x=>({...x,...overrides[x.id]})),...Object.values(overrides).filter(x=>!shared.items.some(y=>y.id===x.id))],preferences:{...shared.preferences,...prefs}}:null;
// Compare local full-item edits against the previous shared snapshot, not against the new one.
const sameValue=(a,b)=>JSON.stringify(a??null)===JSON.stringify(b??null);
const gearFields=['name','size','category','label','note','min','max','warmth','preferred','disabled','rangeSource'];
const prefLabels={trunk:'Trup',legs:'Noge',feet:'Stopala',hands:'Dlani'};
const fieldLabels={name:'Ime',size:'Velikost',category:'Kategorija',label:'Vrsta',note:'Opombe',min:'Spodnja meja',max:'Zgornja meja',warmth:'Izolacija',preferred:'Prednost',disabled:'Ni v uporabi',rangeSource:'Vir območja'};
const normalizeField=(k,v)=>['disabled','preferred'].includes(k)?!!v:(v??null);
const fieldEqual=(k,a,b)=>sameValue(normalizeField(k,a),normalizeField(k,b));
function mergeShared(previous,next,local,personal,existing=[]){
 const merged={...local},conflicts=[...existing],changes=[];
 const oldItems=previous?.items||[],newItems=next.items||[];
 const addConflict=x=>{const i=conflicts.findIndex(c=>c.key===x.key);if(i>=0)conflicts[i]=x;else conflicts.push(x)};
 for(const remote of newItems){
   const old=oldItems.find(x=>x.id===remote.id),edit=local[remote.id];
   if(!old)changes.push('Dodano: '+remote.name);
   else if(gearFields.some(k=>!fieldEqual(k,old[k],remote[k])))changes.push('Posodobljeno: '+remote.name);
   if(!edit)continue;
   // Old installations stored full item overrides. With no previous snapshot, preserve all differences.
   const base=old||remote, updated={...remote};
   for(const k of gearFields){
     const edited=Object.hasOwn(edit,k)&&!fieldEqual(k,edit[k],base[k]);
     const pending=conflicts.find(x=>x.key==='gear:'+remote.id+':'+k);
     if(edited||pending){
       const value=Object.hasOwn(edit,k)?edit[k]:base[k];
       if(!fieldEqual(k,value,remote[k])){
         updated[k]=value;
         if(pending||(!fieldEqual(k,base[k],remote[k])&&edited))addConflict({key:'gear:'+remote.id+':'+k,type:'gear',id:remote.id,field:k,name:remote.name+' · '+fieldLabels[k],local:value??null,remote:remote[k]??null});
       }else{const i=conflicts.findIndex(x=>x.key==='gear:'+remote.id+':'+k);if(i>=0)conflicts.splice(i,1)}
     }
   }
   if(gearFields.some(k=>!fieldEqual(k,updated[k],remote[k])))merged[remote.id]=updated;else delete merged[remote.id];
 }
 for(const old of oldItems.filter(x=>!newItems.some(y=>y.id===x.id))){
   changes.push('Odstranjeno: '+old.name);
   if(local[old.id])addConflict({key:'remove:'+old.id,type:'remove',id:old.id,name:old.name+' · odstranitev',local:local[old.id].name,remote:null});
 }
 for(const [k,v] of Object.entries(next.preferences||{})){
   if(Object.hasOwn(personal,k)&&!sameValue(personal[k],v)&&previous&&(!sameValue(previous.preferences?.[k],v)||conflicts.some(x=>x.key==='pref:'+k)))addConflict({key:'pref:'+k,type:'pref',field:k,name:'Osebna nastavitev · '+(prefLabels[k]||k),local:personal[k],remote:v});
 }
 if(previous&&!sameValue(previous.rules,next.rules))changes.push('Posodobljena pravila oblačenja');
 if(previous&&!sameValue(previous.preferences,next.preferences))changes.push('Posodobljene privzete temperaturne nastavitve');
 return {merged,conflicts,changes};
}
const validConfig=c=>c&&c.schema===1&&typeof c.version==='string'&&Array.isArray(c.items)&&c.items.every(x=>typeof x.id==='string'&&typeof x.name==='string'&&categories[x.category])&&Array.isArray(c.rules?.top)&&c.rules.top.length>0&&c.rules.top.every(x=>Number.isFinite(x.below)&&Array.isArray(x.ids))&&['legs','shoes','deep','socks','gloves'].every(k=>Number.isFinite(c.rules[k]))&&c.preferences&&typeof c.preferences==='object';
let syncInfo=read('syncInfo',{checked:null,changes:[],conflicts:[]}),syncBusy=false;
function saveSync(){store('syncInfo',syncInfo)}
function syncValue(v,field){if(v===null||v===undefined)return 'Ni nastavljeno';if(typeof v==='boolean')return v?'Da':'Ne';return String(v)+(['min','max'].includes(field)?' °C':'')}
function renderSync(){
 const el=$('syncOverview');if(!el)return;
 const conflicts=syncInfo.conflicts||[],changes=syncInfo.changes||[];
 el.innerHTML='<div class="between"><strong>'+esc(syncInfo.checked?'Zadnja spletna sinhronizacija':'Še ni spletne sinhronizacije')+'</strong><button class="mini" id="syncNow">↻ Preveri</button></div><p class="hint">'+esc(syncInfo.checked?new Date(syncInfo.checked).toLocaleString('sl-SI')+' · '+(shared?.version||''):'')+'</p>'+
 (changes.length?'<div class="syncChanges">'+changes.map(x=>'<p>✓ '+esc(x)+'</p>').join('')+'</div>':'<p class="hint">Ni zabeleženih novih sprememb.</p>')+
 '<p class="hint">Dnevnik, priljubljene ture in osebne nastavitve ostanejo na telefonu.</p>'+
 (conflicts.length?'<h3 class="syncConflictTitle">'+conflicts.length+' '+(conflicts.length===1?'konflikt':'konfliktov')+' · izberi vrednost</h3>'+conflicts.map((x,i)=>'<div class="syncConflict"><strong>'+esc(x.name)+'</strong><button data-resolve="'+i+'" data-use="local">Obdrži lokalno · '+esc(syncValue(x.local,x.field))+'</button><button data-resolve="'+i+'" data-use="remote">Uporabi GitHub · '+esc(x.type==='remove'?'Odstrani':syncValue(x.remote,x.field))+'</button></div>').join(''):'<p class="accent">✓ Brez konfliktov</p>');
 $('syncNow').onclick=()=>sync(true);$('syncNow').disabled=syncBusy;
 el.querySelectorAll('[data-resolve]').forEach(b=>b.onclick=()=>resolveSync(+b.dataset.resolve,b.dataset.use));
 $('syncCount').textContent=conflicts.length?' · '+conflicts.length+' ⚠':'';
}
function resolveSync(i,use){
 const x=syncInfo.conflicts[i];if(!x)return;
 if(use==='remote'){
   if(x.type==='pref')delete prefs[x.field];
   if(x.type==='remove')delete overrides[x.id];
   if(x.type==='gear'&&overrides[x.id]){
     const remote=shared.items.find(y=>y.id===x.id);if(remote){
       if(Object.hasOwn(remote,x.field))overrides[x.id][x.field]=remote[x.field];else delete overrides[x.id][x.field];
       if(gearFields.every(k=>fieldEqual(k,overrides[x.id][k],remote[k])))delete overrides[x.id];
     }
   }
 }
 syncInfo.conflicts.splice(i,1);store('overrides',overrides);store('prefs',prefs);saveSync();renderGear();refreshQuick();if(lastTour)renderTour();
}
async function fetchJSON(url,options={},timeout=12000){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);
 try{const response=await fetch(url,{...options,signal:controller.signal});if(!response.ok)throw Error('HTTP '+response.status);return await response.json()}
 finally{clearTimeout(timer)}
}
function refreshFeedback(busy,message,kind=''){
 const b=$('sync');b.disabled=busy;b.classList.toggle('refreshing',busy);b.setAttribute('aria-busy',String(busy));
 const other=$('syncNow');if(other)other.disabled=busy;
 if(message){const el=$('refreshStatus');el.textContent=message;el.dataset.kind=kind;el.hidden=false}
}
async function sync(force=false){
 force=force===true;
 if(syncBusy){if(force)refreshFeedback(true,'Osveževanje že poteka…');return}
 syncBusy=true;refreshFeedback(true,force?'Osvežujem vreme in garderobo…':'');
 const hadTour=!!lastTour;let gearOK=false,weather=null,tour=null;
 try{
  try{
   const c=await fetchJSON('./config.json?refresh='+Date.now(),{cache:'no-store'});if(!validConfig(c))throw Error('Neveljavna konfiguracija');
   const next=mergeShared(shared,c,overrides,prefs,syncInfo.conflicts||[]);
   overrides=next.merged;syncInfo.conflicts=next.conflicts;
   if(next.changes.length||!shared)syncInfo.changes=next.changes;
   syncInfo.checked=new Date().toISOString();shared=c;store('shared',shared);store('overrides',overrides);saveSync();gearOK=true;
   $('status').textContent='Garderoba '+c.version+' · sinhronizirana'+(next.conflicts.length?' · '+next.conflicts.length+' konfliktov':'');
  }catch(e){$('status').textContent=shared?'Garderoba · zadnja shranjena različica':'Garderoba ni dosegljiva. Prvi zagon zahteva internet.';}
  if(shared){
   $('version').textContent='RIDEKIT V1 · podatki '+shared.version+(Object.keys(overrides).length?' · lokalne spremembe':'');
   renderGear();renderFavorites();
   weather=await refreshQuick(force);
   if(hadTour){if(force)tour=await plan(true);else if(lastTour)renderTour()}
  }
  if(force){
   const t=new Date().toLocaleTimeString('sl-SI',{hour:'2-digit',minute:'2-digit'});
   const bits=[gearOK?'Garderoba ✓':'Garderoba ni dosegljiva'];
   bits.push(weather==='fresh'?'Vreme ✓':weather==='manual'?'Ročno vreme':weather==='stale'?'Vreme: shranjena napoved':'Vreme ni osveženo');
   if(hadTour)bits.push(tour==='fresh'?'Tura ✓':tour==='stale'?'Tura: shranjena napoved':'Tura ni osvežena');
   if($('tempOverride').checked)bits.push('Ročna temperatura ostaja');
   const ok=gearOK&&(weather==='fresh'||weather==='manual')&&(!hadTour||tour==='fresh');
   refreshFeedback(false,t+' · '+bits.join(' · '),ok?'ok':'warn');
   if('serviceWorker' in navigator)navigator.serviceWorker.getRegistration().then(r=>r?.update()).catch(()=>{});
  }
 }catch(e){refreshFeedback(false,'Osvežitev ni uspela. Poskusi znova.','warn')}
 finally{syncBusy=false;refreshFeedback(false)}
}
function bindSelect(id,values){$(id).innerHTML=values.map(([value,label])=>'<option value="'+esc(value)+'">'+esc(label)+'</option>').join('')}
bindSelect('duration',[[.5,'30 min'],[1,'1 h'],[1.5,'1,5 h'],[2,'2 h'],[2.5,'2,5 h'],[3,'3 h'],[4,'4 h'],[5,'5 h'],[6,'6 h'],[8,'8 h'],[10,'10 h'],[12,'12 h']]);
bindSelect('gCategory',Object.entries(categories));
for(const k of ['duration','terrain','effort','sun'])$(k).value=quick[k];
$('quickTime').value=localTime(new Date(Date.now()+3600000));$('tourStart').value=localTime(new Date(Date.now()+3600000));
for(const k of ['Terrain','Effort','Sun'])$('tour'+k).value=quick[k.toLowerCase()];
function quickOptions(){return {terrain:$('terrain').value,effort:$('effort').value,sun:$('sun').value,duration:+$('duration').value}}
function quickStart(){return $('startMode').value==='now'?Date.now()/1000:new Date($('quickTime').value).getTime()/1000}
function rememberQuick(){Object.assign(quick,quickOptions());store('quick',quick)}
function weatherKey(loc){return ['v2',loc.lat.toFixed(3),loc.lon.toFixed(3),Number.isFinite(loc.elevation)?loc.elevation:'auto'].join(',')}
async function forecast(loc,start,end,force=false){
 const key=weatherKey(loc),cached=weatherCache[key];
 const covers=o=>o&&o.data.hourly.time[0]<=Math.floor(start/3600)*3600&&o.data.hourly.time.at(-1)>=Math.ceil(end/3600)*3600;
 if(!force&&covers(cached)&&Date.now()-cached.fetched<10*60000&&navigator.onLine)return {...cached,stale:false};
 try{
  const q=new URLSearchParams({latitude:loc.lat,longitude:loc.lon,hourly:'temperature_2m,relative_humidity_2m,precipitation,precipitation_probability,wind_speed_10m,wind_direction_10m,wind_gusts_10m,direct_radiation,weather_code,is_day',daily:'sunrise,sunset',timezone:'GMT',timeformat:'unixtime',forecast_days:'16',past_days:'1'});
  if(Number.isFinite(loc.elevation))q.set('elevation',loc.elevation);
  const data=await fetchJSON('https://api.open-meteo.com/v1/forecast?'+q,{cache:'no-store'});
  if(!Array.isArray(data.hourly?.time)||!Array.isArray(data.hourly?.temperature_2m))throw Error('Manjkajo urni podatki');
  const obj={data,fetched:Date.now()};if(!covers(obj))throw Error('Datum je zunaj območja napovedi');
  weatherCache[key]=obj;const keys=Object.keys(weatherCache).sort((a,b)=>weatherCache[b].fetched-weatherCache[a].fetched);for(const k of keys.slice(24))delete weatherCache[k];store('weather',weatherCache);return {...obj,stale:false};
 }catch(e){if(covers(cached))return {...cached,stale:true};throw e;}
}
function daylightAt(obj,time){
 const d=obj?.data?.daily;
 if(d&&Array.isArray(d.sunrise)&&Array.isArray(d.sunset)){
  for(let i=0;i<d.sunrise.length;i++){const rise=d.sunrise[i],set=d.sunset[i];if(Number.isFinite(rise)&&Number.isFinite(set)&&time>=rise&&time<set)return true}
  if(d.sunrise.some(Number.isFinite)&&d.sunset.some(Number.isFinite))return false;
 }
 const h=obj?.data?.hourly;if(h?.time&&h.is_day){const i=Math.max(0,Math.min(h.time.length-1,Math.round((time-h.time[0])/3600)));if(h.is_day[i]===0||h.is_day[i]===1)return !!h.is_day[i]}
 return null;
}
function precipitationFor(obj,start,end){
 const h=obj?.data?.hourly;if(!h?.time||end<=start)return {mm:null,prob:null};
 let mm=0,covered=0,prob=null;for(let i=0;i<h.time.length;i++){
  const t=h.time[i],overlap=Math.max(0,Math.min(end,t)-Math.max(start,t-3600));if(!overlap)continue;
  const amount=h.precipitation?.[i],chance=h.precipitation_probability?.[i];
  if(Number.isFinite(amount)){mm+=amount*overlap/3600;covered+=overlap}
  if(Number.isFinite(chance))prob=prob===null?chance:Math.max(prob,chance);
 }
 return {mm:covered>=end-start-.01?mm:null,prob};
}
function rideDaylight(obj,start,end){
 const d=obj?.data?.daily;if(!d?.sunrise||!d?.sunset)return {label:'Dan/noč ni znano',night:null};
 let seconds=0;for(let i=0;i<d.sunrise.length;i++)if(Number.isFinite(d.sunrise[i])&&Number.isFinite(d.sunset[i]))seconds+=Math.max(0,Math.min(end,d.sunset[i])-Math.max(start,d.sunrise[i]));
 const duration=end-start,night=seconds<1;
 const events=[...d.sunrise.filter(Number.isFinite).map(t=>({t,label:'Vzhod'})),...d.sunset.filter(Number.isFinite).map(t=>({t,label:'Zahod'}))].filter(x=>x.t>=start&&x.t<=end).sort((a,b)=>a.t-b.t);
 return {night,label:night?'Nočna vožnja':seconds>=duration-1?'Dnevna vožnja':'Dan in noč',events};
}
const mmLabel=v=>Number.isFinite(v)?(v>0&&v<.05?'<0,1':v.toLocaleString('sl-SI',{minimumFractionDigits:1,maximumFractionDigits:1}))+' mm':'— mm';
function atWeather(obj,time,loc,phase){
 const h=obj.data.hourly,idx=Math.max(0,Math.min(h.time.length-1,Math.floor((time-h.time[0])/3600))),j=Math.min(idx+1,h.time.length-1),f=Math.max(0,Math.min(1,(time-h.time[idx])/3600));
 const val=(k,maximum=false)=>{const a=h[k]?.[idx],b=h[k]?.[j];if(!Number.isFinite(a))return Number.isFinite(b)?b:null;if(!Number.isFinite(b))return a;return maximum&&f>0?Math.max(a,b):a+(b-a)*f};
 return {time,place:loc.name,elevation:loc.elevation??obj.data.elevation,temp:val('temperature_2m'),wind:val('wind_speed_10m'),gust:val('wind_gusts_10m',true),humidity:val('relative_humidity_2m'),rain:val('precipitation',true),precip:val('precipitation_probability',true),solar:daylightAt(obj,time)===false?0:val('direct_radiation'),daylight:daylightAt(obj,time),code:val('weather_code'),phase};
}
const weatherEmoji=c=>c>=95?'⛈':c>=71&&c<=77?'❄':c>=51?'🌧':c>=45?'≋':c>=2?'☁':'☀';
function weatherCard(samples,manual,stale,summary={},override=false){
 const s=samples[0],temps=samples.map(x=>x.temp).filter(Number.isFinite);$('place').textContent=s.place||quick.location.name;$('degrees').textContent=tempLabel(s.temp);
 $('weatherIcon').textContent=(s.daylight===false||$('sun').value==='night')?'☾':manual?(s.rain?'🌧':s.solar?'☀':'☁'):weatherEmoji(s.code??2);
 $('range').textContent=timeLabel(s.time)+'–'+timeLabel(samples.at(-1).time)+' · '+tempLabel(Math.min(...temps))+' do '+tempLabel(Math.max(...temps));
 const peakWind=Math.max(...samples.map(x=>x.wind).filter(Number.isFinite)),maxProb=summary.prob;
 $('conditions').textContent='Veter '+(Number.isFinite(peakWind)?Math.round(peakWind)+' km/h':'—')+' · '+(s.humidity==null?'': 'Vlaga '+Math.round(s.humidity)+' % · ')+'Padavine '+(maxProb==null?'—':Math.round(maxProb)+' %')+' · '+mmLabel(summary.mm)+' / vožnjo'+(manual?' · ROČNO':stale?' · SHRANJENA NAPOVED':override?' · Ročna temp. / Open-Meteo':' · Open-Meteo');
 const daylight=summary.daylight;$('daylight').textContent=daylight?(daylight.label+(daylight.events?.length?' · '+daylight.events.map(x=>x.label+' '+timeLabel(x.t)).join(' · '):'')):(manual?'Dan/noč: ročna izbira':'');
 $('sunAuto').textContent=$('sun').value==='night'?'· ročno: noč':daylight?.night?'· samodejno: noč':'';
 if(!override&&Number.isFinite(s.temp))$('overrideTemp').value=Math.round(s.temp);
}
let debounce;
function queueQuick(){rememberQuick();clearTimeout(debounce);debounce=setTimeout(refreshQuick,250)}
async function refreshQuick(force=false){
 const token=++quickToken;if(!shared)return;
 const opt=quickOptions(),start=quickStart(),end=start+opt.duration*3600;
 if(!Number.isFinite(start)||!Number.isFinite(end)||opt.duration<=0){$('quickResult').textContent='Izberi veljaven čas in trajanje.';return}
 $('quickResult').innerHTML='<p class="hint">Pripravljam priporočilo…</p>';
 try{
  const times=[start];for(let t=Math.floor(start/3600)*3600+3600;t<end;t+=3600)times.push(t);times.push(end);
  let samples,stale=false,summary={};const override=$("tempOverride").checked;const fixed=+$("overrideTemp").value;if(override&&($("overrideTemp").value===""||!Number.isFinite(fixed)||fixed< -30||fixed>50))throw Error("Vnesi temperaturo od −30 do 50 °C");
  if($('manual').checked){
   const temp=override?fixed:+$('manualTemp').value,wind=+$('manualWind').value;if((!override&&$('manualTemp').value==='')||!Number.isFinite(temp)||temp< -30||temp>50||wind<0||wind>150)throw Error('Preveri ročni vnos vremena');
   samples=times.map(time=>({time,place:quick.location.name,temp,wind,gust:wind,solar:+$('manualSun').value,rain:$('manualRain').checked?1:0,precip:$('manualRain').checked?100:0}));
  }else{const o=await forecast(quick.location,start,end,force===true);stale=o.stale;summary={...precipitationFor(o,start,end),daylight:rideDaylight(o,start,end)};for(const event of summary.daylight.events||[])if(event.t>start&&event.t<end)times.push(event.t);times.sort((a,b)=>a-b);samples=times.map(time=>atWeather(o,time,quick.location));}
  if(override)samples=samples.map(s=>({...s,temp:fixed}));
  if(summary.daylight?.night||opt.sun==='night')samples=samples.map(s=>({...s,solar:0,daylight:false}));
  if(token!==quickToken)return;
  if(samples.some(s=>!Number.isFinite(s.temp)))throw Error('Napoved temperature ni popolna');
  weatherCard(samples,$('manual').checked,stale,summary,override);
  lastQuick={samples,opt:{...opt,stale},label:'Quick start · '+quick.location.name,manual:$('manual').checked||override};
  renderRecommendation('quickResult',lastQuick);return $('manual').checked?'manual':stale?'stale':'fresh';
 }catch(e){if(token!==quickToken)return;lastQuick=null;$('degrees').textContent='—';$('range').textContent='Napoved ni dosegljiva';$('conditions').textContent='';$('daylight').textContent='';$('sunAuto').textContent='';$('quickResult').innerHTML='<p class="warning">'+esc(e.message)+' · Uporabi ročni način ali preveri povezavo.</p>';}
}
function itemRow(item,reason='',action=''){return '<div class="kitrow">'+icon(item)+'<div><small>'+esc(item.label||categories[item.category])+'</small><strong>'+esc(item.name)+'</strong>'+(reason?'<small>'+esc(reason)+'</small>':'')+'</div>'+action+'</div>'}
function compactWarning(message,out){
 const w=String(message);
 if(w.startsWith("Pod ničlo:"))return {title:"Nevarnost poledice",level:"danger",detail:w};
 if(w.startsWith("Močni sunki vetra:")){const gust=Math.max(...out.phases.map(p=>Number(p.gust)||0));return {title:"Močni sunki vetra · "+Math.round(gust)+" km/h",level:"danger",detail:w}}
 if(w.includes("pod spodnjo")&&/rokavice|Van Rysel Winter|Karimor/i.test(w))return {title:"Rokavice: tveganje za mraz"+(w.match(/mejo (-?\d+(?:\.\d+)?) °C/)?" · meja "+w.match(/mejo (-?\d+(?:\.\d+)?) °C/)[1]+" °C":""),level:"danger",detail:w};
 if(w.startsWith("Manjka ustrezna zaščita dlani"))return {title:"Manjka zaščita dlani",level:"danger",detail:w};
 if(w.startsWith("Stopala in dlani:"))return {title:"Tveganje za hladna stopala in dlani",level:"danger",detail:w};
 if(w.startsWith("Kapa in ovratnik:"))return {title:"Kapa in BUFF: nepreverjena pod 0 °C",level:"warn",detail:w};
 if(w.startsWith("Velik razpon toplote:"))return {title:"Možnost pregrevanja na vzponih",level:"warn",detail:w};
 if(w.startsWith("Velika temperaturna razlika:"))return {title:"Velika temperaturna razlika",level:"warn",detail:w};
 if(w.startsWith("Tekaške rokavice:"))return {title:"Tekaške rokavice: vetrna zaščita neznana",level:"warn",detail:w};
 if(w.includes("pod spodnjo")||w.includes("nad deklarirano")){const n=w.split(":")[0];const limit=w.match(/mejo (-?\d+(?:\.\d+)?) °C/);return {title:n+" · "+(w.includes("pod spodnjo")?"pod ":"nad ")+(limit?limit[1]+" °C":"priporočeno mejo"),level:"warn",detail:w}}
 if(w.startsWith("Poletne nogavice"))return {title:"Poletne nogavice niso v garderobi",level:"info",detail:w};
 if(w.startsWith("Quick start ne pozna"))return {title:"Gorski cilj: uporabi Turo",level:"info",detail:w};
 if(w.startsWith("Napoved samo"))return {title:"Napoved na izbranih postajah",level:"info",detail:w};
 if(w.startsWith("Nekateri vremenski"))return {title:"Nepopolna vremenska napoved",level:"warn",detail:w};
 if(w.startsWith("Shranjena ali"))return {title:"Zastarela vremenska napoved",level:"warn",detail:w};
 return {title:w.replace(/\.$/,""),level:"warn",detail:w};
}
function rideGuide(out,ctx,c){
 const opt=ctx.opt||{}, phases=out.phases||[], samples=ctx.samples||[];
 const lookup=id=>c.items.find(x=>x.id===id&&!x.disabled);
 const worn=id=>out.result.some(x=>x.id===id), packed=id=>out.pack.some(x=>x.id===id);
 const hasUp=phases.some(x=>x.phase==='up'),hasDown=phases.some(x=>x.phase==='down');
 const cold=out.cold,warm=out.warm, wind=Math.max(0,...samples.map(x=>Number(x.wind)||0));
 const rain=out.wet, sun=opt.sun==='night'||samples.every(x=>x.daylight===false)?'night':phases.some(x=>x.solar>.25)?'sun':'low';
 const lines=[];
 const put=(icon,title,body,tone='neutral')=>lines.push({icon,title,body,tone});
 const top=out.result.map(x=>lookup(x.id)).filter(x=>x&&['base','jersey','jacket'].includes(x.category));
 if(top.length){
   const layers=top.length>1?top.length+' sloja'+(top.length===3?'':''):'1 sloj';
   const wording=top.length===3?'3 sloji':layers;
   const body=top.length>1?'Več slojev zadrži toploto, ne da bi se moral že na začetku obleči za najhladnejši spust.':'En sloj za aktivno vožnjo v toplejših razmerah.';
   put('layers',wording+' na trupu',body);
 }
 if(hasUp)put('up','Na vzponu',worn('solid')||worn('edr')?'Odpri zadrgo, še preden se spotiš. '+(worn('cap500')||worn('buff')?'Po potrebi odstrani kapo ali BUFF.':'Rezervni sloj naj ostane v torbi.'):'Med naporom se telo segreva. Prilagodi tempo in prezračevanje.', 'warm');
 if(hasDown)put('down','Pred spustom',(worn('solid')||worn('edr')?'Zapri zadrgo. ':'')+(packed('rain')?'Po potrebi obleci Ultralight Rain proti vetru. ':'')+(packed('edr')?'Če te zebe, dodaj dolgi dres. ':'')+(worn('buff')?'Dvigni BUFF čez vrat.':'')||'Na spustu proizvajaš manj toplote; veter te hitreje ohlaja.','cool');
 const glove=out.result.map(x=>lookup(x.id)).find(x=>x?.category==='gloves');
 const gloveRisk=out.warnings.some(w=>w.startsWith('Manjka ustrezna zaščita dlani')||(glove&&w.startsWith(glove.name+': pod spodnjo')));
 if(gloveRisk||out.ext<0)put('hand',gloveRisk?'Dlani: premalo tople rokavice':'Dlani in stopala',gloveRisk?'Izbrane rokavice so najprimernejše med razpoložljivimi, a za najhladnejši del morda ne zadostujejo.':'Pri dolgem spustu so prsti bolj izpostavljeni mrazu kot trup.','danger');
 else if(glove)put('hand','Zaščita dlani',glove.name+' · '+(glove.min!=null&&glove.max!=null?'območje '+glove.min+'–'+glove.max+' °C.':'temperaturna meja še ni potrjena.'),'neutral');
 if(rain)put('rain','Možne padavine',packed('rain')?'Dežno jakno imej pri roki; obleci jo, ko jo potrebuješ.':'Zaščita pred mokroto je pomembna; preveri, ali imaš primeren sloj.','cool');
 if(warm-cold>=7)put('range','Velik temperaturni razpon', 'Od '+tempLabel(cold)+' do '+tempLabel(warm)+'. Sloje prilagajaj med vožnjo.','warm');
 const factors=[{title:'Teren',value:opt.terrain==='flat'?'Ravnina':opt.terrain==='mountain'?'Gorsko':'Razgibano'},{title:'Napor',value:opt.effort==='hard'?'Visok':opt.effort==='easy'?'Lahkoten':'Zmeren'},{title:'Veter',value:wind?Math.round(wind)+' km/h':'0 km/h'},{title:'Sonce',value:sun==='night'?'Noč':sun==='sun'?(opt.sun==='forest'?'Senca / gozd':'Sončno'):'Malo ali brez'}];
 return {lines,factors,route:!!opt.route,stale:!!opt.stale};
}
function renderRideGuide(out,ctx,c,info){
 const g=rideGuide(out,ctx,c);
 const paths={layers:'M3 8l9-5 9 5-9 5-9-5z M3 12l9 5 9-5 M3 16l9 5 9-5',up:'M3 18l7-9 4 4 7-9 M15 4h6v6',down:'M3 5l7 9 4-4 7 9 M15 19h6v-6',hand:'M7 12V6a1.5 1.5 0 0 1 3 0v5-7a1.5 1.5 0 0 1 3 0v7-5a1.5 1.5 0 0 1 3 0v6-3a1.5 1.5 0 0 1 3 0v7a6 6 0 0 1-6 6h-1c-3 0-5-2-7-5l-2-3a1.5 1.5 0 0 1 2-2l2 2',rain:'M5 15a4 4 0 0 1-1-8 7 7 0 0 1 13-1 5 5 0 0 1 1 10 M8 18l-1 3 M13 18l-1 3 M18 18l-1 3',range:'M5 12h14 M8 8l-4 4 4 4 M16 8l4 4-4 4'};
 const svg=k=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[k]+'"/></svg>';
 return '<details class="rideGuide"><summary>Kako se obleči med vožnjo?<span aria-hidden="true" class="guideChevron"></span></summary><div class="guideFactors">'+g.factors.map(x=>'<div><small>'+esc(x.title)+'</small><strong>'+esc(x.value)+'</strong></div>').join('')+'</div><div class="guideSteps">'+g.lines.map(x=>'<div class="guideStep '+x.tone+'"><div class="guideIcon">'+svg(x.icon)+'</div><div><strong>'+esc(x.title)+'</strong><p>'+esc(x.body)+'</p></div></div>').join('')+'</div><p class="guideNote">'+esc(g.route?'Razmere so ocenjene na izbranih postajah.':'Razmere so ocenjene glede na izbrani teren in napoved.')+' Priporočila še prilagajava tvojim izkušnjam.</p>'+ (info.length?'<div class="guideNotes">'+info.map(w=>'<p>'+esc(w.title)+'</p>').join('')+'</div>':'')+'</details>';
}
function renderRecommendation(id,ctx){
 const c=config(),out=recommend(c,ctx.samples,ctx.opt);if(!out){$(id).textContent='Ni dovolj podatkov za priporočilo.';return}
 ctx.recommendation=out;
 const lookup=id=>c.items.find(x=>x.id===id);
 const warnings=out.warnings.map(w=>compactWarning(w,out));
 // Show the most consequential information first. Each warning expands to its full reason.
 const priority={danger:0,warn:1,info:2};warnings.sort((a,b)=>priority[a.level]-priority[b.level]);
 const unique=warnings.filter((w,i)=>warnings.findIndex(x=>x.title===w.title)===i);
 const groups=[['Trup',['base','jersey','jacket','shell'],'jacket'],['Noge',['legs'],'legs'],['Stopala',['socks','shoes'],'shoes'],['Dlani',['gloves'],'gloves'],['Glava in vrat',['head','neck'],'head']];
 const row=(entry,pack=false)=>{const item=lookup(entry.id);if(!item)return '';return '<button type="button" class="kitChoice" data-explain="'+esc(item.id)+'"><span><strong>'+esc(item.name)+'</strong><small>'+esc(pack?entry.reason:item.label||categories[item.category])+'</small></span><span class="kitInfo" aria-hidden="true">ⓘ</span></button>'};
 let html='';
 const important=unique.filter(w=>w.level!=='info');
 if(important.length)html+='<section class="rideAlerts" aria-label="Opozorila"><h2>Pozor</h2>'+important.map(w=>'<details class="rideAlert '+w.level+'"><summary><span aria-hidden="true">⚠</span><strong>'+esc(w.title)+'</strong></summary><p>'+esc(w.detail)+'</p></details>').join('')+'</section>';
 html+='<div class="between heading"><h2>Obleci</h2><small>'+tempLabel(out.cold)+' do '+tempLabel(out.warm)+'</small></div>';
 for(const [label,cats,category] of groups){
   let entries=out.result.filter(x=>cats.includes(lookup(x.id)?.category));
   if(category==='shoes')entries.sort((a,b)=>Number(lookup(a.id).category==='shoes')-Number(lookup(b.id).category==='shoes'));
   if(!entries.length)continue;
   const danger=category==='gloves'&&important.some(w=>w.level==='danger'&&/rokavice|dlani/i.test(w.title));
   html+='<article class="kitGroup'+(danger?' kitDanger':'')+'">'+icon({id:'group',category})+'<div class="kitGroupContent"><h3>'+esc(label)+'</h3>'+entries.map(x=>row(x)).join('')+(danger?'<p class="kitRisk">⚠ Tveganje za hladne dlani</p>':'')+'</div></article>';
 }
 if(out.pack.length)html+='<article class="kitGroup packGroup"><div class="ico" aria-hidden="true">↗</div><div class="kitGroupContent"><h3>Vzemi s seboj</h3>'+out.pack.map(x=>row(x,true)).join('')+'</div></article>';
 html+=renderRideGuide(out,ctx,c,unique.filter(w=>w.level==='info'))+'<button class="full" data-logride="'+id+'">Zabeleži izkušnjo vožnje</button>';
 $(id).innerHTML=html;
 $(id).querySelectorAll('[data-explain]').forEach(b=>b.onclick=()=>{const x=lookup(b.dataset.explain);const entry=[...out.result,...out.pack].find(y=>y.id===x.id);alert(x.name+'\n'+(x.note||'')+'\n'+(x.min!=null?(x.rangeSource==='user'?'Navedeno območje: ':'Deklarirano: ')+x.min+' do '+x.max+' °C':'Temperaturna meja še ni potrjena.')+'\n\n'+(entry?.reason||''))});
 $(id).querySelector('[data-logride]').onclick=()=>{context=clone(ctx);showTab('log');renderLog()};
}
const normalizePlace=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const localPlaces=[{name:'Planinski dom na Jančah, Slovenija',lat:46.052320,lon:14.710093,elevation:792,countryCode:'SI',aliases:['dom na jancah','jance','planinski dom jance'],source:'PZS'}];
function mergePlaces(q,groups){
 const query=normalizePlace(q), words=query.split(/\s+/).filter(Boolean);
 const score=x=>{const n=normalizePlace(x.name),aliases=(x.aliases||[]).map(normalizePlace);return (n.startsWith(query)?90:n.includes(query)?65:aliases.some(s=>s.includes(query))?60:words.every(w=>n.includes(w))?40:0)+(x.countryCode==='SI'?15:0)+(x.source==='PZS'?10:0)};
 const list=groups.flat().filter(x=>Number.isFinite(x.lat)&&Number.isFinite(x.lon)&&x.name).sort((a,b)=>score(b)-score(a)),out=[];
 for(const x of list){if(out.some(y=>Math.abs(x.lat-y.lat)<.0008&&Math.abs(x.lon-y.lon)<.0008&&(normalizePlace(x.name.split(',')[0])===normalizePlace(y.name.split(',')[0]))))continue;out.push(x);if(out.length===8)break}
 return out;
}
async function geocode(name,signal){
 const q=name.trim();if(q.length<2)return [];
 const local=localPlaces.filter(x=>[x.name,...x.aliases].some(s=>normalizePlace(s).includes(normalizePlace(q))));
 // Photon is an OSM autocomplete service; keep requests modest, abort when the query changes.
 const osm=async()=>{if(q.length<3)return [];const url='https://photon.komoot.io/api/?'+new URLSearchParams({q,limit:8,lat:46.0569,lon:14.5058});const r=await fetch(url,{signal});if(!r.ok)throw Error('Photon');const data=await r.json();return (data.features||[]).map(x=>{const p=x.properties||{},coords=x.geometry?.coordinates||[];const title=p.name||[p.street,p.housenumber].filter(Boolean).join(' ')||p.city;const parts=[title,p.city,p.state,p.country].filter(Boolean);return {name:[...new Set(parts)].join(', '),lat:coords[1],lon:coords[0],countryCode:p.countrycode?.toUpperCase(),source:'OSM'}})};
 const towns=async()=>{const r=await fetch('https://geocoding-api.open-meteo.com/v1/search?'+new URLSearchParams({name:q,count:8,language:'sl',format:'json'}),{signal});if(!r.ok)throw Error('Open-Meteo');const data=await r.json();return (data.results||[]).map(x=>({name:[x.name,x.admin1,x.country].filter(Boolean).join(', '),lat:x.latitude,lon:x.longitude,elevation:x.elevation,countryCode:x.country_code,source:'GeoNames'}))};
 const answers=await Promise.allSettled([osm(),towns()]);if(signal?.aborted)throw new DOMException('Aborted','AbortError');const groups=[local,...answers.filter(x=>x.status==='fulfilled').map(x=>x.value)];if(!local.length&&answers.every(x=>x.status==='rejected'))throw Error('Iskanje ni dosegljivo');return mergePlaces(q,groups);
}
function attachPlaceSearch(input,clear,box,{onEdit,onPick}){
 let timer,controller,seq=0,results=[],active=-1;
 const cancel=()=>{seq++;clearTimeout(timer);controller?.abort();results=[];active=-1;box.replaceChildren();input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant')};
 const message=text=>{box.replaceChildren();const p=document.createElement('p');p.className='hint';p.textContent=text;box.append(p)};
 const select=loc=>{cancel();input.value=loc.name;onPick(loc)};
 const highlight=()=>{Array.from(box.querySelectorAll('button')).forEach((b,i)=>{b.classList.toggle('highlighted',i===active);b.setAttribute('aria-selected',String(i===active))});if(active>=0){const b=box.querySelectorAll('button')[active];input.setAttribute('aria-activedescendant',b.id);b.scrollIntoView({block:'nearest'})}else input.removeAttribute('aria-activedescendant')};
 async function search(q,token){controller=new AbortController();message('Iščem kraje…');try{
   const found=await geocode(q,controller.signal);
   if(token!==seq||!input.isConnected||input.value.trim()!==q)return;
   results=found;box.replaceChildren();active=-1;
   if(!found.length){message('Ni zadetkov. Poskusi krajše ime, bližnji kraj ali vnesi koordinate v podrobnostih lokacije.');return}
   input.setAttribute('aria-expanded','true');
   for(const [i,loc] of found.entries()){const b=document.createElement('button');b.type='button';b.id=box.id+'-option-'+i;b.setAttribute('role','option');b.setAttribute('aria-selected','false');b.textContent=loc.name+(Number.isFinite(loc.elevation)?' · '+Math.round(loc.elevation)+' m':'');b.onclick=()=>select(loc);box.append(b)}
 }catch(e){if(token===seq&&input.isConnected&&e.name!=='AbortError')message('Iskanje ni dosegljivo. Preveri internetno povezavo.')} }
 input.setAttribute('role','combobox');input.setAttribute('aria-autocomplete','list');input.setAttribute('aria-expanded','false');input.setAttribute('aria-controls',box.id);box.setAttribute('role','listbox');box.classList.add('placeSuggestions');
 input.addEventListener('input',()=>{cancel();onEdit(input.value);const q=input.value.trim();if(q.length<2)return;const token=seq;timer=setTimeout(()=>search(q,token),450)});
 clear.onclick=()=>{cancel();input.value='';onEdit('');input.focus()};
 input.addEventListener('keydown',ev=>{if(ev.key==='Escape'){cancel();return}if(ev.key==='ArrowDown'&&results.length){ev.preventDefault();active=(active+1)%results.length;highlight()}else if(ev.key==='ArrowUp'&&results.length){ev.preventDefault();active=active<=0?results.length-1:active-1;highlight()}else if(ev.key==='Enter'){ev.preventDefault();if(active>=0&&results[active])select(results[active]);else if(results.length===1)select(results[0]);else if(input.value.trim().length>=2&&!results.length){cancel();search(input.value.trim(),seq)}}});
 return cancel;
}
async function gps(){if(!navigator.geolocation)throw Error('GPS ni na voljo');return new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(p=>resolve({name:'Trenutna lokacija',lat:p.coords.latitude,lon:p.coords.longitude,elevation:Number.isFinite(p.coords.altitude)&&p.coords.altitudeAccuracy<50?p.coords.altitude:undefined}),()=>reject(Error('GPS ni dovoljen ali ni dosegljiv')),{enableHighAccuracy:false,timeout:10000,maximumAge:300000}))}
$('gps').onclick=async()=>{try{quick.location=await gps();cancelQuickSearch();$('quickPlace').value=quick.location.name;rememberQuick();refreshQuick()}catch(e){$('status').textContent=e.message+' · uporabljena zadnja lokacija'}};
$('quickPlace').value=quick.location.name;const cancelQuickSearch=attachPlaceSearch($('quickPlace'),$('clearQuick'),$('quickChoices'),{onEdit:()=>{$('place').textContent=quick.location.name+' · izberi nov kraj'},onPick:loc=>{quick.location=loc;rememberQuick();refreshQuick()}});
for(const k of ['duration','terrain','effort','sun','startMode','quickTime','manual','manualTemp','manualWind','manualRain','manualSun','tempOverride','overrideTemp'])$(k).addEventListener('change',()=>{$('quickTimeRow').hidden=$('startMode').value==='now';queueQuick()});
$('overrideTemp').addEventListener('input',()=>{$('tempOverride').checked=true;queueQuick()});
for(const [id,delta] of [['tempMinus',-1],['tempPlus',1]])$(id).onclick=()=>{$('tempOverride').checked=true;$('overrideTemp').value=Math.max(-30,Math.min(50,(+$('overrideTemp').value||0)+delta));queueQuick()};
function renderStops(){
 const ret=$('routeType').value==='return',target=ret?stops.length-2:stops.length-1;
 const labels={flat:'Ravnina',rolling:'Razgibano',mountain:'Gorsko',easy:'Lahkotna',moderate:'Zmerna',hard:'Visoka',mixed:'Sonce in senca',forest:'Gozd',open:'Odprto',night:'Noč'};
 $('tourProfile').textContent=[$('tourTerrain').value,$('tourEffort').value,$('tourSun').value].map(x=>labels[x]||x).join(' · ');
 $('stops').innerHTML=stops.map((s,i)=>{
 const returnStop=ret&&i===stops.length-1, same=returnStop&&s.same;
 const date=new Date((new Date($('tourStart').value).getTime()||Date.now())+s.offset*3600000);
 const loc=s.location;
 return '<article class="stop compactStop"><div class="between"><strong>'+(i===0?'◎ Štart':returnStop?'↩ Povratek':i===target?'⚑ Cilj':'◇ Vmesna postaja')+'</strong>'+(i>0&&i<target?'<button class="mini" data-remove="'+i+'" aria-label="Odstrani postajo">×</button>':'')+'</div>'+
 (returnStop?'<label class="check returnSame"><input type="checkbox" data-same="'+i+'" '+(same?'checked':'')+'> Nazaj na štart</label>':'')+
 '<div class="fields stopFields"><label class="wide" '+(same?'hidden':'')+'>Kraj<div class="placeInput"><input autocomplete="off" autocorrect="off" spellcheck="false" data-query="'+i+'" placeholder="'+(i===0?'Ljubljana':'Poišči kraj')+'" value="'+esc(s.query||loc?.name||'')+'"><button type="button" class="mini clearPlace" data-clear="'+i+'" aria-label="Počisti kraj">×</button>'+(i===0?'<button class="mini" data-gps="'+i+'" aria-label="GPS">◎</button>':'')+'</div><div id="choices'+i+'" class="placeSuggestions" aria-live="polite"></div></label>'+
 (i>0?'<label class="wide">Ura prihoda<input data-offset="'+i+'" type="time" value="'+localTime(date).slice(11,16)+'"></label>':'')+'</div>'+
 '<div class="selectedPlace">'+esc(same?'Ista lokacija kot štart':loc?loc.name+(Number.isFinite(loc.elevation)?' · '+Math.round(loc.elevation)+' m':''):'Izberi kraj iz rezultatov iskanja')+'</div>'+
 '<details class="stopAdvanced"><summary>Podrobnosti lokacije</summary><div class="fields"><label>Faza<select data-phase="'+i+'"><option value="auto">Samodejno</option><option value="flat">Ravnina</option><option value="up">Vzpon</option><option value="down">Spust</option></select></label><label>Višina (m)<input data-elev="'+i+'" type="number" value="'+esc(loc?.elevation??'')+'"></label><label>Širina<input data-lat="'+i+'" type="number" step="any" value="'+esc(loc?.lat??'')+'"></label><label>Dolžina<input data-lon="'+i+'" type="number" step="any" value="'+esc(loc?.lon??'')+'"></label></div></details></article>';
 }).join('');
 for(let i=0;i<stops.length;i++){const s=stops[i],q=k=>$('stops').querySelector('[data-'+k+'="'+i+'"]');q('phase').value=s.phase||'auto';
 const selected=q('query').closest('article').querySelector('.selectedPlace');const cancelSearch=attachPlaceSearch(q('query'),q('clear'),$('choices'+i),{onEdit:value=>{s.query=value;s.location=null;s.same=false;selected.textContent='Izberi kraj iz rezultatov iskanja';invalidateTour()},onPick:loc=>{s.location=loc;s.query=loc.name;s.same=false;invalidateTour();renderStops()}});
 if(q('offset'))q('offset').onchange=e=>{const base=new Date($('tourStart').value),v=e.target.value;if(!v||!Number.isFinite(base.getTime()))return;const [hh,mm]=v.split(':').map(Number);const arrival=new Date(base);arrival.setHours(hh,mm,0,0);const previous=base.getTime()+stops[i-1].offset*3600000;while(arrival.getTime()<=previous)arrival.setDate(arrival.getDate()+1);s.offset=(arrival-base)/3600000;invalidateTour()};
 q('phase').onchange=e=>{s.phase=e.target.value;invalidateTour()};
 if(q('gps'))q('gps').onclick=async()=>{try{s.location=await gps();cancelSearch();s.query=s.location.name;s.same=false;invalidateTour();renderStops()}catch(e){$('choices'+i).textContent=e.message}};
 if(q('same'))q('same').onchange=ev=>{s.same=ev.target.checked;if(s.same)s.location=clone(stops[0].location);invalidateTour();renderStops()};
 if(q('remove'))q('remove').onclick=()=>{stops.splice(i,1);invalidateTour();renderStops()};
 for(const k of ['lat','lon','elev'])q(k).onchange=()=>{const lat=q('lat').value,lon=q('lon').value,elev=q('elev').value;if(lat!==''&&lon!==''&&Math.abs(+lat)<=90&&Math.abs(+lon)<=180){s.location={name:s.query||s.location?.name||'Ročna točka',lat:+lat,lon:+lon,elevation:elev===''?undefined:+elev};s.same=false;invalidateTour()}else{s.location=null;invalidateTour()}};
 }
}
function invalidateTour(){tourToken++;lastTour=null;$('tourResult').innerHTML='';$('tourMessage').textContent='Spremembe · pridobi novo napoved.'}
$('routeType').onchange=()=>{if($('routeType').value==='one'&&stops.length>2)stops.pop();else if($('routeType').value==='return'&&!stops.at(-1).same)stops.push({location:clone(stops[0].location),query:'',offset:stops.at(-1).offset+2,phase:'auto',same:true});invalidateTour();renderStops()};
$('addStop').onclick=()=>{if(stops.length>=8){$('tourMessage').textContent='Največ 8 postaj.';return}const i=$('routeType').value==='return'?stops.length-2:stops.length-1;stops.splice(i,0,{location:null,query:'',offset:(stops[i-1].offset+stops[i].offset)/2,phase:'flat',same:false});invalidateTour();renderStops()};
for(const k of ['tourTerrain','tourEffort','tourSun'])$(k).onchange=()=>{invalidateTour();renderStops()};$('tourStart').onchange=()=>{invalidateTour();renderStops()};
function tourSpec(){return {type:$('routeType').value,terrain:$('tourTerrain').value,effort:$('tourEffort').value,sun:$('tourSun').value,stops:clone(stops)}}
async function plan(force=false){
 const token=++tourToken;lastTour=null;$('tourResult').innerHTML='';$('tourMessage').textContent='Pridobivam vremenske podatke…';
 try{
 const start=new Date($('tourStart').value).getTime()/1000;if(!Number.isFinite(start))throw Error('Izberi datum in uro štarta');
 const spec=tourSpec(),points=spec.stops.map(s=>({...s,location:s.same?spec.stops[0].location:s.location}));
 if(points.some(s=>!s.location||!Number.isFinite(s.location.lat)||!Number.isFinite(s.location.lon)||!Number.isFinite(s.offset)||s.offset<0||s.offset>48))throw Error('Izberi vse lokacije in veljavne čase');
 if(points.some((s,i)=>i>0&&s.offset<=points[i-1].offset))throw Error('Časi postaj morajo biti naraščajoči');
 const duration=points.at(-1).offset;
 const forecasts=await Promise.all(points.map(s=>forecast(s.location,start+s.offset*3600,start+s.offset*3600,force===true)));
 if(token!==tourToken)return;
 const samples=points.map((s,i)=>{const prev=points[i-1],elev=s.location.elevation??forecasts[i].data.elevation,prevElev=prev?(prev.location.elevation??forecasts[i-1].data.elevation):elev;const diff=elev-prevElev;const phase=s.phase==='auto'||!s.phase?(i===0?'flat':spec.terrain==='flat'?'flat':diff>120?'up':diff< -120?'down':'flat'):s.phase;return atWeather(forecasts[i],start+s.offset*3600,s.location,phase)});
 // Endpoints only: do not present invented intermediate weather. Add a conservative descent scenario at the high stop for mountain routes.
 if(spec.terrain!=='flat')for(let i=1;i<points.length;i++){if(samples[i].phase==='down'||samples[i-1].phase==='up')samples.push({...samples[i-1],phase:'down',scenario:true})}
 samples.sort((a,b)=>a.time-b.time);
 if(samples.some(s=>!Number.isFinite(s.temp)))throw Error('Manjka temperatura na eni od postaj');
 lastTour={samples,opt:{terrain:spec.terrain,effort:spec.effort,sun:spec.sun,duration,route:true,stale:forecasts.some(o=>o.stale)},label:points.map(s=>s.location.name).join(' → '),manual:false};
 $('tourMessage').textContent='Napoved na izbranih postajah · vmesni odseki niso izmerjeni.';
 renderTour();return lastTour.opt.stale?'stale':'fresh';
 }catch(e){if(token===tourToken)$('tourMessage').textContent=e.message}
}
function renderTour(){if(!lastTour)return;renderRecommendation('tourResult',lastTour);const samples=lastTour.samples.filter(s=>!s.scenario);const table='<article><h3>Vreme na postajah</h3><table><thead><tr><th>Ura / kraj</th><th>°C</th><th>Veter</th><th>Dež</th></tr></thead><tbody>'+samples.map(s=>'<tr><td>'+timeLabel(s.time)+' · '+esc(s.place)+'<br><small>'+Math.round(s.elevation??0)+' m</small></td><td>'+tempLabel(s.temp)+'</td><td>'+Math.round(s.wind??0)+' km/h</td><td>'+(s.precip==null?'—':Math.round(s.precip)+' %')+'</td></tr>').join('')+'</tbody></table><p class="hint">Na gorski turi je dodan konservativen scenarij spusta pri temperaturi višje postaje. Ni dejanska napoved vmesne trase.</p></article>';$('tourResult').insertAdjacentHTML('afterbegin',table);}
$('plan').onclick=plan;
$('saveFavorite').onclick=()=>{const name=$('favoriteName').value.trim();const spec=tourSpec();if(!name||spec.stops.some(s=>!s.same&&!s.location)||spec.stops.some((s,i)=>i>0&&s.offset<=spec.stops[i-1].offset)){ $('tourMessage').textContent='Vnesi ime, veljavne lokacije in naraščajoče čase.';return}favorites.push({id:Date.now(),name,spec});store('favorites',favorites);$('favoriteName').value='';renderFavorites()};
function loadFavorite(f){$('routeType').value=f.spec.type;for(const k of ['Terrain','Effort','Sun'])$('tour'+k).value=f.spec[k.toLowerCase()];stops=clone(f.spec.stops);$('tourStart').value=localTime();showTab('tour');renderStops();plan()}
function renderFavorites(){for(const id of ['favoritesQuick','favoritesTour']){const el=$(id);el.innerHTML='';if(!favorites.length)continue;if(id==='favoritesQuick'){const p=document.createElement('p');p.className='hint';p.textContent='Priljubljene ture';el.append(p)}const bar=document.createElement('div');bar.className='pillbar';for(const f of favorites){const b=document.createElement('button');b.textContent=f.name;b.onclick=()=>loadFavorite(f);bar.append(b);if(id==='favoritesTour'){const del=document.createElement('button');del.textContent='×';del.setAttribute('aria-label','Izbriši '+f.name);del.onclick=()=>{if(confirm('Izbrišem priljubljeno turo?')){favorites=favorites.filter(x=>x.id!==f.id);store('favorites',favorites);renderFavorites()}};bar.append(del)}}el.append(bar)}}
function renderGear(){renderSync();if(!shared)return;const c=config();$('gearList').innerHTML=Object.entries(categories).map(([category,label])=>{const group=c.items.filter(x=>x.category===category);return group.length?'<article><h3>'+esc(label)+'</h3>'+group.map(x=>itemRow(x,[x.size?'Vel. '+x.size:'',x.min!=null&&x.max!=null?x.min+'–'+x.max+' °C':'',x.disabled?'Ni v uporabi':'',overrides[x.id]?'Lokalno urejeno':''].filter(Boolean).join(' · '),'<button data-edit="'+esc(x.id)+'">Uredi</button>')).join('')+'</article>':''}).join('');
 $('gearList').querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>editGear(b.dataset.edit));
 $('temperatureTable').innerHTML='<table><thead><tr><th>°C</th><th>Trup / noge / stopala / dlani</th></tr></thead><tbody>'+[-5,-3,0,3,6,9,12,15,18,22,26,30].map(t=>{const out=recommend(c,[{temp:t,time:0,wind:0,solar:0,rain:0,precip:0}],{terrain:'flat',effort:'moderate',sun:'mixed',duration:2});return '<tr><td>'+t+'</td><td>'+out.result.map(x=>esc(c.items.find(y=>y.id===x.id).name)).join(' · ')+(out.warnings.length?' <span class="accent">⚠</span>':'')+'</td></tr>'}).join('')+'</tbody></table><p class="hint">Suho, ravnina, zmeren napor, brez sonca. Okvirne meje; pod ničlo in v gorah preveri opozorila.</p>';
 $('preferences').innerHTML=Object.entries({trunk:'Trup',legs:'Noge',feet:'Stopala',hands:'Dlani'}).map(([k,label])=>'<label>'+label+' · '+(c.preferences[k]||0)+'<input type="range" min="-4" max="4" step=".5" value="'+(c.preferences[k]||0)+'" data-pref="'+k+'"></label>').join('');
 $('preferences').querySelectorAll('[data-pref]').forEach(el=>el.onchange=()=>{prefs[el.dataset.pref]=+el.value;store('prefs',prefs);renderGear();refreshQuick();if(lastTour)renderTour()});
}
function editGear(id){if(!shared){alert('Garderoba še ni naložena.');return}editId=id;const x=config().items.find(x=>x.id===id)||{category:'base',warmth:2};for(const [k,v] of Object.entries({Name:x.name,Size:x.size,Category:x.category,Min:x.min,Max:x.max,Warmth:x.warmth,Label:x.label,Note:x.note}))$('g'+k).value=v??'';$('gPreferred').checked=!!x.preferred;$('gDisabled').checked=!!x.disabled;$('gearDialog').showModal()}
$('addGear').onclick=()=>editGear(null);$('cancelGear').onclick=()=>$('gearDialog').close();
$('gearForm').onsubmit=e=>{e.preventDefault();const min=$('gMin').value===''?null:+$('gMin').value,max=$('gMax').value===''?null:+$('gMax').value;if(min!==null&&max!==null&&min>max){alert('Spodnja meja mora biti manjša od zgornje.');return}const id=editId||'local-'+Date.now();overrides[id]={...config().items.find(x=>x.id===id),id,name:$('gName').value.trim(),size:$('gSize').value,category:$('gCategory').value,min,max,warmth:+$('gWarmth').value,label:$('gLabel').value,note:$('gNote').value,preferred:$('gPreferred').checked,disabled:$('gDisabled').checked};const remote=shared.items.find(x=>x.id===id);if(remote&&gearFields.every(k=>fieldEqual(k,remote[k],overrides[id][k])))delete overrides[id];syncInfo.conflicts=(syncInfo.conflicts||[]).filter(x=>x.id!==id||x.type!=='gear'||!remote||!fieldEqual(x.field,overrides[id]?.[x.field]??remote[x.field],remote[x.field])).map(x=>x.id===id&&x.type==='gear'?{...x,local:overrides[id]?.[x.field]??null}:x);saveSync();store('overrides',overrides);$('gearDialog').close();renderGear();refreshQuick();if(lastTour)renderTour()};
$('clearOverrides').onclick=()=>{if(confirm('Odstranim vse lokalne spremembe garderobe? GitHub podatki ostanejo.')){overrides={};syncInfo.conflicts=(syncInfo.conflicts||[]).filter(x=>x.type==='pref');saveSync();store('overrides',overrides);renderGear();refreshQuick();if(lastTour)renderTour()}};
const parts=['Trup','Noge','Stopala','Dlani'],partKeys=['trunk','legs','feet','hands'];let scores=[null,null,null,null],phaseScores={};
function ratings(){const options=[[-1,'❄'],[0,'✓'],[1,'♨']];$('ratings').innerHTML=parts.map((p,i)=>'<div class="rating"><span>'+p+'</span>'+options.map(([v,s])=>'<button aria-label="'+p+' '+['zeblo','idealno','prevroče'][v+1]+'" data-part="'+i+'" data-value="'+v+'" class="'+(scores[i]===v?'selected':'')+'">'+s+'</button>').join('')+'</div>').join('');$('ratings').querySelectorAll('button').forEach(b=>b.onclick=()=>{scores[+b.dataset.part]=+b.dataset.value;ratings()});$('phaseRatings').innerHTML=parts.map((p,i)=>['Vzpon','Spust'].map((ph,j)=>'<div class="rating"><span>'+p+' · '+ph+'</span>'+options.map(([v,s])=>'<button data-phasekey="'+i+'-'+j+'" data-value="'+v+'" class="'+(phaseScores[i+'-'+j]===v?'selected':'')+'">'+s+'</button>').join('')+'</div>').join('')).join('');$('phaseRatings').querySelectorAll('button').forEach(b=>b.onclick=()=>{phaseScores[b.dataset.phasekey]=+b.dataset.value;ratings()})}
$('allIdeal').onclick=()=>{scores=[0,0,0,0];ratings()};
function renderLog(){const x=context||lastQuick;$('logContext').textContent=x?x.label+' · '+tempLabel(x.recommendation?.cold)+' do '+tempLabel(x.recommendation?.warm):'Najprej izberi vožnjo oziroma pridobi priporočilo.';ratings();$('logList').innerHTML=logs.slice().reverse().map(l=>'<article><div class="between"><strong>'+esc(new Date(l.date).toLocaleDateString('sl-SI'))+'</strong><button class="mini" data-delete="'+l.id+'">×</button></div><p>'+esc(l.context?.label||'Vožnja')+'</p><p class="hint">'+l.scores.map((v,i)=>parts[i]+': '+(v===null?'—':['zeblo','idealno','prevroče'][v+1])).join(' · ')+'</p><p>'+esc(l.note)+'</p></article>').join('');$('logList').querySelectorAll('[data-delete]').forEach(b=>b.onclick=()=>{if(confirm('Izbrišem zapis?')){logs=logs.filter(l=>String(l.id)!==b.dataset.delete);store('logs',logs);renderLog()}})}
$('saveLog').onclick=()=>{const x=context||lastQuick;if(!x||!x.recommendation){alert('Najprej pridobi priporočilo.');return}if(scores.every(v=>v===null)&&!Object.keys(phaseScores).length&&!$('logNote').value.trim()){alert('Dodaj vsaj eno oceno.');return}const item={id:Date.now(),date:new Date().toISOString(),context:clone(x),scores:[...scores],phaseScores:{...phaseScores},note:$('logNote').value};logs.push(item);store('logs',logs);
 // A conservative personal adjustment only after three matching general ratings in similar conditions; never suppress manufacturer warnings.
 for(let i=0;i<4;i++){const v=scores[i];if(v===null||v===0)continue;const recent=logs.filter(l=>l.scores[i]===v&&Math.abs((l.context?.recommendation?.cold??99)-x.recommendation.cold)<=3&&l.context?.opt?.terrain===x.opt.terrain&&l.context?.opt?.effort===x.opt.effort);if(recent.length>=3&&recent.length%3===0){const k=partKeys[i];prefs[k]=Math.max(-4,Math.min(4,(prefs[k]??shared.preferences[k]??0)-v*.5))}}
 store('prefs',prefs);scores=[null,null,null,null];phaseScores={};$('logNote').value='';context=null;renderLog();renderGear();refreshQuick();if(lastTour)renderTour();$('status').textContent='Izkušnja shranjena lokalno.'};
$('export').onclick=()=>{const blob=new Blob([JSON.stringify({schema:1,overrides,prefs,logs,favorites,quick,syncInfo,sharedVersion:shared?.version},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='ridekit-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)};
$('import').onclick=()=>$('importFile').click();
$('importFile').onchange=async e=>{try{const file=e.target.files[0];if(!file)return;const x=JSON.parse(await file.text());if(x.schema!==1||!Array.isArray(x.logs)||!Array.isArray(x.favorites)||!x.overrides||!x.prefs||typeof x.overrides!=='object'||Object.values(x.overrides).some(y=>!y||typeof y.id!=='string'||typeof y.name!=='string'||!categories[y.category])||x.logs.some(l=>!Array.isArray(l.scores)||l.scores.length!==4)||x.favorites.some(f=>!f.spec||!Array.isArray(f.spec.stops)))throw Error('Neveljavna varnostna kopija');if(!confirm('Uvoz bo nadomestil lokalne podatke. Nadaljujem?'))return;overrides=x.overrides;prefs=x.prefs;logs=x.logs;favorites=x.favorites;syncInfo={checked:null,changes:['Uvožena lokalna varnostna kopija'],conflicts:[]};saveSync();for(const [k,v] of Object.entries({overrides,prefs,logs,favorites}))store(k,v);if(x.quick?.location&&Number.isFinite(x.quick.location.lat)&&Number.isFinite(x.quick.location.lon)){quick=x.quick;store('quick',quick);for(const k of ['duration','terrain','effort','sun'])$(k).value=quick[k]}renderGear();renderFavorites();renderLog();refreshQuick()}catch(e){alert(e.message)}finally{e.target.value=''}};
function showTab(next){tab=next;for(const id of ['quick','tour','gear','log'])$(id).hidden=id!==next;document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',b.dataset.tab===next));if(next==='log')renderLog();if(next==='gear')renderGear();if(next==='tour')renderStops();window.scrollTo(0,0)}
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>showTab(b.dataset.tab));
$('sync').onclick=()=>sync(true);renderStops();renderLog();sync();if(navigator.permissions?.query){navigator.permissions.query({name:'geolocation'}).then(p=>{if(p.state==='granted'&&[LJ.name,'Trenutna lokacija'].includes(quick.location.name))gps().then(loc=>{quick.location=loc;rememberQuick();refreshQuick()}).catch(()=>{})}).catch(()=>{})}
let resumed=Date.now();document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-resumed>60000){resumed=Date.now();sync()}});window.addEventListener('online',sync);
if('serviceWorker' in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('./sw.js').catch(()=>{$('status').textContent+=' · offline namestitev ni uspela'});

const fontSize=$('fontSize');const savedFont=read('fontSize','large');fontSize.value=['normal','large','xlarge'].includes(savedFont)?savedFont:'large';
function applyFont(){document.documentElement.dataset.fontSize=fontSize.value;store('fontSize',fontSize.value)}
fontSize.addEventListener('change',applyFont);applyFont();

function chatReport(c,records,localPrefs){
 const lines=['RideKit – povzetek za ChatGPT','Različica garderobe: '+(c?.version||'neznana'),'Število voženj: '+records.length,'','OPREMA'];
 for(const x of c?.items||[])lines.push('- '+x.name+' ('+(x.label||x.category)+')'+(x.size?' · '+x.size:'')+(x.disabled?' · ni v uporabi':'')+(x.min!=null||x.max!=null?' · '+(x.min??'—')+' do '+(x.max??'—')+' °C':'')+(x.note?' · '+x.note:''));
 lines.push('','OSEBNA KALIBRACIJA (pozitivno = potreba po več toplote)');
 for(const k of Object.keys(prefLabels))lines.push(prefLabels[k]+': '+(localPrefs[k]??c?.preferences?.[k]??0));
 lines.push('','DNEVNIK');
 const ratings=v=>v===-1?'zeblo':v===0?'idealno':v===1?'prevroče':'—';
 for(const l of records){
   const x=l.context||{},o=x.opt||{},r=x.recommendation||{},s=x.samples||[];
   const winds=s.map(t=>t.wind).filter(Number.isFinite),gusts=s.map(t=>t.gust).filter(Number.isFinite);
   const name=id=>c?.items.find(i=>i.id===id)?.name||id;
   lines.push('',new Date(l.date).toLocaleDateString('sl-SI')+' · '+(o.duration??'—')+' h · '+(o.terrain||'—')+' · '+(o.effort||'—')+' · '+(o.sun||'—'),
     'Temperatura: '+(r.cold??'—')+' do '+(r.warm??'—')+' °C; veter: '+(winds.length?Math.round(Math.max(...winds)):'—')+' km/h; sunki: '+(gusts.length?Math.round(Math.max(...gusts)):'—')+' km/h; padavine: '+(r.wet?'možne':'ne / neznano')+(x.manual?' · ročni vnos':'')+(o.stale?' · shranjena napoved':''),
     'Priporočena oprema: '+(r.result||[]).map(t=>name(t.id)).join(', '),'Rezerva: '+(r.pack||[]).map(t=>name(t.id)).join(', '),
     'Ocena: '+Object.values(prefLabels).map((p,i)=>p+': '+ratings(l.scores?.[i])).join(' · '));
   for(const [k,v] of Object.entries(l.phaseScores||{})){const [i,j]=k.split('-').map(Number);lines.push((Object.values(prefLabels)[i]||'Predel')+' '+(j===0?'vzpon':'spust')+': '+ratings(v))}
   if(l.note)lines.push('Opombe: '+l.note);
 }
 lines.push('','Opomba: navedena oprema je priporočena, ne nujno dejansko oblečena. Ne sklepaj o potrjeni primernosti samo iz algoritma.');
 return lines.join('\n');
}
$('chatExport').onclick=()=>{const el=$('chatPreview');el.value=chatReport(config(),logs,prefs);el.hidden=false;$('chatActions').hidden=false;el.scrollIntoView({block:'nearest'})};
$('copyChat').onclick=async()=>{const el=$('chatPreview');try{await navigator.clipboard.writeText(el.value);$('status').textContent='Povzetek kopiran.'}catch{el.focus();el.select();alert('Označeno besedilo kopiraj ročno.')}};
$('downloadChat').onclick=()=>{const blob=new Blob([$('chatPreview').value],{type:'text/plain;charset=utf-8'}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='ridekit-za-chatgpt.txt';link.click();setTimeout(()=>URL.revokeObjectURL(url),2000)};
