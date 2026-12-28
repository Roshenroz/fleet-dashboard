const $=id=>document.getElementById(id), app=$('app'), C=window.CFG||{}, demo=!!window.DEMO;
let D=null, K=null, fs=null, cs=null, ph=null, dc=null, TF=null, TC=null, ME='', busy=false, year=null;      // K = the costs file; null = no access to amounts
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'), today=()=>iso(new Date());
const dmy=s=>s?s.split('-').reverse().map(Number).join('.'):'', nis=n=>Math.round(n).toLocaleString('he-IL')+' ₪', sum=a=>a.reduce((t,r)=>t+r.sum,0);
const KINDS=['טיפול','תיקון','ביטוח','רישיון','דלק','כביש 6','דוחות וקנסות','רכישה והעברת בעלות','אחר'], BUY='רכישה והעברת בעלות';
const st={by:'cat',f:'',cat:null,q:'',off:false}, its=c=>items(c,today());
const who=x=>x.k==='lic'?D.owners.lic:x.k==='reg'?D.owners.test:x.k==='svc'?D.owners.svc:D.owners.ins;
const left=x=>x.now?x.name:x.lvl===1?'חסר תאריך':x.hush?'לא לחדש':x.days<0?(x.days===-1?'עבר אתמול':`עבר לפני ${-x.days} ימים`):x.days===0?'היום':x.days===1?'מחר':x.days<=60?`עוד ${x.days} ימים`:'תקין';
const F={late:['פג תוקף',c=>its(c).some(x=>x.lvl===3&&x.k!=='svc'),1],soon:['מסתיים תוך 30 יום',c=>its(c).some(x=>x.lvl===2&&x.k!=='svc'),1],svc:['לטיפול במוסך',c=>its(c).some(x=>x.k==='svc'&&x.lvl>1),1],miss:['חסרים תאריכים',c=>its(c).some(x=>x.lvl===1),0],'':['רכבים פעילים',()=>true,0]};
const worst=l=>l.length?l.reduce((a,b)=>b.lvl>a.lvl||(b.lvl===a.lvl&&(b.date||'9')<(a.date||'9'))?b:a):null;
/* the order of the list: licence and insurance before service */
const rank=c=>Math.max(0,...its(c).map(x=>x.lvl<2?x.lvl:x.k==='svc'?x.lvl:x.lvl+2));
/* ---------- dials: 240 degrees, low on the left. Colour repeats what the text says ---------- */
const COL=['var(--ok)','var(--mut)','var(--warn)','var(--bad)'], pt=(a,r)=>{const x=(a-90)*Math.PI/180;return (60+r*Math.cos(x)).toFixed(1)+' '+(60+r*Math.sin(x)).toFixed(1)};
const arc=(f,t,r,c,w)=>t-f<.5?'':`<path d="M${pt(f,r)}A${r} ${r} 0 ${t-f>180?1:0} 1 ${pt(t,r)}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="butt"/>`;
function dial(p,col,big,small,red){                                 // p: 0..1 or null (no needle); red: size of the red zone at the low end
  const a=-120+240*Math.min(1,Math.max(0,p??0));
  return `<svg viewBox="0 0 120 108" aria-hidden="true">${arc(-120,120,50,'var(--track)',7)}${red?arc(-120,-120+240*red,56,'var(--bad)',2.5):''}${p==null?'':arc(-120,a,50,col,7)}${[...Array(9)].map((_,i)=>`<path d="M${pt(-120+30*i,44)}L${pt(-120+30*i,i%4?41:38)}" stroke="var(--mut)" stroke-width="${i%4?1:2}"/>`).join('')}
  ${p==null?'':`<path d="M${pt(a,40)}L${pt(a,24)}" stroke="${col}" stroke-width="3.5" stroke-linecap="round"/>`}<text x="60" y="${small?68:72}" font-size="${String(big).length>3?20:27}">${big}</text>${small?`<text class="u" x="60" y="84" font-size="12">${small}</text>`:''}</svg>`}
/* one watched item as a gauge: how much time is left */
function gauge(n,x,c,note=''){
  if(!x)return `<div class="g">${dial(null,'','–','')}${n}<b>לא במעקב</b></div>`;
  const full=x.k==='svc'?(c.svc.every||6)*30.4:365, has=x.days!=null&&!x.hush;
  const d=has?dial(x.days/full,COL[x.lvl],Math.abs(x.days),x.days<0?'איחור':'ימים',30/full):x.now?dial(0,COL[x.lvl],'!',''):dial(null,'',x.hush?'–':'?','');
  return `<div class="g">${d}${n}<b class="t${x.lvl}">${x.now||x.hush||!x.date?esc(left(x)):`<bdi>${dmy(x.date)}</bdi>`}</b>${note}</div>`}
const TRAIL='<svg viewBox="0 0 32 24" aria-hidden="true"><path d="M2 5h21v10H2zM23 14h7" fill="none" stroke="#262E40" stroke-width="2.5"/><circle cx="12" cy="18" r="3.5" fill="#262E40"/></svg>';
const logo=(c,xl='')=>{const b=c.brand||'',u=D.logos?.[b];return `<div class="logo ${xl}">${/^data:image\/(png|jpeg|webp);base64,[\w+/=]+$/.test(u||'')?`<img src="${u}" alt="${esc(b)}">`:c.cat==='נגררים'?TRAIL:esc((b||c.model).slice(0,1))}</div>`};
/* a small bookmark in the vehicle's colour, taken from the first colour word */
const PAINT={'לבן':'#FFFFFF','שחור':'#23262D','אדום':'#C8202F','כחול':'#1F5FBF','תכלת':'#7DB9E8','כסף':'#B4BCC6','כסוף':'#B4BCC6','אפור':'#7C838D','בז\'':'#DCC9A3','ירוק':'#2F8F4E','צהוב':'#F2C230','כתום':'#E9782B','חום':'#7A5236','זהב':'#C9A24B','בורדו':'#7B1E32','סגול':'#6D4AA0'};
const paint=c=>Object.keys(PAINT).map(k=>[(c.color||'').indexOf(k),k]).filter(x=>x[0]>=0).sort((a,b)=>a[0]-b[0])[0]?.[1]||'';
const mark=c=>{const k=paint(c);return `<svg class="mk" viewBox="0 0 16 30" role="img" aria-label="${k?'צבע '+esc(c.color):'צבע לא רשום'}"><path d="M1 0V28L8 22L15 28V0" fill="${PAINT[k]||'none'}" stroke="#5C6B89" stroke-width="1.2" stroke-linejoin="round" ${k?'':'stroke-dasharray="3 2"'}/></svg>`};
const name=c=>c.nick||c.model, what=c=>[c.nick?c.model:'',c.color].filter(Boolean).map(esc).join(', ');
const ins1=l=>worst(l.filter(x=>x.k!=='lic'&&x.k!=='reg'&&x.k!=='svc')), get=(l,k)=>l.find(x=>x.k===k);
const testTx=t=>({hush:'לא לחדש',needed:'נדרש טסט',unconfirmed:'לא עודכן במשרד',soon:`נדרש עד <bdi>${dmy(t.next)}</bdi>`,done:`בוצע <bdi>${dmy(t.last)}</bdi>`,none:'לא רשום'})[t.state];
/* the test in the vehicle's card: the dial is the time left until the licence that needs it */
function testGauge(c){const t=testOf(c,today()),d=t.next&&t.lvl<2&&t.state!=='hush'?daysTo(t.next,today()):null;
  return `<div class="g">${t.lvl===3?dial(0,COL[3],'!',''):d!=null&&d>=0?dial(d/365,COL[t.state==='none'?1:t.lvl],d,'ימים',30/365):dial(null,'',t.state==='soon'?'!':'–','')}טסט<b class="t${t.lvl} ${t.state}">${testTx(t)}</b>${t.last&&t.state!=='done'?`<div>אחרון: <bdi>${dmy(t.last)}</bdi></div>`:''}${t.state==='done'&&t.next?`<div>הבא עד <bdi>${dmy(t.next)}</bdi></div>`:''}<div>באחריות ${esc(D.owners.test)}</div></div>`}
/* a small box: name, plate, driver and three dates. The dials are in the vehicle's card */
const mini=(n,x)=>`<div>${n}<b class="t${x?x.lvl:0}">${!x?'לא במעקב':x.now||x.hush||!x.date?esc(left(x)):`<bdi>${dmy(x.date)}</bdi>`}</b></div>`;
/* running costs of this year, without buying the vehicle */
const yCost=c=>K?sum(K.rows.filter(r=>r.v===c.id&&r.kind!==BUY&&r.date.startsWith(today().slice(0,4)))):0;
function tile(c){const l=its(c),m=level(c,today());return `<button class="car r${m}" data-id="${esc(c.id)}" title="${esc([c.model,c.color].filter(Boolean).join(', '))}">${mark(c)}<div class="ch">${logo(c)}<div class="nm">${esc(name(c))}</div></div>
  <div class="pr"><span class="pl">${esc(c.id)}</span><span class="sub">${esc(c.driver||'')}</span></div>${c.off?'<div class="sub">ירד מהכביש</div>':`<div class="ds">${mini('רישיון',get(l,'lic'))}<div>טסט<b class="t${testOf(c,today()).lvl} ${testOf(c,today()).state}">${testTx(testOf(c,today()))}</b></div>${mini('ביטוח',ins1(l))}${mini('טיפול',get(l,'svc'))}</div>`}${st.by==='cost'&&K?`<div class="sub">עלות השנה: <b class="n">${nis(yCost(c))}</b></div>`:''}</button>`}
