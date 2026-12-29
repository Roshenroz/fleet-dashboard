const $=id=>document.getElementById(id), app=$('app'), C=window.CFG||{}, demo=!!window.DEMO;
let D=null, K=null, fs=null, cs=null, ph=null, dc=null, TF=null, TC=null, ME='', busy=false, year=null;      // K = the costs file; null = no access to amounts
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'), today=()=>iso(new Date());
/* Dates that people typed inside a text are shown as DD/MM/YYYY too, when the year is there (יעל 29/12/2026). Display only: fields, links,
   buttons and file names are not touched, and nothing is saved. A date without a year stays as typed: 5.8 can also be metres. */
const TYPED=/(?<![\d.\/-])(?:(\d{1,2})([.\/])(\d{1,2})\2(20\d\d)|(20\d\d)-(\d\d)-(\d\d))(?!\d|[.\/-]\d)/g;
function fullDates(root){
  const fix=n=>{if(n.parentElement?.closest('a,button,textarea,script,style,bdi,[contenteditable]'))return;
    const t=n.data.replace(TYPED,(all,d,_,m,y,y2,m2,d2)=>{d=(d||d2).padStart(2,'0');m=(m||m2).padStart(2,'0');return +m>=1&&+m<=12&&+d>=1&&+d<=31?`${d}/${m}/${y||y2}`:all});if(t!==n.data)n.data=t};
  if(root.nodeType===3)return fix(root);if(root.nodeType!==1)return;
  const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);while(w.nextNode())fix(w.currentNode)}
new MutationObserver(l=>{for(const m of l)for(const n of m.addedNodes)fullDates(n)}).observe(document.body,{childList:true,subtree:true});
const dmy=s=>s?s.split('-').reverse().join('/'):'',   /* every date on the screen is DD/MM/YYYY (יעל 29/12/2026) */
  nis=n=>Math.round(n).toLocaleString('he-IL')+' ₪', sum=a=>a.reduce((t,r)=>t+r.sum,0);
const KINDS=['טיפול','תיקון','ביטוח','רישיון','דלק','כביש 6','דוחות וקנסות','רכישה והעברת בעלות','אחר'], BUY='רכישה והעברת בעלות';
/* columns of the main screen the viewer folded; kept in this browser only */
const folded=new Set((()=>{try{return JSON.parse(localStorage.getItem('fleet-folded'))||[]}catch{return []}})()),foldCol=k=>{folded.has(k)?folded.delete(k):folded.add(k);try{localStorage.setItem('fleet-folded',JSON.stringify([...folded]))}catch{}};
const st={by:'cat',f:'',cat:null,q:'',off:false}, its=c=>items(c,today());
const who=x=>x.k==='lic'?D.owners.lic:x.k==='reg'?D.owners.test:x.k==='svc'?D.owners.svc:D.owners.ins;
const left=x=>x.now?x.name:x.lvl===1?'חסר תאריך':x.hush?'לא לחדש':x.days<0?(x.days===-1?'עבר אתמול':`עבר לפני ${-x.days} ימים`):x.days===0?'היום':x.days===1?'מחר':x.days<=60?`עוד ${x.days} ימים`:'תקין';
const due=(c,n)=>its(c).some(x=>x.lvl>=n&&x.k!=='svc'&&x.k!=='reg'&&!x.hush);      // a licence or an insurance to renew; the test is apart
const F={test:['נדרש טסט',c=>testOf(c,today())?.state==='needed',1],soon:['לחידוש רישיון או ביטוח',c=>due(c,2),1],svc:['לטיפול במוסך',c=>its(c).some(x=>x.k==='svc'&&x.lvl>1),1],miss:['חסרים תאריכים',c=>its(c).some(x=>x.lvl===1),0],'':['רכבים פעילים',()=>true,0]};
const worst=l=>l.length?l.reduce((a,b)=>b.lvl>a.lvl||(b.lvl===a.lvl&&(b.date||'9')<(a.date||'9'))?b:a):null;
/* the order of the list: licence and insurance before service */
const rank=c=>Math.max(0,...its(c).map(x=>x.lvl<2?x.lvl:x.k==='svc'?x.lvl:x.lvl+2));
/* ---------- dials: 240 degrees, low on the left. Colour repeats what the text says ---------- */
const COL=['var(--ok)','var(--mut)','var(--warn)','var(--bad)'], pt=(a,r)=>{const x=(a-90)*Math.PI/180;return (60+r*Math.cos(x)).toFixed(1)+' '+(60+r*Math.sin(x)).toFixed(1)};
const arc=(f,t,r,c,w)=>t-f<.5?'':`<path d="M${pt(f,r)}A${r} ${r} 0 ${t-f>180?1:0} 1 ${pt(t,r)}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="butt"/>`;
function dial(p,col,big,small,red){                                 // p: 0..1 or null (no needle); red: size of the red zone at the low end
  const a=-120+240*Math.min(1,Math.max(0,p??0));
  return `<svg viewBox="0 0 120 108" aria-hidden="true">${arc(-120,120,50,'var(--track)',7)}${red?arc(-120,-120+240*red,56,'var(--bad)',2.5):''}${p==null?'':arc(-120,a,50,col,7)}${[...Array(9)].map((_,i)=>`<path d="M${pt(-120+30*i,44)}L${pt(-120+30*i,i%4?41:38)}" stroke="var(--mut)" stroke-width="${i%4?1:2}"/>`).join('')}
  ${p==null?'':`<path d="M${pt(a,40)}L${pt(a,24)}" stroke="${col}" stroke-width="3.5" stroke-linecap="round"/>`}<text x="60" y="${small?68:72}" font-size="${String(big).length>5?17:String(big).length>3?19:27}">${big}</text>${small?`<text class="u" x="60" y="84" font-size="12">${small}</text>`:''}</svg>`}
/* one watched item as a gauge: how much time is left */
function gauge(n,x,c,note=''){
  if(!x)return `<div class="g">${dial(null,'','–','')}${n}<b>לא במעקב</b>${note}</div>`;
  const full=x.k==='svc'?(c.svc.every||6)*30.4:365, has=x.days!=null&&!x.hush;
  const d=has?dial(x.days/full,COL[x.lvl],Math.abs(x.days),x.days<0?'איחור':'ימים',30/full):x.now?dial(x.lvl?0:1,COL[x.lvl],x.lvl?'!':'✓',''):dial(null,'',x.hush?'–':'?','');
  return `<div class="g">${d}${n}<b class="t${x.lvl}">${x.now||x.hush||!x.date?esc(left(x)):`<bdi>${dmy(x.date)}</bdi>`}</b>${note}</div>`}
const TRAIL='<svg viewBox="0 0 32 24" aria-hidden="true"><path d="M2 5h21v10H2zM23 14h7" fill="none" stroke="#262E40" stroke-width="2.5"/><circle cx="12" cy="18" r="3.5" fill="#262E40"/></svg>';
const logo=(c,xl='')=>{const b=c.brand||'',u=D.logos?.[b];return `<div class="logo ${xl}">${/^data:image\/(png|jpeg|webp);base64,[\w+/=]+$/.test(u||'')?`<img src="${u}" alt="${esc(b)}">`:c.cat==='נגררים'?TRAIL:esc((b||c.model).slice(0,1))}</div>`};
/* a small bookmark in the vehicle's colour, taken from the first colour word */
const PAINT={'לבן':'#FFFFFF','שחור':'#23262D','אדום':'#C8202F','כחול':'#1F5FBF','תכלת':'#7DB9E8','כסף':'#B4BCC6','כסוף':'#B4BCC6','אפור':'#7C838D','בז\'':'#DCC9A3','ירוק':'#2F8F4E','צהוב':'#F2C230','כתום':'#E9782B','חום':'#7A5236','זהב':'#C9A24B','בורדו':'#7B1E32','סגול':'#6D4AA0'};
const paint=c=>Object.keys(PAINT).map(k=>[(c.color||'').indexOf(k),k]).filter(x=>x[0]>=0).sort((a,b)=>a[0]-b[0])[0]?.[1]||'';
const mark=c=>{const k=paint(c);return `<svg class="mk" viewBox="0 0 16 30" role="img" aria-label="${k?'צבע '+esc(c.color):'צבע לא רשום'}"><path d="M1 0V28L8 22L15 28V0" fill="${PAINT[k]||'none'}" stroke="#5C6B89" stroke-width="1.2" stroke-linejoin="round" ${k?'':'stroke-dasharray="3 2"'}/></svg>`};
const name=c=>c.nick||c.model, what=c=>[c.nick?c.model:'',c.color].filter(Boolean).map(esc).join(', ');
const ins1=l=>worst(l.filter(x=>x.k!=='lic'&&x.k!=='reg'&&x.k!=='svc')), get=(l,k)=>l.find(x=>x.k===k);
const testTx=t=>({hush:'לא לחדש',needed:'נדרש טסט',unconfirmed:'בוצע, ממתין לעדכון משרד התחבורה',soon:`נדרש עד <bdi>${dmy(t.next)}</bdi>`,done:`בוצע <bdi>${dmy(t.last)}</bdi>`,none:'לא רשום'})[t.state];
/* the test in the vehicle's card: the dial is the time left until the licence that needs it */
function testGauge(c){const t=testOf(c,today()),d=t.next&&t.lvl<2&&t.state!=='hush'?daysTo(t.next,today()):null;
  return `<div class="g">${t.lvl===3||t.state==='unconfirmed'?dial(0,COL[t.lvl],'!',''):d!=null&&d>=0?dial(d/365,COL[t.state==='none'?1:t.lvl],d,'ימים',30/365):dial(null,'',t.state==='soon'?'!':'–','')}טסט<b class="t${t.lvl} ${t.state}">${testTx(t)}</b>${t.last&&t.state!=='done'?`<div>אחרון: <bdi>${dmy(t.last)}</bdi></div>`:''}${t.state==='done'&&t.next?`<div>הבא עד <bdi>${dmy(t.next)}</bdi></div>`:''}<div>באחריות ${esc(D.owners.test)}</div></div>`}
