/* RideKit pure rule engine. Heuristic, not a physiological model. */
function recommend(config, samples, opt={}) {
 const num=(v,d=0)=>v!==null&&v!==""&&Number.isFinite(+v)?+v:d;
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const items=config.items.filter(x=>!x.disabled), by=id=>items.find(x=>x.id===id);
 const r=config.rules,p={...config.preferences,...opt.preferences};
 if(!samples.length||samples.some(s=>!Number.isFinite(s.temp)))return null;
 const terrain=opt.terrain||"rolling", sun=opt.sun||"mixed", effort=opt.effort||"moderate";
 const duration=num(opt.duration,2);
 const phases=samples.flatMap(s=>{
   const kinds=s.phase?[s.phase]:terrain==="flat"?["flat"]:["flat","up","down"];
   return kinds.map(phase=>{
     const speed=phase==="down"?terrain==="mountain"?45:35:phase==="up"?12:26;
     const wind=num(s.wind),gust=num(s.gust,wind);
     // No heading: conservative headwind proxy, not a medical wind-chill calculation.
     const air=Math.hypot(speed,wind*.8);
     const solar=clamp(num(s.solar)/350,0,1.7)*(sun==="night"||s.daylight===false?0:sun==="forest"?.12:sun==="open"?1:.5);
     const rain=num(s.rain)>.1||num(s.precip)>60;
     const wet=rain?1.5:0;
     const effortHeat=effort==="hard"?3:effort==="easy"?-2:0;
     const flow=clamp((air-26)/11,-1.5,3)+clamp((gust-25)/25,0,1.5);
     const long=clamp((duration-2)*.4,0,1.5);
     return {...s,phase,air,solar,wet,heat:s.temp+(phase==="up"?3:phase==="down"?-4:0)+(phase==="down"?0:effortHeat)+solar-flow-wet,
       extremity:s.temp-Math.max(0,flow)-wet-long-(phase==="down"?1.5:0),
       leg:s.temp+(phase==="up"?2:phase==="down"?-2:0)+effortHeat*.5+solar*.4-flow*.6-wet};
   });
 });
 const cold=Math.min(...samples.map(s=>s.temp)), warm=Math.max(...samples.map(s=>s.temp));
 const active=phases.filter(s=>s.phase!=="down"), act=active.length?active:phases;
 const start=act.find(s=>s.time===samples[0].time)||act[0];
 const activeCold=Math.min(...act.map(s=>s.heat)), activeWarm=Math.max(...act.map(s=>s.heat));
 const descent=Math.min(...phases.map(s=>s.heat)), ext=Math.min(...phases.map(s=>s.extremity));
 const effective=Math.min(start.heat,activeCold+1)-num(p.trunk);
 const pack=[], warnings=[], result=[];
 const add=(id,reason)=>{if(by(id)&&!result.some(x=>x.id===id))result.push({id,reason});};
 const addPack=(id,reason)=>{if(by(id)&&!pack.some(x=>x.id===id)&&!result.some(x=>x.id===id))pack.push({id,reason});};
 const choices=(category,target,ideal,need=true)=>{
   const pool=items.filter(x=>x.category===category);
   if(!need)return;
   const candidate=pool.filter(x=>x.preferred&&x.min!=null&&x.max!=null&&target>=x.min&&target<=x.max).sort((a,b)=>Math.abs(a.warmth-num(by(ideal)?.warmth,2))-Math.abs(b.warmth-num(by(ideal)?.warmth,2)))[0]
    ||pool.find(x=>x.id===ideal)
    ||pool.sort((a,b)=>Math.abs(num(a.warmth)-num(by(ideal)?.warmth,2))-Math.abs(num(b.warmth)-num(by(ideal)?.warmth,2)))[0];
   if(candidate)add(candidate.id,"Izbira za temperaturo, napor in izpostavljenost.");
   else warnings.push("Manjka potrjena oprema: "+category+".");
   return candidate;
 };
 const combo=r.top.find(x=>effective<x.below)||r.top[r.top.length-1];
 for(const id of combo.ids){
   if(by(id))add(id,"Aktivni del ture; sloji od kože navzven.");
   else {const original=config.items.find(x=>x.id===id);if(original){const replacement=items.find(x=>x.category===original.category&&x.warmth===original.warmth);if(replacement)add(replacement.id,"Nadomestilo za manjkajoč kos.");else warnings.push("Manjka sloj: "+original.label+".");}}
 }
 // Explicit local/new preferred tops may replace like-for-like categories only.
 for(const entry of [...result]){
   const original=by(entry.id);
   const better=items.find(x=>x.id!==entry.id&&x.category===original.category&&x.preferred&&x.min!=null&&x.max!=null&&effective>=x.min&&effective<=x.max&&Math.abs(x.warmth-original.warmth)<=1);
   if(better&&!result.some(x=>x.id===better.id))entry.id=better.id;
 }
 const legTarget=Math.min(...phases.map(s=>s.leg))-num(p.legs);
 const feetTarget=ext-num(p.feet), handsTarget=ext-num(p.hands);
 choices("legs",legTarget,legTarget<r.legs?"winterlegs":"shorts");
 choices("shoes",feetTarget,feetTarget<r.shoes||samples.some(s=>s.rain>.1)?"heater":"boa");
 if(feetTarget<r.socks)choices("socks",feetTarget,feetTarget<r.deep?"deep":"winter");else warnings.push("Poletne nogavice niso potrjene v garderobi.");
 // Prefer the warmer glove in the 7–8 °C overlap if exposure is high.
 const ownedGloves=items.filter(x=>x.category==="gloves");
 const idealGlove=handsTarget<=r.gloves?"gloves":handsTarget<=12?"karimor":"runninggloves";
 if(handsTarget<=num(r.lightGloves,16)){
   const inRange=ownedGloves.filter(x=>x.min!=null&&x.max!=null&&handsTarget>=x.min&&handsTarget<=x.max&&x.preferred);
   const g=inRange.sort((a,b)=>Math.abs(a.warmth-num(by(idealGlove)?.warmth,1))-Math.abs(b.warmth-num(by(idealGlove)?.warmth,1)))[0]||ownedGloves.find(x=>x.id===idealGlove)||ownedGloves.slice().sort((a,b)=>num(b.warmth)-num(a.warmth))[0];
   if(g){add(g.id,"Izbira za najhladnejšo izpostavljeno fazo; meje so okvirne.");
     if(g.id==="runninggloves")warnings.push("Tekaške rokavice: zaščita pred vetrom in osebna temperaturna meja še nista potrjeni.");
     if(g.id==="gloves"&&warm>12&&by("karimor"))addPack("karimor","Lažja alternativa za toplejši del ture.");
     else if(g.id==="karimor"&&warm>15&&by("runninggloves"))addPack("runninggloves","Lažja alternativa za toplejši del ture.");
   }else warnings.push("Manjka ustrezna zaščita dlani.");
 }
 const headTarget=Math.min(cold,ext);
 if(headTarget<=num(r.head,10)){
   const cap=by("cap500")||items.find(x=>x.category==="head");
   if(cap)add(cap.id,"Dodatna toplota pod čelado; po potrebi odstrani na toplem vzponu.");
   else warnings.push("Zaščita glave še ni potrjena v garderobi.");
 }
 if(headTarget<=num(r.neck,8)){
   const neck=by("buff")||items.find(x=>x.category==="neck");
   if(neck)add(neck.id,"Flis za vrat; tanjšo tkanino po potrebi dvigni na hladnem spustu.");
   else warnings.push("Zaščita vratu še ni potrjena v garderobi.");
 }
 if(cold<0&&(by("cap500")||by("buff")))warnings.push("Kapa in ovratnik: primernost za temperature pod ničlo in dolg spust še ni potrjena.");
 const wet=samples.some(s=>num(s.rain)>.1||num(s.precip)>60);
 if(wet)addPack("rain","Padavine: uporabi po potrebi; lahko zmanjša zračnost.");
 if(terrain!=="flat"&&(descent<9||descent<effective-3))addPack("rain","Za hladne spuste; zapri jakno pred spustom.");
 if(terrain!=="flat"&&descent< -3&&!result.some(x=>x.id==="edr"))addPack("edr","Rezervni izolacijski sloj, če je dovolj prostora.");
 if(activeWarm-effective>5||activeWarm>9&&result.some(x=>x.id==="solid"))warnings.push("Velik razpon toplote: na vzponu odpri zadrgo zgodaj; rezervni sloj obleci šele pred spustom.");
 for(const entry of result){
   const item=by(entry.id); const relevant=item.category==="gloves"?Math.min(cold,handsTarget):item.category==="jacket"?cold:item.category==="shoes"||item.category==="socks"?cold:item.category==="legs"?cold:effective;
   if(item.min!=null&&relevant<item.min)warnings.push(item.name+": pod spodnjo "+(item.rangeSource==="user"?"navedeno":"deklarirano")+" mejo "+item.min+" °C (napoved / dodatna izpostavljenost). Ustreznost ni zagotovljena.");
   if(item.max!=null&&item.category==="jacket"&&warm>item.max)warnings.push(item.name+": del ture nad deklarirano zgornjo mejo "+item.max+" °C.");
 }
 if(cold<0)warnings.push("Pod ničlo: krajša testna vožnja, previdno na ledu; preveri prste, stopala in zaščito glave/vratu.");
 if(ext<0)warnings.push("Stopala in dlani: najtoplejša oprema ni nujno dovolj; preveri občutek in po potrebi skrajšaj turo.");
 if(warm-cold>=7)warnings.push("Velika temperaturna razlika: načrtuj snemljiv rezervni sloj.");
 if(samples.some(s=>num(s.gust)>45))warnings.push("Močni sunki vetra: preveri razmere in varnost ture.");
 if(opt.terrain==="mountain"&&!opt.route)warnings.push("Quick start ne pozna nadmorske višine gorskega cilja. Za zanesljivejšo napoved uporabi Turo.");
 if(samples.some(s=>s.wind==null||s.solar==null||s.rain==null))warnings.push("Nekateri vremenski podatki manjkajo; ocena je manj zanesljiva.");

 if(opt.route)warnings.push("Napoved samo na izbranih postajah; vmesne sence, višine in izpostavljenost so ocenjene.");
 if(opt.stale)warnings.push("Shranjena ali zastarela vremenska napoved; preveri sveže razmere.");
 return {result,pack,warnings:[...new Set(warnings)],cold,warm,effective,activeWarm,descent,ext,phases,wet};
}