function home(){
  const act=D.cars.filter(c=>!c.off), q=st.q.trim(), dig=q.replace(/\D/g,''), pool=st.off?D.cars.filter(c=>c.off):act.filter(F[st.f][1]);
  const hit=pool.filter(c=>!q||[c.nick,c.model,c.color,c.driver,c.id].join(' ').toLowerCase().includes(q.toLowerCase())||(dig&&c.id.replace(/\D/g,'').includes(dig)))
    .sort((a,b)=>rank(b)-rank(a)||(worst(its(a))?.date||'9').localeCompare(worst(its(b))?.date||'9'));
  const cats=[...D.cats,''].filter(k=>D.cars.some(c=>c.cat===k&&(st.off||!c.off))), rows=hit.filter(c=>st.cat==null||c.cat===st.cat), ok=act.filter(c=>level(c,today())===0).length, N=k=>act.filter(F[k][1]).length;
  const gk=c=>st.by==='color'?paint(c):st.by==='cost'?'מהיקר לזול':st.by==='nick'?(c.nick?'עם כינוי':'עוד בלי כינוי'):c.cat, groups=st.by==='cat'?cats:st.by==='nick'?['עם כינוי','עוד בלי כינוי']:[...new Set(rows.map(gk))].sort((a,b)=>!a-!b||rows.filter(c=>gk(c)===a).length-rows.filter(c=>gk(c)===b).length);
  if(st.by==='cost')rows.sort((a,b)=>yCost(b)-yCost(a));
  if(st.by==='nick')rows.sort((a,b)=>name(a).localeCompare(name(b),'he'));
  const small=(k,col)=>{const n=N(k);return `<button class="dial" data-f="${k}" aria-pressed="${!st.off&&st.f===k}">${dial(act.length?n/act.length:0,n?col:'var(--ok)',n,'רכבים')}${F[k][0]}</button>`};
  app.innerHTML=`<div class="clu">${small('late','var(--bad)')}${small('soon','var(--warn)')}<button class="dial big" data-f="" aria-pressed="${!st.off&&!st.f}">${dial(act.length?ok/act.length:0,'var(--ok)',ok,`מתוך ${act.length}`)}רכבים תקינים</button>${small('svc','var(--warn)')}${small('miss','var(--blue)')}</div>
  <div class="flt"><input id="q" type="search" placeholder="כינוי, צבע, נהג או מספר" aria-label="חיפוש" value="${esc(st.q)}"><div class="chips"><button data-c="*" aria-pressed="${st.cat==null}">כל הקטגוריות</button>${cats.map(k=>`<button data-c="${esc(k)}" aria-pressed="${st.cat===k}">${esc(k)||'ללא קטגוריה'} (${hit.filter(c=>c.cat===k).length})</button>`).join('')}</div>
  <label class="by">סידור <select id="by">${Object.entries({cat:'לפי קטגוריה',color:'לפי צבע',nick:'לפי כינוי',...(K?{cost:'לפי עלות השנה'}:{})}).map(([k,t])=>`<option value="${k}" ${st.by===k?'selected':''}>${t}</option>`).join('')}</select></label>
  <button class="lnk" id="off">${st.off?'חזרה לרכבים הפעילים':`ירדו מהכביש (${D.cars.length-act.length})`}</button><button class="btn" id="add">רכב חדש</button></div>
  <div class="${new Set(rows.map(gk)).size>1?'board':''}">${groups.map(k=>{const g=rows.filter(c=>gk(c)===k),bad=g.filter(c=>level(c,today())>1).length;return g.length?`<section><div class="cat"><h2>${st.by==='color'&&k?`<i class="sw" style="background:${PAINT[k]}"></i>`:''}${esc(k)||(st.by==='color'?'צבע לא רשום':'ללא קטגוריה')}</h2><span class="cnt">${g.length===1?'רכב אחד':g.length+' רכבים'}${bad?bad===1?', אחד דורש טיפול':`, ${bad} דורשים טיפול`:''}</span></div><div class="grid">${g.map(tile).join('')}</div></section>`:''}).join('')||'<p>אין רכבים שמתאימים לסינון.</p>'}</div>`;
  app.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{st.f=b.dataset.f;st.off=false;st.cat=null;home()});
  app.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>{st.cat=b.dataset.c==='*'?null:b.dataset.c;home()});
  app.querySelectorAll('.car').forEach(b=>b.onclick=()=>location.hash=b.dataset.id);
  $('q').oninput=e=>{st.q=e.target.value;const p=e.target.selectionStart;home();$('q').focus();$('q').setSelectionRange(p,p)};
  $('by').onchange=e=>{st.by=e.target.value;home();$('by').focus()};
  $('off').onclick=()=>{st.off=!st.off;st.cat=null;home()};$('add').onclick=()=>editCar(null);
}
const shotTx=s=>s.lvl===1?'עוד לא צולם':s.lvl===3?(s.k==='tyre'?'היה צריך להצטלם עד '+dmy(s.due):'חסר צילום של סוף החודש האחרון'):s.k==='tyre'?'הבא עד '+dmy(s.due):'יש צילום לחודש האחרון';
const shotTag=s=>`<span class="tag t${s.lvl}">${shotTx(s)}</span>`;
/* smaller picture, always JPEG; this also drops the location stored in the original */
async function shrink(file){
  let b;try{b=await createImageBitmap(file,{imageOrientation:'from-image'})}catch(e){throw new Error('הקובץ הזה לא נפתח כתמונה. כדאי לשלוח JPG או PNG')}
  const k=Math.min(1,1600/Math.max(b.width,b.height)),c=document.createElement('canvas');c.width=Math.round(b.width*k);c.height=Math.round(b.height*k);c.getContext('2d').drawImage(b,0,0,c.width,c.height);
  return new Promise(ok=>c.toBlob(ok,'image/jpeg',.82))}
function addPhoto(c,kind){
  const f=form('הוספת תמונה',sel('kind','מה מצולם',Object.values(KIND),KIND[kind||'car'])+inp('date','תאריך הצילום',today(),'type="date" required')+inp('file','תמונה','','wide type="file" accept="image/*" required')+inp('km','קילומטראז\' שמופיע בצילום','','wide inputmode="numeric"'),async v=>{
    const k=Object.keys(KIND).find(x=>KIND[x]===v.kind),km=num(v.km);past(v.date);if(!v.file?.size)throw new Error('לא נבחרה תמונה');if(k==='dash'&&!km)throw new Error('בצילום של לוח המחוונים צריך לכתוב את הקילומטראז\'');
    if(km&&c.km&&km<c.km&&v.date>=(c.kmAt||''))throw new Error(`הקילומטראז' נמוך מהאחרון שנרשם (${c.km.toLocaleString('he-IL')})`);
    const src=await ph.put(await shrink(v.file),`${c.id}_${v.date}_${k}.jpg`);
    return [null,null,{add:{i:crypto.randomUUID?.()||Date.now()+'-'+Math.random(),v:c.id,date:v.date,kind:k,...(km?{km}:{}),src}}]});
  const w=()=>f.elements.km.closest('label').hidden=f.elements.kind.value!==KIND.dash;f.elements.kind.onchange=w;w();
}
function loadPics(){app.querySelectorAll('img[data-p]').forEach(async m=>{const p=(D.photos||[]).find(x=>x.i===m.dataset.p);try{m.src=await ph.url(p.src)}catch(e){m.alt='התמונה לא נטענה'}})}
function photosPage(){
  const P=D.photos||[],l=D.cars.filter(c=>!c.off).map(c=>[c,shots(c,P,today())]),n=l.filter(x=>x[1].some(s=>s.lvl)).length;
  app.innerHTML=`<div class="top"><h2>מעקב צילומים</h2><span class="cnt">${n?`חסר צילום ב-${n} רכבים`:'כל הצילומים מעודכנים'}</span></div><p class="sub">צמיגים: פעם ב-3 חודשים. לוח מחוונים: בסוף כל חודש.</p>
  ${[...D.cats,''].map(k=>{const g=l.filter(x=>x[0].cat===k);return g.length?`<div class="cat"><h2>${esc(k)||'ללא קטגוריה'}</h2></div><div class="box">${g.map(([c,s])=>`<div class="it ph">${mark(c)}<div><button class="lnk nm" data-id="${esc(c.id)}">${esc(name(c))}</button><div class="sub">${esc([c.nick?c.model:'',c.driver||'נהג לא רשום'].filter(Boolean).join(', '))}</div></div><span class="pl">${esc(c.id)}</span>${s.map(x=>`<div class="sh"><div class="sub">${KIND[x.k]}${x.last?' · '+dmy(x.last):''}</div>${shotTag(x)}</div>`).join('')}</div>`).join('')}</div>`:''}).join('')}`;
  app.querySelectorAll('[data-id]').forEach(b=>b.onclick=()=>location.hash=b.dataset.id);
}
/* the history of contracts; an amount appears only for someone who has the costs file */
const cState=k=>k.off?'בוטל':k.from>today()?'עתידי':!k.to?'':k.to<today()?'הסתיים':'בתוקף';
function contractsBox(id){
  const l=(D.contracts||[]).filter(k=>k.v===id).sort((a,b)=>(b.from||b.to).localeCompare(a.from||a.to)),ty=[...new Set(l.map(k=>k.type))].sort(),amt=k=>K.rows.find(r=>r.i===k.i)?.sum;
  const nw=`<button class="btn" id="newk">${dc.ready?'הוספת שורה + קובץ':'הוספת שורה'}</button>`;
  if(!l.length)return `<section class="box"><div class="top"><h3>היסטוריית חוזים</h3>${nw}</div><p class="sub">לא נרשמו חוזים.</p></section>`;
  return `<section class="box"><div class="top"><h3>היסטוריית חוזים (${l.length})</h3><div class="acts">${nw}<select id="ct" aria-label="סוג חוזה"><option value="">כל הסוגים</option>${ty.map(x=>`<option>${esc(x)}</option>`).join('')}</select></div></div><div class="scr"><table id="ctb"><thead><tr><th>סוג</th><th>מתאריך</th><th>עד תאריך</th><th>מצב</th><th>חברה</th><th>מספר</th>${K?'<th>סכום</th>':''}<th>מסמכים ועריכה</th></tr></thead><tbody>${l.map(k=>`<tr data-ty="${esc(k.type)}"><td>${esc(k.type)}</td><td class="n">${dmy(k.from)}</td><td class="n">${dmy(k.to)}</td><td>${cState(k)?`<span class="tag ${cState(k)==='בתוקף'?'on':''}">${cState(k)}</span>`:''}</td><td>${esc(k.by)}</td><td><bdi>${esc(k.ref)}</bdi></td>${K?`<td class="n">${amt(k)!=null?nis(amt(k)):'–'}</td>`:''}<td>${(n=>n||dc.ready?`<button class="clip ${n?'':'no'}" data-docs="${esc(k.i)}" title="${n?'מסמכים מצורפים':'צירוף מסמך'}" aria-label="${n?`מסמכים מצורפים: ${n}`:'צירוף מסמך'}">${CLIP}${n||'+'}</button>`:'')((k.docs||[]).length)} <button class="lnk" data-ek="${esc(k.i)}">עריכה</button></td></tr>`).join('')}</tbody></table></div></section>`}