/* under the service dial: the last service, and the way to change the status */
const svcNote=c=>`${c.svc?.last?`<div>אחרון: <bdi>${dmy(c.svc.last)}</bdi></div>`:''}<button class="lnk" id="sst">עריכת סטטוס</button>`;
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
  const many=new Set(rows.map(gk)).size>1,isF=k=>many&&!st.f&&!q&&folded.has(st.by+':'+k)&&rows.some(c=>gk(c)===k);
  const small=(k,col)=>{const n=N(k);return `<button class="dial" data-f="${k}" aria-pressed="${!st.off&&st.f===k}">${dial(act.length?n/act.length:0,n?col:'var(--ok)',n,'רכבים')}${F[k][0]}</button>`};
  app.innerHTML=`<div class="clu">${small('test','var(--bad)')}${small('soon',act.some(c=>due(c,3))?'var(--bad)':'var(--warn)')}<button class="dial big" data-f="" aria-pressed="${!st.off&&!st.f}">${dial(act.length?ok/act.length:0,'var(--ok)',ok,`מתוך ${act.length}`)}רכבים תקינים</button>${small('svc','var(--warn)')}${small('miss','var(--blue)')}</div>
  <div class="flt"><input id="q" type="search" placeholder="כינוי, צבע, נהג או מספר" aria-label="חיפוש" value="${esc(st.q)}"><div class="chips"><button data-c="*" aria-pressed="${st.cat==null}">כל הקטגוריות</button>${cats.map(k=>`<button data-c="${esc(k)}" aria-pressed="${st.cat===k}">${esc(k)||'ללא קטגוריה'} (${hit.filter(c=>c.cat===k).length})</button>`).join('')}</div>
  <label class="by">סידור <select id="by">${Object.entries({cat:'לפי קטגוריה',color:'לפי צבע',nick:'לפי כינוי',...(K?{cost:'לפי עלות השנה'}:{})}).map(([k,t])=>`<option value="${k}" ${st.by===k?'selected':''}>${t}</option>`).join('')}</select></label>
  <button class="lnk" id="off">${st.off?'חזרה לרכבים הפעילים':`ירדו מהכביש (${D.cars.length-act.length})`}</button><button class="btn" id="add">רכב חדש</button></div>
  <div class="${many?'board':''} ${groups.some(isF)?'fd':''}">${groups.map(k=>{const g=rows.filter(c=>gk(c)===k),bad=g.filter(c=>level(c,today())>1).length,fo=isF(k);return g.length?`<section class="${fo?'fo':''}"><div class="cat">${many?`<button class="fb" data-fo="${esc(st.by+':'+k)}" aria-expanded="${!fo}" title="${fo?'פתיחת העמודה':'קיפול העמודה'}" aria-label="${fo?'פתיחה':'קיפול'}: ${esc(k)||'ללא קטגוריה'}"></button>`:''}<h2>${st.by==='color'&&k?`<i class="sw" style="background:${PAINT[k]}"></i>`:''}${esc(k)||(st.by==='color'?'צבע לא רשום':'ללא קטגוריה')}</h2><span class="cnt">${g.length===1?'רכב אחד':g.length+' רכבים'}${bad?bad===1?', אחד דורש טיפול':`, ${bad} דורשים טיפול`:''}</span></div>${fo?'':`<div class="grid">${g.map(tile).join('')}</div>`}</section>`:''}).join('')||'<p>אין רכבים שמתאימים לסינון.</p>'}</div>`;
  app.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{st.f=b.dataset.f;st.off=false;st.cat=null;home()});
  app.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>{st.cat=b.dataset.c==='*'?null:b.dataset.c;home()});
  app.querySelectorAll('[data-fo]').forEach(b=>b.onclick=()=>{const k=b.dataset.fo;foldCol(k);home();[...app.querySelectorAll('[data-fo]')].find(x=>x.dataset.fo===k)?.focus()});
  app.querySelectorAll('.fo .cat').forEach(c=>c.onclick=e=>{if(!e.target.closest('button'))c.querySelector('button').click()});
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
function addPhoto(c,kind,i){                       // i: an existing picture; its file is replaced only when another one is chosen
  const o=i?structuredClone(D.photos.find(x=>x.i===i)):null;if(o)kind=o.kind;
  const f=form(o?'עריכת תמונה':'הוספת תמונה',sel('kind','מה מצולם',Object.values(KIND),KIND[kind||'car'])+inp('date','תאריך הצילום',o?.date||today(),'type="date" required')+inp('file',o?'החלפת התמונה, אם צריך':'תמונה','',`wide type="file" accept="image/*" ${o?'':'required'}`)+inp('km','קילומטראז\' שמופיע בצילום',o?.km??'','wide inputmode="numeric"'),async v=>{
    const k=Object.keys(KIND).find(x=>KIND[x]===v.kind),km=k==='dash'||!o?num(v.km):null;past(v.date);if(!o&&!v.file?.size)throw new Error('לא נבחרה תמונה');if(k==='dash'&&!km)throw new Error('בצילום של לוח המחוונים צריך לכתוב את הקילומטראז\'');
    if(!o&&km&&c.km&&km<c.km&&v.date>=(c.kmAt||''))throw new Error(`הקילומטראז' נמוך מהאחרון שנרשם (${c.km.toLocaleString('he-IL')})`);
    if(o&&!v.file?.size&&same([o.kind,o.date,o.km??null],[k,v.date,km]))return [null,null];
    const src=o&&!v.file?.size?o.src:await ph.put(await shrink(v.file),`${c.id}_${v.date}_${k}.jpg`);
    if(o){const n={...o,date:v.date,kind:k,src};if(km)n.km=km;else delete n.km;return [null,null,{set:n,base:o}]}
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
const filesIn=k=>dc.ready?inp('files',k?.docs?.length?`הוספת קבצים (כבר מצורפים: ${k.docs.length})`:'צירוף קבצים','','wide type="file" multiple'):'';
const sDir=()=>'טיפולים', eDir=k=>k==='דוח'?'קנסות ודלק':'תאונות ואירועים';
/* the files chosen in a form, uploaded; [] when none */
const newFiles=async(f,k,dir)=>{const l=[...f.elements.files?.files||[]];return l.length?upload({...k,v:k.v||NOCAR},l,dir):[]};
const cDir=k=>['טיפול','תיקון'].includes(k)?sDir():['דוחות וקנסות','דלק','כביש 6'].includes(k)?eDir('דוח'):null;
/* the change that puts files on a row or on the vehicle itself, in the slots of form(); add: new files, del: one to take off */
function docsCh(list,k,add,del){
  const l=[...(k.docs||[]).filter(x=>x!==del),...add];
  return list==='cars'?[{id:k.id,base:structuredClone(k),patch:{docs:l}},null]:list==='rows'?[null,{set:{...k,docs:l},base:k}]:list==='events'?[null,null,null,null,{set:{...k,docs:l},base:k}]:[null,null,null,{list,id:k.i,...(del?{del:del.src}:{docs:add})}];
}
function docsDlg(i,list='contracts'){
  const k=structuredClone(list==='cars'?D.cars.find(x=>x.id===i):(list==='events'||list==='rows'?K:D)[list].find(x=>x.i===i)),dir=list==='cars'?'מסמכי הרכב':list==='events'?eDir(k.kind):list==='services'?sDir():list==='rows'?cDir(k.kind):null,l=k.docs||[];
  const f=form('מסמכים מצורפים',`<p class="w sub">${list==='cars'?`${esc(name(k))}, ${esc(k.id)}`:esc(k.type||k.kind)}${k.to?', עד '+dmy(k.to):k.date?', '+dmy(k.date):''}</p><div class="w">${l.map((d,n)=>`<div class="it"><button type="button" class="lnk doc" data-o="${n}"><bdi>${esc(d.n.replace(/\.[a-z0-9]{2,5}$/i,''))}</bdi></button><button type="button" class="lnk" data-x="${n}">הסרה</button></div>`).join('')||'<p class="sub">עוד לא צורפו מסמכים.</p>'}</div>${dc.ready?inp('files','צירוף מסמכים','','wide type="file" multiple'):''}`,async(v,f)=>{
    const nw=await newFiles(f,list==='cars'?{v:k.id}:{...k,type:k.type||k.kind},dir);if(!nw.length)throw new Error('לא נבחר קובץ');return docsCh(list,k,nw)},'צירוף');
  if(!dc.ready)f.querySelector('[type=submit]').hidden=true;$('no').textContent='סגירה';
  f.querySelectorAll('[data-o]').forEach(b=>b.onclick=()=>openDoc(l[b.dataset.o]).catch(e=>f.querySelector('.er').textContent=e.message));
  f.querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>{const d=l[b.dataset.x];form('הסרת מסמך',`<p class="w">${esc(d.n)}<br><span class="sub">המסמך יוסר מהדשבורד. הקובץ עצמו נשאר בשרפוינט.</span></p>`,()=>docsCh(list,k,[],d),'הסרה')});
}
const what1=r=>r.what+(r.lit!=null?`, ${lit(r.lit)}`:'');
const costKind=t=>t==='רישיון רכב'||t===TEST?'רישיון':/בעלות/.test(t)?BUY:/ביטוח|פנסים|דרכים שירותי/.test(t)?'ביטוח':'אחר';
/* what the change does to the vehicle's own date, in words */
const moved=(c,p)=>!p?'':'test' in p?`תאריך הטסט האחרון של הרכב ישתנה ל-${p.test?dmy(p.test):'ריק'}.`:'lic' in p?`תאריך הרישיון של הרכב ישתנה ל-${p.lic?dmy(p.lic):'ריק'}.`:Object.keys(p.ins).filter(k=>p.ins[k]!==c.ins[k]).map(k=>`תאריך ביטוח ${esc(k)} של הרכב ישתנה ל-${p.ins[k]?dmy(p.ins[k]):'ריק'}.`).join(' ');
function editContract(c,i){
  const k=structuredClone(D.contracts.find(x=>x.i===i)),r=K?.rows.find(x=>x.i===i),ty=[...new Set([k.type,'רישיון רכב',TEST,...INS.map(n=>'ביטוח '+n),...D.contracts.map(x=>x.type)])],carCh=p=>p?{id:c.id,base:structuredClone(c),patch:p}:null;
  const f=form('עריכת שורה',sel('t','סוג',ty,k.type)+inp('by','חברה',k.by)+inp('from','מתאריך',k.from,'type="date"')+inp('to','עד תאריך',k.to,'type="date"')+inp('ref','מספר פוליסה או מסמך',k.ref)+(K?inp('sum','סכום, אם ידוע',r?.sum??'','inputmode="decimal"')+payIn(r?r.pay||'':undefined):'')+sel('off','מצב',['פעיל','בוטל'],k.off?'בוטל':'פעיל')+filesIn(k)+'<div class="w"><button type="button" class="lnk t3" id="drop">מחיקת השורה</button></div>',async(v,f)=>{
    if(v.to&&v.from&&v.to<v.from)throw new Error('"עד תאריך" צריך להיות אחרי "מתאריך"');
    if(v.t===TEST&&v.from!==k.from)past(v.from);const n={...k,type:v.t,from:v.from,to:v.to,by:v.by.trim(),ref:v.ref.trim(),off:v.off==='בוטל'},patch=Object.fromEntries(['type','from','to','by','ref','off'].map(x=>[x,n[x]])),p=datesAfter(c,D.contracts.map(x=>x.i===i?n:x),k,n);
    let cost=null;if(K){const s=num(v.sum);if(s==null){if(r)cost={del:i}}else if(!r)cost=row(c,v.from||today(),costKind(v.t),v.t,s,payOf(v)),cost={set:{...cost.add,i}};else{const x=withPay({...r,sum:s,...(v.t!==k.type?{kind:costKind(v.t),what:v.t}:{})},payOf(v));if(!same(x,r))cost={set:x,base:r}}}
    return [null,cost,null,{id:i,base:k,patch,car:carCh(p),docs:await newFiles(f,n)}]});
  $('drop').onclick=()=>{const p=datesAfter(c,D.contracts.filter(x=>x.i!==i),k,null);
    form('מחיקת שורה',`<p class="w">${esc(k.type)}${k.from?`, מ-${dmy(k.from)}`:''}${k.to?` עד ${dmy(k.to)}`:''}${k.by?', '+esc(k.by):''}</p><p class="w sub">${[r?`גם הסכום ${nis(r.sum)} יימחק מהעלויות.`:'',k.docs?.length?'המסמכים יוסרו מהדשבורד, והקבצים נשארים בשרפוינט.':'',moved(c,p)].filter(Boolean).join('<br>')}</p>`,()=>[null,r?{del:i}:null,null,{id:i,base:k,drop:true,car:carCh(p)}],'מחיקה')};
}
/* any contract, also an old one. A licence or insurance that ends later than what is known moves the dial too, as a renewal does */
function newContract(c){
  const ty=[...new Set(['רישיון רכב',TEST,...INS.map(n=>'ביטוח '+n),...(D.contracts||[]).map(k=>k.type)])].filter(t=>t!=='ללא סוג באודו');
  form('הוספת שורה להיסטוריית החוזים',sel('t','סוג',[...ty,'אחר'],ty[0])+inp('by','חברה')+inp('from','מתאריך','','type="date" required')+inp('to','עד תאריך','','type="date"')+inp('ref','מספר פוליסה או מסמך')+money('סכום, אם ידוע')+filesIn()+'<p class="w sub">ברישיון ובביטוח, תוקף מאוחר מהקיים יעדכן גם את התאריך של הרכב. בטסט, "מתאריך" הוא יום הטסט.</p>',async(v,f)=>{
    if(v.to&&v.to<v.from)throw new Error('"עד תאריך" צריך להיות אחרי "מתאריך"');const n=num(v.sum),lic=v.t==='רישיון רכב',ins=INS.find(x=>'ביטוח '+x===v.t),cur=lic?c.lic:ins&&c.ins[ins];
    const pay=row(c,v.from,costKind(v.t),v.t,n,payOf(v)),k={i:pay?pay.add.i:newId(),v:c.id,type:v.t,from:v.from,to:v.to,by:v.by.trim(),ref:v.ref.trim(),off:false};
    if(v.t===TEST)past(v.from);const p=v.t===TEST?v.from>(c.test||'')?{test:v.from}:{}:v.to&&(lic||ins)&&v.to>(cur||'')?lic?{lic:v.to}:{ins:{...c.ins,[ins]:v.to}}:{};
    const fl=[...f.elements.files?.files||[]];if(fl.length)k.docs=await upload(k,fl);
    return [{id:c.id,base:structuredClone(c),patch:p,contract:k},pay]});
}
/* what the manufacturer recommends: advice next to the dial, every number with its source */
const QT={official:'יצרן',secondary:'מדריך מקצועי',weak:'לאימות במוסך'};
const every=i=>[i.km?`${i.km.toLocaleString('he-IL')} ק"מ`:'',i.months?(i.months%12?`${i.months} חודשים`:i.months===12?'שנה':i.months===24?'שנתיים':`${i.months/12} שנים`):''].filter(Boolean).join(' או ');
function planBox(c){
  if(c.off||c.svc?.every===0)return '';const l=c.plan||[],late=l.filter(i=>beltDue(c,i,today()));
  return `<section class="box"><h3>טיפולים מומלצים לפי היצרן</h3>${late.map(i=>`<p class="t3"><b>רצועת תזמון:</b> לפי ${i.q==='weak'?'מקור לא ודאי':'ההמלצה'} (${every(i)}) המועד כבר עבר. לא מצאתי רישום של החלפה, לבדוק מול המוסך.</p>`).join('')}
  ${l.length?`<div class="scr"><table id="plan"><thead><tr><th>מה</th><th>כל כמה זמן</th><th>הערה</th><th>מקור</th></tr></thead><tbody>${l.map(i=>`<tr><td>${esc(i.name)}</td><td>${every(i)}</td><td>${esc(i.note)}</td><td><a href="${esc(i.src)}" target="_blank" rel="noopener">${QT[i.q]}</a></td></tr>`).join('')}</tbody></table></div><p class="sub">המוקדם מבין השניים. באבק, בחום ובנסיעות קצרות כדאי להקדים. זו המלצה בלבד, שעון הטיפול פועל לפי הנוהל שלכם.</p>`:'<p class="sub">לא נמצאו נתוני יצרן אמינים לדגם הזה. אפשר לקחת אותם מספר הרכב.</p>'}<p class="sub"><b>צמיגים:</b> <a href="https://he.wikisource.org/wiki/תקנות_התעבורה" target="_blank" rel="noopener">לפי התקנות</a> עומק החריצים הוא 2 מ"מ לפחות. מתמונה אי אפשר למדוד, צריך מד עומק.</p></section>`}
const TY={'תקין':0,'לבדוק':2,'להחליף':3}, kmf=n=>`<bdi>${n.toLocaleString('he-IL')}</bdi> ק"מ`;
const FN={nick:'כינוי',tyre:'מידת צמיגים',tyreYear:'שנת ייצור הצמיגים',tyreState:'מצב הצמיגים',contract:'חוזה',service:'שירות',event:'דוח או אירוע',doc:'מסמך',docs:'מסמכי הרכב',year:'שנת ייצור',engine:'מנוע',fuel:'סוג דלק',photo:'תמונה',new:'רכב חדש',model:'דגם',brand:'יצרן',cat:'קטגוריה',off:'ירד מהכביש',driver:'נהג',color:'צבע',lic:'תוקף רישיון',ins:'ביטוחים',svc:'טיפול',test:'טסט אחרון',km:'קילומטראז\'',hush:'לא לחדש',note:'הערה',link:'תיקיית מסמכים',cost:'עלות'};
const show=(k,v)=>v==null||v===''?'ריק':k==='docs'?v.map(d=>d.n).join(', ')||'ריק':k==='link'?'קישור לתיקייה':k==='contract'?typeof v==='string'?v:`${v.type} עד ${dmy(v.to)}`:k==='event'?[v.kind,dmy(v.date),v.state,v.docs?.length?v.docs.length+' מסמכים':''].filter(Boolean).join(', '):k==='service'?typeof v==='string'?v:`${v.type} ${dmy(v.date)}${v.what?', '+v.what:''}`:k==='photo'?`${KIND[v.kind]} ${dmy(v.date)}${v.km?', '+v.km.toLocaleString('he-IL')+' ק"מ':''}`:k==='cost'?`${v.kind} ${dmy(v.date)}, ${nis(v.sum)}${v.docs?.length?`, ${v.docs.length} מסמכים`:''}`:k==='ins'?Object.entries(v).map(([a,b])=>a+' '+dmy(b)).join(', ')||'ריק':k==='svc'?[v.state==='בטיפול'?'בטיפול במוסך':v.state,v.plan&&'נקבע ל-'+dmy(v.plan),v.last&&'אחרון '+dmy(v.last),v.km&&`ב-${v.km.toLocaleString('he-IL')} ק"מ`,v.step&&`כל ${v.step.toLocaleString('he-IL')} ק"מ`,v.note].filter(Boolean).join(', ')||'ריק':k==='hush'?(v.length?'כן':'לא'):v===true?'כן':v===false?'לא':/^\d{4}-\d\d-\d\d$/.test(v)?dmy(v):String(v);
const SEC={fuel:"קילומטראז' ודלק",costs:'עלויות',service:'היסטוריית שירות',contracts:'חוזים, ביטוחים ורישיונות',events:'דוחות ואירועים',photos:'תמונות',info:'פרטי הרכב',log:'היסטוריית שינויים',plan:'טיפולים מומלצים לפי היצרן'};
/* a door to a page: title, the main number, and one line about what is inside */
const door=(h,n,b,x='',w='')=>`<button class="ct ${w}" data-h="${esc(h)}"><span>${n}</span><b>${b}</b>${x}</button>`, note=x=>`<span class="sub">${x}</span>`;
function doors(c,rows,log){
  const id=c.id,y0=addMonths(today(),-12),f=fuelOf(rows,c),yr=rows.filter(r=>r.date>y0&&r.kind!==BUY),sv=(D.services||[]).filter(s=>s.v===id).sort((a,b)=>b.date.localeCompare(a.date)),ct=(D.contracts||[]).filter(k=>k.v===id),live=ct.filter(k=>k.from<=today()&&k.to>=today()).length,ph=(D.photos||[]).filter(p=>p.v===id).length,ev=K?(K.events||[]).filter(e=>e.v===id):[],op=ev.filter(e=>todoOf(e,today()).length).length,bm=byMonth(rows.filter(r=>r.kind!==BUY&&r.date.slice(0,7)<=(lastFuel()||today())),c.off?'':lastFuel()).slice(-12),n=(k,one,many)=>k===1?one:`${k} ${many}`;
  return `<div class="cts big">${K&&f.all.length?door(id+'/fuel',SEC.fuel,`${nis(f.last.s)}`,(f.l.length>1?line(f.l.map(x=>['',x.s,mName(x.k)]),nis,{small:true}):'')+note(`${mName(f.last.k)}${f.avg?`. ממוצע לחודש: ${nis(f.avg)}`:''}`),'w2'):''}${K?door(id+'/costs',SEC.costs,nis(sum(yr)),(bm.length>1?line(bm.map(x=>['',x.s,mName(x.k)]),nis,{small:true}):'')+note(`12 החודשים האחרונים${bm.length>1?`. הגרף עד ${mName(bm.at(-1).k)}`:''}`),'w2'):''}
  ${door(id+'/service',SEC.service,n(sv.length,'רישום אחד','רישומים'),note(sv[0]?`אחרון: ${dmy(sv[0].date)}, ${esc(sv[0].type)}`:'עוד לא נרשם טיפול'))}${door(id+'/contracts',SEC.contracts,`${live} בתוקף`,note(`${ct.length} בסך הכול`))}${K?door(id+'/events',SEC.events,op?n(op,'אחד מחכה לטיפול','מחכים לטיפול'):ev.length?'הכול טופל':'אין',note(ev.length?`${n(ev.length,'רישום אחד','רישומים')}`:'אפשר להוסיף דוח או תאונה')):''}
  ${door(id+'/photos',SEC.photos,ph?n(ph,'תמונה אחת','תמונות'):'אין עדיין',note('צמיגים ולוח מחוונים'))}${door(id+'/info',SEC.info,esc(c.year||'')||'–',note(esc([c.color,c.engine,c.fuel].filter(Boolean).join(', '))||'צבע, מנוע, צמיגים'))}${door(id+'/log',SEC.log,n(log.length,'שינוי אחד','שינויים'),note(log[0]?`אחרון: ${dmy(iso(new Date(log[0].at)))}`:''))}${(c.plan||[]).length?door(id+'/plan',SEC.plan,'לוח הטיפולים',note('להתייעצות')):''}</div>`}
const asBtn=(h,to)=>h.replace(/^<div class="g">/,`<button class="g" data-h="${esc(to)}">`).replace(/<\/div>$/,'</button>');
function card(id,page='',kind=''){
  const c=D.cars.find(x=>x.id===id);if(!c||page&&!SEC[page]||!K&&['fuel','costs','events'].includes(page)){instead(c?id:'');return}
  const l=its(c), rows=K?K.rows.filter(r=>r.v===id).sort((a,b)=>b.date.localeCompare(a.date)):[], log=[...D.log,...(K?K.log:[])].filter(x=>x.id===id).sort((a,b)=>b.at.localeCompare(a.at)), s=c.svc||{};
  const dl=page?[]:fuelDials(c,rows),extra=page||c.off?'':asBtn(dl[0],id+(K?'/fuel':'/info'))+(K?asBtn(dl[1],id+'/fuel'):'');
  const body={'':()=>`${insBox(insights(c,rows))}
  <section class="box"><h3>תוקף וטיפולים</h3>${l.length?`<div class="gs xl">${l.filter(x=>x.k!=='reg').map(x=>gauge(esc(x.now?'טיפול':x.name),x,c,`<div>באחריות ${esc(who(x))}</div>${x.k==='svc'?svcNote(c):''}`)+(x.k==='lic'?testGauge(c):'')).join('')}${l.some(x=>x.k==='svc')?'':gauge('טיפול',null,c,svcNote(c))}${extra}</div>`:'<p class="sub">הרכב ירד מהכביש, ולכן אין מעקב.</p>'}</section>
  ${doors(c,rows,log)}`,fuel:()=>fuelBox(c,rows),costs:()=>costsBox(c,rows,kind),service:()=>servicesBox(id),contracts:()=>contractsBox(id),plan:()=>planBox(c),
  info:()=>`<section class="box"><div class="top"><h3>פרטי הרכב</h3><button class="btn g0" id="edit">עריכה</button></div><dl>${[['קטגוריה',esc(c.cat)],['צבע',esc(c.color)],['שנת ייצור',esc(c.year||'')],['מנוע ודלק',esc([c.engine,c.fuel].filter(Boolean).join(', '))],['מידת צמיגים',c.tyre?`<bdi>${esc(c.tyre)}</bdi>`:''],['שנת ייצור הצמיגים',esc(c.tyreYear||'')],['מצב הצמיגים',c.tyreState?`<b class="t${TY[c.tyreState]??1}">${esc(c.tyreState)}</b>`:''],['קילומטראז\'',c.km?`<bdi class="odo">${Number(c.km).toLocaleString('he-IL')}</bdi>`:''],['טיפול אחרון',s.last?dmy(s.last):''],...(s.plan?[['תאריך מיועד לטיפול',dmy(s.plan)]]:[]),...(s.every===0?[]:[['ק"מ בטיפול האחרון',s.km?kmf(s.km):''],['מרווח בין טיפולים',kmf(s.step||STEP)+(s.step?'':' <span class="sub">(ברירת מחדל)</span>')],['ק"מ לטיפול הבא',nextKm(c)?kmf(nextKm(c)):'<span class="sub">יחושב אחרי שיירשם ק"מ בטיפול האחרון</span>']]),['מה נעשה',esc(s.note)],['טסט אחרון',dmy(c.test)],['משרד התחבורה',c.gov?`רישיון עד ${dmy(c.gov.lic)}, טסט אחרון ${dmy(c.gov.test)} (נבדק ${dmy(c.gov.at)})`:''],['הערה',esc(c.note)],['מסמכי הרכב',clip('cars',c.id,(c.docs||[]).length)],['תיקייה בשרפוינט',/^https:\/\//.test(c.link)?`<a href="${esc(c.link)}" target="_blank" rel="noopener">פתיחת התיקייה</a>`:'']].map(([a,b])=>`<dt>${a}</dt><dd>${b||'<span class="sub">לא רשום</span>'}</dd>`).join('')}</dl></section>`,
  photos:()=>`<section class="box"><div class="top"><h3>תמונות</h3><button class="btn g0" id="photo">הוספת תמונה</button></div>${shots(c,D.photos||[],today()).map(s=>`<div class="it"><div>${KIND[s.k]}</div>${shotTag(s)}<button class="lnk" data-shot="${s.k}">הוספת צילום</button></div>`).join('')}
  <div class="pics">${(D.photos||[]).filter(p=>p.v===id).sort((a,b)=>b.date.localeCompare(a.date)).map(p=>`<figure><button data-big="${esc(p.i)}" aria-label="הגדלת התמונה"><img data-p="${esc(p.i)}" alt="${KIND[p.kind]} ${dmy(p.date)}"></button><figcaption>${KIND[p.kind]}, ${dmy(p.date)}${p.km?`<br>${p.km.toLocaleString('he-IL')} ק"מ`:''} <button class="lnk" data-edp="${esc(p.i)}">עריכה</button> <button class="lnk" data-delp="${esc(p.i)}">מחיקה</button></figcaption></figure>`).join('')}</div></section>`,
  events:()=>`<section class="box"><div class="top"><h3>דוחות ואירועים</h3><button class="btn" data-ne>הוספת דוח או אירוע</button></div>${evTable((K.events||[]).filter(e=>e.v===id),false)}</section>`,
  log:()=>`<section class="box"><h3>היסטוריית שינויים</h3>${log.map(x=>`<div class="it"><div>${FN[x.field]||esc(x.field)}: ${esc(show(x.field,x.old))} ← ${esc(show(x.field,x.new))}</div><span class="sub">${esc(x.who)}, ${dmy(iso(new Date(x.at)))}</span></div>`).join('')||'<p class="sub">עוד לא נעשו שינויים בדשבורד.</p>'}</section>`}[page]();
  app.innerHTML=`${crumb([['כל הרכבים',''],[name(c),id],...(page?[[SEC[page],id+'/'+page]]:[]),...(kind?[[kind]]:[])])}<div class="top fix ${page?'sub1':''}"><div class="who">${mark(c)}${logo(c,page?'':'xl')}<div><h2>${esc(name(c))}</h2><span class="pl">${esc(c.id)}</span> <span class="sub">${c.nick?esc(c.model)+' ':''}${c.driver?'נהג: '+esc(c.driver):''}${c.off?' ירד מהכביש':''}</span></div></div>
  <div class="acts">${page?page==='costs'?'<button class="btn" id="cost">הוספת עלות</button>':'':`${c.off?'':'<button class="btn" id="renew">חידוש רישיון, ביטוח או טסט</button><button class="btn" id="svc">רישום טיפול שבוצע</button>'}${K?'<button class="btn g0" id="cost">הוספת עלות</button>':''}<button class="btn g0" id="dsm">סיכום לנהג</button><button class="btn g0" id="edit">עריכה</button>`}</div></div>
  ${body}`;
  const on=(i,f)=>{if($(i))$(i).onclick=f},each=(s,f)=>app.querySelectorAll(s).forEach(b=>b.onclick=()=>f(b));
  each('[data-fa]',b=>{fAll=!!b.dataset.fa;const y=scrollY;route();scrollTo(0,y);app.querySelector(`[data-fa="${fAll?1:''}"]`).focus({preventScroll:true})});
  on('dsm',()=>location.hash=id+'/driver');on('edit',()=>editCar(c));on('renew',()=>renew(c));on('svc',()=>service(c));on('sst',()=>svcStatus(c));on('cost',()=>costDlg(null,c.id));
  if($('ct'))$('ct').onchange=e=>document.querySelectorAll('#ctb tbody tr').forEach(r=>r.hidden=!!e.target.value&&r.dataset.ty!==e.target.value);
  if($('sv'))$('sv').onchange=e=>document.querySelectorAll('#svb tbody tr').forEach(r=>r.hidden=!!e.target.value&&!r.dataset.ty.split('|').includes(e.target.value));
  on('newk',()=>newContract(c));each('[data-ek]',b=>editContract(c,b.dataset.ek));on('news',()=>serviceDlg(c));evBtns(c.id);each('[data-es]',b=>serviceDlg(c,b.dataset.es));each('[data-ap]',b=>serviceDlg(c,b.dataset.ap,true));
  if(page==='photos'){on('photo',()=>addPhoto(c));each('[data-shot]',b=>addPhoto(c,b.dataset.shot));loadPics()}
  each('[data-big]',b=>{const d=$('dlg');d.innerHTML=`<img class="bigp" alt=""><div class="acts"><button class="btn g0">סגירה</button></div>`;d.querySelector('img').src=b.querySelector('img').src;d.querySelector('button').onclick=()=>d.close();d.showModal()});
  each('[data-edp]',b=>addPhoto(c,'',b.dataset.edp));
  each('[data-delp]',b=>{const p=D.photos.find(x=>x.i===b.dataset.delp);form('מחיקת תמונה',`<p class="w">${KIND[p.kind]}, ${dmy(p.date)}. הקילומטראז' שנרשם ממנה לא ישתנה.</p>`,()=>[null,null,{del:p.i}],'מחיקה')});
  costBtns();
}
/* the whole fleet on one page: how many need something, what stands out, and a line for every vehicle */
let inF='';
function insightsPage(){
  const t0=today(),y0=addMonths(t0,-12),R=K?.rows||[],act=D.cars.filter(c=>!c.off),X=act.map(c=>{const rows=R.filter(r=>r.v===c.id).sort((a,b)=>b.date.localeCompare(a.date)),l=insights(c,rows),yr=rows.filter(r=>r.date>y0&&r.kind!==BUY);return {c,l,m:Math.max(0,...l.map(x=>x.lvl===1?0:x.lvl)),miss:l.some(x=>x.lvl===1),f:fuelOf(rows,c),s:sum(yr),op:K?(K.events||[]).filter(e=>e.v===c.id&&todoOf(e,t0).length).length:0}});
  const T={3:['דחוף',x=>x.m===3,COL[3]],2:['לשים לב',x=>x.m===2,COL[2]],0:['תקינים',x=>!x.m,COL[0]],1:['חסר מידע',x=>x.miss,'var(--blue)']},N=k=>X.filter(T[k][1]).length,link=c=>`<button class="lnk" data-h="${esc(c.id)}">${esc(name(c))}</button>`,lk=c=>link(c)+(act.filter(x=>name(x)===name(c)).length>1?` <span class="sub">(${esc(c.driver)||`<bdi>${esc(c.id)}</bdi>`})</span>`:''),some=l=>l.slice(0,4).map(x=>lk(x.c)).join(', ')+(l.length>4?` ועוד ${l.length-4}`:'');
  const o=[],add=(lvl,t)=>o.push(`<li class="l${lvl}">${t}</li>`),cnt=(l,one,many)=>l.length===1?one:`${l.length} ${many}`;
  const exp=X.filter(x=>its(x.c).some(i=>i.lvl===3&&i.k!=='svc'&&i.k!=='reg'&&!i.hush)),soon=X.filter(x=>its(x.c).some(i=>i.lvl===2&&i.k!=='svc'&&i.k!=='reg'&&!i.hush)),test=X.filter(x=>testOf(x.c,t0).state==='needed'),inG=X.filter(x=>x.c.svc?.state==='בטיפול'),gar=X.filter(x=>!inG.includes(x)&&its(x.c).some(i=>i.k==='svc'&&i.lvl>1));
  if(exp.length)add(3,`רישיון או ביטוח שלא חודש בזמן: ${some(exp)}`);if(test.length)add(3,`נדרש טסט: ${some(test)}`);if(soon.length)add(2,`רישיון או ביטוח שמסתיים תוך 30 יום: ${some(soon)}`);if(inG.length)add(2,`נמצאים עכשיו במוסך: ${some(inG)}`);if(gar.length)add(2,`לטיפול במוסך: ${some(gar)}`);
  let fd='',ct='';
  if(K){const all=byMonth(R.filter(r=>r.kind==='דלק'),'').slice(-12),av=mean(all.map(x=>x.s)),la=all.at(-1),up=la&&av?la.s/av-1:0,hi=X.filter(x=>x.f.up>.2).sort((a,b)=>b.f.up-a.f.up),op=sum(X.map(x=>({sum:x.op}))),tot=sum(X.map(x=>({sum:x.s}))),top=[...X].sort((a,b)=>b.s-a.s).slice(0,3),cm=byMonth(R.filter(r=>r.kind!==BUY&&r.date.slice(0,7)<=lastFuel()),lastFuel()).slice(-12);
    if(op)add(2,`<button class="lnk" data-h="events">${op===1?'דוח או אירוע אחד מחכה':op+' דוחות ואירועים מחכים'} לטיפול</button>`);
    if(hi.length)add(2,`דלק ב${mName(la.k)} יותר מ-20% מעל הממוצע של הרכב: ${some(hi)}`);
    if(tot)add(0,`שלושת הרכבים היקרים ב-12 החודשים האחרונים: ${top.map(x=>`${lk(x.c)} ${nis(x.s)}`).join(', ')}, ${Math.round(sum(top.map(x=>({sum:x.s})))/tot*100)}% מעלות הרכבים הפעילים`);
    if(all.length>2)fd=door('costs/דלק','דלק, כל הצי',nis(la.s),line(all.map(x=>['',x.s,mName(x.k)]),nis,{small:true})+note(`${mName(la.k)}, ${Math.abs(up)<.05?'כמו הממוצע':`${Math.abs(Math.round(up*100))}% ${up>0?'מעל':'מתחת ל'}${up>0?' ה':''}ממוצע`} (${nis(av)})`),'w2');
    if(cm.length>2)ct=door('costs','עלויות, כל הצי',nis(sum(cm.map(x=>({sum:x.s})))),line(cm.map(x=>['',x.s,mName(x.k)]),nis,{small:true})+note(`12 חודשים עד ${mName(cm.at(-1).k)}. ממוצע לחודש: ${nis(mean(cm.map(x=>x.s)))}`),'w2')}
  const nd=X.filter(x=>!x.c.driver),nk=X.filter(x=>!x.c.km&&x.c.svc?.every!==0);if(nd.length)add(1,`${cnt(nd,'רכב אחד בלי','רכבים בלי')} נהג רשום`);if(nk.length)add(1,`${cnt(nk,'רכב אחד בלי','רכבים בלי')} קילומטראז'`);
  const cell=(l,x,o=0)=>`<td class="st" data-v="${['תקין','חסר','לשים לב','דחוף'][l]}" data-o="${({3:0,2:1,1:2,0:3})[l]*1e9+o}"><i class="s${l}"></i>${x}</td>`,dn=d=>d?+d.replace(/-/g,''):0,it=x=>!x?'<td class="sub">–</td>':cell(x.lvl,x.now||x.hush||!x.date?esc(left(x)):`<bdi>${dmy(x.date)}</bdi>`,dn(x.date));
  const rows=X.filter(x=>!inF||T[inF][1](x)).sort((a,b)=>b.m-a.m||b.l.filter(i=>i.lvl>1).length-a.l.filter(i=>i.lvl>1).length||name(a.c).localeCompare(name(b.c),'he'));
  app.innerHTML=`<div class="top"><h2>תובנות</h2><span class="sub">${act.length} רכבים פעילים</span></div>
  <div class="ov"><section class="box"><div class="gs">${[3,2,0,1].map(k=>`<button class="g" data-in="${k}" aria-pressed="${inF===String(k)}">${dial(N(k)/Math.max(1,act.length),N(k)?T[k][2]:'var(--ok)',N(k),'רכבים')}${T[k][0]}</button>`).join('')}</div><p class="sub">דחוף: מועד שעבר. לשים לב: מועד קרוב, דלק חריג או דוח פתוח. לחיצה מסננת את הטבלה.</p>${fd||ct?`<div class="cts big one">${fd}${ct}</div>`:''}</section>
  <section class="box ins"><h3>מה בולט</h3><ul>${o.join('')||'<li>הכול תקין.</li>'}</ul></section></div>
  <section class="box" id="fleet"><div class="top"><h3>${inF?`${T[inF][0]} (${rows.length})`:'כל הרכבים'}</h3>${inF?'<button class="lnk" data-in="">הצגת כל הרכבים</button>':''}</div><div class="scr"><table class="mx"><thead><tr><th>רכב</th><th>נהג</th><th>רישיון</th><th>טסט</th><th>ביטוח</th><th>טיפול</th><th>ק"מ</th>${K?'<th>דלק מול ממוצע</th><th>עלות ב-12 חודשים</th><th>דוחות פתוחים</th>':''}</tr></thead><tbody>${rows.map(({c,m,f,s,op})=>{const l=its(c),q=testOf(c,t0);return `<tr class="r${m}"><td>${link(c)} <bdi class="sub">${esc(c.id)}</bdi></td><td>${esc(c.driver||'')||'<span class="sub">לא רשום</span>'}</td>${it(get(l,'lic'))}${cell(q.lvl,testTx(q),dn(q.next))}${it(ins1(l))}${it(get(l,'svc'))}<td class="n">${c.km?c.km.toLocaleString('he-IL'):'<span class="sub">חסר</span>'}</td>${K?`${f.up==null?'<td class="sub">–</td>':`<td class="n st" data-o="${f.up}"><i class="s${f.up>.2?2:0}"></i>${!f.last.s?'לא תודלק':Math.abs(f.up)<.05?'כמו הממוצע':pc(f.up)}</td>`}<td class="n">${s?nis(s):'–'}</td><td class="n">${op||'–'}</td>`:''}</tr>`}).join('')||'<tr><td colspan="10">אין רכבים כאלה.</td></tr>'}</tbody></table></div></section>`;
  app.querySelectorAll('[data-in]').forEach(b=>b.onclick=()=>{const k=b.dataset.in,y=scrollY;inF=inF===k?'':k;insightsPage();scrollTo(0,y);if(inF)$('fleet').scrollIntoView({behavior:'smooth',block:'nearest'})});
}
/* the filters of the costs page; every box on it follows them */
const cf={kind:'',cat:'',v:'',min:'',max:'',sort:'date'}, lit=n=>Math.round(n).toLocaleString('he-IL')+' ל\'';
const pass=r=>{const c=D.cars.find(x=>x.id===r.v),lim=s=>{const n=parseFloat(s.replace(/[,\s]/g,''));return Number.isFinite(n)?n:null},a=lim(cf.min),b=lim(cf.max);return (!cf.kind||r.kind===cf.kind)&&(!cf.cat||c?.cat===cf.cat)&&(!cf.v||(cf.v==='-'?!r.v:r.v===cf.v))&&(a==null||r.sum>=a)&&(b==null||r.sum<=b)};
/* actual (light blue) against the average (dashed red), oldest on the left. p: [[label, value, tooltip]] */
const HM=['ינואר','פברואר','מרץ','אפריל','מאי','יוני','יולי','אוגוסט','ספטמבר','אוקטובר','נובמבר','דצמבר'], mName=k=>HM[+k.slice(5,7)-1]+' '+k.slice(0,4), mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0;
function line(p,f,{avg=mean(p.map(x=>x[1])),small=false,per='לחודש'}={}){
  const n=p.length,m=Math.max(1,avg,...p.map(x=>x[1]))*1.12,x=i=>(i+.5)/n*100,y=v=>100-Math.max(0,v)/m*100;
  return `<div class="lc ${small?'sm':''}"><div class="lp"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="av" d="M0 ${y(avg).toFixed(2)}H100"/><path class="ac" d="M${p.map((q,i)=>x(i).toFixed(2)+' '+y(q[1]).toFixed(2)).join('L')}"/></svg>
  ${p.map((q,i)=>`<div class="lh" ${small?'':'tabindex="0"'} role="img" aria-label="${esc(q[2])}: ${f(q[1])}"><i style="top:${y(q[1]).toFixed(1)}%"></i><em class="${i>n/2?'e':''}">${esc(q[2])}<br>${f(q[1])}</em></div>`).join('')}</div>${small?'':`<div class="lx">${p.map(q=>`<span>${q[0]}</span>`).join('')}</div>`}</div>${small?'':`<div class="lg"><span><i class="k1"></i>בפועל</span><span><i class="k2"></i>ממוצע ${per}: <b>${f(avg)}</b></span></div>`}`}
/* labels of months: the number, and the year under the first one and under January. A long row shows only January and July */
const mPts=(l,v)=>l.map((x,i)=>{const m=+x.k.slice(5);return [l.length<=12||m===1||m===7?`${m}${!i||m===1?`<small>${x.k.slice(0,4)}</small>`:''}`:'',v(x),mName(x.k)]});
const months=(a,b)=>{const o=[];for(let m=a;m<=b;m=addMonths(m+'-01',1).slice(0,7))o.push(m);return o};
/* money by month, from the first month to `end`; a month with nothing counts as 0 */
function byMonth(rows,end){const m={};for(const r of rows){const k=r.date.slice(0,7),x=m[k]=m[k]||{k,s:0,l:0};x.s+=r.sum;x.l+=r.lit||0}const ks=Object.keys(m).sort();return ks.length?months(ks[0],end>ks.at(-1)?end:ks.at(-1)).map(k=>m[k]||{k,s:0,l:0}):[]}
/* fuel of one vehicle in money: the last month against the average of the last 12 months (3 or more). A vehicle off the road ends at its own last month */
const lastFuel=()=>(K?.rows||[]).filter(r=>r.kind==='דלק').map(r=>r.date.slice(0,7)).sort().at(-1)||'';
function fuelOf(rows,c){const all=byMonth(rows.filter(r=>r.kind==='דלק'),c?.off?'':lastFuel()),l=all.slice(-12),avg=l.length>2?mean(l.map(x=>x.s)):null;return {all,l,last:l.at(-1),avg,up:avg?l.at(-1).s/avg-1:null}}
const pc=n=>`<bdi>${n>0?'+':''}${Math.round(n*100)}%</bdi>`, upTx=f=>f.up==null?'<span class="sub">אין מספיק חודשים</span>':`<b class="t${f.up>.2?3:0}">${pc(f.up)}</b>`;
let fAll=false;
/* three dials: the odometer, the last month of fuel in money, km per litre */
function fuelDials(c,rows){
  const f=fuelOf(rows,c),R=readings(c,D),u=kmUse(R,f.all,today()),to=nextKm(c),kd=c.km?dial(to?(to-c.km)/(c.svc.step||STEP):null,COL[to&&to-c.km<=KMWARN?to<=c.km?3:2:0],c.km.toLocaleString('he-IL'),'ק"מ'):dial(null,'','?','');
  const at=R.find(r=>r.km===c.km)?.date,fc=f.up==null?1:f.up>.2?3:f.up>.05?2:0;
  return [`<div class="g">${kd}קילומטראז'<b>${to?`טיפול ב-<bdi>${to.toLocaleString('he-IL')}</bdi>`:c.km?at?'נכון ל-'+dmy(at):'בלי תאריך קריאה':'לא רשום'}</b></div>`,
  `<div class="g">${f.last&&f.avg?dial(f.last.s/f.avg/2,COL[fc],Math.round(f.last.s).toLocaleString('he-IL'),'₪'):dial(null,'','–','')}${f.last?'דלק ב'+mName(f.last.k):'דלק'}<b class="t${fc===1?0:fc}">${!f.all.length?'אין תדלוקים':f.up==null?'אין מספיק חודשים':Math.abs(f.up)<.05?'כמו הממוצע':pc(f.up)+' מהממוצע'}</b></div>`,
  `<div class="g">${u?dial(u.kmL/20,COL[0],u.kmL.toFixed(1),'ק"מ לליטר'):dial(null,'','?','')}${u?`<b>${u.perKm.toFixed(2)} ₪ לק"מ</b>לפי ${Math.round(u.km).toLocaleString('he-IL')} ק"מ`:'ק"מ לליטר<b>חסרות קריאות</b>צריך שתיים, בהפרש חודש'}</div>`]}
function fuelBox(c,rows){const f=fuelOf(rows,c),l=fAll?f.all:f.l;
  return `<section class="box" id="fbox"><div class="top"><h3>קילומטראז' וצריכת דלק</h3>${f.all.length>12?`<div class="chips"><button data-fa="" aria-pressed="${!fAll}">12 חודשים</button><button data-fa="1" aria-pressed="${fAll}">כל התקופה</button></div>`:''}</div><div class="fu"><div class="gs">${fuelDials(c,rows).join('')}</div>
  ${l.length>1?`<div>${line(mPts(l,x=>x.s),nis)}</div>`:''}</div>${f.all.length?`<p class="sub">סכומים מחשבוניות דור אלון. ב${mName(f.last.k)}: ${lit(f.last.l)}. <button class="lnk" data-h="${esc(c.id)}/costs/דלק">לכל הסכומים בטבלה</button></p>`:''}</section>`}
/* folded tables: closed until they are asked for, and stay as they were left while the page is drawn again */
const folds=new Set(), fold=(id,t,h,open)=>`<details class="fold" data-fold="${id}" ${open||folds.has(id)?'open':''}><summary>${t}</summary>${h}</details>`;
const foldOn=()=>app.querySelectorAll('[data-fold]').forEach(d=>d.querySelector('summary').onclick=()=>folds[d.open?'delete':'add'](d.dataset.fold));
const GROUPS=[['דלק',['דלק'],1],['ביטוח',['ביטוח'],0],['רישיון',['רישיון'],0],['טיפולים ותיקונים',['טיפול','תיקון'],0],['כביש 6',['כביש 6'],1],['אחר',['דוחות וקנסות','אחר'],0],[BUY,[BUY],0]];
const costTable=l=>`<div class="scr"><table><thead><tr><th>תאריך</th><th>סוג</th><th>פירוט</th><th>סכום</th><th></th></tr></thead><tbody>${l.map(r=>`<tr><td class="n">${dmy(r.date)}</td><td>${esc(r.kind)}</td><td>${esc(what1(r))}${r.check?` <span class="tag">${esc(r.check)}</span>`:''}</td><td class="n" data-o="${r.sum}">${nis(r.sum)}</td><td>${costClip(r)}<button class="lnk" data-ec="${esc(r.i)}">עריכה</button></td></tr>`).join('')}</tbody><tfoot><tr><td colspan="3">סך הכול</td><td class="n">${nis(sum(l))}</td><td></td></tr></tfoot></table></div>`;
/* costs of one vehicle: a tile for every kind with its own small chart; a click opens its rows */
function costsBox(c,rows,cg){
  const y0=addMonths(today(),-12),yr=rows.filter(r=>r.date>y0&&r.kind!==BUY),g=GROUPS.map(([n,ks,mo])=>{const l=rows.filter(r=>ks.includes(r.kind));if(!l.length)return null;
    const ys=[...new Set(l.map(r=>r.date.slice(0,4)))].sort(),all=ys.length?[...Array(+ys.at(-1)-ys[0]+1)].map((_,i)=>String(+ys[0]+i)):[],p=mo?byMonth(l,c.off?'':lastFuel()).slice(-12).map(x=>['',x.s,mName(x.k)]):all.map(y=>[y,sum(l.filter(r=>r.date.startsWith(y))),'שנת '+y]);
    return {n,l,p,mo,s:sum(l.filter(r=>r.date>y0)),a:mean(p.map(x=>x[1]))}}).filter(Boolean),on=g.find(x=>x.n===cg);
  const tile=(n,s,h)=>`<button class="ct" data-h="${esc(c.id)}/costs/${esc(n)}"><span>${esc(n)}</span><b>${nis(s)}</b>${h}</button>`;
  if(on||cg==='הכול')return `<section class="box" id="cbox"><div class="top"><h3>${esc(cg)}</h3><div class="bigs">${nis(sum(on?on.l:rows))}</div></div>${on&&on.p.length>1?line(on.mo?mPts(byMonth(on.l,c.off?'':lastFuel()).slice(-12),x=>x.s):on.p,nis,{per:on.mo?'לחודש':'לשנה'}):''}${costTable(on?on.l:rows)}</section>`;
  return `<section class="box" id="cbox"><div class="top"><h3>עלויות</h3><span class="sub">הסכום בכל כרטיס: 12 החודשים האחרונים</span></div>${rows.length?`<div class="cts">${tile('הכול',sum(yr),`<span class="sub">${rows.length} רישומים מאז ${dmy(rows.at(-1).date)}</span>`)}${g.map(x=>tile(x.n,x.s,x.p.length>1?`${line(x.p,nis,{small:true})}<span class="sub">ממוצע ${x.mo?'לחודש':'לשנה'}: ${nis(x.a)}</span>`:`<span class="sub">${esc(x.p[0]?.[2]||'')}: ${nis(sum(x.l))}</span>`)).join('')}</div><p class="sub">לחיצה על כרטיס פותחת את הפירוט שלו.</p>`:'<p class="sub">לא נרשמו עלויות.</p>'}</section>`}
/* what is worth knowing about this vehicle, the urgent first. Every line is computed from the data on this page */
function insights(c,rows){
  const o=[],add=(lvl,t)=>o.push({lvl,t}),t0=today(),y0=addMonths(t0,-12);
  if(!c.off){
    for(const x of its(c))if(x.lvl>1&&!x.hush&&x.k!=='reg')add(x.lvl,x.now?`טיפול: ${esc(x.name)}`:`${esc(x.name)}: ${esc(left(x))} (${dmy(x.date)})`);
    const q=testOf(c,t0);if(q.lvl>1)add(q.lvl,`טסט: ${testTx(q)}`);
    if((c.plan||[]).some(i=>beltDue(c,i,t0)))add(2,'רצועת תזמון: לפי ההמלצה המועד עבר ואין רישום של החלפה. כדאי לשאול במוסך');
    if(['לבדוק','להחליף'].includes(c.tyreState))add(TY[c.tyreState],`צמיגים: ${esc(c.tyreState)}`);
  }
  if(K){
    const n=(K.events||[]).filter(e=>e.v===c.id&&todoOf(e,t0).length).length;if(n)add(2,n===1?'דוח או אירוע אחד מחכה לטיפול':`${n} דוחות ואירועים מחכים לטיפול`);
    const f=fuelOf(rows,c),yr=rows.filter(r=>r.date>y0&&r.kind!==BUY),s=sum(yr);
    if(!c.off&&f.up!=null)add(f.up>.2?2:0,!f.last.s?`לא נרשם תדלוק ב${mName(f.last.k)}`:`דלק ב${mName(f.last.k)}: ${nis(f.last.s)}, ${Math.abs(f.up)<.05?'כמו הממוצע':`${Math.abs(Math.round(f.up*100))}% ${f.up>0?'מעל':'מתחת ל'}${f.up>0?' ה':''}ממוצע`} (${nis(f.avg)} לחודש)`);
    if(s&&!c.off){const by=GROUPS.map(([k,ks])=>[k,sum(yr.filter(r=>ks.includes(r.kind)))]).sort((a,b)=>b[1]-a[1])[0];add(0,`עלות ב-12 החודשים האחרונים: ${nis(s)}. הסעיף הגדול: ${by[0]}, ${Math.round(by[1]/s*100)}%`);
      const p=D.cars.filter(x=>x.cat===c.cat&&x.id!==c.id&&!x.off).map(x=>sum(K.rows.filter(r=>r.v===x.id&&r.date>y0&&r.kind!==BUY))).filter(Boolean);
      if(c.cat&&p.length>1){const d=s/mean(p)-1;if(Math.abs(d)>=.15)add(0,`${Math.abs(Math.round(d*100))}% ${d>0?'יקר':'זול'} מהממוצע של שאר ה${esc(c.cat)} (${nis(mean(p))})`)}}
    for(const w of [...new Set(rows.filter(r=>r.kind==='ביטוח').map(r=>r.what))]){const l=rows.filter(r=>r.kind==='ביטוח'&&r.what===w&&!r.check),[a,b]=l;if(!c.off&&a&&b&&a.date>y0&&Math.abs(daysTo(a.date,b.date)-365)<=45){const d=a.sum/b.sum-1;if(Math.abs(d)>=.1)add(0,`${esc(w)} ${d>0?'התייקר':'הוזל'} ב-${Math.abs(Math.round(d*100))}% בחידוש האחרון, ל-${nis(a.sum)}`)}}
    const fx=yr.filter(r=>r.kind==='תיקון');if(fx.length>1)add(0,`${fx.length} תיקונים ב-12 החודשים האחרונים, ${nis(sum(fx))}`);
  }
  if(!c.off){const m=[!c.driver&&'נהג',!c.km&&'קילומטראז\'',c.svc?.every!==0&&!c.svc?.km&&'ק"מ בטיפול האחרון',!(D.photos||[]).some(p=>p.v===c.id&&p.kind==='dash')&&c.svc?.every!==0&&'צילום לוח מחוונים'].filter(Boolean);if(m.length)add(1,'חסר בכרטיס: '+m.join(', '))}
  const rk={3:0,2:1,0:2,1:3};return o.sort((a,b)=>rk[a.lvl]-rk[b.lvl]);
}
const insBox=l=>l.length?`<section class="box ins" id="ins"><h3>תובנות</h3><ul>${l.map(x=>`<li class="l${x.lvl}">${x.lvl>1?`<b>${x.lvl===3?'דחוף':'לשים לב'}:</b> `:''}${x.t}</li>`).join('')}</ul></section>`:'';
/* a page for the driver: to print, save as PDF, or copy as text. Amounts only when asked for */
let dSum=false;
function driverPage(id){
  const c=D.cars.find(x=>x.id===id);if(!c){instead('');return}
  const rows=K?K.rows.filter(r=>r.v===id):[],f=K?fuelOf(rows,c):null,s=c.svc||{},t=testOf(c,today()),l=its(c),sv=(D.services||[]).filter(k=>k.v===id).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,5),u=f&&kmUse(readings(c,D),f.all,today());
  const todo=[...l.filter(x=>x.lvl>1&&!x.hush&&x.k!=='reg').map(x=>x.now?'טיפול: '+x.name:`${x.name}: ${left(x)}`),...(t&&t.lvl>1?['טסט: '+({needed:'נדרש טסט',unconfirmed:'בוצע, ממתין לעדכון משרד התחבורה',soon:'נדרש עד '+dmy(t.next)})[t.state]]:[]),...shots(c,D.photos||[],today()).filter(x=>x.lvl).map(x=>'לשלוח צילום: '+KIND[x.k])];
  const nx=s.last&&s.every?dmy(addMonths(s.last,s.every)):'',info=[['נהג',c.driver],['קילומטראז\' אחרון',c.km?c.km.toLocaleString('he-IL')+' ק"מ':''],['רישיון רכב עד',dmy(c.lic)],['טסט אחרון',dmy(t?.last||c.test)],...INS.filter(n=>c.ins?.[n]).map(n=>['ביטוח '+n+' עד',dmy(c.ins[n])]),['טיפול אחרון',dmy(s.last)],['טיפול הבא',[nx&&'עד '+nx,nextKm(c)&&'או ב-'+nextKm(c).toLocaleString('he-IL')+' ק"מ'].filter(Boolean).join(' ')],['מידת צמיגים',c.tyre?`\u2066${c.tyre}\u2069`:'']].filter(x=>x[1]);
  const val=x=>dSum?x.s:x.l,vf=dSum?nis:lit,fl=f&&f.l.length>1&&f.avg?f.l:null,av=fl&&mean(fl.map(val)),d=av?val(f.last)/av-1:0,ft=fl?`${mName(f.last.k)}: ${vf(val(f.last))}. ממוצע לחודש: ${vf(av)}${Math.abs(d)>=.05?` (${Math.abs(Math.round(d*100))}% ${d>0?'מעל':'מתחת'})`:''}`+(u?`. ${u.kmL.toFixed(1)} ק"מ לליטר`:''):'';
  const st1=k=>`${dmy(k.date)}, ${k.type}${k.what&&k.what!==k.type?': '+k.what:''}${k.parts?.length?' ('+k.parts.map(p=>p.t).join(', ')+')':''}`;
  app.innerHTML=`${crumb([['כל הרכבים',''],[name(c),id],['סיכום לנהג']])}<div class="top np"><span></span><div class="acts">${fl?`<label class="ck"><input type="checkbox" id="dsum" ${dSum?'checked':''}> דלק בשקלים במקום בליטרים</label>`:''}<button class="btn g0" id="cp">העתקה כטקסט</button><button class="btn" id="pr">הדפסה או שמירה כ-PDF</button></div></div>
  <article class="box dr"><div class="who">${logo(c,'xl')}<div><h2>${esc(name(c))}</h2><span class="pl">${esc(c.id)}</span> <span class="sub">סיכום לנהג, ${dmy(today())}</span></div></div>
  <h3>מה צריך לעשות</h3>${todo.length?`<ul>${todo.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:'<p>הכול מעודכן.</p>'}
  <h3>פרטים ותאריכים</h3><dl>${info.map(([a,b])=>`<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl>
  ${fl?`<h3>צריכת דלק</h3><p>${esc(ft)}</p>${line(mPts(fl,val),vf)}`:''}
  ${sv.length?`<h3>טיפולים אחרונים</h3><ul>${sv.map(k=>`<li>${esc(st1(k))}</li>`).join('')}</ul>`:''}</article>`;
  $('pr').onclick=()=>print();if($('dsum'))$('dsum').onchange=e=>{dSum=e.target.checked;driverPage(id);$('dsum').focus()};
  const text=[`סיכום לנהג: ${name(c)}, ${c.id}`,dmy(today()),'','מה צריך לעשות:',...(todo.length?todo.map(x=>'- '+x):['הכול מעודכן.']),'',...info.map(([a,b])=>`${a}: ${b.replace(/[\u2066\u2069]/g,'')}`),...(ft?['','דלק, '+ft]:[]),...(sv.length?['','טיפולים אחרונים:',...sv.map(k=>'- '+st1(k))]:[])].join('\n');
  $('cp').onclick=async()=>{try{await navigator.clipboard.writeText(text);toast('הטקסט הועתק')}catch(e){const d=$('dlg');d.innerHTML=`<h3>הטקסט להעתקה</h3><textarea rows="14" style="width:100%" readonly></textarea><div class="acts"><button class="btn g0">סגירה</button></div>`;d.querySelector('textarea').value=text;d.querySelector('button').onclick=()=>d.close();d.showModal();d.querySelector('textarea').select()}};
}
function costs(view=''){
  if(!K||view&&!['רכבים','רישומים',...KINDS].includes(view)){instead(K?'costs':'');return}
  const kd=KINDS.includes(view)?view:'';if(kd)cf.kind='';
  const ys=[...new Set([today().slice(0,4),...K.rows.map(r=>r.date.slice(0,4))])].sort().reverse();year=year==='*'||ys.includes(year)?year:today().slice(0,4);
  const inY=K.rows.filter(r=>year==='*'||r.date.startsWith(year)), all=inY.filter(r=>pass(r)&&(!kd||r.kind===kd)), run=cf.kind===BUY||kd===BUY?all:all.filter(r=>r.kind!==BUY), buy=sum(all)-sum(run), on=['kind','cat','v','min','max'].some(k=>cf[k]!==''), yt=year==='*'?'בכל השנים':'ב-'+year;
  const by=KINDS.map(k=>[k,sum(run.filter(r=>r.kind===k))]).filter(x=>x[1]).sort((a,b)=>b[1]-a[1]);
  const mo=year==='*'?[...ys].reverse().map(y=>[y,sum(run.filter(r=>r.date.startsWith(y))),'שנת '+y]):[...Array(12)].map((_,m)=>[m+1,sum(run.filter(r=>+r.date.slice(5,7)===m+1))]);
  const car=[...D.cars,{id:'',model:'לא משויך לרכב'}].map(c=>[c,run.filter(r=>(r.v||'')===c.id)]).filter(x=>x[1].length).sort((a,b)=>sum(b[1])-sum(a[1]));
  const chk=all.filter(r=>r.check), none=on||kd||year==='*'?[]:['טיפול','תיקון','דלק','כביש 6'].filter(k=>!all.some(r=>r.kind===k));
  const F0=K.rows.filter(r=>r.kind==='דלק'&&r.lit!=null), fm=[...new Set(F0.map(r=>r.date.slice(0,7)))].sort(), gap=[];for(let m=fm[0];m&&m<fm.at(-1);m=addMonths(m+'-01',1).slice(0,7))if(!fm.includes(m)&&(year==='*'||m.startsWith(year)))gap.push(m.slice(5)+'/'+m.slice(0,4));
  const fu=kd==='דלק'?car.filter(([c])=>c.id).map(([c,r])=>[c,r.filter(x=>x.kind==='דלק'&&x.lit!=null)]).filter(x=>x[1].length).map(([c,r])=>{const n=r.reduce((t,x)=>t+x.lit,0);return {c,n,s:sum(r),m:new Set(r.map(x=>x.date.slice(0,7))).size,f:fuelOf(F0.filter(x=>x.v===c.id),c)}}).sort((a,b)=>b.s-a.s):[];
  const end=year===today().slice(0,4)?+today().slice(5,7):12,only=kd||cf.kind,mp=year==='*'?mo:mo.slice(0,only==='דלק'&&fm.length&&fm.at(-1).startsWith(year)?+fm.at(-1).slice(5):end).map(([m,n])=>[m,n,HM[m-1]+' '+year]),ml=year==='*'?ys.slice().reverse():months(year+'-01',`${year}-${String(end).padStart(2,'0')}`);
  const lf=F0.length?fm.at(-1):'',kp=k=>{const r=run.filter(x=>x.kind===k);return ml.filter(m=>k!=='דלק'||m.length===4||m<=lf).map(m=>['',sum(r.filter(x=>x.date.startsWith(m))),m.length===4?'שנת '+m:mName(m)])},per=year==='*'?'לשנה':'לחודש',cv=car.filter(x=>x[0].id),cm=Math.max(1,...cv.map(x=>sum(x[1]))),ca=mean(cv.map(x=>sum(x[1])));
  const list=[...all].sort((a,b)=>b.date.localeCompare(a.date)), who1=v=>{const c=D.cars.find(x=>x.id===v);return c?`<button class="lnk" data-id="${esc(v)}">${esc(name(c))}</button> <bdi class="sub">${esc(v)}</bdi>`:'<span class="sub">לא משויך</span>'};
  const opt=(k,l,all)=>`<option value="">${all}</option>${l.map(([v,t])=>`<option value="${esc(v)}" ${cf[k]===v?'selected':''}>${esc(t)}</option>`).join('')}`;
  app.innerHTML=`${view?crumb([['עלויות','costs'],[view]]):''}<div class="top"><h2>${view?esc(view)+', '+yt.replace(/^ב-/,''):'עלויות'}</h2><button class="btn" id="addc">הוספת עלות</button></div>
  <div class="cflt"><label>שנה<select id="yr"><option value="*" ${year==='*'?'selected':''}>כל השנים</option>${ys.map(y=>`<option ${y===year?'selected':''}>${y}</option>`).join('')}</select></label>${kd?'':`<label>סוג<select data-cf="kind">${opt('kind',KINDS.map(k=>[k,k]),'כל הסוגים')}</select></label>`}
  <label>קטגוריה<select data-cf="cat">${opt('cat',D.cats.map(k=>[k,k]),'כל הקטגוריות')}</select></label><label>רכב<select data-cf="v">${opt('v',[...D.cars.filter(c=>!cf.cat||c.cat===cf.cat).map(c=>[c.id,`${name(c)} ${c.id}`]).sort((a,b)=>a[1].localeCompare(b[1],'he')),['-','לא משויך לרכב']],'כל הרכבים')}</select></label>
  <label>מסכום<input data-cf="min" inputmode="decimal" value="${esc(cf.min)}" placeholder="₪"></label><label>עד סכום<input data-cf="max" inputmode="decimal" value="${esc(cf.max)}" placeholder="₪"></label>${on?'<button class="lnk" id="cfx">ניקוי הסינון</button>':''}</div>
  ${view&&!kd?'':`<div class="cols c13"><section class="box"><h3>${on?'סך הכול לפי הסינון':'עלות שוטפת'} ${yt}</h3><div class="bigs">${nis(sum(run))}</div>${buy?`<p class="sub">לא כולל רכישה והעברת בעלות: ${nis(buy)}</p>`:''}${chk.length?`<p class="sub">${chk.length} רישומים מסומנים לבדיקה, בסך ${nis(sum(chk))}.</p>`:''}${none.length?`<p class="sub">לא נרשמו השנה: ${none.join(', ')}.</p>`:''}
</section>
  <section class="box"><h3>${year==='*'?'לפי שנה':'לפי חודש התשלום'}</h3>${mp.length>1?line(mp,nis,{per}):`<p class="sub">${esc(mp[0]?.[2]||'')}: ${nis(mp[0]?.[1]||0)}</p>`}<p class="sub">${!only||only==='ביטוח'||only==='רישיון'?'ביטוח ורישיון נרשמים בחודש שבו התחילו.':''}${year===today().slice(0,4)&&lf&&lf<today().slice(0,7)&&(!(kd||cf.kind)||(kd||cf.kind)==='דלק')?` חשבונית הדלק של ${months(addMonths(lf+'-01',1).slice(0,7),today().slice(0,7)).map(mName).join(' ו')} עוד לא הגיעה.`:''}</p></section></div>`}
  ${view?'':`<div class="cts big two">${by.map(([k,n])=>door('costs/'+k,esc(k),nis(n),ml.length>1?`${line(kp(k),nis,{small:true})}${note(`ממוצע ${per}: ${nis(mean(kp(k).map(x=>x[1])))}`)}`:'')).join('')}${door('costs/רכבים','לפי רכב',`${cv.length} רכבים`,note(cv.length?`הכי יקר: ${esc(name(cv[0][0]))}, ${nis(sum(cv[0][1]))}`:''))}${door('costs/רישומים','כל הרישומים',list.length.toLocaleString('he-IL'),note('בטבלה, עם מיון, סינון ועריכה'))}</div>`}
  ${fu.length?`<section class="box" id="fuel"><h3>מול הממוצע של כל רכב</h3><p class="sub">מחשבוניות דור אלון, כולל תדלוקים שלא משויכים לרכב.${gap.length?` חסרה חשבונית: ${gap.join(', ')}.`:''}</p>${fold('fuel','דלק לפי רכב, בטבלה',`<div class="scr"><table><thead><tr><th>רכב</th><th>סכום</th><th>ממוצע לחודש</th><th>ליטרים</th><th>חודש אחרון</th><th>מול הממוצע שלו</th></tr></thead><tbody>${fu.map(x=>`<tr><td>${who1(x.c.id)}</td><td class="n">${nis(x.s)}</td><td class="n">${nis(x.s/x.m)}</td><td class="n">${lit(x.n)}</td><td class="n">${nis(x.f.last.s)} <span class="sub">(${x.f.last.k.slice(5)}/${x.f.last.k.slice(0,4)})</span></td><td class="n">${upTx(x.f)}</td></tr>`).join('')}</tbody></table></div><p class="sub">באדום: החודש האחרון יקר ביותר מ-20% מהממוצע של אותו רכב ב-12 החודשים האחרונים.</p>`)}</section>`:''}
  ${kd||view==='רכבים'?`<section class="box"><h3>לפי רכב</h3>${cv.length>1?`<div class="vb">${cv.slice(0,10).map(([c,r])=>`<button data-id="${esc(c.id)}"><span>${esc(name(c))} <bdi class="sub">${esc(c.id)}</bdi></span><span class="tr"><i style="width:${sum(r)/cm*100}%"></i><u style="inset-inline-start:${ca/cm*100}%"></u></span><b class="n">${nis(sum(r))}</b></button>`).join('')}</div><div class="lg"><span><i class="k2"></i>ממוצע לרכב: <b>${nis(ca)}</b></span>${cv.length>10?`<span>מוצגים 10 היקרים מתוך ${cv.length}</span>`:''}</div>`:''}
  ${fold('car','כל הרכבים, בטבלה',`<div class="scr"><table><thead><tr><th>רכב</th><th>דלק</th><th>ביטוח</th><th>רישיון</th><th>טיפולים ותיקונים</th><th>אחר</th><th>סך הכול</th></tr></thead><tbody>${car.map(([c,r])=>{const g=(...k)=>sum(r.filter(x=>k.includes(x.kind))),d=g('דלק'),a=g('ביטוח'),b=g('רישיון'),t=g('טיפול','תיקון');return `<tr><td>${c.id?who1(c.id):'לא משויך לרכב'}</td>${[d,a,b,t,sum(r)-d-a-b-t].map(n=>`<td class="n">${Math.round(n)?nis(n):'–'}</td>`).join('')}<td class="n"><b>${nis(sum(r))}</b></td></tr>`}).join('')||'<tr><td colspan="7">אין רישומים שמתאימים לסינון.</td></tr>'}</tbody></table></div>`,cv.length<2)}</section>`:''}
  ${kd||view==='רישומים'?`<section class="box" id="clist">${fold('list',`רישומים (${list.length})`,`<div class="scr"><table><thead><tr><th>תאריך</th><th>רכב</th><th>סוג</th><th>פירוט</th><th>סכום</th><th></th></tr></thead><tbody>${list.map(r=>`<tr><td class="n">${dmy(r.date)}</td><td>${who1(r.v)}</td><td>${esc(r.kind)}</td><td>${esc(what1(r))}${r.check?` <span class="tag">${esc(r.check)}</span>`:''}</td><td class="n" data-o="${r.sum}">${nis(r.sum)}</td><td>${costClip(r)}<button class="lnk" data-ec="${esc(r.i)}">עריכה</button></td></tr>`).join('')}</tbody></table></div>`,on||!kd)}</section>`:''}`;
  foldOn();  costBtns();$('addc').onclick=()=>costDlg(null,cf.v==='-'?'':cf.v);
  $('yr').onchange=e=>{year=e.target.value;costs(view);$('yr').focus()};app.querySelectorAll('[data-id]').forEach(b=>b.onclick=()=>location.hash=b.dataset.id);
  app.querySelectorAll('[data-cf]').forEach(b=>b.onchange=()=>{const k=b.dataset.cf;if((k==='min'||k==='max')&&b.value.trim()&&!/^[\d,. ]+$/.test(b.value)){b.value='';}cf[k]=b.value.trim();if(k==='cat'&&cf.v&&cf.v!=='-'&&D.cars.find(c=>c.id===cf.v)?.cat!==cf.cat&&cf.cat)cf.v='';costs(view);app.querySelector(`[data-cf="${k}"]`).focus({preventScroll:true})});
  if($('cfx'))$('cfx').onclick=()=>{Object.assign(cf,{kind:'',cat:'',v:'',min:'',max:''});costs(view)};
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
  const w=worst(its(c).filter(x=>x.k!=='svc'&&x.k!=='reg')), names=['רישיון','טסט',...INS.map(n=>'ביטוח '+n)];
  const cur=n=>n==='טסט'?'':n==='רישיון'?c.lic:c.ins[n.slice(6)], nxt=n=>n==='טסט'?today():cur(n)?addMonths(cur(n),12):'';
  const first=testOf(c,today())?.state==='needed'?'טסט':w?(w.k==='lic'?'רישיון':'ביטוח '+w.k):'רישיון';
  const f=form('חידוש רישיון, ביטוח או טסט',sel('t','מה חודש',names,first)+inp('until','בתוקף עד',nxt(first),'type="date" required')+money('עלות, אם ידועה')+inp('paid','תאריך התשלום',today(),'type="date" required')+inp('by','חברה')+inp('ref','מספר פוליסה או מסמך')+filesIn(),async(v,f)=>{
    if(v.t==='טסט'){const pay=row(c,v.paid,'רישיון',TEST,num(v.sum),payOf(v)),ct={i:pay?pay.add.i:newId(),v:c.id,type:TEST,from:past(v.until),to:'',by:v.by.trim(),ref:v.ref.trim(),off:false},nw=await newFiles(f,ct);if(pay)pay.add.paid=v.paid;if(nw.length)ct.docs=nw;
      return [{id:c.id,base:structuredClone(c),patch:v.until>(c.test||'')?{test:v.until}:{},contract:ct},pay]}
    if(cur(v.t)&&v.until<=cur(v.t))throw new Error('התוקף החדש צריך להיות אחרי התוקף הקיים, '+dmy(cur(v.t)));
    const lic=v.t==='רישיון',k=lic?'lic':v.t.slice(6),p=lic?{lic:v.until}:{ins:{...c.ins,[k]:v.until}};if((c.hush||[]).includes(k))p.hush=c.hush.filter(x=>x!==k);
    const name=lic?'רישיון רכב':v.t,pay=row(c,v.paid,lic?'רישיון':'ביטוח',name,num(v.sum),payOf(v)),i=pay?pay.add.i:crypto.randomUUID?.()||Date.now()+'-'+Math.random(),d=new Date((cur(v.t)||today())+'T12:00');if(cur(v.t))d.setDate(d.getDate()+1);
    if(pay)pay.add.paid=v.paid;const ct={i,v:c.id,type:name,from:cur(v.t)?iso(d):today(),to:v.until,by:v.by.trim(),ref:v.ref.trim(),off:false},fl=[...f.elements.files?.files||[]];if(fl.length)ct.docs=await upload(ct,fl);
    return [{id:c.id,base:structuredClone(c),patch:p,contract:ct},pay]});
  const E=f.elements,lab=(n,s)=>E[n].closest('label').firstChild.textContent=s,w2=()=>{const q=E.t.value==='טסט';lab('until',q?'תאריך הטסט':'בתוקף עד');lab('by',q?'מכון הטסט':'חברה');lab('ref',q?'מספר אישור':'מספר פוליסה או מסמך')};
  E.t.onchange=()=>{E.until.value=nxt(E.t.value);w2()};w2();
}
/* ---------- fines, accidents and other events ---------- */
const clip=(l,i,n)=>n||dc.ready?`<button class="clip ${n?'':'no'}" data-l="${l}" data-docs="${esc(i)}" title="${n?'מסמכים מצורפים':'צירוף מסמך'}" aria-label="${n?`מסמכים מצורפים: ${n}`:'צירוף מסמך'}">${CLIP}${n||'+'}</button>`:'';
const carTx=v=>{const c=D.cars.find(x=>x.id===v);return c?`<button class="lnk" data-id="${esc(v)}">${esc(name(c))}</button> <bdi class="sub">${esc(v)}</bdi>`:'<span class="sub">לא משויך</span>'};
const carBtns=()=>app.querySelectorAll('[data-id]').forEach(b=>b.onclick=()=>location.hash=b.dataset.id);
const evTable=(l,all)=>!l.length?'<p class="sub">לא נרשמו דוחות או אירועים.</p>':`<div class="scr"><table class="ev"><thead><tr><th>תאריך</th>${all?'<th>רכב</th>':''}<th>סוג</th><th>פרטים</th><th>נהג</th><th>סכום</th><th>מצב</th><th>מה נשאר</th><th>מסמכים ועריכה</th></tr></thead><tbody>${[...l].sort((a,b)=>b.date.localeCompare(a.date)).map(e=>`<tr><td class="n">${dmy(e.date)}</td>${all?`<td>${carTx(e.v)}</td>`:''}<td>${esc(e.kind)}</td><td>${[e.what,e.by,e.ref&&"מס' "+e.ref].filter(Boolean).map(esc).join('<br>')}</td><td>${esc(e.driver)}</td><td class="n">${e.sum!=null?nis(e.sum):'–'}</td><td>${esc(e.state)||'לא עודכן'}${e.chDone?`<br><span class="sub">חויב ${dmy(e.chDone)}${e.chName?', '+esc(e.chName):''}</span>`:''}</td><td>${todoOf(e,today()).map(t=>`<div class="t${t.lvl}">${esc(t.text)}</div>`).join('')||'<span class="done">טופל</span>'}</td><td>${clip('events',e.i,(e.docs||[]).length)} <button class="lnk" data-ee="${esc(e.i)}">עריכה</button></td></tr>`).join('')}</tbody></table></div>`;
function evBtns(v){app.querySelectorAll('[data-ne]').forEach(b=>b.onclick=()=>eventDlg(null,v));app.querySelectorAll('[data-ee]').forEach(b=>b.onclick=()=>eventDlg(b.dataset.ee));app.querySelectorAll('[data-docs]').forEach(b=>b.onclick=()=>docsDlg(b.dataset.docs,b.dataset.l))}
const ef={kind:'',todo:''};
function eventsPage(){
  if(!K){instead('');return}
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
   +sel('chTo','את מי מחייבים',['','העובד','חברת כוח האדם','לא לחייב'],x.chTo||'')+inp('chName','שם החברה או העובד',x.chName||'')+inp('chDone','תאריך החיוב',x.chDone||'','type="date"')+(k?'<div class="w"><button type="button" class="lnk t3" id="drop">מחיקת הרישום</button></div>':'')+filesIn(k),async(v,f)=>{
    const c=cars.find(c=>lb(c)===v.v),fine=v.kind==='דוח';if(!c)throw new Error('צריך לבחור רכב');const s=k&&v.sum.trim()===String(k.sum??'')?k.sum??null:num(v.sum);
    if(fine&&v.state==='שולם'&&!v.paid)throw new Error('צריך למלא תאריך תשלום');if(fine&&v.paid&&v.state==='לתשלום')throw new Error('יש תאריך תשלום, אז המצב צריך להיות "שולם"');if(v.paid&&s==null)throw new Error('צריך למלא סכום');
    const old=(a,b)=>a&&a===b?a:a?past(a):'',n={...(k||{i:newId()}),v:c.id,kind:v.kind,date:old(v.date,k?.date),driver:v.driver.trim(),ref:v.ref.trim(),by:v.by.trim(),what:v.what.trim(),sum:s,due:fine?v.due:'',state:v.state,paid:old(v.paid,k?.paid),chTo:fine?v.chTo:'',chName:fine?v.chName.trim():'',chDone:fine?old(v.chDone,k?.chDone):''};
    if(n.chDone&&!['העובד','חברת כוח האדם'].includes(n.chTo))throw new Error('צריך לבחור את מי חייבו');
    const pay=payOf(v),what=[fine?'דוח':v.kind,n.what,n.ref].filter(Boolean).join(', ');let cost=null;
    if(n.paid){const y=withPay({...(r||{i:n.i,what,kind:fine?'דוחות וקנסות':'אחר'}),v:n.v,date:r&&k&&n.paid===k.paid?r.date:n.paid,...(k&&same([k.kind,k.what,k.ref],[n.kind,n.what,n.ref])?{}:{what,kind:fine?'דוחות וקנסות':'אחר'}),sum:s},pay);if(!same(y,r))cost={set:y,...(r?{base:r}:{})}}
    else if(r&&k.paid)cost={del:i};
    const nw=await newFiles(f,n,eDir(n.kind));if(nw.length)n.docs=[...(k?.docs||[]),...nw];
    return [null,null,null,null,same(n,k)&&!cost?null:{set:n,...(k?{base:k}:{}),...(cost?{cost}:{})}]});
  const E=f.elements,w=()=>{const q=E.kind.value==='דוח';for(const x of ['due','chTo','chName','chDone'])E[x].closest('label').hidden=!q};
  E.kind.onchange=()=>{E.state.innerHTML=['',...ESTATES[E.kind.value]].map(s=>`<option>${s}</option>`).join('');E.state.value=ESTATES[E.kind.value][0];w()};w();
  E.v.onchange=()=>{if(!k){const c=cars.find(c=>lb(c)===E.v.value);E.driver.value=c?.driver||''}};
  if(k)$('drop').onclick=()=>form('מחיקת רישום',`<p class="w">${esc(k.kind)}, ${dmy(k.date)}${k.what?', '+esc(k.what):''}</p><p class="w sub">${[r?`גם הסכום ${nis(r.sum)} יימחק מהעלויות.`:'',k.docs?.length?'המסמכים יוסרו מהדשבורד, והקבצים נשארים בשרפוינט.':''].filter(Boolean).join('<br>')}</p>`,()=>[null,null,null,null,{del:i,base:k,...(r?{cost:{del:i}}:{})}],'מחיקה');
}
/* ---------- payments: find a payment, see the card and the document, mark it closed in the books ---------- */
const pf={q:'',kind:'',pay:'',open:''};
const docsOf=i=>{for(const [l,a] of [['contracts',D.contracts],['services',D.services],['events',K.events]]){const k=(a||[]).find(x=>x.i===i);if(k)return {l,k}}const r=K.rows.find(x=>x.i===i);return r?{l:'rows',k:r}:null};
/* the paperclip of an amount: of the row it belongs to, or its own */
const costClip=r=>{const d=docsOf(r.i);return d?clip(d.l,r.i,(d.k.docs||[]).length)+' ':''};
const payDate=r=>r.paid||r.date, dateTx=r=>r.paid||!/^o\d/.test(r.i)?dmy(payDate(r)):`${dmy(r.date)}<br><span class="sub">תחילת תוקף</span>`;
const hay=r=>{const c=D.cars.find(x=>x.id===r.v),d=docsOf(r.i)?.k;return [r.v,(r.v||'').replace(/-/g,''),c?.nick,c?.model,c?.driver,r.kind,r.what,r.pay,r.sum,Math.round(r.sum),nis(r.sum),dmy(r.date),r.paid&&dmy(r.paid),d?.by,d?.ref,d?.type].filter(x=>x!=null).join(' ').toLowerCase()};
function paysPage(){
  if(!K){instead('');return}
  const cards=[...new Set([...(K.pays||[]),...K.rows.map(r=>r.pay).filter(Boolean)])];
  app.innerHTML=`<div class="top"><h2>תשלומים</h2></div><div class="cflt"><label class="q">חיפוש<input id="pq" type="search" value="${esc(pf.q)}" placeholder="מספר רכב, סכום, תאריך או ספק"></label>
  <label>סוג<select data-pf="kind"><option value="">כל הסוגים</option>${KINDS.map(k=>`<option ${pf.kind===k?'selected':''}>${k}</option>`).join('')}</select></label><label>אמצעי תשלום<select data-pf="pay"><option value="">הכול</option>${cards.map(k=>`<option ${pf.pay===k?'selected':''}>${esc(k)}</option>`).join('')}<option value="-" ${pf.pay==='-'?'selected':''}>לא נרשם</option></select></label>
  <label>הנהלת חשבונות<select data-pf="open">${[['','הכול'],['1','עוד לא נסגר'],['2','נסגר']].map(([v,t])=>`<option value="${v}" ${pf.open===v?'selected':''}>${t}</option>`).join('')}</select></label></div><section class="box" id="plist"></section>`;
  const draw=()=>{const w=pf.q.toLowerCase().split(/\s+/).filter(Boolean),l=K.rows.filter(r=>(!pf.kind||r.kind===pf.kind)&&(!pf.pay||(pf.pay==='-'?!r.pay:r.pay===pf.pay))&&(!pf.open||(pf.open==='2')===!!r.book)&&(!w.length||(h=>w.every(x=>h.includes(x)))(hay(r)))).sort((a,b)=>payDate(b).localeCompare(payDate(a)));
    $('plist').innerHTML=`<div class="top"><h3>${l.length} תשלומים, ${nis(sum(l))}</h3></div>${l.length?`<div class="scr"><table><thead><tr><th>תאריך תשלום</th><th>רכב</th><th>עבור</th><th>סכום</th><th>אמצעי תשלום</th><th>מסמך</th><th>הנהלת חשבונות</th></tr></thead><tbody>${l.map(r=>{const d=docsOf(r.i);return `<tr><td class="n">${dateTx(r)}</td><td>${carTx(r.v)}</td><td data-v="${esc(r.kind)}">${esc(r.kind)}${r.what&&r.what!==r.kind?`<br><span class="sub">${esc(r.what)}</span>`:''}</td><td class="n" data-o="${r.sum}"><b>${r.sum.toLocaleString('he-IL',{minimumFractionDigits:2,maximumFractionDigits:2})} ₪</b></td><td><button class="lnk" data-ec="${esc(r.i)}">${esc(r.pay)||'לא נרשם'}</button></td><td>${d?clip(d.l,r.i,(d.k.docs||[]).length):'–'}</td><td data-v="${r.book?'נסגר':'לא נסגר'}">${r.book?`<span class="done">נסגר</span> <span class="sub">${esc(r.book.who)}, ${dmy(r.book.at)}</span> <button class="lnk" data-bk="${esc(r.i)}">ביטול</button>`:`<button class="btn g0" data-bk="${esc(r.i)}">סימון כנסגר</button>`}</td></tr>`}).join('')}</tbody></table></div>`:'<p class="sub">לא נמצא תשלום מתאים.</p>'}`;
    costBtns();carBtns();app.querySelectorAll('[data-docs]').forEach(b=>b.onclick=()=>docsDlg(b.dataset.docs,b.dataset.l));
    app.querySelectorAll('[data-bk]').forEach(b=>b.onclick=async()=>{if(busy)return;busy=b.disabled=true;const r=K.rows.find(x=>x.i===b.dataset.bk),n={...r};if(r.book)delete n.book;else n.book={who:ME,at:today()};
      try{K=await save(cs,changeCost,{set:n,base:r},ME);toast('נשמר')}catch(e){if(e instanceof Conflict)await load().catch(()=>{});toast(e.message)}finally{busy=false;if($('plist'))draw()}})};
  $('pq').oninput=e=>{pf.q=e.target.value;draw()};app.querySelectorAll('[data-pf]').forEach(s=>s.onchange=()=>{pf[s.dataset.pf]=s.value;draw()});draw();
}
/* service history: a new row (i missing) or an existing one. A newer "טיפול" moves the vehicle's last service, as the button does */
/* the details of one service: `parts` [{p: id, t: text}] in the fleet file; the amounts are in the cost row, `parts` {id: sum} (D-004) */
const partLine=(p,s)=>`<div class="pt" data-p="${esc(p.p)}"><input aria-label="מה הוחלף או נעשה" placeholder="מה הוחלף או נעשה" value="${esc(p.t)}">${K?`<input aria-label="סכום" placeholder="₪" inputmode="decimal" value="${esc(s??'')}">`:''}<button type="button" class="lnk" aria-label="הסרת הפריט">×</button></div>`;
const partsIn=(k,r)=>`<div class="w pts"><span>פירוט הטיפול</span><div id="pts">${(k?.parts||[]).map(p=>partLine(p,r?.parts?.[p.p])).join('')}</div><button type="button" class="lnk" id="addp">+ הוספת פריט</button></div>`;
function partsOn(f){const on=()=>f.querySelectorAll('.pt button').forEach(b=>b.onclick=()=>b.closest('.pt').remove()),add=()=>{f.querySelector('#pts').insertAdjacentHTML('beforeend',partLine({p:newId(),t:''}));on();f.querySelector('.pt:last-child input').focus()};on();f.querySelector('#addp').onclick=add;
  f.querySelector('#pts').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();add()}};return add}
