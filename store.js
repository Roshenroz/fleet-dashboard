/* Dates, and storage. A save reads the newest file, checks that nobody changed the same field, and writes only if the file is
   still that version (If-Match); otherwise it tries again. The same construction as planning-dashboard. */
const same=(a,b)=>JSON.stringify(a??null)===JSON.stringify(b??null);
const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
/* 31.8 + 6 months = the last day of February */
function addMonths(s,m){const d=new Date(s+'T12:00'),n=d.getDate();d.setDate(1);d.setMonth(d.getMonth()+m);d.setDate(Math.min(n,new Date(d.getFullYear(),d.getMonth()+1,0).getDate()));return iso(d)}
const daysTo=(s,today)=>Math.round((new Date(s+'T12:00')-new Date(today+'T12:00'))/864e5);
const WARN=30, INS=['חובה','מקיף',"צד ג'"];
/* The next service by odometer: svc.km (at the last service) + svc.step (km between services, STEP when empty). Computed, never stored. */
const STEP=10000, KMWARN=1000, nextKm=c=>c.svc?.km&&c.svc.every!==0?c.svc.km+(c.svc.step||STEP):null;
/* The tyre's year: 2023, or the 4 digits of its DOT code (week + year: 2319 = week 23 of 2019) */
function dotYear(s,today){const n=String(s??'').trim(),y=+today.slice(0,4);if(!n)return null;
  if(/^\d{4}$/.test(n)){if(+n>=2000&&+n<=y)return +n;const w=+n.slice(0,2),d=2000+ +n.slice(2);if(w>=1&&w<=53&&d<=y)return d}
  throw new Error('שנת הצמיגים: שנה כמו 2023, או 4 הספרות של קוד DOT')}
/* a test was recorded here after the day the registry says the licence passed: orange, it waits for the registry */
const testedAfter=c=>[c.test||'',c.gov?.test||''].sort().at(-1)>c.gov.lic;
/* Everything that is watched on one vehicle. lvl: 3 passed or needed now, 2 within 30 days, 1 no date, 0 fine */
function items(c,today){
  if(c.off)return [];
  const out=[],add=(k,name,date,missing)=>{const h=(c.hush||[]).includes(k);
    if(!date){if(missing)out.push({k,name,date:'',days:null,lvl:h?0:1,hush:h});return}
    const days=daysTo(date,today);out.push({k,name,date,days,lvl:h?0:days<0?3:days<=WARN?2:0,hush:h})};
  add('lic','רישיון',c.lic,true);
  // shown as the test (testOf): the Ministry of Transport's registry says the licence has passed, whatever was typed here (a fee paid without a test)
  if(c.gov?.lic&&c.gov.lic<today&&c.gov.lic<(c.lic||'9')&&!(c.hush||[]).includes('lic'))out.push({k:'reg',name:'טסט',date:c.gov.lic,days:daysTo(c.gov.lic,today),lvl:testedAfter(c)?2:3,hush:false});
  add('חובה','ביטוח חובה',c.ins?.['חובה'],true);
  for(const n of INS.slice(1))add(n,'ביטוח '+n,c.ins?.[n],false);
  const s=c.svc||{};
  if(s.state==='בטיפול')out.push({k:'svc',name:'בטיפול במוסך',date:'',days:null,lvl:2,now:true});
  else if(s.state==='צריך טיפול')out.push({k:'svc',name:'צריך טיפול',date:'',days:null,lvl:3,now:true});
  else if(s.every){add('svc','טיפול',s.last?addMonths(s.last,s.every):'',true);
    // whichever comes first, date or odometer
    const n=nextKm(c),l=n&&c.km?n-c.km:null,lvl=l==null||l>KMWARN?0:l<=0?3:2,x=out.at(-1);
    if(lvl>x.lvl||(lvl&&x.lvl===1))out[out.length-1]={k:'svc',name:l<=0?`עבר ב-${(-l).toLocaleString('en')} ק"מ`:`עוד ${l.toLocaleString('en')} ק"מ`,date:'',days:null,lvl,now:true}}
  // a service that was booked (svc.plan): it calms a passed date until that day, and asks again when the day went by
  if(s.plan&&s.state!=='בטיפול'){const x=out.at(-1)?.k==='svc'?out.pop():null,d=daysTo(s.plan,today),t=s.plan.split('-').reverse().join('/');
    out.push({k:'svc',name:d<0?`המועד עבר: ${t}`:`נקבע ל-${t}`,date:'',days:null,lvl:d<0?3:x?.lvl>1||d<=WARN?2:0,now:true})}
  return out;
}
/* The yearly test, apart from the licence (the fee). state: needed / unconfirmed (done here, the registry still says passed) / soon / done / none.
   The colours agree with items(): red with its 'reg' item (orange when unconfirmed) or a licence that passed */