const CLIP='<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d="M20 11.5l-8.2 8.2a5 5 0 0 1-7.1-7.1l8.6-8.6a3.4 3.4 0 0 1 4.8 4.8l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4l7.7-7.7" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const newId=()=>crypto.randomUUID?.()||Date.now()+'-'+Math.random(), MAXDOC=30e6;
const upload=async(k,files,dir)=>{const out=[];for(const f of files)if(f.size>MAXDOC)throw new Error(`הקובץ ${f.name} גדול מדי (עד 30MB)`);for(const f of files)out.push({n:f.name,src:await dc.put(f,[k.v,dir||docDir(k.type)])});return out};
/* only a PDF or a picture opens in the browser; anything else is downloaded, so a file can never run as a page here */
async function openDoc(d){
  const ty={pdf:'application/pdf',jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png'}[d.n.split('.').pop().toLowerCase()],w=ty?window.open('','_blank'):null;
  try{const u=URL.createObjectURL(new Blob([await dc.get(d.src)],{type:ty||'application/octet-stream'}));if(w)w.location=u;else{const a=document.createElement('a');a.href=u;a.download=d.n;a.click()}setTimeout(()=>URL.revokeObjectURL(u),6e5)}
  catch(e){w?.close();throw e}}
const filesIn=()=>dc.ready?inp('files','מסמכים מצורפים','','wide type="file" multiple'):'';
const sDir=()=>'טיפולים', eDir=k=>k==='דוח'?'קנסות ודלק':'תאונות ואירועים';
function docsDlg(i,list='contracts'){
  const ev=list==='events',k=(ev?K:D)[list].find(x=>x.i===i),dir=ev?eDir(k.kind):list==='services'?sDir(k.type):null,l=k.docs||[];
  const f=form('מסמכים מצורפים',`<p class="w sub">${esc(k.type||k.kind)}${k.to?', עד '+dmy(k.to):k.date?', '+dmy(k.date):''}</p><div class="w">${l.map((d,n)=>`<div class="it"><button type="button" class="lnk doc" data-o="${n}"><bdi>${esc(d.n.replace(/\.[a-z0-9]{2,5}$/i,''))}</bdi></button><button type="button" class="lnk" data-x="${n}">הסרה</button></div>`).join('')||'<p class="sub">עוד לא צורפו מסמכים.</p>'}</div>${dc.ready?inp('files','צירוף מסמכים','','wide type="file" multiple'):''}`,async(v,f)=>{
    const fl=[...f.elements.files?.files||[]];if(!fl.length)throw new Error('לא נבחר קובץ');const nw=await upload(k,fl,dir);return ev?[null,null,null,null,{set:{...k,docs:[...l,...nw]},base:k}]:[null,null,null,{list,id:i,docs:nw}]},'צירוף');
  if(!dc.ready)f.querySelector('[type=submit]').hidden=true;$('no').textContent='סגירה';
  f.querySelectorAll('[data-o]').forEach(b=>b.onclick=()=>openDoc(l[b.dataset.o]).catch(e=>f.querySelector('.er').textContent=e.message));
  f.querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>{const d=l[b.dataset.x];form('הסרת מסמך',`<p class="w">${esc(d.n)}<br><span class="sub">המסמך יוסר מהשורה. הקובץ עצמו נשאר בשרפוינט.</span></p>`,()=>ev?[null,null,null,null,{set:{...k,docs:l.filter(x=>x!==d)},base:k}]:[null,null,null,{list,id:i,del:d.src}],'הסרה')});
}
const what1=r=>r.what+(r.lit!=null?`, ${lit(r.lit)}`:'');
const costKind=t=>t==='רישיון רכב'?'רישיון':/בעלות/.test(t)?BUY:/ביטוח|פנסים|דרכים שירותי/.test(t)?'ביטוח':'אחר';
/* what the change does to the vehicle's own date, in words */
const moved=(c,p)=>!p?'':'lic' in p?`תאריך הרישיון של הרכב ישתנה ל-${p.lic?dmy(p.lic):'ריק'}.`:Object.keys(p.ins).filter(k=>p.ins[k]!==c.ins[k]).map(k=>`תאריך ביטוח ${esc(k)} של הרכב ישתנה ל-${p.ins[k]?dmy(p.ins[k]):'ריק'}.`).join(' ');
function editContract(c,i){
  const k=structuredClone(D.contracts.find(x=>x.i===i)),r=K?.rows.find(x=>x.i===i),ty=[...new Set([k.type,'רישיון רכב',...INS.map(n=>'ביטוח '+n),...D.contracts.map(x=>x.type)])],carCh=p=>p?{id:c.id,base:structuredClone(c),patch:p}:null;
  const f=form('עריכת שורה',sel('t','סוג',ty,k.type)+inp('by','חברה',k.by)+inp('from','מתאריך',k.from,'type="date"')+inp('to','עד תאריך',k.to,'type="date"')+inp('ref','מספר פוליסה או מסמך',k.ref)+(K?inp('sum','סכום, אם ידוע',r?.sum??'','inputmode="decimal"')+payIn(r?r.pay||'':undefined):'')+sel('off','מצב',['פעיל','בוטל'],k.off?'בוטל':'פעיל')+'<div class="w"><button type="button" class="lnk t3" id="drop">מחיקת השורה</button></div>',v=>{
    if(v.to&&v.from&&v.to<v.from)throw new Error('"עד תאריך" צריך להיות אחרי "מתאריך"');
    const n={...k,type:v.t,from:v.from,to:v.to,by:v.by.trim(),ref:v.ref.trim(),off:v.off==='בוטל'},patch=Object.fromEntries(['type','from','to','by','ref','off'].map(x=>[x,n[x]])),p=datesAfter(c,D.contracts.map(x=>x.i===i?n:x),k,n);
    let cost=null;if(K){const s=num(v.sum);if(s==null){if(r)cost={del:i}}else if(!r)cost=row(c,v.from||today(),costKind(v.t),v.t,s,payOf(v)),cost={set:{...cost.add,i}};else{const x=withPay({...r,sum:s,...(v.t!==k.type?{kind:costKind(v.t),what:v.t}:{})},payOf(v));if(!same(x,r))cost={set:x,base:r}}}
    return [null,cost,null,{id:i,base:k,patch,car:carCh(p)}]});
  $('drop').onclick=()=>{const p=datesAfter(c,D.contracts.filter(x=>x.i!==i),k,null);
    form('מחיקת שורה',`<p class="w">${esc(k.type)}${k.from?`, מ-${dmy(k.from)}`:''}${k.to?` עד ${dmy(k.to)}`:''}${k.by?', '+esc(k.by):''}</p><p class="w sub">${[r?`גם הסכום ${nis(r.sum)} יימחק מהעלויות.`:'',k.docs?.length?'המסמכים יוסרו מהדשבורד, והקבצים נשארים בשרפוינט.':'',moved(c,p)].filter(Boolean).join('<br>')}</p>`,()=>[null,r?{del:i}:null,null,{id:i,base:k,drop:true,car:carCh(p)}],'מחיקה')};
}
/* any contract, also an old one. A licence or insurance that ends later than what is known moves the dial too, as a renewal does */
function newContract(c){
  const ty=[...new Set(['רישיון רכב',...INS.map(n=>'ביטוח '+n),...(D.contracts||[]).map(k=>k.type)])].filter(t=>t!=='ללא סוג באודו');
  form('הוספת שורה להיסטוריית החוזים',sel('t','סוג',[...ty,'אחר'],ty[0])+inp('by','חברה')+inp('from','מתאריך','','type="date" required')+inp('to','עד תאריך','','type="date"')+inp('ref','מספר פוליסה או מסמך')+money('סכום, אם ידוע')+filesIn()+'<p class="w sub">ברישיון ובביטוח, תוקף מאוחר מהקיים יעדכן גם את התאריך של הרכב.</p>',async(v,f)=>{
    if(v.to&&v.to<v.from)throw new Error('"עד תאריך" צריך להיות אחרי "מתאריך"');const n=num(v.sum),lic=v.t==='רישיון רכב',ins=INS.find(x=>'ביטוח '+x===v.t),cur=lic?c.lic:ins&&c.ins[ins];
    const pay=row(c,v.from,costKind(v.t),v.t,n,payOf(v)),k={i:pay?pay.add.i:newId(),v:c.id,type:v.t,from:v.from,to:v.to,by:v.by.trim(),ref:v.ref.trim(),off:false};
    const p=v.to&&(lic||ins)&&v.to>(cur||'')?lic?{lic:v.to}:{ins:{...c.ins,[ins]:v.to}}:{};
    const fl=[...f.elements.files?.files||[]];if(fl.length)k.docs=await upload(k,fl);
    return [{id:c.id,base:structuredClone(c),patch:p,contract:k},pay]});
}
/* what the manufacturer recommends: advice next to the dial, every number with its source */
const QT={official:'יצרן',secondary:'מדריך מקצועי',weak:'לאימות במוסך'};
const every=i=>[i.km?`${i.km.toLocaleString('he-IL')} ק"מ`:'',i.months?(i.months%12?`${i.months} חודשים`:i.months===12?'שנה':i.months===24?'שנתיים':`${i.months/12} שנים`):''].filter(Boolean).join(' או ');
function planBox(c){
  if(c.off||c.svc?.every===0)return '';const l=c.plan||[],late=l.filter(i=>beltDue(c,i,today()));
  return `<section class="box"><h3>טיפולים לפי היצרן</h3>${late.map(i=>`<p class="t3"><b>רצועת תזמון:</b> לפי ${i.q==='weak'?'מקור לא ודאי':'ההמלצה'} (${every(i)}) המועד כבר עבר. לא מצאתי רישום של החלפה, לבדוק מול המוסך.</p>`).join('')}
  ${l.length?`<div class="scr"><table id="plan"><thead><tr><th>מה</th><th>כל כמה זמן</th><th>הערה</th><th>מקור</th></tr></thead><tbody>${l.map(i=>`<tr><td>${esc(i.name)}</td><td>${every(i)}</td><td>${esc(i.note)}</td><td><a href="${esc(i.src)}" target="_blank" rel="noopener">${QT[i.q]}</a></td></tr>`).join('')}</tbody></table></div><p class="sub">המוקדם מבין השניים. באבק, בחום ובנסיעות קצרות כדאי להקדים. זו המלצה בלבד, שעון הטיפול למעלה פועל לפי הנוהל שלכם.</p>`:'<p class="sub">לא נמצאו נתוני יצרן אמינים לדגם הזה. אפשר לקחת אותם מספר הרכב.</p>'}<p class="sub"><b>צמיגים:</b> <a href="https://he.wikisource.org/wiki/תקנות_התעבורה" target="_blank" rel="noopener">לפי התקנות</a> עומק החריצים הוא 2 מ"מ לפחות. מתמונה אי אפשר למדוד, צריך מד עומק.</p></section>`}