/* {list, sums, total}; a line without text is dropped, unless it has an amount */
function partsOf(f){const list=[],sums={};for(const d of f.querySelectorAll('.pt')){const [a,b]=d.querySelectorAll('input'),t=a.value.trim(),s=num(b?.value);if(!t&&s==null)continue;if(!t)throw new Error('בפירוט הטיפול יש סכום בלי תיאור');list.push({p:d.dataset.p,t});if(s!=null)sums[d.dataset.p]=s}
  const v=Object.values(sums);return {list,sums,total:v.length?Math.round(v.reduce((x,y)=>x+y,0)*100)/100:null}}
const withParts=(r,q)=>{const x={...r};if(Object.keys(q.sums).length)x.parts=q.sums;else delete x.parts;return x};
const partsTx=(k,r)=>k.parts?.length?`<details class="pd"><summary>פירוט (${k.parts.length})</summary><ul>${k.parts.map(p=>`<li>${esc(p.t)}${r?.parts?.[p.p]!=null?`<span class="n">${nis(r.parts[p.p])}</span>`:''}</li>`).join('')}</ul></details>`:'';
const sKind=t=>t==='טיפול'?t:t==='תיעוד אחר'?'אחר':'תיקון';
function servicesBox(id){
  const l=(D.services||[]).filter(k=>k.v===id).sort((a,b)=>b.date.localeCompare(a.date)),ty=STYPES.filter(t=>l.some(k=>tagsOf(k).includes(t))),amt=k=>K.rows.find(r=>r.i===k.i)?.sum;
  const nw=`<button class="btn" id="news">${dc.ready?'הוספת שורה + קובץ':'הוספת שורה'}</button>`;
  if(!l.length)return `<section class="box"><div class="top"><h3>היסטוריית שירות</h3>${nw}</div><p class="sub">לא נרשמו טיפולים או תיקונים.</p></section>`;
  return `<section class="box"><div class="top"><h3>היסטוריית שירות (${l.length})</h3><div class="acts">${nw}<select id="sv" aria-label="סוג שירות"><option value="">כל הסוגים</option>${ty.map(x=>`<option>${esc(x)}</option>`).join('')}</select></div></div><div class="scr"><table id="svb"><thead><tr><th>תאריך</th><th>סוג</th><th>מה נעשה</th><th>מוסך או ספק</th><th>ק"מ</th>${K?'<th>סכום</th>':''}<th>מסמכים ועריכה</th></tr></thead><tbody>${l.map(k=>`<tr data-ty="${esc(tagsOf(k).join('|'))}"><td class="n">${dmy(k.date)}</td><td>${esc(k.type)}</td><td data-v="${esc(k.what||'')}">${esc(k.what)}${partsTx(k,K?.rows.find(r=>r.i===k.i))} <button class="lnk sub" data-ap="${esc(k.i)}">+ פירוט</button></td><td>${esc(k.by)}</td><td class="n">${k.km?k.km.toLocaleString('he-IL'):'–'}</td>${K?`<td class="n">${amt(k)!=null?nis(amt(k)):'–'}</td>`:''}<td>${(n=>n||dc.ready?`<button class="clip ${n?'':'no'}" data-l="services" data-docs="${esc(k.i)}" title="${n?'מסמכים מצורפים':'צירוף מסמך'}" aria-label="${n?`מסמכים מצורפים: ${n}`:'צירוף מסמך'}">${CLIP}${n||'+'}</button>`:'')((k.docs||[]).length)} <button class="lnk" data-es="${esc(k.i)}">עריכה</button></td></tr>`).join('')}</tbody></table></div></section>`}