function testOf(c,today){
  if(c.off)return null;if((c.hush||[]).includes('lic'))return {state:'hush',lvl:0,last:'',next:''};
  const last=[c.test||'',c.gov?.test||''].sort().at(-1),reg=items(c,today).some(x=>x.k==='reg'),next=reg?c.gov.lic:c.gov?.lic||c.lic||'';
  if(reg)return testedAfter(c)?{state:'unconfirmed',lvl:2,last,next}:{state:'needed',lvl:3,last,next};
  const d=next?daysTo(next,today):null;
  if(d!=null&&d<=WARN&&last<addMonths(next,-6))return {state:d<0?'needed':'soon',lvl:d<0?3:2,last,next};
  return {state:last?'done':'none',lvl:last?0:1,last,next};
}
const level=(c,t)=>Math.max(0,...items(c,t).map(x=>x.lvl));
class Conflict extends Error{constructor(fields){super('מישהו אחר שינה את אותו פרט בזמן שערכת. הנתונים רועננו, כדאי לבדוק ולשמור שוב.');this.fields=fields}}
/* {id, base, patch} on a vehicle; id=null adds one */
function changeCar(doc,ch,who,at){
  doc=structuredClone(doc);
  if(ch.id==null){if(!ch.patch.id)throw new Error('חסר מספר רישוי');if(doc.cars.some(c=>c.id===ch.patch.id))throw new Error('מספר הרישוי הזה כבר קיים');
    doc.cars.push(ch.patch);doc.log.push({at,who,id:ch.patch.id,field:'new',old:null,new:ch.patch.model});return doc}
  const c=doc.cars.find(x=>x.id===ch.id);if(!c)throw new Error('הרכב לא נמצא בקובץ');
  const keys=Object.keys(ch.patch).filter(k=>!same(ch.patch[k],ch.base[k]));
  const bad=keys.filter(k=>!same(c[k],ch.base[k])&&!same(c[k],ch.patch[k]));if(bad.length)throw new Conflict(bad);
  for(const k of keys)if(!same(c[k],ch.patch[k])){doc.log.push({at,who,id:c.id,field:k,old:c[k]??null,new:ch.patch[k]});c[k]=ch.patch[k]}
  if(ch.contract){doc.contracts=doc.contracts||[];if(!doc.contracts.some(x=>x.i===ch.contract.i)){doc.contracts.push(ch.contract);doc.log.push({at,who,id:c.id,field:'contract',old:null,new:ch.contract})}}
  return doc;
}
/* The licence or insurance date of a vehicle after its rows changed: {lic} / {ins} / null. It moves only if a changed row had set it, or ends later */
const TEST='טסט לרכב';      // a row of a test: `from` is the day it was done, no `to`
function datesAfter(c,rows,was,now){
  const at=t=>t==='רישיון רכב'?c.lic||'':c.ins?.[t.slice(6)]||'',known=t=>t==='רישיון רכב'||/^ביטוח /.test(t)&&INS.includes(t.slice(6));let out=null;
  for(const t of new Set([was?.type,now?.type].filter(t=>t&&known(t)))){
    const last=rows.filter(k=>k.v===c.id&&k.type===t&&!k.off).map(k=>k.to).filter(Boolean).sort().at(-1)||'',cur=at(t);
    const nxt=was&&was.type===t&&!was.off&&was.to&&was.to===cur?last:last>cur&&now?.type===t&&!now.off&&now.to===last?last:cur;
    if(nxt!==cur){out=out||{};if(t==='רישיון רכב')out.lic=nxt;else out.ins={...(out.ins||c.ins),[t.slice(6)]:nxt}}}
  if(was?.type===TEST||now?.type===TEST){const cur=c.test||'',last=rows.filter(k=>k.v===c.id&&k.type===TEST&&!k.off).map(k=>k.from).filter(Boolean).sort().at(-1)||'';
    if(was?.type===TEST&&!was.off&&was.from===cur&&last!==cur||now?.type===TEST&&!now.off&&now.from===last&&last>cur)out={...(out||{}),test:last}}
  return out;
}
/* {add: row}, {set: row} (replaces the row with that id, or adds it) or {del: row id}. The row id makes a repeated save harmless. */
function changeCost(doc,ch,who,at){
  doc=structuredClone(doc);
  if(ch.add){if(!doc.rows.some(r=>r.i===ch.add.i)){doc.rows.push(ch.add);doc.log.push({at,who,id:ch.add.v,field:'cost',old:null,new:ch.add})}}
  else if(ch.set){const r=doc.rows.find(x=>x.i===ch.set.i);if(ch.base&&!same(r,ch.set)&&!same(r,ch.base))throw new Conflict(['cost']);if(!same(r,ch.set)){doc.rows=r?doc.rows.map(x=>x===r?ch.set:x):[...doc.rows,ch.set];doc.log.push({at,who,id:ch.set.v,field:'cost',old:r||null,new:ch.set})}}
  else{const r=doc.rows.find(x=>x.i===ch.del);if(r){doc.rows=doc.rows.filter(x=>x!==r);doc.log.push({at,who,id:r.v,field:'cost',old:r,new:null})}}
  return doc;
}
/* Fines, accidents and other events: `events` in the costs file. {set: event, base} adds or replaces, {del: id, base} deletes; `cost` is a change for changeCost, in the same save */
function changeEvent(doc,ch,who,at){
  doc=structuredClone(doc);doc.events=doc.events||[];const n=ch.set||null,r=doc.events.find(x=>x.i===(n?n.i:ch.del))||null;
  if(!same(r,n)){if(!same(r,ch.base||null))throw new Conflict(['event']);doc.events=n?r?doc.events.map(x=>x===r?n:x):[...doc.events,n]:doc.events.filter(x=>x!==r);doc.log.push({at,who,id:(n||r).v,field:'event',old:r,new:n})}
  return ch.cost?changeCost(doc,ch.cost,who,at):doc;
}
/* what still has to be done about an event: [{lvl, text}], lvl as in items() */
const ESTATES={'דוח':['לתשלום','שולם','הוסב לנהג','בערעור','בוטל'],'תאונה':['בטיפול','אצל הביטוח','נסגר'],'אירוע אחר':['פתוח','נסגר']}, EDONE=['שולם','הוסב לנהג','בוטל','נסגר'];
function todoOf(e,today){
  const o=[],d=e.due?e.due.split('-').reverse().join('/'):'';
  if(!e.state)o.push({k:'state',lvl:1,text:'צריך לעדכן מצב'});
  else if(e.kind==='דוח'&&e.state==='לתשלום')o.push({k:'pay',lvl:!e.due?1:e.due<today?3:e.due<=addDays(today,7)?2:1,text:!e.due?'לתשלום, חסר מועד אחרון':e.due<today?`מועד התשלום עבר ב-${d}`:`לתשלום עד ${d}`});
  else if(!EDONE.includes(e.state))o.push({k:'open',lvl:1,text:e.state});
  if(e.kind==='דוח'&&!['הוסב לנהג','בוטל'].includes(e.state)&&e.state){if(!e.chTo)o.push({k:'ch',lvl:1,text:'לא הוחלט אם לחייב'});else if(e.chTo!=='לא לחייב'&&!e.chDone)o.push({k:'ch',lvl:2,text:e.chTo==='העובד'?'לחייב את העובד':'לחייב דרך '+e.chTo})}
  return o;
}
const addDays=(s,n)=>{const d=new Date(s+'T12:00');d.setDate(d.getDate()+n);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
/* Photos: one row each, in the fleet file. {i, v: vehicle, date, kind, km, src: picture in SharePoint (or data: in the draft)} */
const brief=p=>({kind:p.kind,date:p.date,...(p.km?{km:p.km}:{})});
function changePhoto(doc,ch,who,at){
  doc=structuredClone(doc);doc.photos=doc.photos||[];
  if(ch.add){const p=ch.add,c=doc.cars.find(x=>x.id===p.v);if(!c)throw new Error('הרכב לא נמצא בקובץ');if(doc.photos.some(x=>x.i===p.i))return doc;
    if(p.km&&c.km&&p.km<c.km&&p.date>=(c.kmAt||''))throw new Error(`הקילומטראז' נמוך מהאחרון שנרשם (${c.km.toLocaleString('en')})`);
    doc.photos.push(p);doc.log.push({at,who,id:p.v,field:'photo',old:null,new:brief(p)});
    if(p.km&&p.date>=(c.kmAt||'')&&p.km!==c.km){doc.log.push({at,who,id:p.v,field:'km',old:c.km??null,new:p.km});c.km=p.km}if(p.km&&p.date>=(c.kmAt||''))c.kmAt=p.date}
  else if(ch.set){const p=doc.photos.find(x=>x.i===ch.set.i),n=ch.set;if(!p)throw new Error('התמונה לא נמצאה בקובץ');if(same(p,n))return doc;if(!same(p,ch.base))throw new Conflict(['photo']);
    // the odometer follows when this picture had set it, or when it is now the latest reading
    const c=doc.cars.find(x=>x.id===p.v),mine=!!p.km&&p.km===c?.km&&p.date===c?.kmAt;
    if(c&&n.km&&!mine&&c.km&&n.km<c.km&&n.date>=(c.kmAt||''))throw new Error(`הקילומטראז' נמוך מהאחרון שנרשם (${c.km.toLocaleString('en')})`);
    doc.photos=doc.photos.map(x=>x===p?n:x);doc.log.push({at,who,id:p.v,field:'photo',old:brief(p),new:brief(n)});
    if(c&&n.km&&(mine||n.date>=(c.kmAt||''))){if(n.km!==c.km){doc.log.push({at,who,id:p.v,field:'km',old:c.km??null,new:n.km});c.km=n.km}c.kmAt=n.date}}
  else{const p=doc.photos.find(x=>x.i===ch.del);if(p){doc.photos=doc.photos.filter(x=>x!==p);doc.log.push({at,who,id:p.v,field:'photo',old:brief(p),new:null})}}
  return doc;
}
/* Contracts and their documents. {add: contract} | {id, docs: [{n: name, src: file in SharePoint}]} | {id, del: src}
   | {id, base, patch, car} edits a row | {id, base, drop: true, car} deletes it. `car` is a change for changeCar, in the same save. A file is never deleted */
const KN={type:'סוג',from:'מתאריך',to:'עד תאריך',by:'חברה',ref:'מספר',off:'בוטל'};
/* the service history is a list of the same kind (list: 'services'): {i, v, date, type, by, km, what, docs}. An added row may carry `car` too */
const SN={type:'סוג',date:'תאריך',by:'מוסך או ספק',km:'קילומטראז\'',what:'מה נעשה',parts:'פירוט'};
function changeContract(doc,ch,who,at){
  doc=structuredClone(doc);const L=ch.list==='services'?'services':'contracts',N=L==='services'?SN:KN,F=L==='services'?'service':'contract';doc[L]=doc[L]||[];
  if(ch.add){const k=ch.add;if(!doc.cars.some(c=>c.id===k.v))throw new Error('הרכב לא נמצא בקובץ');if(!doc[L].some(x=>x.i===k.i)){if(ch.car)doc=changeCar(doc,ch.car,who,at);doc[L].push(k);doc.log.push({at,who,id:k.v,field:F,old:null,new:k})}return doc}
  const k=doc[L].find(x=>x.i===ch.id);if(!k&&ch.drop)return doc;if(!k)throw new Error('השורה לא נמצאה בקובץ');
  if(ch.base){
    const keys=ch.drop?[...Object.keys(N),'docs']:Object.keys(ch.patch).filter(f=>!same(ch.patch[f],ch.base[f])),bad=keys.filter(f=>!same(k[f]??null,ch.base[f]??null)&&!(ch.patch&&same(k[f],ch.patch[f])));if(bad.length)throw new Conflict(bad);
    if(ch.car)doc=changeCar(doc,ch.car,who,at);const n=doc[L].find(x=>x.i===ch.id);
    if(ch.drop){doc[L]=doc[L].filter(x=>x!==n);doc.log.push({at,who,id:k.v,field:F,old:n,new:null});return doc}
    const t=n.type,say=(f,v)=>`${t}, ${N[f]}: ${v===true?'כן':v===false?'לא':Array.isArray(v)?v.map(p=>p.t).join(', ')||'ריק':v||'ריק'}`;
    for(const f of keys)if(!same(n[f],ch.patch[f])){doc.log.push({at,who,id:k.v,field:F,old:say(f,n[f]),new:say(f,ch.patch[f])});n[f]=ch.patch[f]}
    if(!ch.docs?.length)return doc}
  const g=doc[L].find(x=>x.i===ch.id);g.docs=g.docs||[];      // the row again: a change of the vehicle made a new copy of the file
  for(const d of ch.docs||[])if(!g.docs.some(x=>x.src===d.src)){g.docs.push(d);doc.log.push({at,who,id:g.v,field:'doc',old:null,new:`${d.n} (${g.type})`})}
  const d=g.docs.find(x=>x.src===ch.del);if(d){g.docs=g.docs.filter(x=>x!==d);doc.log.push({at,who,id:k.v,field:'doc',old:`${d.n} (${k.type})`,new:null})}
  return doc;
}
const docDir=t=>/בעלות|הורדה מהכביש/.test(t)?'רכישה ומכירה':/ביטוח|פנסים|דרכים שירותי/.test(t)?'ביטוח':/רישיון|טסט|משרד התחבורה/.test(t)?'רישיון':'אחר';
/* the kinds of a service row: its own, and what its text mentions (a service that also changed tyres is found under both) */
const STYPES=['טיפול','החלפת צמיגים','תיקון פנצ\'ר','תיקון','בלמים','מצבר','חשמל ופנסים','שמשות','פחחות וצבע','הכנה לטסט','גרירה','תיעוד אחר'];
const SAYS=[['החלפת צמיגים',/צמיג/],['תיקון פנצ\'ר',/פנצ/],['בלמים',/בלם|בלמים|בלמי/],['מצבר',/מצבר/],['חשמל ופנסים',/חשמל|פנס/],['שמשות',/שמש/],['פחחות וצבע',/פחחות/],['הכנה לטסט',/טסט/],['גרירה',/גריר/]];
const tagsOf=s=>[...new Set([s.type,...SAYS.filter(([,re])=>re.test(s.what||'')).map(([k])=>k)])];
/* The vehicle's last service after its rows changed: svc, or null when it stays. It moves only if the changed row had set it, or a service is newer */
function svcAfter(c,rows,was,now){
  const s=c.svc||{},cur=s.last||'',T='טיפול',set=was?.type===T&&was.date===cur,l=rows.filter(r=>r.v===c.id&&r.type===T).sort((a,b)=>b.date.localeCompare(a.date))[0];
  if(!set&&!(now?.type===T&&now.date>=cur))return null;
  const n={...s,last:l?.date||'',note:l?.what||''};if(l?.km)n.km=l.km;else if(!(l&&l.date===cur&&!(was?.i===l.i&&was.km)))delete n.km;
  if(now?.type===T&&now.date>cur){n.state='';delete n.plan}
  return same(n,s)?null:n;
}
const cleanName=s=>s.replace(/[\\/:*?"<>|#%\u0000-\u001f\u200e\u200f\u202a-\u202e]/g,' ').replace(/\s+/g,' ').replace(/^[ .]+|[ .]+$/g,'').slice(-120)||'מסמך';
/* When the next picture is due: tyres every 3 months, the instrument panel at the end of every month (a picture from the 25th on,
   or in the first 5 days of the next month, counts for that month). lvl as in items() */
// a manufacturer item whose first time has come by age or odometer. Only for the timing belt: it is changed once in years and is not in the records
const beltDue=(c,i,today)=>{const r=(c.road||'').split('-'),from=r[0]?`${r[0]}-${(r[1]||'1').padStart(2,'0')}-01`:c.year?`${c.year}-12-31`:'';
  return i.k==='timing_belt'&&!!((i.km&&c.km>=i.km)||(i.months&&from&&addMonths(from,i.months)<=today))};
/* Every dated odometer reading of a vehicle: photos of the panel, services, and changes of the number itself. One a day; a lower one than before is left out */
function readings(c,doc){
  const o={},add=(d,km)=>{if(d&&km>0)o[d]=Math.max(o[d]||0,km)};
  for(const p of doc.photos||[])if(p.v===c.id)add(p.date,p.km);
  for(const s of doc.services||[])if(s.v===c.id)add(s.date,s.km);
  for(const l of doc.log||[])if(l.id===c.id&&l.field==='km'&&!(doc.log||[]).some(x=>x.at===l.at&&x.id===l.id&&x.field==='photo'))add(l.at.slice(0,10),+l.new);
  if(c.kmAt)add(c.kmAt,c.km);
  const out=[];for(const d of Object.keys(o).sort())if(!out.length||o[d]>=out.at(-1).km)out.push({date:d,km:o[d]});return out;
}
/* km per litre between the first and the last reading of the past year, 25 days apart or more. Fuel is known by month, so a part of a month takes its share of the days.
   months: [{k: '2026-11', s: money, l: litres}]. null when the readings go past the invoices or the answer is not possible for a vehicle */
function kmUse(reads,months,today){
  const end=months.length?addDays(addMonths(months.at(-1).k+'-01',1),-1):'',r=reads.filter(x=>x.date>=addMonths(today,-13)&&x.date<=end),a=r[0],b=r.at(-1);if(!a||daysTo(b.date,a.date)<25)return null;
  let l=0,s=0;for(const m of months){const f=m.k+'-01',n=addMonths(f,1),days=daysTo(n,f),q=Math.max(0,daysTo(n<b.date?n:b.date,f>a.date?f:a.date));l+=m.l*q/days;s+=m.s*q/days}
  const km=b.km-a.km,x=l?km/l:0;return x>=1&&x<=40?{km,kmL:x,perKm:s/km,from:a.date,to:b.date}:null;
}
const KIND={tyre:'צמיגים',dash:'לוח מחוונים',car:'הרכב',other:'אחר'};
function monthOf(date){return +date.slice(8)<=5?addMonths(date.slice(0,8)+'01',-1).slice(0,7):date.slice(0,7)}
function shots(c,photos,today){
  if(c.off)return [];
  const last=k=>photos.filter(p=>p.v===c.id&&p.kind===k).map(p=>p.date).sort().at(-1)||'',out=[],t=last('tyre'),tn=t&&addMonths(t,3);
  out.push({k:'tyre',last:t,due:tn,lvl:!t?1:tn<today?3:0});
  if(c.svc?.every!==0){const l=last('dash'),need=addMonths(today.slice(0,8)+'01',+today.slice(8)>5?-1:-2).slice(0,7);out.push({k:'dash',last:l,due:'',lvl:!l?1:monthOf(l)<need?3:0})}
  return out;
}
async function save(store,fn,ch,who){
  for(let n=0;n<4;n++){const {doc,tag}=await store.read(),next=fn(doc,ch,who,new Date().toISOString());
    if(same(doc,next))return doc;if(await store.write(next,tag))return next}
  throw new Error('השמירה לא הצליחה, כדאי לנסות שוב');
}
function graphStore(C,itemId,list,token){
  const url=`https://graph.microsoft.com/v1.0/drives/${C.driveId}/items/${itemId}`;
  const call=async(u,o={})=>{const r=await fetch(u,{...o,cache:'no-store',headers:{Authorization:'Bearer '+await token(),...o.headers}});
    if(!r.ok&&![409,412,423].includes(r.status)){const e=new Error([403,404].includes(r.status)?'אין לך הרשאה לקובץ הנתונים בשרפוינט':'שגיאה מול שרפוינט ('+r.status+')');e.status=r.status;throw e}return r};
  return {async tag(){return (await (await call(url+'?$select=eTag')).json()).eTag},
    async read(){const tag=await this.tag(),doc=await (await call(url+'/content')).json();
      if(doc.schema!==1||!Array.isArray(doc[list])||!Array.isArray(doc.log))throw new Error('קובץ הנתונים לא תקין');return {doc,tag}},
    async write(doc,tag){return (await call(url+'/content',{method:'PUT',headers:{'If-Match':tag,'Content-Type':'application/json'},body:JSON.stringify(doc,null,1)})).ok}};
}
/* Pictures live in a SharePoint folder of their own; the row keeps the item id */
function graphPhotos(C,token){
  const base=`https://graph.microsoft.com/v1.0/drives/${C.driveId}/items/`,cache={};
  return {async put(blob,name){const r=await fetch(`${base}${C.photosId}:/${encodeURIComponent(name)}:/content?@microsoft.graph.conflictBehavior=rename`,{method:'PUT',headers:{Authorization:'Bearer '+await token(),'Content-Type':'image/jpeg'},body:blob});
      if(!r.ok)throw new Error('העלאת התמונה לא הצליחה ('+r.status+')');return (await r.json()).id},
    async url(id){return cache[id]??=(async()=>{const r=await fetch(base+encodeURIComponent(id)+'/content',{headers:{Authorization:'Bearer '+await token()}});if(!r.ok){delete cache[id];throw new Error('התמונה לא נטענה')}return URL.createObjectURL(await r.blob())})()}};
}
/* Documents: <the documents folder>/<plate>/<kind>/<name>; the folders are made by the upload itself */
function graphDocs(C,token){
  const base=`https://graph.microsoft.com/v1.0/drives/${C.driveId}/items/`,H=async()=>({Authorization:'Bearer '+await token()});
  return {ready:!!C.docsId,async put(file,dir){const r=await fetch(`${base}${C.docsId}:/${[...dir,cleanName(file.name)].map(encodeURIComponent).join('/')}:/content?@microsoft.graph.conflictBehavior=rename`,{method:'PUT',headers:{...await H(),'Content-Type':'application/octet-stream'},body:file});
      if(!r.ok)throw new Error(r.status===403?'אין לך הרשאה להוסיף מסמכים':'העלאת המסמך לא הצליחה ('+r.status+')');return (await r.json()).id},
    async get(id){const r=await fetch(base+encodeURIComponent(id)+'/content',{headers:await H()});if(!r.ok)throw new Error(r.status===403?'אין לך הרשאה למסמך הזה':r.status===404?'המסמך לא נמצא בשרפוינט':'המסמך לא נפתח ('+r.status+')');return r.blob()}};
}
const demoDocs=()=>{const m={};return {ready:true,put:async f=>{const i='d'+Object.keys(m).length;m[i]=f;return i},get:async i=>{if(!m[i])throw new Error('זו טיוטה. המסמך ייפתח אחרי ההעתקה מאודו');return m[i]}}};
const demoPhotos=()=>({put:b=>new Promise((ok,no)=>{const f=new FileReader();f.onload=()=>ok(f.result);f.onerror=no;f.readAsDataURL(b)}),url:async s=>s});
/* The draft: changes stay in this page only. */
function demoStore(doc){let v=1;return {async tag(){return v},async read(){return {doc:structuredClone(doc),tag:v}},async write(d,t){if(t!==v)return false;doc=structuredClone(d);v++;return true}}}
if(typeof module!=='undefined')module.exports={readings,kmUse,changeEvent,todoOf,svcAfter,tagsOf,testOf,nextKm,dotYear,graphStore,graphPhotos,beltDue,addMonths,items,level,changeCar,changeCost,changePhoto,changeContract,datesAfter,docDir,cleanName,graphDocs,shots,monthOf,save,demoStore,Conflict};