const TY={'תקין':0,'לבדוק':2,'להחליף':3}, kmf=n=>`<bdi>${n.toLocaleString('he-IL')}</bdi> ק"מ`;
const FN={nick:'כינוי',tyre:'מידת צמיגים',tyreYear:'שנת ייצור הצמיגים',tyreState:'מצב הצמיגים',contract:'חוזה',service:'שירות',event:'דוח או אירוע',doc:'מסמך',photo:'תמונה',new:'רכב חדש',model:'דגם',brand:'יצרן',cat:'קטגוריה',off:'ירד מהכביש',driver:'נהג',color:'צבע',lic:'תוקף רישיון',ins:'ביטוחים',svc:'טיפול',test:'טסט אחרון',km:'קילומטראז\'',hush:'לא לחדש',note:'הערה',link:'תיקיית מסמכים',cost:'עלות'};
const show=(k,v)=>v==null||v===''?'ריק':k==='contract'?typeof v==='string'?v:`${v.type} עד ${dmy(v.to)}`:k==='event'?[v.kind,dmy(v.date),v.state,v.docs?.length?v.docs.length+' מסמכים':''].filter(Boolean).join(', '):k==='service'?typeof v==='string'?v:`${v.type} ${dmy(v.date)}${v.what?', '+v.what:''}`:k==='photo'?`${KIND[v.kind]} ${dmy(v.date)}${v.km?', '+v.km.toLocaleString('he-IL')+' ק"מ':''}`:k==='cost'?`${v.kind} ${dmy(v.date)}, ${nis(v.sum)}`:k==='ins'?Object.entries(v).map(([a,b])=>a+' '+dmy(b)).join(', ')||'ריק':k==='svc'?[v.state,v.last&&'אחרון '+dmy(v.last),v.km&&`ב-${v.km.toLocaleString('he-IL')} ק"מ`,v.step&&`כל ${v.step.toLocaleString('he-IL')} ק"מ`,v.note].filter(Boolean).join(', ')||'ריק':k==='hush'?(v.length?'כן':'לא'):v===true?'כן':v===false?'לא':/^\d{4}-\d\d-\d\d$/.test(v)?dmy(v):String(v);
function card(id){
  const c=D.cars.find(x=>x.id===id);if(!c){location.hash='';return}
  const l=its(c), rows=K?K.rows.filter(r=>r.v===id).sort((a,b)=>b.date.localeCompare(a.date)):[], log=[...D.log,...(K?K.log:[])].filter(x=>x.id===id).sort((a,b)=>b.at.localeCompare(a.at)), s=c.svc||{};
  app.innerHTML=`<button class="lnk" id="back">לכל הרכבים</button><div class="top fix"><div class="who">${mark(c)}${logo(c,'xl')}<div><h2>${esc(name(c))}</h2><span class="pl">${esc(c.id)}</span> <span class="sub">${c.nick?esc(c.model)+' ':''}${c.driver?'נהג: '+esc(c.driver):''}${c.off?' ירד מהכביש':''}</span></div></div>
  <div class="acts">${c.off?'':'<button class="btn" id="renew">חידוש רישיון או ביטוח</button><button class="btn" id="svc">טיפול במוסך</button>'}${K?'<button class="btn g0" id="cost">הוספת עלות</button>':''}<button class="btn g0" id="edit">עריכה</button></div></div>
  <section class="box"><h3>תוקף וטיפולים</h3>${l.length?`<div class="gs xl">${l.filter(x=>x.k!=='reg').map(x=>gauge(esc(x.now?'טיפול':x.name),x,c,`<div>באחריות ${esc(who(x))}</div>`)+(x.k==='lic'?testGauge(c):'')).join('')}</div>`:'<p class="sub">הרכב ירד מהכביש, ולכן אין מעקב.</p>'}</section>
  <section class="box"><h3>פרטי הרכב</h3><dl>${[['קטגוריה',esc(c.cat)],['צבע',esc(c.color)],['שנת ייצור',esc(c.year||'')],['מנוע ודלק',esc([c.engine,c.fuel].filter(Boolean).join(', '))],['מידת צמיגים',c.tyre?`<bdi>${esc(c.tyre)}</bdi>`:''],['שנת ייצור הצמיגים',esc(c.tyreYear||'')],['מצב הצמיגים',c.tyreState?`<b class="t${TY[c.tyreState]??1}">${esc(c.tyreState)}</b>`:''],['קילומטראז\'',c.km?`<bdi class="odo">${Number(c.km).toLocaleString('he-IL')}</bdi>`:''],['טיפול אחרון',s.last?dmy(s.last):''],...(s.every===0?[]:[['ק"מ בטיפול האחרון',s.km?kmf(s.km):''],['מרווח בין טיפולים',kmf(s.step||STEP)+(s.step?'':' <span class="sub">(ברירת מחדל)</span>')],['ק"מ לטיפול הבא',nextKm(c)?kmf(nextKm(c)):'<span class="sub">יחושב אחרי שיירשם ק"מ בטיפול האחרון</span>']]),['מה נעשה',esc(s.note)],['טסט אחרון',dmy(c.test)],['משרד התחבורה',c.gov?`רישיון עד ${dmy(c.gov.lic)}, טסט אחרון ${dmy(c.gov.test)} (נבדק ${dmy(c.gov.at)})`:''],['הערה',esc(c.note)],['מסמכים',/^https:\/\//.test(c.link)?`<a href="${esc(c.link)}" target="_blank" rel="noopener">פתיחת התיקייה</a>`:'']].map(([a,b])=>`<dt>${a}</dt><dd>${b||'<span class="sub">לא רשום</span>'}</dd>`).join('')}</dl></section>
  <section class="box"><div class="top"><h3>תמונות</h3><button class="btn g0" id="photo">הוספת תמונה</button></div>${shots(c,D.photos||[],today()).map(s=>`<div class="it"><div>${KIND[s.k]}</div>${shotTag(s)}<button class="lnk" data-shot="${s.k}">הוספת צילום</button></div>`).join('')}
  <div class="pics">${(D.photos||[]).filter(p=>p.v===id).sort((a,b)=>b.date.localeCompare(a.date)).map(p=>`<figure><button data-big="${esc(p.i)}" aria-label="הגדלת התמונה"><img data-p="${esc(p.i)}" alt="${KIND[p.kind]} ${dmy(p.date)}"></button><figcaption>${KIND[p.kind]}, ${dmy(p.date)}${p.km?`<br>${p.km.toLocaleString('he-IL')} ק"מ`:''} <button class="lnk" data-delp="${esc(p.i)}">מחיקה</button></figcaption></figure>`).join('')}</div></section>
  ${planBox(c)}
  ${servicesBox(id)}
  ${K?`<section class="box"><div class="top"><h3>דוחות ואירועים</h3><button class="btn" data-ne>הוספת דוח או אירוע</button></div>${evTable((K.events||[]).filter(e=>e.v===id),false)}</section>`:''}
  ${contractsBox(id)}
  ${K?fuelBox(rows):''}${K?`<section class="box"><h3>עלויות</h3>${rows.length?`<div class="scr"><table><thead><tr><th>תאריך</th><th>סוג</th><th>פירוט</th><th>סכום</th><th></th></tr></thead><tbody>${rows.map(r=>`<tr><td class="n">${dmy(r.date)}</td><td>${esc(r.kind)}</td><td>${esc(what1(r))}${r.check?` <span class="tag">${esc(r.check)}</span>`:''}</td><td class="n">${nis(r.sum)}</td><td><button class="lnk" data-ec="${esc(r.i)}">עריכה</button></td></tr>`).join('')}</tbody><tfoot><tr><td colspan="3">סך הכול</td><td class="n">${nis(sum(rows))}</td><td></td></tr></tfoot></table></div>`:'<p class="sub">לא נרשמו עלויות.</p>'}</section>`:''}
  <section class="box"><h3>היסטוריית שינויים</h3>${log.map(x=>`<div class="it"><div>${FN[x.field]||esc(x.field)}: ${esc(show(x.field,x.old))} ← ${esc(show(x.field,x.new))}</div><span class="sub">${esc(x.who)}, ${new Date(x.at).toLocaleDateString('he-IL')}</span></div>`).join('')||'<p class="sub">עוד לא נעשו שינויים בדשבורד.</p>'}</section>`;
  $('back').onclick=()=>location.hash='';$('edit').onclick=()=>editCar(c);if(!c.off){$('renew').onclick=()=>renew(c);$('svc').onclick=()=>service(c)}if(K)$('cost').onclick=()=>costDlg(null,c.id);
  if($('ct'))$('ct').onchange=e=>document.querySelectorAll('#ctb tbody tr').forEach(r=>r.hidden=!!e.target.value&&r.dataset.ty!==e.target.value);
  if($('newk'))$('newk').onclick=()=>newContract(c);app.querySelectorAll('[data-ek]').forEach(b=>b.onclick=()=>editContract(c,b.dataset.ek));$('news').onclick=()=>serviceDlg(c);evBtns(c.id);app.querySelectorAll('[data-es]').forEach(b=>b.onclick=()=>serviceDlg(c,b.dataset.es));
  if($('sv'))$('sv').onchange=e=>document.querySelectorAll('#svb tbody tr').forEach(r=>r.hidden=!!e.target.value&&!r.dataset.ty.split('|').includes(e.target.value));
  $('photo').onclick=()=>addPhoto(c);app.querySelectorAll('[data-shot]').forEach(b=>b.onclick=()=>addPhoto(c,b.dataset.shot));loadPics();
  app.querySelectorAll('[data-big]').forEach(b=>b.onclick=()=>{const d=$('dlg');d.innerHTML=`<img class="bigp" alt=""><div class="acts"><button class="btn g0">סגירה</button></div>`;d.querySelector('img').src=b.querySelector('img').src;d.querySelector('button').onclick=()=>d.close();d.showModal()});
  app.querySelectorAll('[data-delp]').forEach(b=>b.onclick=()=>{const p=D.photos.find(x=>x.i===b.dataset.delp);form('מחיקת תמונה',`<p class="w">${KIND[p.kind]}, ${dmy(p.date)}. הקילומטראז' שנרשם ממנה לא ישתנה.</p>`,()=>[null,null,{del:p.i}],'מחיקה')});
  costBtns();
}
/* the filters of the costs page; every box on it follows them */
const cf={kind:'',cat:'',v:'',min:'',max:'',sort:'date'}, lit=n=>Math.round(n).toLocaleString('he-IL')+' ל\'';
const pass=r=>{const c=D.cars.find(x=>x.id===r.v),lim=s=>{const n=parseFloat(s.replace(/[,\s]/g,''));return Number.isFinite(n)?n:null},a=lim(cf.min),b=lim(cf.max);return (!cf.kind||r.kind===cf.kind)&&(!cf.cat||c?.cat===cf.cat)&&(!cf.v||(cf.v==='-'?!r.v:r.v===cf.v))&&(a==null||r.sum>=a)&&(b==null||r.sum<=b)};
const bars=(a,f)=>{const m=Math.max(1,...a.map(x=>x[1]));return `<div class="cols12">${a.map(([k,n,t])=>`<div class="mo" tabindex="0" aria-label="${t||'חודש '+k}: ${f(n)}"><em>${f(n)}</em><i style="height:${n/m*115}px"></i><span>${k}</span></div>`).join('')}</div>`};
/* fuel of one vehicle: litres by month, and the last month against its own average before it (3 months or more) */
function fuelOf(rows){const m=new Map();for(const r of rows)if(r.kind==='דלק'&&r.lit!=null)m.set(r.date.slice(0,7),(m.get(r.date.slice(0,7))||0)+r.lit);
  const l=[...m].sort((a,b)=>a[0].localeCompare(b[0])),last=l.at(-1),pre=l.slice(0,-1).slice(-6),avg=pre.length>2?pre.reduce((t,x)=>t+x[1],0)/pre.length:null;return {l,last,avg,up:avg?last[1]/avg-1:null}}
const upTx=f=>f.up==null?'<span class="sub">אין מספיק חודשים</span>':`<b class="t${f.up>.2?3:0}"><bdi>${f.up>0?'+':''}${Math.round(f.up*100)}%</bdi></b>`;
function fuelBox(rows){const f=fuelOf(rows);if(!f.l.length)return '';const l=f.l.slice(-12);
  return `<section class="box"><h3>דלק</h3>${bars(l.map(([k,n])=>[+k.slice(5),n,dmy(k+'-01').slice(2)]),lit)}<p class="sub">ליטרים לפי חודש, מחשבוניות דור אלון.${f.avg?` החודש האחרון (${+f.last[0].slice(5)}/${f.last[0].slice(0,4)}) מול הממוצע לפניו: ${upTx(f)}`:''}</p></section>`}