function serviceDlg(c,i,more){
  const all=D.services||[],k=i?structuredClone(all.find(x=>x.i===i)):null,r=k&&K?.rows.find(x=>x.i===i),ty=[...new Set([...STYPES,...(k?[k.type]:[])])];
  const car=(rows,was,now)=>{const p={},s=svcAfter(c,rows,was,now);if(s)p.svc=s;if(now?.km>(c.km||0)&&now.km!==was?.km)p.km=now.km;return Object.keys(p).length?{id:c.id,base:structuredClone(c),patch:p}:null};
  const f=form(k?'עריכת שורה':'הוספת שורה להיסטוריית השירות',sel('t','סוג',ty,k?.type||ty[0])+inp('date','תאריך',k?.date||today(),'type="date" required')+inp('by','מוסך או ספק',k?.by||'')+inp('km','קילומטראז\'',k?.km??'','inputmode="numeric"')+inp('what','מה נעשה',k?.what||'','wide')+(K?inp('sum','סכום, אם ידוע',r?.sum??'','inputmode="decimal"')+payIn(r?r.pay||'':undefined):'')+partsIn(k,r)+(k?'<div class="w"><button type="button" class="lnk t3" id="drop">מחיקת השורה</button></div>':'')+filesIn(k)+'<p class="w sub">שורה מסוג "טיפול" שהיא החדשה ביותר מעדכנת גם את תאריך הטיפול האחרון של הרכב.</p>',async(v,f)=>{
    const n={...(k||{i:newId(),v:c.id}),date:past(v.date),type:v.t,by:v.by.trim(),km:num(v.km),what:v.what.trim()},q=partsOf(f),s=K?r&&v.sum.trim()===String(r.sum)?r.sum:num(v.sum)??q.total:null,w=n.what||n.type;if(q.list.length||k?.parts)n.parts=q.list;
    if(v.t==='תיעוד אחר'&&!n.what)throw new Error('צריך לכתוב מה מתועד');
    const nw=await newFiles(f,n,sDir());
    if(!k){if(nw.length)n.docs=nw;return [null,s==null?null:{add:withParts(withPay({i:n.i,v:c.id,date:n.date,kind:sKind(n.type),what:w,sum:s},payOf(v)),q)},null,{list:'services',add:n,car:car([...all,n],null,n)}]}
    let cost=null;if(K){if(s==null){if(r)cost={del:i}}else{const x=withParts(withPay({...(r||{i,v:c.id}),date:!r||n.date!==k.date?n.date:r.date,kind:!r||n.type!==k.type?sKind(n.type):r.kind,what:!r||n.what!==k.what?w:r.what,sum:s},payOf(v)),q);if(!same(x,r))cost={set:x,...(r?{base:r}:{})}}}
    return [null,cost,null,{list:'services',id:i,base:k,patch:Object.fromEntries(['type','date','by','km','what','parts'].map(x=>[x,n[x]])),car:car(all.map(x=>x.i===i?n:x),k,n),docs:nw}]});
  const addP=partsOn(f);if(more)addP();
  if(k)$('drop').onclick=()=>{const p=car(all.filter(x=>x.i!==i),k,null);
    form('מחיקת שורה',`<p class="w">${esc(k.type)}, ${dmy(k.date)}${k.what?', '+esc(k.what):''}</p><p class="w sub">${[r?`גם הסכום ${nis(r.sum)} יימחק מהעלויות.`:'',k.docs?.length?'המסמכים יוסרו מהדשבורד, והקבצים נשארים בשרפוינט.':'',p?.patch.svc?`תאריך הטיפול האחרון של הרכב ישתנה ל-${p.patch.svc.last?dmy(p.patch.svc.last):'ריק'}.`:''].filter(Boolean).join('<br>')}</p>`,()=>[null,r?{del:i}:null,null,{list:'services',id:i,base:k,drop:true,car:p}],'מחיקה')};
}
/* where the service stands now: in the garage, booked for a day, and when the last one was. A finished service with its details is service() */
const SST={'רגיל, לפי התאריכים':'','צריך טיפול':'צריך טיפול','בטיפול במוסך':'בטיפול'};
function svcStatus(c){
  const s=c.svc||{},dt='type="date"';
  const f=form('סטטוס טיפול',sel('state','סטטוס',Object.keys(SST),Object.keys(SST).find(k=>SST[k]===(s.state||'')))+inp('plan','תאריך מיועד לטיפול',s.plan||'',dt)+inp('last','תאריך טיפול אחרון',s.last||'',dt)+inp('note','הערה',s.note||'','wide placeholder="למשל: שם המוסך, מה צריך"')+'<p class="w sub">טיפול שהסתיים, עם מוסך, קילומטראז\' ועלות, רושמים בכפתור "רישום טיפול שבוצע".</p>'+filesIn(),async(v,f)=>{
    if(v.last&&v.last!==s.last)past(v.last);
    if(v.plan&&v.plan!==s.plan&&v.plan<today())throw new Error('התאריך המיועד כבר עבר');
    const ns={...s,state:SST[v.state],last:v.last,note:v.note.trim()};if(v.plan)ns.plan=v.plan;else delete ns.plan;
    if(ns.last!==(s.last||''))delete ns.km;      // the odometer belonged to the other service
    const nw=await newFiles(f,{v:c.id},'מסמכי הרכב');
    return [{id:c.id,base:structuredClone(c),patch:{...(same(ns,{...s,state:s.state||'',last:s.last||'',note:s.note||''})?{}:{svc:ns}),...(nw.length?{docs:[...(c.docs||[]),...nw]}:{})}},null]});
  // a newer last service closes what was open; it is seen in the form before saving
  f.last.onchange=()=>{if(f.last.value>(s.last||'')&&f.last.value<=today()){f.state.value=Object.keys(SST)[0];f.plan.value=''}};
}
function service(c){
  const s=c.svc||{};
  const f=form('רישום טיפול שבוצע',inp('date','תאריך הטיפול',today(),'type="date" required')+inp('km','קילומטראז\'','','inputmode="numeric"')+inp('by','מוסך או ספק')+inp('note','מה נעשה','','wide')+money('עלות, אם ידועה')+partsIn()+filesIn(),async(v,f)=>{
    past(v.date);const q=partsOf(f),n=num(v.sum)??q.total,km=num(v.km),newer=v.date>=(s.last||''),ns=newer?{...s,state:'',note:v.note.trim(),last:v.date}:{...s};if(newer)delete ns.plan;
    // the odometer of the last service; a newer service without a reading clears the old one, so the next one is not computed from it
    if(newer){if(km)ns.km=km;else if(v.date>(s.last||''))delete ns.km}
    const nw=await newFiles(f,{v:c.id},sDir());
    return [{id:c.id,base:structuredClone(c),patch:{...(km&&km>(c.km||0)?{km}:{}),svc:ns}},...(pay=>[pay,null,{list:'services',add:{i:pay?pay.add.i:newId(),v:c.id,date:v.date,type:'טיפול',by:v.by.trim(),km,what:v.note.trim(),...(q.list.length?{parts:q.list}:{}),...(nw.length?{docs:nw}:{})}}])((x=>x&&{add:withParts(x.add,q)})(row(c,v.date,'טיפול',v.note.trim()||'טיפול',n,payOf(v))))]});
  partsOn(f);
}
/* one form for a new cost (r null) and for an existing row. The vehicle can be changed too, and may be empty; litres only for fuel */
const NOCAR='לא משויך לרכב';
function costDlg(r,v0=''){
  const cars=[...D.cars].sort((a,b)=>name(a).localeCompare(name(b),'he')),lb=c=>`${name(c)} ${c.id}`,of=v=>{const c=D.cars.find(x=>x.id===v);return c?lb(c):NOCAR};
  const f=form(r?'עריכת עלות':'הוספת עלות',sel('v','רכב',[NOCAR,...cars.map(lb)],of(r?r.v:v0))+sel('kind','סוג',KINDS,r?.kind||'תיקון')+inp('date','תאריך',r?.date||today(),'type="date" required')+inp('sum','סכום',r?.sum??'','inputmode="decimal" required')+inp('lit','ליטרים',r?.lit??'','inputmode="decimal"')+payIn(r?r.pay||'':undefined)+inp('paid','תאריך התשלום, אם שונה',r?.paid||'','type="date"')+inp('what','פירוט',r?.what||'','wide')
   +(r?.check?`<label class="ck w"><input type="checkbox" name="ok">בדקתי, להסיר את הסימון "${esc(r.check)}"</label>`:'')+(r?'<div class="w"><button type="button" class="lnk t3" id="drop">מחיקת הרישום</button></div>':'')+filesIn(r&&(docsOf(r.i)?.k||r)),async(v,f)=>{
    const s=r&&v.sum.trim()===String(r.sum)?r.sum:num(v.sum),l=v.kind!=='דלק'?null:r&&v.lit.trim()===String(r.lit??'')?r.lit??null:num(v.lit),car=cars.find(c=>lb(c)===v.v)?.id||'';if(s==null)throw new Error('צריך להזין סכום');
    const n={...(r||{i:newId()}),v:car,date:r&&v.date===r.date?r.date:past(v.date),kind:v.kind,what:v.what.trim(),sum:s};if(l==null)delete n.lit;else n.lit=l;const py=payOf(v);if(py)n.pay=py;else delete n.pay;if(v.paid)n.paid=v.paid===r?.paid?v.paid:past(v.paid);else delete n.paid;if(v.ok)delete n.check;
    // files go to the service, contract or event the amount belongs to; an amount of its own keeps them itself
    const at=r?docsOf(r.i):null,own=!at||at.l==='rows',nw=await newFiles(f,own?{...n,type:n.kind}:at.k,own?cDir(n.kind):at.l==='events'?eDir(at.k.kind):at.l==='services'?sDir():null),sv=!r&&car&&['טיפול','תיקון'].includes(n.kind);
    if(nw.length&&own&&!sv)n.docs=[...(n.docs||[]),...nw];const ch=[null,!r?{add:n}:same(n,r)?null:{set:n,base:r},null,sv?{list:'services',add:{i:n.i,v:car,date:n.date,type:n.kind,by:'',km:null,what:n.what,...(nw.length?{docs:nw}:{})}}:null];
    if(nw.length&&!own){const x=docsCh(at.l,structuredClone(at.k),nw);ch[3]=x[3];ch[4]=x[4]}return ch});
  const w=()=>f.elements.lit.closest('label').hidden=f.elements.kind.value!=='דלק';f.elements.kind.onchange=w;w();
  if(r)$('drop').onclick=()=>delCost(r);
}
const delCost=r=>form('מחיקת עלות',`<p class="w">${esc(r.kind)}, ${dmy(r.date)}, ${nis(r.sum)}</p>`,()=>[null,{del:r.i}],'מחיקה');
const costBtns=()=>{app.querySelectorAll('[data-ec]').forEach(b=>b.onclick=()=>costDlg(structuredClone(K.rows.find(x=>x.i===b.dataset.ec))));app.querySelectorAll('[data-docs]').forEach(b=>b.onclick=()=>docsDlg(b.dataset.docs,b.dataset.l))};
function editCar(c){
  const x=c||{id:'',nick:'',model:'',brand:'',cat:D.cats[0],driver:'',color:'',lic:'',ins:{},svc:{last:'',every:6,state:'',note:''},test:'',hush:[],note:'',link:'',off:false}, EV={'כל 6 חודשים':6,'כל 12 חודשים':12,'בלי מעקב':0}, dt='type="date"';
  form(c?'עריכת רכב':'רכב חדש',(c?'':inp('id','מספר רישוי','','required placeholder="12-345-67"'))+inp('nick','כינוי',x.nick||'','maxlength="30" placeholder="למשל: הטנדר האדום"')+inp('model','דגם',x.model,'required')+sel('brand','יצרן',['',...Object.keys(D.logos||{}).sort(),...(x.brand&&!D.logos?.[x.brand]?[x.brand]:[])],x.brand||'')+inp('driver','נהג',x.driver)+sel('cat','קטגוריה',x.cat?D.cats:['',...D.cats],x.cat)+inp('color','צבע',x.color)+inp('year','שנת ייצור',x.year??'','inputmode="numeric"')+inp('engine','מנוע',x.engine||'')+inp('fuel','סוג דלק',x.fuel||'')+inp('lic','תוקף רישיון',x.lic,dt)+INS.map((n,i)=>inp('ins'+i,'ביטוח '+n,x.ins[n]||'',dt)).join('')+inp('last','טיפול אחרון',x.svc.last,dt)+sel('every','תדירות טיפול',Object.keys(EV),Object.keys(EV).find(k=>EV[k]===x.svc.every))+inp('skm','ק"מ בטיפול האחרון',x.svc.km??'','inputmode="numeric"')+inp('step','מרווח בין טיפולים, בק"מ',x.svc.step??'','inputmode="numeric" placeholder="10,000"')+inp('test','טסט אחרון',x.test,dt)+inp('km','קילומטראז\'',x.km??'','inputmode="numeric"')+inp('tyre','מידת צמיגים',x.tyre||'','dir="ltr" placeholder="205/55 R16"')+inp('tyreYear','שנת ייצור הצמיגים (DOT)',x.tyreYear??'','inputmode="numeric" placeholder="2023"')+sel('tyreState','מצב הצמיגים',['',...Object.keys(TY)],x.tyreState||'')+inp('link','קישור לתיקיית המסמכים',x.link,'wide type="url"')+inp('note','הערה',x.note,'wide')
   +`<label class="ck w"><input type="checkbox" name="nolic" ${x.hush.includes('lic')?'checked':''}>הרישיון לא מחודש בכוונה, בלי התראה</label><label class="ck w"><input type="checkbox" name="off" ${x.off?'checked':''}>הרכב ירד מהכביש</label>`+filesIn(c),async(v,f)=>{
    if(v.link&&!/^https:\/\//.test(v.link))throw new Error('הקישור צריך להתחיל ב-https://');
    const km=num(v.km),svc={...x.svc,last:v.last,every:EV[v.every]};for(const [k,n] of [['km',num(v.skm)],['step',num(v.step)]])if(n)svc[k]=n;else delete svc[k];
    if(svc.km&&km&&svc.km>km)throw new Error('הק"מ בטיפול האחרון גבוה מהקילומטראז\' של הרכב');
    const p={tyre:v.tyre.trim()||(x.tyre?'':x.tyre),tyreYear:dotYear(v.tyreYear,today()),tyreState:v.tyreState||(x.tyreState?'':x.tyreState),nick:v.nick.trim(),model:v.model.trim(),brand:v.brand,driver:v.driver.trim(),cat:v.cat,color:v.color.trim(),lic:v.lic,ins:{},km,svc,test:v.test,link:v.link,note:v.note.trim(),off:!!v.off,hush:[...x.hush.filter(k=>k!=='lic'),...(v.nolic?['lic']:[])]};
    if(v.year.trim()!==String(x.year??'')){const y=num(v.year);if(y!=null&&!(Number.isInteger(y)&&y>=1980&&y<=+today().slice(0,4)+1))throw new Error('שנת ייצור: 4 ספרות, למשל 2019');p.year=y}
    for(const k of ['engine','fuel'])if(v[k].trim()!==(x[k]||''))p[k]=v[k].trim();
    INS.forEach((n,i)=>{if(v['ins'+i])p.ins[n]=v['ins'+i]});if(same(Object.entries(p.ins).sort(),Object.entries(x.ins).sort()))p.ins=x.ins;
    if(c){const nw=await newFiles(f,{v:c.id},'מסמכי הרכב');if(nw.length)p.docs=[...(c.docs||[]),...nw];return [{id:c.id,base:structuredClone(c),patch:p},null]}
    const g=v.id.replace(/\D/g,'');if(![7,8].includes(g.length))throw new Error('מספר רישוי הוא 7 או 8 ספרות');
    return [{id:null,patch:{id:g.length===7?`${g.slice(0,2)}-${g.slice(2,5)}-${g.slice(5)}`:`${g.slice(0,3)}-${g.slice(3,5)}-${g.slice(5)}`,...p}},null]});
}

/* ---------- start ---------- */
new ResizeObserver(()=>document.documentElement.style.setProperty('--hd',document.querySelector('header').offsetHeight+'px')).observe(document.querySelector('header'));
let tt;function toast(m){const t=$('toast');t.textContent=m;t.hidden=false;clearTimeout(tt);tt=setTimeout(()=>t.hidden=true,5000)}
const here=()=>{try{return decodeURIComponent(location.hash.slice(1))}catch(e){return ''}}, pos={};let trail=[];history.scrollRestoration='manual';
const keep=()=>history.replaceState({...history.state,trail},''),spot=()=>trail.length+' '+trail.at(-1);
const up1=()=>trail.length>1?trail.at(-2):here().split('/').slice(0,-1).join('/');
/* a page that is not there, or not for this person: leaves no step behind */
const instead=h=>{trail.pop();location.replace('#'+h)};
const goBack=()=>trail.length>1?history.back():location.hash=up1();
/* "back" and where we are. p: [[title, page]], the last one is this page */
/* where we are: written in the light row under the header, beside "חזרה" */
const crumb=p=>{$('crs').innerHTML=p.length>1?p.map(([n,h],i)=>i<p.length-1?`<button class="lnk" data-h="${esc(h)}">${esc(n)}</button>`:`<b>${esc(n)}</b>`).join(' / '):'';return ''};
/* a click on a column's title sorts and filters by it. What a cell counts as: data-v (for the filter) and data-o (for the order), else its text.
   The choice is kept for each page while the site is open. Long tables show 30 rows until asked for all */
const TS={},LONG=30,DT=/^(\d{1,2})\/(\d{1,2})\/(\d{4})/,NM=/^[+\-]?[\d,]*\.?\d+\s*(₪|%|\D{1,4})?(\s*\(.*\))?$/;
let popped=null;const pop0=()=>{document.getElementById('pop')?.remove();popped=null};
function gridOn(tb){
  const body=tb.tBodies[0],rows=[...body.rows].filter(r=>r.cells.length>1);tb.dataset.t=1;if(rows.length<2)return;
  const heads=[...tb.tHead.rows[0].cells],names=heads.map(h=>h.textContent.trim()),key=here()+'|'+names.join('|'),S=TS[key]=TS[key]||{sort:null,f:{},all:false};
  const tx=td=>td.textContent.replace(/\s+/g,' ').trim(),val=rows.map(r=>[...r.cells].map(td=>{const v=td.dataset.v??tx(td);return v==='–'?'':v})),ty=names.map((n,c)=>{
    if(!n||/מסמ|מקור/.test(n))return '';if(rows.some(r=>r.cells[c].dataset.v!=null&&r.cells[c].dataset.o!=null))return 'st';const l=val.map(v=>v[c]).filter(Boolean),m=re=>l.length&&l.filter(x=>re.test(x)).length>=l.length*.6;return m(DT)?'date':m(NM)?'num':'text'});
  const ord=rows.map((r,i)=>[...r.cells].map((td,c)=>{const v=val[i][c],d=ty[c]==='date'&&DT.exec(v);if(td.dataset.o!=null)return +td.dataset.o;return ty[c]==='date'?d?+d[3]*1e4+d[2]*100+ +d[1]:null:ty[c]==='num'?NM.test(v)?parseFloat(v.replace(/,/g,'')):null:v||null}));
  const bar=document.createElement('div');bar.className='gb np';tb.closest('.scr').before(bar);const more=document.createElement('button');more.className='lnk';more.onclick=()=>{S.all=!S.all;draw()};tb.closest('.scr').after(more);
  const okF=(f,i,c)=>f.set?.length?f.set.includes(val[i][c]):f.q?val[i][c].toLowerCase().includes(f.q.toLowerCase())||tx(rows[i].cells[c]).toLowerCase().includes(f.q.toLowerCase()):(f.a==null||ord[i][c]!=null&&ord[i][c]>=f.a)&&(f.b==null||ord[i][c]!=null&&ord[i][c]<=f.b);
  const DIR={date:['מהישן לחדש','מהחדש לישן'],num:['מהנמוך לגבוה','מהגבוה לנמוך'],text:["מא' עד ת'","מת' עד א'"],st:['הדחוף קודם','התקין קודם']},si=names.indexOf('סכום'),foot=tb.tFoot?.querySelector('.n'),f0=foot?.textContent;
  const active=f=>f&&(f.set?.length||f.q||f.a!=null||f.b!=null),d8=n=>`${String(n%100).padStart(2,'0')}/${String(Math.floor(n/100)%100).padStart(2,'0')}/${Math.floor(n/1e4)}`;
  const say=(f,c)=>f.set?.length?f.set.length<3?f.set.map(x=>x||'ריק').join(', '):f.set.length+' נבחרו':f.q?`"${f.q}"`:[f.a!=null&&'מ-'+(ty[c]==='date'?d8(f.a):f.a.toLocaleString('he-IL')),f.b!=null&&'עד '+(ty[c]==='date'?d8(f.b):f.b.toLocaleString('he-IL'))].filter(Boolean).join(' ');
  function draw(){
    const ix=rows.map((_,i)=>i),on=Object.entries(S.f).filter(([,f])=>active(f)),hit=ix.filter(i=>on.every(([c,f])=>okF(f,i,+c)));
    if(S.sort){const {c,d}=S.sort;ix.sort((a,b)=>{const x=ord[a][c],y=ord[b][c];return x==null||y==null?(x==null)-(y==null)||a-b:(typeof x==='string'?x.localeCompare(y,'he',{numeric:true}):x-y)*d||a-b})}
    const h=new Set(hit);let n=0;for(const i of ix){body.append(rows[i]);rows[i].classList.toggle('off',!h.has(i)||!S.all&&++n>LONG)}
    heads.forEach((th,c)=>{if(!ty[c])return;const s=S.sort?.c===c?S.sort.d:0;th.setAttribute('aria-sort',s?s>0?'ascending':'descending':'none');th.innerHTML=`<button class="thb ${active(S.f[c])?'on':''}" aria-haspopup="dialog">${esc(names[c])}<i>${s?s>0?'▲':'▼':active(S.f[c])?'●':'▾'}</i></button>`;th.firstChild.onclick=e=>{e.stopPropagation();const was=popped;pop0();if(was!==th)menu(th,c)}});
    const tot=si>=0?hit.reduce((s,i)=>s+(ord[i][si]||0),0):0;if(foot)foot.textContent=on.length?nis(tot):f0;
    bar.innerHTML=on.length||S.sort?`${on.length?`<b>${hit.length} מתוך ${rows.length}${si>=0?', '+nis(tot):''}</b>`:''}${S.sort?`<button data-x="s" aria-label="ביטול המיון">מיון: ${esc(names[S.sort.c])}, ${DIR[ty[S.sort.c]][S.sort.d>0?0:1]} ×</button>`:''}${on.map(([c,f])=>`<button data-x="${c}" aria-label="ביטול הסינון">${esc(names[c])}: ${esc(say(f,c))} ×</button>`).join('')}${on.length+!!S.sort>1?'<button class="lnk" data-x="*">ניקוי הכול</button>':''}`:'<span class="sub">לחיצה על כותרת של עמודה: מיון וסינון</span>';
    bar.querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>{const x=b.dataset.x;if(x==='s'||x==='*')S.sort=null;if(x==='*')S.f={};else delete S.f[x];pop0();draw()});
    more.hidden=hit.length<=LONG;more.textContent=S.all?`הצגת ${LONG} הראשונות`:`הצגת כל ${hit.length} השורות`;
  }
  function menu(th,c){
    const p=document.createElement('div'),F=S.f[c]=S.f[c]||{},k=ty[c],list=k==='text'||k==='st',cnt={};p.id='pop';p.setAttribute('role','dialog');p.setAttribute('aria-label',names[c]);popped=th;
    rows.forEach((_,i)=>{if(Object.entries(S.f).every(([x,f])=>+x===c||!active(f)||okF(f,i,+x)))cnt[val[i][c]]=(cnt[val[i][c]]||0)+1});for(const v of F.set||[])cnt[v]=cnt[v]||0;
    const vs=Object.keys(cnt).sort((a,b)=>!a-!b||a.localeCompare(b,'he',{numeric:true})),iso1=n=>n?`${Math.floor(n/1e4)}-${String(Math.floor(n/100)%100).padStart(2,'0')}-${String(n%100).padStart(2,'0')}`:'';
    p.innerHTML=`<h4>מיון</h4><div class="chips">${DIR[k].map((n,i)=>`<button data-d="${i?-1:1}" aria-pressed="${S.sort?.c===c&&S.sort.d===(i?-1:1)}">${n}</button>`).join('')}</div><h4>סינון</h4>${list?`<input type="search" class="pq" placeholder="חיפוש" aria-label="חיפוש בעמודה" value="${esc(F.q||'')}"><div class="pl0">${vs.map((v,i)=>`<label><input type="checkbox" value="${i}" ${F.set?.includes(v)?'checked':''}><span>${esc(v)||'ריק'}</span><small>${cnt[v]}</small></label>`).join('')}</div>`:`<div class="rg"><label>מ-<input data-r="a" ${k==='date'?'type="date"':'inputmode="decimal"'} value="${k==='date'?iso1(F.a):F.a??''}"></label><label>עד<input data-r="b" ${k==='date'?'type="date"':'inputmode="decimal"'} value="${k==='date'?iso1(F.b):F.b??''}"></label></div>`}<div class="acts"><button class="btn" data-ok>סגירה</button><button class="lnk" data-no>ניקוי העמודה</button></div>`;
    document.body.append(p);const r=th.getBoundingClientRect(),w=p.offsetWidth;p.style.top=r.bottom+scrollY+4+'px';p.style.left=Math.max(8,Math.min(innerWidth-w-8,r.right-w))+'px';
    p.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{const d=+b.dataset.d;S.sort=S.sort?.c===c&&S.sort.d===d?null:{c,d};draw();pop0();heads[c].firstChild.focus()});
    const q=p.querySelector('.pq'),ls=[...p.querySelectorAll('.pl0 label')],flt=()=>ls.forEach((l,i)=>l.hidden=!!q.value.trim()&&!vs[i].toLowerCase().includes(q.value.trim().toLowerCase()));
    if(q){flt();q.oninput=()=>{F.q=q.value.trim();flt();draw()};ls.forEach(l=>l.firstChild.onchange=()=>{F.set=ls.filter(x=>x.firstChild.checked).map(x=>vs[x.firstChild.value]);draw()})}
    p.querySelectorAll('[data-r]').forEach(n=>n.oninput=()=>{const x=n.value.replace(/,/g,'').trim();F[n.dataset.r]=!x||k!=='date'&&isNaN(x)?null:k==='date'?+x.replace(/-/g,''):+x;draw()});
    p.querySelector('[data-ok]').onclick=()=>{pop0();heads[c].firstChild.focus()};p.querySelector('[data-no]').onclick=()=>{delete S.f[c];if(S.sort?.c===c)S.sort=null;pop0();draw()};
    (q&&innerWidth>800?q:p.querySelector('button')).focus({preventScroll:true});
  }
  draw();
}
new MutationObserver(()=>{if(popped&&!popped.isConnected)pop0();app.querySelectorAll('.scr>table:not([data-t]):not(#plan)').forEach(gridOn)}).observe(app,{childList:true,subtree:true});
document.addEventListener('click',e=>{if(popped&&!e.target.closest('#pop'))pop0()});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&popped){const h=popped;pop0();h.firstChild?.focus()}});
function route(){const h=here(),[a,b,k]=h.split('/');if(!trail.length){const s=history.state?.trail;trail=s?.at(-1)===h?s:[h];keep()}$('crs').innerHTML='';$('sub').hidden=!h&&trail.length<2;document.querySelectorAll('[data-go]').forEach(x=>x.dataset.go===a?x.setAttribute('aria-current','page'):x.removeAttribute('aria-current'));a==='costs'?costs(b):a==='insights'?insightsPage():a==='events'?eventsPage():a==='pays'?paysPage():a==='photos'?photosPage():b==='driver'?driverPage(a):a?card(a,b,k):home();}
addEventListener('hashchange',()=>{if(!D)return;const h=here(),s=history.state?.trail,old=s?.at(-1)===h;pos[spot()]=scrollY;pop0();if(old)trail=s;else{trail=[...trail.slice(-40),h];keep()}route();scrollTo(0,old?pos[spot()]||0:0)});
document.addEventListener('click',e=>{if(e.target.closest('#back'))return goBack();const b=e.target.closest('[data-h]');if(b)location.hash=b.dataset.h});document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>location.hash=b.dataset.go);
// the title: back to the main screen, all vehicles
$('ttl').onclick=()=>{if(!D)return;Object.assign(st,{f:'',cat:null,q:'',off:false});if(location.hash.length>1)location.hash='';else{home();scrollTo(0,0)}};
async function load(){
  const r=await fs.read();let k=null;if(cs)try{k=await cs.read()}catch(e){if(![403,404].includes(e.status))throw e;cs=null}
  D=r.doc;TF=r.tag;K=k&&k.doc;TC=k&&k.tag;$('navc').hidden=!K;$('export').hidden=false;document.querySelectorAll('[data-k]').forEach(b=>b.hidden=!K);
  $('asof').textContent=demo?`טיוטה. הנתונים מאודו, נכון ל-${dmy(D.asof)}. שינויים לא נשמרים אחרי סגירת הדף`:'עודכן '+new Date().toLocaleTimeString('he-IL',{hour:'2-digit',minute:'2-digit'});
}
/* export to Excel or PDF, starting from what is open now */
$('export').onclick=()=>{const a=here().split('/');XP.open({title:'צי רכבים',first:{costs:'costs',events:'events',pays:'costs',insights:'dates'}[a[0]]||'cars',asof:$('asof').textContent,sets:exportSets(D,K,today())})};
$('refresh').onclick=async()=>{if(!D)return location.reload();if(busy||$('dlg').open)return;const b=$('refresh');b.disabled=true;try{await load();$('net').textContent='';route()}catch(e){$('net').textContent='הרענון נכשל: '+e.message}b.disabled=false};
async function poll(){if(busy||document.hidden||$('dlg').open)return;try{const n=await fs.tag()!==TF||(cs&&await cs.tag()!==TC);$('net').textContent='';if(n){await load();if(!$('dlg').open)route()}}catch(e){$('net').textContent='אין חיבור לשרפוינט, ייתכן שהנתונים לא עדכניים'}}
function gate(m,login){app.innerHTML=`<div class="box"><p>${esc(m)}</p>${login?'<button class="btn" id="login">כניסה עם Microsoft</button>':''}</div>`;if(login)$('login').onclick=login}
async function start(){
  if(demo){fs=demoStore(DEMO.fleet);cs=DEMO.costs?demoStore(DEMO.costs):null;ph=demoPhotos();dc=demoDocs();ME='טיוטה';await load();return route()}
  if(!C.fleetId)return gate('הדשבורד עוד לא חובר לקובץ הנתונים.');
  const m=new msal.PublicClientApplication({auth:{clientId:C.clientId,authority:'https://login.microsoftonline.com/'+C.tenantId,redirectUri:C.redirectUri},cache:{cacheLocation:'localStorage'}}),go=()=>m.loginRedirect({scopes:C.scopes});
  try{await m.initialize();const r=await m.handleRedirectPromise();if(r?.account)m.setActiveAccount(r.account)}catch(e){return gate('הכניסה לא הצליחה: '+e.message,go)}
  const a=m.getActiveAccount()||m.getAllAccounts()[0];if(!a)return gate('כדי לראות את הדשבורד נכנסים עם חשבון ה-Microsoft של החברה.',go);
  m.setActiveAccount(a);ME=a.name||a.username;$('who').innerHTML=`${esc(ME)} · <button id="out">יציאה</button>`;$('out').onclick=()=>m.logoutRedirect();
  const token=async()=>{try{return (await m.acquireTokenSilent({scopes:C.scopes,account:a})).accessToken}catch(e){if($('dlg').open)throw new Error('הכניסה פגה. כדאי להעתיק את מה שנכתב ולרענן את הדף');await m.acquireTokenRedirect({scopes:C.scopes,account:a});throw e}};
  fs=graphStore(C,C.fleetId,'cars',token);cs=C.costsId?graphStore(C,C.costsId,'rows',token):null;
  ph=graphPhotos(C,token);dc=graphDocs(C,token);
  try{await load();route()}catch(e){return gate(e.message)}
  setInterval(poll,60000);document.addEventListener('visibilitychange',poll);
}
start();
