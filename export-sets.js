/* What this dashboard can export: only what the person who signed in already sees. The window and the files are made by export.js */
/* D = the fleet, K = the costs file or null (no access to amounts: then no amount and no costs are offered), t = today */
function exportSets(D,K,t){
  const POL=['חובה','מקיף',"צד ג'"];
  const car=Object.fromEntries(D.cars.map(c=>[c.id,c])),nm=v=>{const c=car[v];return c?c.nick||c.model:'לא משויך'},cat=v=>car[v]?.cat||'',on=v=>car[v]?car[v].off?'ירד מהכביש':'פעיל':'',cost=K?Object.fromEntries(K.rows.map(r=>[r.i,r.sum])):null;
  const own=k=>k==='lic'?D.owners.lic:k==='reg'?D.owners.test:k==='svc'?D.owners.svc:D.owners.ins,state=x=>x.hush?'לא לחדש':x.lvl===3?x.now?x.name:'עבר':x.lvl===2?x.now?x.name:'ב-30 הימים הקרובים':x.lvl===1?'חסר תאריך':'תקין',what=x=>x.k==='svc'?'טיפול':x.name;
  const by=(a,k)=>[...a].sort((x,y)=>String(y[k]||'').localeCompare(String(x[k]||'')));
  const S={cars:{name:'רכבים',cols:[['מספר רכב','t'],['רכב','t'],['דגם','t'],['קבוצה','t'],['נהג','t'],['מצב','t'],['שנה','t'],['ק"מ','i'],['תוקף רישיון','d'],...POL.map(n=>['ביטוח '+n,'d']),['טיפול אחרון','d'],['טסט אחרון','d'],['צבע','t'],['דלק','t'],['צמיגים','t'],['הערה','t']],when:null,dims:[3,4,5],sum:[],hide:[2,14,15,16,17],
      rows:D.cars.map(c=>[c.id,nm(c.id),c.model,c.cat,c.driver,on(c.id),String(c.year||''),c.km,c.lic,...POL.map(n=>c.ins?.[n]),c.svc?.last,[c.test||'',c.gov?.test||''].sort().at(-1),c.color,c.fuel,c.tyre,c.note])},
    dates:{name:'תאריכים לחידוש ולטיפול',cols:[['תאריך','d'],['מספר רכב','t'],['רכב','t'],['קבוצה','t'],['נהג','t'],['מה','t'],['מצב','t'],['ימים שנשארו','i'],['באחריות','t']],when:0,dims:[2,3,5,6,8],sum:[],
      rows:D.cars.flatMap(c=>items(c,t).map(x=>[x.date,c.id,nm(c.id),c.cat,c.driver,what(x),state(x),x.days,own(x.k)])).sort((a,b)=>(a[0]||'9').localeCompare(b[0]||'9'))},
    services:{name:'היסטוריית שירות',cols:[['תאריך','d'],['מספר רכב','t'],['רכב','t'],['קבוצה','t'],['סוג','t'],['מוסך או ספק','t'],['ק"מ','i'],['מה נעשה','t'],...(K?[['סכום','n']]:[])],when:0,dims:[2,3,4,5],sum:K?[8]:[],
      rows:by(D.services||[],'date').map(s=>[s.date,s.v,nm(s.v),cat(s.v),s.type,s.by,s.km||null,s.what,...(K?[cost[s.i]??null]:[])])},
    contracts:{name:'ביטוחים, רישיונות וחוזים',cols:[['תוקף עד','d'],['תחילת תוקף','d'],['מספר רכב','t'],['רכב','t'],['קבוצה','t'],['סוג','t'],['חברה','t'],['מספר פוליסה','t'],['מצב','t'],...(K?[['סכום','n']]:[])],when:0,dims:[3,4,5,6,8],sum:K?[9]:[],hide:[7],
      rows:by(D.contracts,'to').map(k=>[k.to,k.from,k.v,nm(k.v),cat(k.v),k.type,k.by,k.ref,k.off?'סגור':k.to&&k.to<t?'עבר':'בתוקף',...(K?[cost[k.i]??null]:[])])}};
  if(K){const day=r=>r.paid||r.date;
    S.costs={name:'עלויות ותשלומים',cols:[['תאריך','d'],['מספר רכב','t'],['רכב','t'],['קבוצה','t'],['סוג','t'],['עבור','t'],['סכום','n'],['ליטרים','n'],['אמצעי תשלום','t'],['הנהלת חשבונות','t']],when:0,dims:[2,3,4,8,9],sum:[6,7],
      rows:[...K.rows].sort((a,b)=>day(b).localeCompare(day(a))).map(r=>[day(r),r.v,nm(r.v),cat(r.v),r.kind,r.what,r.sum,r.lit??null,r.pay,r.book?'נסגר':'עוד לא נסגר'])};
    S.events={name:'דוחות ואירועים',cols:[['תאריך','d'],['מספר רכב','t'],['רכב','t'],['סוג','t'],['נהג','t'],['מה קרה','t'],['סכום','n'],['לתשלום עד','d'],['מצב','t'],['שולם בתאריך','d'],['לחייב את','t'],['גורם','t'],['מספר דוח','t']],when:0,dims:[2,3,4,8],sum:[6],hide:[12],
      rows:by(K.events||[],'date').map(e=>[e.date,e.v,nm(e.v),e.kind,e.driver,e.what,e.sum,e.due,e.state,e.paid,[e.chTo,e.chName].filter(Boolean).join(': '),e.by,e.ref])}}
  return S}
if(typeof module!=='undefined')module.exports=exportSets;