function costs(){
  if(!K){location.hash='';return}
  const ys=[...new Set([today().slice(0,4),...K.rows.map(r=>r.date.slice(0,4))])].sort().reverse();year=year==='*'||ys.includes(year)?year:today().slice(0,4);
  const inY=K.rows.filter(r=>year==='*'||r.date.startsWith(year)), all=inY.filter(pass), run=cf.kind===BUY?all:all.filter(r=>r.kind!==BUY), buy=sum(all)-sum(run), on=['kind','cat','v','min','max'].some(k=>cf[k]!==''), yt=year==='*'?'בכל השנים':'ב-'+year;
  const by=KINDS.map(k=>[k,sum(run.filter(r=>r.kind===k))]).filter(x=>x[1]).sort((a,b)=>b[1]-a[1]), mk=Math.max(1,...by.map(x=>x[1]));
  const mo=year==='*'?[...ys].reverse().map(y=>[y,sum(run.filter(r=>r.date.startsWith(y))),'שנת '+y]):[...Array(12)].map((_,m)=>[m+1,sum(run.filter(r=>+r.date.slice(5,7)===m+1))]);
  const car=[...D.cars,{id:'',model:'לא משויך לרכב'}].map(c=>[c,run.filter(r=>(r.v||'')===c.id)]).filter(x=>x[1].length).sort((a,b)=>sum(b[1])-sum(a[1]));
  const chk=all.filter(r=>r.check), none=on||year==='*'?[]:['טיפול','תיקון','דלק','כביש 6'].filter(k=>!all.some(r=>r.kind===k));
  const F0=K.rows.filter(r=>r.kind==='דלק'&&r.lit!=null), fm=[...new Set(F0.map(r=>r.date.slice(0,7)))].sort(), gap=[];for(let m=fm[0];m&&m<fm.at(-1);m=addMonths(m+'-01',1).slice(0,7))if(!fm.includes(m)&&(year==='*'||m.startsWith(year)))gap.push(+m.slice(5)+'/'+m.slice(0,4));
  const fu=!cf.kind||cf.kind==='דלק'?car.filter(([c])=>c.id).map(([c,r])=>[c,r.filter(x=>x.kind==='דלק'&&x.lit!=null)]).filter(x=>x[1].length).map(([c,r])=>{const n=r.reduce((t,x)=>t+x.lit,0);return {c,n,s:sum(r),m:new Set(r.map(x=>x.date.slice(0,7))).size,f:fuelOf(F0.filter(x=>x.v===c.id))}}).sort((a,b)=>b.n-a.n):[];
  const list=[...all].sort(cf.sort==='date'?(a,b)=>b.date.localeCompare(a.date):cf.sort==='up'?(a,b)=>a.sum-b.sum:(a,b)=>b.sum-a.sum), who1=v=>{const c=D.cars.find(x=>x.id===v);return c?`<button class="lnk" data-id="${esc(v)}">${esc(name(c))}</button> <bdi class="sub">${esc(v)}</bdi>`:'<span class="sub">לא משויך</span>'};
  const opt=(k,l,all)=>`<option value="">${all}</option>${l.map(([v,t])=>`<option value="${esc(v)}" ${cf[k]===v?'selected':''}>${esc(t)}</option>`).join('')}`;
  app.innerHTML=`<div class="top"><h2>עלויות</h2><button class="btn" id="addc">הוספת עלות</button></div>
  <div class="cflt"><label>שנה<select id="yr"><option value="*" ${year==='*'?'selected':''}>כל השנים</option>${ys.map(y=>`<option ${y===year?'selected':''}>${y}</option>`).join('')}</select></label><label>סוג<select data-cf="kind">${opt('kind',KINDS.map(k=>[k,k]),'כל הסוגים')}</select></label>
  <label>קטגוריה<select data-cf="cat">${opt('cat',D.cats.map(k=>[k,k]),'כל הקטגוריות')}</select></label><label>רכב<select data-cf="v">${opt('v',[...D.cars.filter(c=>!cf.cat||c.cat===cf.cat).map(c=>[c.id,`${name(c)} ${c.id}`]).sort((a,b)=>a[1].localeCompare(b[1],'he')),['-','לא משויך לרכב']],'כל הרכבים')}</select></label>
  <label>מסכום<input data-cf="min" inputmode="decimal" value="${esc(cf.min)}" placeholder="₪"></label><label>עד סכום<input data-cf="max" inputmode="decimal" value="${esc(cf.max)}" placeholder="₪"></label>${on?'<button class="lnk" id="cfx">ניקוי הסינון</button>':''}</div>
  <div class="cols"><section class="box"><h3>${on?'סך הכול לפי הסינון':'עלות שוטפת'} ${yt}</h3><div class="bigs">${nis(sum(run))}</div>${buy?`<p class="sub">לא כולל רכישה והעברת בעלות: ${nis(buy)}</p>`:''}${chk.length?`<p class="sub">${chk.length} רישומים מסומנים לבדיקה, בסך ${nis(sum(chk))}.</p>`:''}${none.length?`<p class="sub">לא נרשמו השנה: ${none.join(', ')}.</p>`:''}
  <div class="bars">${by.map(([k,n])=>`<span>${k}</span><div class="tr"><i style="width:${n/mk*100}%"></i></div><b class="n">${nis(n)}</b>`).join('')}</div></section>
  <section class="box"><h3>${year==='*'?'לפי שנה':'לפי חודש התשלום'}</h3>${bars(mo,nis)}<p class="sub">ביטוח ורישיון נרשמים בחודש שבו התחילו.</p></section></div>
  <section class="box"><h3>לפי רכב</h3><div class="scr"><table><thead><tr><th>רכב</th><th>דלק</th><th>ביטוח</th><th>רישיון</th><th>טיפולים ותיקונים</th><th>אחר</th><th>סך הכול</th></tr></thead><tbody>${car.map(([c,r])=>{const g=(...k)=>sum(r.filter(x=>k.includes(x.kind))),d=g('דלק'),a=g('ביטוח'),b=g('רישיון'),t=g('טיפול','תיקון');return `<tr><td>${c.id?who1(c.id):'לא משויך לרכב'}</td>${[d,a,b,t,sum(r)-d-a-b-t].map(n=>`<td class="n">${Math.round(n)?nis(n):'–'}</td>`).join('')}<td class="n"><b>${nis(sum(r))}</b></td></tr>`}).join('')||'<tr><td colspan="7">אין רישומים שמתאימים לסינון.</td></tr>'}</tbody></table></div></section>
  ${fu.length?`<section class="box" id="fuel"><h3>צריכת דלק לפי רכב ${yt}</h3><div class="scr"><table><thead><tr><th>רכב</th><th>ליטרים</th><th>סכום</th><th>ממוצע לחודש</th><th>חודש אחרון</th><th>מול הממוצע שלו</th></tr></thead><tbody>${fu.map(x=>`<tr><td>${who1(x.c.id)}</td><td class="n">${lit(x.n)}</td><td class="n">${nis(x.s)}</td><td class="n">${lit(x.n/x.m)}</td><td class="n">${lit(x.f.last[1])} <span class="sub">(${+x.f.last[0].slice(5)}/${x.f.last[0].slice(2,4)})</span></td><td class="n">${upTx(x.f)}</td></tr>`).join('')}</tbody></table></div><p class="sub">מחשבוניות דור אלון. באדום: יותר מ-20% מעל הממוצע של אותו רכב בחודשים הקודמים.${gap.length?` חסרה חשבונית: ${gap.join(', ')}.`:''} קילומטר לליטר יחושב כשיהיה קילומטראז' חודשי.</p></section>`:''}
  <section class="box" id="clist"><div class="top"><h3>רישומים (${list.length})</h3><label>סידור <select data-cf="sort">${[['date','מהחדש לישן'],['down','מהיקר לזול'],['up','מהזול ליקר']].map(([v,t])=>`<option value="${v}" ${cf.sort===v?'selected':''}>${t}</option>`).join('')}</select></label></div><div class="scr"><table><thead><tr><th>תאריך</th><th>רכב</th><th>סוג</th><th>פירוט</th><th>סכום</th><th></th></tr></thead><tbody>${list.slice(0,on?300:15).map(r=>`<tr><td class="n">${dmy(r.date)}</td><td>${who1(r.v)}</td><td>${esc(r.kind)}</td><td>${esc(what1(r))}${r.check?` <span class="tag">${esc(r.check)}</span>`:''}</td><td class="n">${nis(r.sum)}</td><td><button class="lnk" data-ec="${esc(r.i)}">עריכה</button></td></tr>`).join('')}</tbody></table></div>${list.length>(on?300:15)?`<p class="sub">מוצגים ${on?300:15} הראשונים. סינון מצמצם את הרשימה.</p>`:''}</section>`;
  costBtns();$('addc').onclick=()=>costDlg(null,cf.v==='-'?'':cf.v);
  $('yr').onchange=e=>{year=e.target.value;costs();$('yr').focus()};app.querySelectorAll('[data-id]').forEach(b=>b.onclick=()=>location.hash=b.dataset.id);
  app.querySelectorAll('[data-cf]').forEach(b=>b.onchange=()=>{const k=b.dataset.cf;if((k==='min'||k==='max')&&b.value.trim()&&!/^[\d,. ]+$/.test(b.value)){b.value='';}cf[k]=b.value.trim();if(k==='cat'&&cf.v&&cf.v!=='-'&&D.cars.find(c=>c.id===cf.v)?.cat!==cf.cat&&cf.cat)cf.v='';costs();app.querySelector(`[data-cf="${k}"]`).focus({preventScroll:true})});
  if($('cfx'))$('cfx').onclick=()=>{Object.assign(cf,{kind:'',cat:'',v:'',min:'',max:''});costs()};
}

/* ---------- forms: make(values) returns [change to the vehicle or null, change to the costs or null] ---------- */
const inp=(n,l,v='',a='')=>`<label ${a.includes('wide')?'class="w"':''}>${l}<input name="${n}" value="${esc(v)}" ${a.replace('wide','')}></label>`;
const sel=(n,l,o,v)=>`<label>${l}<select name="${n}">${o.map(x=>`<option ${x===v?'selected':''}>${esc(x)}</option>`).join('')}</select></label>`;
/* how it was paid: a name and the last 4 digits only. The usual one comes first, from the costs file */
const payIn=v=>K?inp('pay','אמצעי תשלום',v??K.pays?.[0]??'','list="pays" maxlength="30" placeholder="שם ו-4 ספרות אחרונות"'):'';
const payOf=v=>{const s=(v.pay||'').trim();if(/\d{5,}/.test(s.replace(/[\s-]/g,'')))throw new Error('באמצעי התשלום כותבים רק 4 ספרות אחרונות');return s};
const withPay=(r,s)=>{const x={...r};if(s)x.pay=s;else delete x.pay;return x};
const money=l=>K?inp('sum',l,'','inputmode="decimal"')+payIn():'';
const num=s=>{s=String(s??'').replace(/[,\s₪]/g,'');if(!s)return null;const n=Number(s);if(!Number.isFinite(n)||n<=0)throw new Error('צריך להזין מספר גדול מאפס');return n};
const past=d=>{if(d>today())throw new Error('התאריך עוד לא הגיע');return d};
const row=(c,date,kind,what,s,pay)=>s==null?null:{add:withPay({i:newId(),v:c.id,date,kind,what,sum:s},pay)};
function form(title,body,make,ok='שמירה'){
  const d=$('dlg');d.innerHTML=`<form><h3>${title}</h3><div class="g2">${body}</div><datalist id="pays">${[...new Set([...(K?.pays||[]),...(K?.rows||[]).map(r=>r.pay).filter(Boolean)])].map(x=>`<option value="${esc(x)}">`).join('')}</datalist><p class="er" role="alert"></p><div class="acts"><button class="btn" type="submit">${ok}</button><button class="btn g0" type="button" id="no">ביטול</button></div></form>`;
  const f=d.querySelector('form'),b=f.querySelector('[type=submit]');$('no').onclick=()=>d.close();let mk=null,carDone=false;
  f.onsubmit=async e=>{e.preventDefault();if(busy)return;const er=f.querySelector('.er');er.textContent='';
    busy=b.disabled=true;
    try{if(!carDone)mk=await make(Object.fromEntries(new FormData(f)),f)}catch(x){er.textContent=x.message;busy=b.disabled=false;return}
    try{if(mk[0]&&!carDone){D=await save(fs,changeCar,mk[0],ME);carDone=true}
      if(mk[2])D=await save(fs,changePhoto,mk[2],ME);
      if(mk[3])D=await save(fs,changeContract,mk[3],ME);
      if(mk[1])K=await save(cs,changeCost,mk[1],ME);
      if(mk[4])K=await save(cs,changeEvent,mk[4],ME);
      d.close();toast('נשמר');if(mk[0]&&mk[0].id==null)location.hash=mk[0].patch.id;else route()}
    catch(x){if(x instanceof Conflict){await load().catch(()=>{});d.close();route();toast(x.message)}else er.textContent=(carDone?'פרטי הרכב נשמרו, אבל העלות לא. ':'')+x.message}
    finally{busy=b.disabled=false}};
  d.showModal();return f;
}
function renew(c){
  const w=worst(its(c).filter(x=>x.k!=='svc'&&x.k!=='reg')), names=['רישיון',...INS.map(n=>'ביטוח '+n)];
  const cur=n=>n==='רישיון'?c.lic:c.ins[n.slice(6)], nxt=n=>cur(n)?addMonths(cur(n),12):'';
  const first=w?(w.k==='lic'?'רישיון':'ביטוח '+w.k):'רישיון';
  const f=form('חידוש רישיון או ביטוח',sel('t','מה חודש',names,first)+inp('until','בתוקף עד',nxt(first),'type="date" required')+money('עלות, אם ידועה')+inp('paid','תאריך התשלום',today(),'type="date" required')+inp('by','חברה')+inp('ref','מספר פוליסה או מסמך')+filesIn(),async(v,f)=>{
    if(cur(v.t)&&v.until<=cur(v.t))throw new Error('התוקף החדש צריך להיות אחרי התוקף הקיים, '+dmy(cur(v.t)));
    const lic=v.t==='רישיון',k=lic?'lic':v.t.slice(6),p=lic?{lic:v.until}:{ins:{...c.ins,[k]:v.until}};if((c.hush||[]).includes(k))p.hush=c.hush.filter(x=>x!==k);
    const name=lic?'רישיון רכב':v.t,pay=row(c,v.paid,lic?'רישיון':'ביטוח',name,num(v.sum),payOf(v)),i=pay?pay.add.i:crypto.randomUUID?.()||Date.now()+'-'+Math.random(),d=new Date((cur(v.t)||today())+'T12:00');if(cur(v.t))d.setDate(d.getDate()+1);
    if(pay)pay.add.paid=v.paid;const ct={i,v:c.id,type:name,from:cur(v.t)?iso(d):today(),to:v.until,by:v.by.trim(),ref:v.ref.trim(),off:false},fl=[...f.elements.files?.files||[]];if(fl.length)ct.docs=await upload(ct,fl);
    return [{id:c.id,base:structuredClone(c),patch:p,contract:ct},pay]});
  f.elements.t.onchange=e=>f.elements.until.value=nxt(e.target.value);
}
/* ---------- fines, accidents and other events ---------- */
const clip=(l,i,n)=>n||dc.ready?`<button class="clip ${n?'':'no'}" data-l="${l}" data-docs="${esc(i)}" title="${n?'מסמכים מצורפים':'צירוף מסמך'}" aria-label="${n?`מסמכים מצורפים: ${n}`:'צירוף מסמך'}">${CLIP}${n||'+'}</button>`:'';
const carTx=v=>{const c=D.cars.find(x=>x.id===v);return c?`<button class="lnk" data-id="${esc(v)}">${esc(name(c))}</button> <bdi class="sub">${esc(v)}</bdi>`:'<span class="sub">לא משויך</span>'};
const carBtns=()=>app.querySelectorAll('[data-id]').forEach(b=>b.onclick=()=>location.hash=b.dataset.id);
const evTable=(l,all)=>!l.length?'<p class="sub">לא נרשמו דוחות או אירועים.</p>':`<div class="scr"><table class="ev"><thead><tr><th>תאריך</th>${all?'<th>רכב</th>':''}<th>סוג</th><th>פרטים</th><th>נהג</th><th>סכום</th><th>מצב</th><th>מה נשאר</th><th>מסמכים ועריכה</th></tr></thead><tbody>${[...l].sort((a,b)=>b.date.localeCompare(a.date)).map(e=>`<tr><td class="n">${dmy(e.date)}</td>${all?`<td>${carTx(e.v)}</td>`:''}<td>${esc(e.kind)}</td><td>${[e.what,e.by,e.ref&&"מס' "+e.ref].filter(Boolean).map(esc).join('<br>')}</td><td>${esc(e.driver)}</td><td class="n">${e.sum!=null?nis(e.sum):'–'}</td><td>${esc(e.state)||'לא עודכן'}${e.chDone?`<br><span class="sub">חויב ${dmy(e.chDone)}${e.chName?', '+esc(e.chName):''}</span>`:''}</td><td>${todoOf(e,today()).map(t=>`<div class="t${t.lvl}">${esc(t.text)}</div>`).join('')||'<span class="done">טופל</span>'}</td><td>${clip('events',e.i,(e.docs||[]).length)} <button class="lnk" data-ee="${esc(e.i)}">עריכה</button></td></tr>`).join('')}</tbody></table></div>`;
function evBtns(v){app.querySelectorAll('[data-ne]').forEach(b=>b.onclick=()=>eventDlg(null,v));app.querySelectorAll('[data-ee]').forEach(b=>b.onclick=()=>eventDlg(b.dataset.ee));app.querySelectorAll('[data-docs]').forEach(b=>b.onclick=()=>docsDlg(b.dataset.docs,b.dataset.l))}
const ef={kind:'',todo:''};
function eventsPage(){
  if(!K){location.hash='';return}
  const all=K.events||[],td=e=>todoOf(e,today()),has=k=>all.filter(e=>td(e).some(t=>t.k===k)),pay=has('pay'),late=pay.filter(e=>td(e).some(t=>t.lvl===3)).length,ch=all.filter(e=>td(e).some(t=>t.k==='ch'&&t.lvl===2));
  const boxes=[['pay','דוחות לתשלום',pay.length,late?`${late} אחרי המועד`:nis(sum(pay.map(e=>({sum:e.sum||0}))))],['ch','לחייב עובד או חברת כוח אדם',ch.length,nis(sum(ch.map(e=>({sum:e.sum||0}))))],['open','תאונות ואירועים פתוחים',has('open').length,''],['state','צריך לעדכן מצב',has('state').length,'']];
  const l=all.filter(e=>(!ef.kind||e.kind===ef.kind)&&(!ef.todo||(ef.todo==='ch'?ch.includes(e):td(e).some(t=>t.k===ef.todo))));
  app.innerHTML=`<div class="top"><h2>דוחות ואירועים</h2><button class="btn" data-ne>הוספת דוח או אירוע</button></div>
  <div class="evs">${boxes.map(([k,t,n,s])=>`<button class="box" data-td="${k}" aria-pressed="${ef.todo===k}"><b>${n}</b><span>${t}</span><small>${s||'&nbsp;'}</small></button>`).join('')}</div>
  <section class="box"><div class="top"><h3>${ef.todo?boxes.find(b=>b[0]===ef.todo)[1]:'כל הרישומים'} (${l.length})</h3><div class="acts">${ef.todo?'<button class="lnk" id="efx">הצגת הכול</button>':''}<select id="ek" aria-label="סוג"><option value="">כל הסוגים</option>${Object.keys(ESTATES).map(k=>`<option ${ef.kind===k?'selected':''}>${k}</option>`).join('')}</select></div></div>${evTable(l,true)}</section>`;
  app.querySelectorAll('[data-td]').forEach(b=>b.onclick=()=>{ef.todo=ef.todo===b.dataset.td?'':b.dataset.td;eventsPage()});if($('efx'))$('efx').onclick=()=>{ef.todo='';eventsPage()};
  $('ek').onchange=e=>{ef.kind=e.target.value;eventsPage()};evBtns('');carBtns();
}
/* a paid fine (or what an accident cost the company) is a cost too, with the same id */
function eventDlg(i,v0=''){
  const k=i?structuredClone(K.events.find(x=>x.i===i)):null,r=k&&K.rows.find(x=>x.i===i),cars=[...D.cars].sort((a,b)=>name(a).localeCompare(name(b),'he')),lb=c=>`${name(c)} ${c.id}`,c0=D.cars.find(c=>c.id===(k?k.v:v0)),x=k||{kind:'דוח',date:today(),driver:c0?.driver||'',state:'לתשלום'};
  const f=form(k?'עריכת דוח או אירוע':'הוספת דוח או אירוע',sel('kind','סוג',Object.keys(ESTATES),x.kind)+sel('v','רכב',[...(c0?[]:['לבחור רכב']),...cars.map(lb)],c0?lb(c0):'לבחור רכב')+inp('date','תאריך האירוע',x.date,'type="date" required')+inp('driver','נהג',x.driver||'')+inp('ref','מספר דוח או תביעה',x.ref||'')+inp('by','מי הוציא / צד ג\'',x.by||'')+inp('what','מה קרה',x.what||'','wide')
   +sel('state','מצב',['',...ESTATES[x.kind]],x.state||'')+inp('sum','סכום',x.sum??'','inputmode="decimal"')+inp('due','לשלם עד',x.due||'','type="date"')+inp('paid','תאריך התשלום',x.paid||'','type="date"')+payIn(k?r?.pay||(x.paid?'':undefined):undefined)
   +sel('chTo','את מי מחייבים',['','העובד','חברת כוח האדם','לא לחייב'],x.chTo||'')+inp('chName','שם החברה או העובד',x.chName||'')+inp('chDone','תאריך החיוב',x.chDone||'','type="date"')+(k?'<div class="w"><button type="button" class="lnk t3" id="drop">מחיקת הרישום</button></div>':filesIn()),async(v,f)=>{
    const c=cars.find(c=>lb(c)===v.v),fine=v.kind==='דוח';if(!c)throw new Error('צריך לבחור רכב');const s=k&&v.sum.trim()===String(k.sum??'')?k.sum??null:num(v.sum);
    if(fine&&v.state==='שולם'&&!v.paid)throw new Error('צריך למלא תאריך תשלום');if(fine&&v.paid&&v.state==='לתשלום')throw new Error('יש תאריך תשלום, אז המצב צריך להיות "שולם"');if(v.paid&&s==null)throw new Error('צריך למלא סכום');
    const old=(a,b)=>a&&a===b?a:a?past(a):'',n={...(k||{i:newId()}),v:c.id,kind:v.kind,date:old(v.date,k?.date),driver:v.driver.trim(),ref:v.ref.trim(),by:v.by.trim(),what:v.what.trim(),sum:s,due:fine?v.due:'',state:v.state,paid:old(v.paid,k?.paid),chTo:fine?v.chTo:'',chName:fine?v.chName.trim():'',chDone:fine?old(v.chDone,k?.chDone):''};
    if(n.chDone&&!['העובד','חברת כוח האדם'].includes(n.chTo))throw new Error('צריך לבחור את מי חייבו');
    const pay=payOf(v),what=[fine?'דוח':v.kind,n.what,n.ref].filter(Boolean).join(', ');let cost=null;
    if(n.paid){const y=withPay({...(r||{i:n.i,what,kind:fine?'דוחות וקנסות':'אחר'}),v:n.v,date:r&&k&&n.paid===k.paid?r.date:n.paid,...(k&&same([k.kind,k.what,k.ref],[n.kind,n.what,n.ref])?{}:{what,kind:fine?'דוחות וקנסות':'אחר'}),sum:s},pay);if(!same(y,r))cost={set:y,...(r?{base:r}:{})}}
    else if(r&&k.paid)cost={del:i};
    if(!k){const fl=[...f.elements.files?.files||[]];if(fl.length)n.docs=await upload(n,fl,eDir(n.kind))}
    return [null,null,null,null,same(n,k)&&!cost?null:{set:n,...(k?{base:k}:{}),...(cost?{cost}:{})}]});
  const E=f.elements,w=()=>{const q=E.kind.value==='דוח';for(const x of ['due','chTo','chName','chDone'])E[x].closest('label').hidden=!q};
  E.kind.onchange=()=>{E.state.innerHTML=['',...ESTATES[E.kind.value]].map(s=>`<option>${s}</option>`).join('');E.state.value=ESTATES[E.kind.value][0];w()};w();
  E.v.onchange=()=>{if(!k){const c=cars.find(c=>lb(c)===E.v.value);E.driver.value=c?.driver||''}};
  if(k)$('drop').onclick=()=>form('מחיקת רישום',`<p class="w">${esc(k.kind)}, ${dmy(k.date)}${k.what?', '+esc(k.what):''}</p><p class="w sub">${[r?`גם הסכום ${nis(r.sum)} יימחק מהעלויות.`:'',k.docs?.length?'המסמכים יוסרו מהדשבורד, והקבצים נשארים בשרפוינט.':''].filter(Boolean).join('<br>')}</p>`,()=>[null,null,null,null,{del:i,base:k,...(r?{cost:{del:i}}:{})}],'מחיקה');
}
/* ---------- payments: find a payment, see the card and the document, mark it closed in the books ---------- */
const pf={q:'',kind:'',pay:'',open:''};
const docsOf=i=>{for(const [l,a] of [['contracts',D.contracts],['services',D.services],['events',K.events]]){const k=(a||[]).find(x=>x.i===i);if(k)return {l,k}}return null};
const payDate=r=>r.paid||r.date, dateTx=r=>r.paid||!/^o\d/.test(r.i)?dmy(payDate(r)):`${dmy(r.date)}<br><span class="sub">תחילת תוקף</span>`;
const hay=r=>{const c=D.cars.find(x=>x.id===r.v),d=docsOf(r.i)?.k;return [r.v,(r.v||'').replace(/-/g,''),c?.nick,c?.model,c?.driver,r.kind,r.what,r.pay,r.sum,Math.round(r.sum),nis(r.sum),dmy(r.date),r.paid&&dmy(r.paid),d?.by,d?.ref,d?.type].filter(x=>x!=null).join(' ').toLowerCase()};
function paysPage(){
  if(!K){location.hash='';return}
  const cards=[...new Set([...(K.pays||[]),...K.rows.map(r=>r.pay).filter(Boolean)])];
  app.innerHTML=`<div class="top"><h2>תשלומים</h2></div><div class="cflt"><label class="q">חיפוש<input id="pq" type="search" value="${esc(pf.q)}" placeholder="מספר רכב, סכום, תאריך או ספק"></label>
  <label>סוג<select data-pf="kind"><option value="">כל הסוגים</option>${KINDS.map(k=>`<option ${pf.kind===k?'selected':''}>${k}</option>`).join('')}</select></label><label>אמצעי תשלום<select data-pf="pay"><option value="">הכול</option>${cards.map(k=>`<option ${pf.pay===k?'selected':''}>${esc(k)}</option>`).join('')}<option value="-" ${pf.pay==='-'?'selected':''}>לא נרשם</option></select></label>
  <label>הנהלת חשבונות<select data-pf="open">${[['','הכול'],['1','עוד לא נסגר'],['2','נסגר']].map(([v,t])=>`<option value="${v}" ${pf.open===v?'selected':''}>${t}</option>`).join('')}</select></label></div><section class="box" id="plist"></section>`;
  const draw=()=>{const w=pf.q.toLowerCase().split(/\s+/).filter(Boolean),l=K.rows.filter(r=>(!pf.kind||r.kind===pf.kind)&&(!pf.pay||(pf.pay==='-'?!r.pay:r.pay===pf.pay))&&(!pf.open||(pf.open==='2')===!!r.book)&&(!w.length||(h=>w.every(x=>h.includes(x)))(hay(r)))).sort((a,b)=>payDate(b).localeCompare(payDate(a)));
    $('plist').innerHTML=`<div class="top"><h3>${l.length} תשלומים, ${nis(sum(l))}</h3></div>${l.length?`<div class="scr"><table><thead><tr><th>תאריך תשלום</th><th>רכב</th><th>עבור</th><th>סכום</th><th>אמצעי תשלום</th><th>מסמך</th><th>הנהלת חשבונות</th></tr></thead><tbody>${l.slice(0,100).map(r=>{const d=docsOf(r.i);return `<tr><td class="n">${dateTx(r)}</td><td>${carTx(r.v)}</td><td>${esc(r.kind)}${r.what&&r.what!==r.kind?`<br><span class="sub">${esc(r.what)}</span>`:''}</td><td class="n"><b>${r.sum.toLocaleString('he-IL',{minimumFractionDigits:2,maximumFractionDigits:2})} ₪</b></td><td><button class="lnk" data-ec="${esc(r.i)}">${esc(r.pay)||'לא נרשם'}</button></td><td>${d?clip(d.l,r.i,(d.k.docs||[]).length):'–'}</td><td>${r.book?`<span class="done">נסגר</span> <span class="sub">${esc(r.book.who)}, ${dmy(r.book.at)}</span> <button class="lnk" data-bk="${esc(r.i)}">ביטול</button>`:`<button class="btn g0" data-bk="${esc(r.i)}">סימון כנסגר</button>`}</td></tr>`}).join('')}</tbody></table></div>${l.length>100?'<p class="sub">מוצגים 100 הראשונים. חיפוש מצמצם את הרשימה.</p>':''}`:'<p class="sub">לא נמצא תשלום מתאים.</p>'}`;
    costBtns();carBtns();app.querySelectorAll('[data-docs]').forEach(b=>b.onclick=()=>docsDlg(b.dataset.docs,b.dataset.l));
    app.querySelectorAll('[data-bk]').forEach(b=>b.onclick=async()=>{if(busy)return;busy=b.disabled=true;const r=K.rows.find(x=>x.i===b.dataset.bk),n={...r};if(r.book)delete n.book;else n.book={who:ME,at:today()};
      try{K=await save(cs,changeCost,{set:n,base:r},ME);toast('נשמר')}catch(e){if(e instanceof Conflict)await load().catch(()=>{});toast(e.message)}finally{busy=false;if($('plist'))draw()}})};
  $('pq').oninput=e=>{pf.q=e.target.value;draw()};app.querySelectorAll('[data-pf]').forEach(s=>s.onchange=()=>{pf[s.dataset.pf]=s.value;draw()});draw();
}
/* service history: a new row (i missing) or an existing one. A newer "טיפול" moves the vehicle's last service, as the button does */
const sKind=t=>t==='טיפול'?t:t==='תיעוד אחר'?'אחר':'תיקון';
function servicesBox(id){
  const l=(D.services||[]).filter(k=>k.v===id).sort((a,b)=>b.date.localeCompare(a.date)),ty=STYPES.filter(t=>l.some(k=>tagsOf(k).includes(t))),amt=k=>K.rows.find(r=>r.i===k.i)?.sum;
  const nw=`<button class="btn" id="news">${dc.ready?'הוספת שורה + קובץ':'הוספת שורה'}</button>`;
  if(!l.length)return `<section class="box"><div class="top"><h3>היסטוריית שירות</h3>${nw}</div><p class="sub">לא נרשמו טיפולים או תיקונים.</p></section>`;
  return `<section class="box"><div class="top"><h3>היסטוריית שירות (${l.length})</h3><div class="acts">${nw}<select id="sv" aria-label="סוג שירות"><option value="">כל הסוגים</option>${ty.map(x=>`<option>${esc(x)}</option>`).join('')}</select></div></div><div class="scr"><table id="svb"><thead><tr><th>תאריך</th><th>סוג</th><th>מה נעשה</th><th>מוסך או ספק</th><th>ק"מ</th>${K?'<th>סכום</th>':''}<th>מסמכים ועריכה</th></tr></thead><tbody>${l.map(k=>`<tr data-ty="${esc(tagsOf(k).join('|'))}"><td class="n">${dmy(k.date)}</td><td>${esc(k.type)}</td><td>${esc(k.what)}</td><td>${esc(k.by)}</td><td class="n">${k.km?k.km.toLocaleString('he-IL'):'–'}</td>${K?`<td class="n">${amt(k)!=null?nis(amt(k)):'–'}</td>`:''}<td>${(n=>n||dc.ready?`<button class="clip ${n?'':'no'}" data-l="services" data-docs="${esc(k.i)}" title="${n?'מסמכים מצורפים':'צירוף מסמך'}" aria-label="${n?`מסמכים מצורפים: ${n}`:'צירוף מסמך'}">${CLIP}${n||'+'}</button>`:'')((k.docs||[]).length)} <button class="lnk" data-es="${esc(k.i)}">עריכה</button></td></tr>`).join('')}</tbody></table></div></section>`}
function serviceDlg(c,i){
  const all=D.services||[],k=i?structuredClone(all.find(x=>x.i===i)):null,r=k&&K?.rows.find(x=>x.i===i),ty=[...new Set([...STYPES,...(k?[k.type]:[])])];
  const car=(rows,was,now)=>{const p={},s=svcAfter(c,rows,was,now);if(s)p.svc=s;if(now?.km>(c.km||0)&&now.km!==was?.km)p.km=now.km;return Object.keys(p).length?{id:c.id,base:structuredClone(c),patch:p}:null};
  const f=form(k?'עריכת שורה':'הוספת שורה להיסטוריית השירות',sel('t','סוג',ty,k?.type||ty[0])+inp('date','תאריך',k?.date||today(),'type="date" required')+inp('by','מוסך או ספק',k?.by||'')+inp('km','קילומטראז\'',k?.km??'','inputmode="numeric"')+inp('what','מה נעשה',k?.what||'','wide')+(K?inp('sum','סכום, אם ידוע',r?.sum??'','inputmode="decimal"')+payIn(r?r.pay||'':undefined):'')+(k?'<div class="w"><button type="button" class="lnk t3" id="drop">מחיקת השורה</button></div>':filesIn())+'<p class="w sub">שורה מסוג "טיפול" שהיא החדשה ביותר מעדכנת גם את תאריך הטיפול האחרון של הרכב.</p>',async(v,f)=>{
    const n={...(k||{i:newId(),v:c.id}),date:past(v.date),type:v.t,by:v.by.trim(),km:num(v.km),what:v.what.trim()},s=K?r&&v.sum.trim()===String(r.sum)?r.sum:num(v.sum):null,w=n.what||n.type;
    if(v.t==='תיעוד אחר'&&!n.what)throw new Error('צריך לכתוב מה מתועד');
    if(!k){const fl=[...f.elements.files?.files||[]];if(fl.length)n.docs=await upload(n,fl,sDir(n.type));return [null,s==null?null:{add:withPay({i:n.i,v:c.id,date:n.date,kind:sKind(n.type),what:w,sum:s},payOf(v))},null,{list:'services',add:n,car:car([...all,n],null,n)}]}
    let cost=null;if(K){if(s==null){if(r)cost={del:i}}else{const x=withPay({...(r||{i,v:c.id}),date:!r||n.date!==k.date?n.date:r.date,kind:!r||n.type!==k.type?sKind(n.type):r.kind,what:!r||n.what!==k.what?w:r.what,sum:s},payOf(v));if(!same(x,r))cost={set:x,...(r?{base:r}:{})}}}
    return [null,cost,null,{list:'services',id:i,base:k,patch:Object.fromEntries(['type','date','by','km','what'].map(x=>[x,n[x]])),car:car(all.map(x=>x.i===i?n:x),k,n)}]});
  if(k)$('drop').onclick=()=>{const p=car(all.filter(x=>x.i!==i),k,null);
    form('מחיקת שורה',`<p class="w">${esc(k.type)}, ${dmy(k.date)}${k.what?', '+esc(k.what):''}</p><p class="w sub">${[r?`גם הסכום ${nis(r.sum)} יימחק מהעלויות.`:'',k.docs?.length?'המסמכים יוסרו מהדשבורד, והקבצים נשארים בשרפוינט.':'',p?.patch.svc?`תאריך הטיפול האחרון של הרכב ישתנה ל-${p.patch.svc.last?dmy(p.patch.svc.last):'ריק'}.`:''].filter(Boolean).join('<br>')}</p>`,()=>[null,r?{del:i}:null,null,{list:'services',id:i,base:k,drop:true,car:p}],'מחיקה')};
}
function service(c){
  const s=c.svc||{};
  form('טיפול במוסך',sel('state','מה המצב',['טיפול בוצע','צריך טיפול','בטיפול'],s.state==='צריך טיפול'?'בטיפול':'טיפול בוצע')+inp('date','תאריך',today(),'type="date" required')+inp('km','קילומטראז\'','','inputmode="numeric"')+inp('by','מוסך או ספק')+inp('note','מה נעשה או מה צריך','','wide')+money('עלות, אם ידועה'),v=>{
    past(v.date);const done=v.state==='טיפול בוצע',n=num(v.sum),km=num(v.km),ns={...s,state:done?'':v.state,note:v.note.trim()||(done?'':s.note)||'',last:done&&v.date>(s.last||'')?v.date:s.last};
    // the odometer of the last service; a newer service without a reading clears the old one, so the next one is not computed from it
    if(done&&v.date>=(s.last||'')){if(km)ns.km=km;else if(v.date>(s.last||''))delete ns.km}
    return [{id:c.id,base:structuredClone(c),patch:{...(km&&km>(c.km||0)?{km}:{}),svc:ns}},...(pay=>[pay,null,done?{list:'services',add:{i:pay?pay.add.i:newId(),v:c.id,date:v.date,type:'טיפול',by:v.by.trim(),km,what:v.note.trim()}}:null])(row(c,v.date,'טיפול',v.note.trim()||'טיפול',n,payOf(v)))]});
}
/* one form for a new cost (r null) and for an existing row. The vehicle can be changed too, and may be empty; litres only for fuel */
const NOCAR='לא משויך לרכב';
function costDlg(r,v0=''){
  const cars=[...D.cars].sort((a,b)=>name(a).localeCompare(name(b),'he')),lb=c=>`${name(c)} ${c.id}`,of=v=>{const c=D.cars.find(x=>x.id===v);return c?lb(c):NOCAR};
  const f=form(r?'עריכת עלות':'הוספת עלות',sel('v','רכב',[NOCAR,...cars.map(lb)],of(r?r.v:v0))+sel('kind','סוג',KINDS,r?.kind||'תיקון')+inp('date','תאריך',r?.date||today(),'type="date" required')+inp('sum','סכום',r?.sum??'','inputmode="decimal" required')+inp('lit','ליטרים',r?.lit??'','inputmode="decimal"')+payIn(r?r.pay||'':undefined)+inp('paid','תאריך התשלום, אם שונה',r?.paid||'','type="date"')+inp('what','פירוט',r?.what||'','wide')
   +(r?.check?`<label class="ck w"><input type="checkbox" name="ok">בדקתי, להסיר את הסימון "${esc(r.check)}"</label>`:'')+(r?'<div class="w"><button type="button" class="lnk t3" id="drop">מחיקת הרישום</button></div>':''),v=>{
    const s=r&&v.sum.trim()===String(r.sum)?r.sum:num(v.sum),l=v.kind!=='דלק'?null:r&&v.lit.trim()===String(r.lit??'')?r.lit??null:num(v.lit),car=cars.find(c=>lb(c)===v.v)?.id||'';if(s==null)throw new Error('צריך להזין סכום');
    const n={...(r||{i:newId()}),v:car,date:r&&v.date===r.date?r.date:past(v.date),kind:v.kind,what:v.what.trim(),sum:s};if(l==null)delete n.lit;else n.lit=l;const py=payOf(v);if(py)n.pay=py;else delete n.pay;if(v.paid)n.paid=v.paid===r?.paid?v.paid:past(v.paid);else delete n.paid;if(v.ok)delete n.check;
    return [null,!r?{add:n}:same(n,r)?null:{set:n,base:r},null,!r&&car&&['טיפול','תיקון'].includes(n.kind)?{list:'services',add:{i:n.i,v:car,date:n.date,type:n.kind,by:'',km:null,what:n.what}}:null]});
  const w=()=>f.elements.lit.closest('label').hidden=f.elements.kind.value!=='דלק';f.elements.kind.onchange=w;w();
  if(r)$('drop').onclick=()=>delCost(r);
}
const delCost=r=>form('מחיקת עלות',`<p class="w">${esc(r.kind)}, ${dmy(r.date)}, ${nis(r.sum)}</p>`,()=>[null,{del:r.i}],'מחיקה');
const costBtns=()=>app.querySelectorAll('[data-ec]').forEach(b=>b.onclick=()=>costDlg(structuredClone(K.rows.find(x=>x.i===b.dataset.ec))));
function editCar(c){
  const x=c||{id:'',nick:'',model:'',brand:'',cat:D.cats[0],driver:'',color:'',lic:'',ins:{},svc:{last:'',every:6,state:'',note:''},test:'',hush:[],note:'',link:'',off:false}, EV={'כל 6 חודשים':6,'כל 12 חודשים':12,'בלי מעקב':0}, dt='type="date"';
  form(c?'עריכת רכב':'רכב חדש',(c?'':inp('id','מספר רישוי','','required placeholder="12-345-67"'))+inp('nick','כינוי',x.nick||'','maxlength="30" placeholder="למשל: הטנדר האדום"')+inp('model','דגם',x.model,'required')+sel('brand','יצרן',['',...Object.keys(D.logos||{}).sort(),...(x.brand&&!D.logos?.[x.brand]?[x.brand]:[])],x.brand||'')+inp('driver','נהג',x.driver)+sel('cat','קטגוריה',x.cat?D.cats:['',...D.cats],x.cat)+inp('color','צבע',x.color)+inp('lic','תוקף רישיון',x.lic,dt)+INS.map((n,i)=>inp('ins'+i,'ביטוח '+n,x.ins[n]||'',dt)).join('')+inp('last','טיפול אחרון',x.svc.last,dt)+sel('every','תדירות טיפול',Object.keys(EV),Object.keys(EV).find(k=>EV[k]===x.svc.every))+inp('skm','ק"מ בטיפול האחרון',x.svc.km??'','inputmode="numeric"')+inp('step','מרווח בין טיפולים, בק"מ',x.svc.step??'','inputmode="numeric" placeholder="10,000"')+inp('test','טסט אחרון',x.test,dt)+inp('km','קילומטראז\'',x.km??'','inputmode="numeric"')+inp('tyre','מידת צמיגים',x.tyre||'','dir="ltr" placeholder="205/55 R16"')+inp('tyreYear','שנת ייצור הצמיגים (DOT)',x.tyreYear??'','inputmode="numeric" placeholder="2023"')+sel('tyreState','מצב הצמיגים',['',...Object.keys(TY)],x.tyreState||'')+inp('link','קישור לתיקיית המסמכים',x.link,'wide type="url"')+inp('note','הערה',x.note,'wide')
   +`<label class="ck w"><input type="checkbox" name="nolic" ${x.hush.includes('lic')?'checked':''}>הרישיון לא מחודש בכוונה, בלי התראה</label><label class="ck w"><input type="checkbox" name="off" ${x.off?'checked':''}>הרכב ירד מהכביש</label>`,v=>{
    if(v.link&&!/^https:\/\//.test(v.link))throw new Error('הקישור צריך להתחיל ב-https://');
    const km=num(v.km),svc={...x.svc,last:v.last,every:EV[v.every]};for(const [k,n] of [['km',num(v.skm)],['step',num(v.step)]])if(n)svc[k]=n;else delete svc[k];
    if(svc.km&&km&&svc.km>km)throw new Error('הק"מ בטיפול האחרון גבוה מהקילומטראז\' של הרכב');
    const p={tyre:v.tyre.trim()||(x.tyre?'':x.tyre),tyreYear:dotYear(v.tyreYear,today()),tyreState:v.tyreState||(x.tyreState?'':x.tyreState),nick:v.nick.trim(),model:v.model.trim(),brand:v.brand,driver:v.driver.trim(),cat:v.cat,color:v.color.trim(),lic:v.lic,ins:{},km,svc,test:v.test,link:v.link,note:v.note.trim(),off:!!v.off,hush:[...x.hush.filter(k=>k!=='lic'),...(v.nolic?['lic']:[])]};
    INS.forEach((n,i)=>{if(v['ins'+i])p.ins[n]=v['ins'+i]});if(same(Object.entries(p.ins).sort(),Object.entries(x.ins).sort()))p.ins=x.ins;
    if(c)return [{id:c.id,base:structuredClone(c),patch:p},null];
    const g=v.id.replace(/\D/g,'');if(![7,8].includes(g.length))throw new Error('מספר רישוי הוא 7 או 8 ספרות');
    return [{id:null,patch:{id:g.length===7?`${g.slice(0,2)}-${g.slice(2,5)}-${g.slice(5)}`:`${g.slice(0,3)}-${g.slice(3,5)}-${g.slice(5)}`,...p}},null]});
}

/* ---------- start ---------- */
new ResizeObserver(()=>document.documentElement.style.setProperty('--hd',document.querySelector('header').offsetHeight+'px')).observe(document.querySelector('header'));
let tt;function toast(m){const t=$('toast');t.textContent=m;t.hidden=false;clearTimeout(tt);tt=setTimeout(()=>t.hidden=true,5000)}
function route(){const h=decodeURIComponent(location.hash.slice(1));document.querySelectorAll('[data-go]').forEach(b=>b.dataset.go===h?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));h==='costs'?costs():h==='events'?eventsPage():h==='pays'?paysPage():h==='photos'?photosPage():h?card(h):home()}
addEventListener('hashchange',()=>{if(D){route();scrollTo(0,0)}});document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>location.hash=b.dataset.go);
// the title: back to the main screen, all vehicles
$('ttl').onclick=()=>{if(!D)return;Object.assign(st,{f:'',cat:null,q:'',off:false});if(location.hash.length>1)location.hash='';else{home();scrollTo(0,0)}};
async function load(){
  const r=await fs.read();let k=null;if(cs)try{k=await cs.read()}catch(e){if(![403,404].includes(e.status))throw e;cs=null}
  D=r.doc;TF=r.tag;K=k&&k.doc;TC=k&&k.tag;$('navc').hidden=!K;document.querySelectorAll('[data-k]').forEach(b=>b.hidden=!K);
  $('asof').textContent=demo?`טיוטה. הנתונים מאודו, נכון ל-${dmy(D.asof)}. שינויים לא נשמרים אחרי סגירת הדף`:'עודכן '+new Date().toLocaleTimeString('he-IL',{hour:'2-digit',minute:'2-digit'});
}
async function poll(){if(busy||document.hidden||$('dlg').open)return;try{if(await fs.tag()!==TF||(cs&&await cs.tag()!==TC)){await load();if(!$('dlg').open)route()}}catch(e){$('asof').textContent='אין חיבור לשרפוינט, ייתכן שהנתונים לא עדכניים'}}
function gate(m,login){app.innerHTML=`<div class="box"><p>${esc(m)}</p>${login?'<button class="btn" id="login">כניסה עם Microsoft</button>':''}</div>`;if(login)$('login').onclick=login}
async function start(){
  if(demo){fs=demoStore(DEMO.fleet);cs=DEMO.costs?demoStore(DEMO.costs):null;ph=demoPhotos();dc=demoDocs();ME='טיוטה';await load();return route()}
  if(!C.fleetId)return gate('הדשבורד עוד לא חובר לקובץ הנתונים.');
  const m=new msal.PublicClientApplication({auth:{clientId:C.clientId,authority:'https://login.microsoftonline.com/'+C.tenantId,redirectUri:C.redirectUri},cache:{cacheLocation:'localStorage'}}),go=()=>m.loginRedirect({scopes:C.scopes});
  try{await m.initialize();const r=await m.handleRedirectPromise();if(r?.account)m.setActiveAccount(r.account)}catch(e){return gate('הכניסה לא הצליחה: '+e.message,go)}
  const a=m.getActiveAccount()||m.getAllAccounts()[0];if(!a)return gate('כדי לראות את הדשבורד נכנסים עם חשבון ה-Microsoft של החברה.',go);
  m.setActiveAccount(a);ME=a.name||a.username;$('who').textContent=ME;
  const token=async()=>{try{return (await m.acquireTokenSilent({scopes:C.scopes,account:a})).accessToken}catch(e){if($('dlg').open)throw new Error('הכניסה פגה. כדאי להעתיק את מה שנכתב ולרענן את הדף');await m.acquireTokenRedirect({scopes:C.scopes,account:a});throw e}};
  fs=graphStore(C,C.fleetId,'cars',token);cs=C.costsId?graphStore(C,C.costsId,'rows',token):null;
  ph=graphPhotos(C,token);dc=graphDocs(C,token);
  try{await load();route()}catch(e){return gate(e.message)}
  setInterval(poll,60000);document.addEventListener('visibilitychange',poll);
}
start();
