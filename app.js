/* BriefReady web app.
   Each brief is a doc kept in localStorage. Its analysis comes from the rules (engine.js) or from Groq (/api/ai),
   plus any answers the user records from the client. Brief, checklist and questions are derived from that,
   keeping whatever the user edited by hand. */
{
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const SAMPLES=[
 {n:'Bakery',t:"Hi! We need a modern website for our bakery quickly. Should have a home page, menu, about us and contact page. We'd like people to be able to order cakes online and maybe a blog later. Our logo is ready. Budget is around ₹40,000. Can you do it ASAP?"},
 {n:'One line',t:'Build a modern website quickly.'},
 {n:'Yoga studio',t:"Need a simple landing page for my new yoga studio, clean and minimal, with a booking form and some testimonials etc. No blog. Cheap please, we'll send content later. Should be SEO friendly and fast. Before Diwali!"},
 {n:'Architecture studio',t:"We're a 6-person architecture studio in Pune. We need a 5-page website (Home, Projects, Studio, Journal, Contact) on Webflow so our team can update projects ourselves. We will provide all photos and project text by 10 January. Must be mobile-friendly and in English only, no e-commerce. Launch date is 1 February 2027, live on our existing domain studio-ark.in. Budget: $3,000. Two rounds of revisions. Our founder Meera will give final sign-off."}
];
const DBKEY='briefready.v2',KKEY='briefready.key',SKIP='briefready.keyskip';
const INTRO="Hi, thanks for sending this over. Before I start, could you confirm a few things so we're both expecting the same result?";
const SL={c:'Confirmed',u:'Unclear',m:'Missing'};
const TABS=['review','brief','check','qs','scope'];
const FL=Object.fromEntries(FIELDS.map(f=>[f.id,f]));
const ICO={c:'<svg class="si c" viewBox="0 0 14 14" aria-hidden="true"><circle cx="7" cy="7" r="6.2"/><path d="M4.4 7.2l1.8 1.8 3.5-3.7"/></svg>',u:'<svg class="si u" viewBox="0 0 14 14" aria-hidden="true"><circle cx="7" cy="7" r="5.5"/><path d="M7 3.6a3.4 3.4 0 0 1 0 6.8z"/></svg>',m:'<svg class="si m" viewBox="0 0 14 14" aria-hidden="true"><circle cx="7" cy="7" r="5.5"/></svg>',o:'<svg class="si o" viewBox="0 0 14 14" aria-hidden="true"><circle cx="7" cy="7" r="5.5"/><path d="M4 10L10 4"/></svg>'};
const CHEV='<svg class="chev" viewBox="0 0 12 12" aria-hidden="true"><path d="M4.5 2.5L8 6l-3.5 3.5"/></svg>';
const ls={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:v}catch(e){return d}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}},del(k){try{localStorage.removeItem(k)}catch(e){}}};

/* ---------- state ---------- */
let db={docs:[]};try{db=JSON.parse(ls.get(DBKEY,'null'))||db}catch(e){}
if(!Array.isArray(db.docs))db={docs:[]};
for(const x of db.docs){x.history=x.history||[];x.lock=x.lock||null}
try{const v1=JSON.parse(ls.get('briefready.v1','null'));if(v1?.reviewed&&!db.docs.length){db.docs.push(newDoc(v1.reviewed));ls.del('briefready.v1')}}catch(e){}
let key=ls.get(KKEY,''),d=null,B=null,A=null,tab='review',open=new Set(),editing=new Set(),busy=false;
const persist=()=>ls.set(DBKEY,JSON.stringify(db));
function newDoc(req){return {id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),req,title:'',tEd:false,ai:null,answers:{},brief:{},bEd:{},check:[],ckDel:[],qs:[],intro:INTRO,history:[],lock:null,sent:null,created:Date.now(),updated:Date.now()}}
const touch=()=>{d.updated=Date.now();persist()};

/* ---------- analysis ---------- */
function fromAI(text,r){const segs=segments(text),ids=new Set(FIELDS.map(f=>f.id)),hits=[],low=text.toLowerCase(),S=x=>String(x||'').trim();
 const add=(f,o,extra)=>{const qt=S(o.quote);if(!qt)return;let i=text.indexOf(qt);if(i<0)i=low.indexOf(qt.toLowerCase());if(i<0)return;
  const seg=segs.find(s=>i>=s.s&&i<s.e)||{s:0,e:text.length,t:text};
  hits.push({f,a:i,b:i+qt.length,rel:i-seg.s,seg,v:S(o.value)||qt,kind:'c',why:'',ask:'',vague:false,q:text.slice(i,i+qt.length),...extra})};
 for(const o of r?.items||[])if(ids.has(o.field))add(o.field,o,o.kind==='u'?{kind:'u',why:S(o.why)||'Needs a decision.',ask:S(o.ask)}:{});
 for(const o of r?.vague||[])if(ids.has(o.field))add(o.field,{quote:o.quote},{kind:'u',vague:true,why:S(o.why)||'Vague wording.',ask:S(o.ask)});
 for(const o of r?.excluded||[])add('out',o,{});
 hits.sort((x,y)=>x.a-y.a||(y.b-y.a)-(x.b-x.a));
 const keep=hits.filter((h,i)=>!hits.slice(0,i).some(k=>k.f===h.f&&k.a===h.a&&k.b===h.b));
 keep.forEach((h,i)=>h.id='h'+i);
 const fields={};for(const f of FIELDS){const items=keep.filter(h=>h.f===f.id);fields[f.id]={items,status:!items.length?'m':items.some(i=>i.kind==='u')?'u':'c'}}
 return {text,hits:keep,fields,out:keep.filter(h=>h.f==='out'),vague:keep.filter(h=>h.vague)}}
const base=doc=>doc.ai?.result?fromAI(doc.req,doc.ai.result):analyse(doc.req);
function withAnswers(A0,ans){const fields={};
 for(const f of FIELDS){const a=String(ans[f.id]||'').trim(),s=A0.fields[f.id];
  fields[f.id]=a?{items:[...s.items,{f:f.id,v:a,kind:'c',answered:true,id:'ans-'+f.id,q:''}],status:'c',answered:a}:s}
 return {...A0,fields}}
function titleOf(A){const t=A.fields.type.items.find(i=>i.kind==='c'),b=A.fields.goal.items.find(i=>i.kind==='c'&&/^Business/.test(i.v));
 return (t?t.v:'Project')+(b?' for '+b.v.replace(/^Business:\s*/,'').replace(/^(?:our|my)\s+/i,''):'')}
/* recompute what depends on the analysis, keeping the user's hand edits */
function derive(fresh){A=withAnswers(B,d.answers);
 const b=briefOf(A);for(const k of [...FIELDS.map(f=>f.id),'out'])if(fresh||!d.bEd[k])d.brief[k]=b[k]||'';
 if(fresh||!d.tEd)d.title=titleOf(A);
 const oq=new Map((fresh?[]:d.qs).map(q=>[q.f,q]));
 d.qs=questions(A).map((q,i)=>{const o=oq.get(q.f);return o?{...q,t:o.ed?o.t:q.t,ed:o.ed,on:o.on}:{...q,on:i<7}});
 const del=new Set(fresh?[]:d.ckDel),own=fresh?[]:d.check.filter(c=>c.own),ok=new Map(d.check.map(c=>[c.t,c.ok])),bySrc=new Map(own.filter(c=>c.src).map(c=>[c.src,c]));
 d.check=[...checklistOf(A).filter(c=>!del.has(c.t)).map(c=>bySrc.get(c.t)||{...c,ok:ok.get(c.t)||false}),...own.filter(c=>!c.src||!checklistOf(A).some(x=>x.t===c.src))];
 if(fresh){d.bEd={};d.ckDel=[]}}

/* ---------- reading (rules or AI) ---------- */
const prov=k=>/^gsk_/.test(k)?'Groq':'Grok';
async function read(text){
 if(!key)return {ai:null};
 const r=await fetch('/api/ai',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key,text})}).catch(()=>null);
 const j=r?await r.json().catch(()=>({})):{};
 if(!r||!r.ok){toast((j.error||`Could not reach ${prov(key)}.`)+' Used the built-in rules instead.',{ms:7000});return {ai:null}}
 return {ai:{provider:j.provider,model:j.model,result:j.result}}}
async function runReview(btn,text,doc){
 if(busy)return;text=text.trim();if(!text){toast('Paste a request first');return}
 busy=true;const lab=btn.querySelector('span')||btn,was=lab.textContent;btn.disabled=true;if(key)lab.textContent=`Reading with ${prov(key)}…`;
 try{const {ai}=await read(text);
  const fresh=!doc;if(!doc){doc=newDoc(text);db.docs.unshift(doc)}
  d=doc;d.req=text;d.ai=ai;B=base(d);derive(fresh);open=new Set();touch();
  if(location.hash!=='#'+d.id)location.hash=d.id;else showDoc();
  if(ai)toast('Read by '+ai.provider)}
 finally{busy=false;btn.disabled=false;lab.textContent=was}}

/* ---------- routing ---------- */
function route(){if(location.hash.startsWith('#reply=')){importReply(location.hash.slice(7));return}
 const id=location.hash.slice(1),doc=db.docs.find(x=>x.id===id);
 if(doc){if(d!==doc){d=doc;B=base(d);derive(false);open=new Set()}showDoc()}else{d=null;showStart()}
 $('#keyPop').hidden=true;$('#aiChip').setAttribute('aria-expanded','false')}
addEventListener('hashchange',route);

/* ---------- start view ---------- */
function showStart(){$('#start').hidden=false;$('#doc').hidden=true;$('#crumbDoc').hidden=true;document.title='BriefReady app';
 $('#keyCard').hidden=!!key||ls.get(SKIP,'')==='1';
 renderRecent();updateCount();setTimeout(()=>$('#reqIn').focus(),0)}
const ago=t=>{const s=(Date.now()-t)/1000;return s<60?'just now':s<3600?Math.floor(s/60)+' min ago':s<86400?Math.floor(s/3600)+' h ago':new Date(t).toLocaleDateString(undefined,{day:'numeric',month:'short'})};
function renderRecent(){const L=db.docs.slice(0,20);$('#recent').hidden=!L.length;
 $('#recentList').innerHTML=L.map(x=>{let n='';try{const a=withAnswers(base(x),x.answers);n=FIELDS.filter(f=>a.fields[f.id].status==='c').length+' / 13 confirmed'}catch(e){}
  return `<li><a href="#${esc(x.id)}"><b>${esc(x.title||'Untitled brief')}</b><span>${n}</span><span>${ago(x.updated)}</span></a><button class="del" data-del="${esc(x.id)}" aria-label="Delete ${esc(x.title)}">×</button></li>`}).join('')}
function updateCount(){const n=$('#reqIn').value.trim().split(/\s+/).filter(Boolean).length;$('#reqCount').textContent=n?n+' word'+(n>1?'s':''):''}
$('#sampleBtns').innerHTML=SAMPLES.map((s,i)=>`<button type="button" data-sample="${i}">${esc(s.n)}</button>`).join('');

/* ---------- doc view ---------- */
function showDoc(){$('#start').hidden=true;$('#doc').hidden=false;$('#crumbDoc').hidden=false;
 closeEdit();renderDoc();setTab(tab,false);scrollTo(0,0)}
function renderDoc(){document.title=(d.title||'Brief')+' · BriefReady';$('#crumbT').textContent=d.title;
 if(document.activeElement!==$('#title'))$('#title').value=d.title;
 renderSummary();renderMarked();renderReview();renderBrief();renderCheck();renderQs();renderScope();
 $('#readBy').textContent=d.ai?`Read by ${d.ai.provider} (${d.ai.model}). Quotes not found in the request were dropped.`:'Read with the built-in rules.'}
function renderSummary(){const s=FIELDS.map(f=>A.fields[f.id].status),n=k=>s.filter(x=>x===k).length,ans=FIELDS.filter(f=>A.fields[f.id].answered).length;
 $('#big').innerHTML=`${n('c')}<small>of ${FIELDS.length} confirmed</small>`;
 $('#cells').innerHTML=FIELDS.map(f=>{const st=A.fields[f.id].status;return `<button class="cell ${st}" data-cell="${f.id}" title="${esc(f.label+': '+SL[st])}" aria-label="${esc(f.label+': '+SL[st])}"></button>`}).join('');
 $('#counts').innerHTML=`<span>${ICO.u}${n('u')} unclear</span><span>${ICO.m}${n('m')} missing</span>`+(ans?`<span>${ans} answered by client</span>`:'')+(B.vague.length?`<span>${new Set(B.vague.map(v=>v.q.toLowerCase())).size} vague words</span>`:'');
 $('#t-review .ct').textContent=n('u')+n('m')||'';$('#t-check .ct').textContent=d.check.filter(c=>!c.tbc).length||'';$('#t-qs .ct').textContent=d.qs.filter(q=>q.on).length||''}
function renderMarked(){const t=d.req;let h='',p=0;
 for(const x of B.hits){if(x.a<p)continue;h+=esc(t.slice(p,x.a))+`<mark class="${x.f==='out'?'o':x.kind}" data-id="${x.id}" data-f="${x.f}" title="${esc((FL[x.f]?.label||'Ruled out')+': '+(x.f==='out'?'ruled out':SL[x.kind]))}">${esc(t.slice(x.a,x.b))}</mark>`;p=x.b}
 $('#marked').innerHTML=h+esc(t.slice(p))}
function quote(h){const t=h.seg.t,r=h.rel,len=h.b-h.a,a=Math.max(0,r-46),b=Math.min(t.length,r+len+46);
 return `${a>0?'…':''}${esc(t.slice(a,r))}<em>${esc(t.slice(r,r+len))}</em>${esc(t.slice(r+len,b))}${b<t.length?'…':''}`}
function summaryOf(f,s){if(s.answered)return 'Answered: '+s.answered;if(s.status==='m')return 'Not mentioned';
 return s.items.map(i=>i.vague?'“'+i.q+'”':i.v).join(', ')}
function renderReview(){let h='';
 if(B.vague.length){const seen=new Set();h+=`<div class="vag"><span>Vague wording</span>${B.vague.filter(v=>!seen.has(v.q.toLowerCase())&&seen.add(v.q.toLowerCase())).map(v=>`<button class="chipq" data-cite="${v.id}" data-f="${v.f}">${esc(v.q)}</button>`).join('')}</div>`}
 if(B.out.length)h+=`<p class="outs">Ruled out by the client: ${B.out.map(o=>`<button data-cite="${o.id}">${esc(o.v)}</button>`).join(', ')}</p>`;
 for(const [k,l] of [['m','Missing'],['u','Unclear'],['c','Confirmed']]){const fs=FIELDS.filter(f=>A.fields[f.id].status===k);if(!fs.length)continue;
  h+=`<section class="grp"><h3 class="gh">${ICO[k]}${l}<span>${fs.length}</span></h3>`+fs.map(f=>{const s=A.fields[f.id],p=f.w>=4?3:f.w===3?2:1,isOpen=open.has(f.id);
   return `<div class="pt${isOpen?' open':''}" id="pt-${f.id}"><button type="button" data-toggle="${f.id}" aria-expanded="${isOpen}">${ICO[k]}<b>${esc(f.label)}</b><span class="sum">${esc(summaryOf(f,s))}</span><span class="pw p${p}" title="${['','Low','Medium','High'][p]} importance"><i></i><i></i><i></i></span>${CHEV}</button>`+
    (isOpen?`<div class="pbody">${pointBody(f,s)}</div>`:'')+`</div>`}).join('')+`</section>`}
 $('#review').innerHTML=h}
function pointBody(f,s){const items=s.items.filter(i=>!i.answered);let h='';
 if(items.length)h+=`<ul class="items">${items.map(i=>`<li>${ICO[i.kind]}<div><b>${esc(i.vague?'“'+i.q+'”':i.v)}</b><button class="cite" data-cite="${i.id}" aria-label="Show in request">“${quote(i)}”</button>${i.kind==='u'?`<p class="why">${esc(i.why)}</p>`:''}</div></li>`).join('')}</ul>`;
 else if(!s.answered)h+=`<p class="ask"><span>Not mentioned in the request.</span></p>`;
 const H=histOf(f.id);
 if(s.answered&&!editing.has(f.id))return h+H+`<div class="answered"><p><small>Client’s answer</small>${esc(s.answered)}</p><button class="btn sm" data-editans="${f.id}">Edit</button><button class="btn sm ghost" data-clearans="${f.id}">Remove</button></div>`;
 if(s.status==='c'&&!s.answered)return h;
 const q=questions(B).find(x=>x.f===f.id);
 return h+`<p class="ask"><span>Ask:</span> ${esc(q?q.t:f.q)}</p><form class="answer" data-ans="${f.id}"><label for="ans-${f.id}">Client’s answer</label><textarea id="ans-${f.id}" placeholder="Paste or type what the client told you" rows="2">${esc(s.answered||'')}</textarea><div class="acts"><button class="btn pri sm">${s.answered?'Save answer':'Confirm answer'}</button>${s.answered?`<button type="button" class="btn sm ghost" data-canceledit="${f.id}">Cancel</button>`:''}</div></form>`}
const isTbc=v=>/To be confirmed/.test(v)&&!v.replace(/To be confirmed.*$/s,'').trim();
function renderBrief(){const now=new Date().toLocaleDateString(undefined,{day:'numeric',month:'long',year:'numeric'});
 $('#bmeta').textContent=`Draft, ${now}. Only confirmed details; the rest reads “To be confirmed”.`;
 $('#brief').innerHTML=FIELDS.map(f=>{const st=A.fields[f.id].status;return `<div class="brow"><label for="b-${f.id}">${esc(f.label)}<i>${ICO[st]}${A.fields[f.id].answered?'Answered by client':SL[st]}</i></label><textarea class="ta" id="b-${f.id}" data-b="${f.id}" rows="1">${esc(d.brief[f.id]||'')}</textarea></div>`}).join('')+
  `<div class="brow"><label for="b-out">Not included<i>Ruled out by client</i></label><textarea class="ta" id="b-out" data-b="out" rows="1" placeholder="Nothing ruled out">${esc(d.brief.out||'')}</textarea></div>`+
  `<div class="brow"><label>Original request<i>Verbatim</i></label><blockquote>${esc(d.req)}</blockquote></div>`;
 $$('#brief .ta').forEach(el=>el.classList.toggle('tbc',isTbc(el.value)));requestAnimationFrame(growAll)}
function renderCheck(){$('#check').innerHTML=d.check.map((c,i)=>`<li class="${c.ok?'done':''} ${c.tbc&&isTbc(c.t.replace(/^.*?: /,''))?'tbc':''}"><input type="checkbox" data-ck="${i}" ${c.ok?'checked':''} aria-label="Done"><input type="text" data-ct="${i}" value="${esc(c.t)}" aria-label="Deliverable"><button class="del" data-cx="${i}" aria-label="Remove">×</button></li>`).join('')||'<li class="empty">No confirmed deliverables yet.</li>'}
function renderQs(){$('#intro').value=d.intro;
 $('#qs').innerHTML=d.qs.map((q,i)=>`<li class="${q.on?'':'off'}"><input type="checkbox" data-qo="${i}" ${q.on?'checked':''} aria-label="Include in message"><div><div class="qm"><span class="pr ${q.pri}">${q.pri}</span>${esc(FL[q.f].label)}</div><textarea class="ta" data-qt="${i}" rows="1" aria-label="Question">${esc(q.t)}</textarea></div></li>`).join('')||'<li class="empty">Nothing to ask. Every point is confirmed.</li>';
 $('#mailQs').href='mailto:?subject='+encodeURIComponent('A few questions about '+(d.title||'the project'))+'&body='+encodeURIComponent(qText());requestAnimationFrame(growAll)}
function setTab(id,save=true){tab=id;for(const t of TABS){$('#t-'+t).setAttribute('aria-selected',t===id);$('#p-'+t).hidden=t!==id}if(save){const top=$('.dhead').offsetTop+$('.dhead').offsetHeight-60;if(scrollY>top)scrollTo(0,top)}requestAnimationFrame(growAll)}
function grow(el){if(!el||!el.offsetParent)return;el.style.height='auto';el.style.height=el.scrollHeight+2+'px'}
function growAll(){$$('.ta').forEach(grow)}
function refresh(){derive(false);touch();renderDoc()}

/* ---------- text out ---------- */
const qText=()=>{const q=d.qs.filter(x=>x.on);return d.intro.trim()+'\n\n'+q.map((x,i)=>`${i+1}. ${x.t.trim()}`).join('\n')+'\n\nThanks!'};
const ckText=()=>d.check.map(c=>`- [${c.ok?'x':' '}] ${c.t}`).join('\n');
const briefText=()=>`# ${d.title}\n_Draft. Fields marked "To be confirmed" need the client's answer._\n\n`+
 FIELDS.map(f=>`## ${f.label}\n${(d.brief[f.id]||'To be confirmed').trim()}`).join('\n\n')+
 (d.brief.out?.trim()?`\n\n## Not included\n${d.brief.out.trim()}`:'')+
 `\n\n## Deliverables checklist\n${ckText()}\n\n## Open questions for the client\n${d.qs.filter(q=>q.on).map((q,i)=>`${i+1}. ${q.t.trim()}`).join('\n')||'None.'}\n\n## Original request\n${d.req.split('\n').map(l=>'> '+l).join('\n')}\n`;
async function copy(text,what){try{await navigator.clipboard.writeText(text);toast(what+' copied')}catch(e){const ta=document.createElement('textarea');ta.value=text;ta.style.cssText='position:fixed;opacity:0';document.body.appendChild(ta);ta.select();let ok=false;try{ok=document.execCommand('copy')}catch(_){}ta.remove();toast(ok?what+' copied':'Copy was blocked by the browser.')}}

/* ---------- toast ---------- */
let tt;function toast(m,{ms=2200,act,fn}={}){const t=$('#toast'),b=$('#toastAct');$('#toastMsg').textContent=m;b.hidden=!act;if(act){b.textContent=act;b.onclick=()=>{t.classList.remove('on');fn()}}t.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('on'),act?6000:ms)}

/* ---------- key ---------- */
function renderKey(){const on=!!key;$('#aiChip').classList.toggle('on',on);$('#aiLabel').textContent=on?`${prov(key)} on`:'Built-in rules';
 $('#keyPop .keyform').hidden=on;$('#keyPop .keyon').hidden=!on;$('#popKey').textContent=on?`${prov(key)} key ending ${key.slice(-4)}`:'';
 $('#popNote').textContent=on?`${prov(key)} reads each request you review. Remove the key to go back to the built-in rules.`:'Optional. With a key, Groq reads each request. Without one, BriefReady uses its built-in rules.';
 if(!d)$('#keyCard').hidden=on||ls.get(SKIP,'')==='1'}
document.addEventListener('submit',e=>{const f=e.target;
 if(f.classList.contains('keyform')){e.preventDefault();const v=f.querySelector('input').value.trim();if(!v){f.querySelector('input').focus();return}
  key=v;ls.set(KKEY,v);f.querySelector('input').value='';renderKey();$('#keyPop').hidden=true;toast(`${prov(key)} key saved. It will read your next review.`,{ms:3200});return}
 if(f.dataset.ans){e.preventDefault();const v=f.querySelector('textarea').value.trim();if(!v){f.querySelector('textarea').focus();return}
  setAnswer(f.dataset.ans,v,'Typed in');editing.delete(f.dataset.ans);refresh();toast(FL[f.dataset.ans].label+' confirmed');return}
 if(f.id==='addForm'){e.preventDefault();const v=$('#addIn').value.trim();if(!v)return;d.check.push({t:v,ok:false,own:true});$('#addIn').value='';touch();renderCheck();renderSummary()}});

/* ---------- clicks ---------- */
document.addEventListener('click',e=>{const t=e.target,c=x=>t.closest(x);let el;
 if(c('#aiChip')){const p=$('#keyPop');p.hidden=!p.hidden;$('#aiChip').setAttribute('aria-expanded',String(!p.hidden));if(!p.hidden&&!key)p.querySelector('input').focus();return}
 if(!c('#keyPop')&&!$('#keyPop').hidden){$('#keyPop').hidden=true;$('#aiChip').setAttribute('aria-expanded','false')}
 if(c('[data-act=delkey]')){key='';ls.del(KKEY);renderKey();toast('Key removed. Using the built-in rules.');return}
 if(c('[data-act=skipkey]')){ls.set(SKIP,'1');$('#keyCard').hidden=true;$('#reqIn').focus();return}
 if(c('#newBtn')){if(location.hash)location.hash='';else showStart();return}
 if((el=c('[data-sample]'))){$('#reqIn').value=SAMPLES[+el.dataset.sample].t;updateCount();$('#reqIn').focus();return}
 if(c('#reviewBtn')){runReview($('#reviewBtn'),$('#reqIn').value,null).then(()=>{if(d)$('#reqIn').value=''});return}
 if((el=c('[data-del]'))){const i=db.docs.findIndex(x=>x.id===el.dataset.del);if(i<0)return;const [gone]=db.docs.splice(i,1);persist();renderRecent();
  toast('Brief deleted',{act:'Undo',fn:()=>{db.docs.splice(i,0,gone);persist();renderRecent()}});return}
 if(!d)return;
 if((el=c('[role=tab]'))){setTab(el.id.slice(2));return}
 if((el=c('[data-toggle]'))){const id=el.dataset.toggle;open.has(id)?open.delete(id):open.add(id);renderReview();return}
 if(c('#expandAll')){const all=FIELDS.every(f=>open.has(f.id));open=all?new Set():new Set(FIELDS.map(f=>f.id));$('#expandAll').textContent=all?'Expand all':'Collapse all';renderReview();return}
 if((el=c('[data-cite]'))){cite(el.dataset.cite);return}
 if((el=c('#marked mark'))){const f=el.dataset.f;if(f==='out'||!FL[f])return;setTab('review');open.add(f);renderReview();const p=$('#pt-'+f);p.scrollIntoView({block:'center',behavior:'smooth'});p.classList.remove('flash');void p.offsetWidth;p.classList.add('flash');return}
 if((el=c('[data-cell]'))){const f=el.dataset.cell;setTab('review');open.add(f);renderReview();$('#pt-'+f).scrollIntoView({block:'center',behavior:'smooth'});return}
 if((el=c('[data-clearans]'))){const f=el.dataset.clearans,was=d.answers[f],n=d.history.length;delete d.answers[f];d.history.push({f,t:'',was,src:'Removed',at:Date.now()});refresh();toast('Answer removed',{act:'Undo',fn:()=>{d.answers[f]=was;d.history.length=n;refresh()}});return}
 if((el=c('[data-editans]'))){const f=el.dataset.editans;editing.add(f);renderReview();$('#ans-'+f)?.focus();return}
 if((el=c('[data-canceledit]'))){editing.delete(el.dataset.canceledit);renderReview();return}
 if((el=c('[data-copy]'))){const k=el.dataset.copy;k==='brief'?copy(briefText(),'Brief'):k==='check'?copy(ckText(),'Checklist'):copy(qText(),'Message');return}
 if(c('#dlBrief')){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([briefText()],{type:'text/markdown'}));a.download=(d.title||'brief').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')+'.md';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000);return}
 if((el=c('[data-cx]'))){const i=+el.dataset.cx,[gone]=d.check.splice(i,1);if(!gone.own)d.ckDel.push(gone.t);touch();renderCheck();renderSummary();
  toast('Item removed',{act:'Undo',fn:()=>{d.check.splice(i,0,gone);d.ckDel=d.ckDel.filter(x=>x!==gone.t);touch();renderCheck();renderSummary()}});return}
 if(c('#editReq')){$('#marked').hidden=true;$('#reqEdit').hidden=false;$('#editReq').hidden=true;const ta=$('#reqEditIn');ta.value=d.req;ta.focus();return}
 if(c('#cancelEdit')){closeEdit();return}
 if(c('#rerun')){runReview($('#rerun'),$('#reqEditIn').value,d).then(closeEdit);return}});
function closeEdit(){$('#marked').hidden=false;$('#reqEdit').hidden=true;$('#editReq').hidden=false}
function cite(id){const el=$(`#marked mark[data-id="${id}"]`);if(!el)return;if(!$('#reqEdit').hidden)closeEdit();
 $$('#marked mark.hl').forEach(m=>m.classList.remove('hl'));el.classList.add('hl');el.scrollIntoView({block:'center',behavior:'smooth'});setTimeout(()=>el.classList.remove('hl'),1800)}

/* ---------- typing ---------- */
document.addEventListener('input',e=>{const t=e.target;
 if(t.id==='reqIn'){updateCount();return}
 if(!d)return;
 if(t.id==='title'){d.title=t.value;d.tEd=true;$('#crumbT').textContent=t.value}
 else if(t.dataset.b){d.brief[t.dataset.b]=t.value;d.bEd[t.dataset.b]=true;t.classList.toggle('tbc',isTbc(t.value))}
 else if(t.dataset.qt){const q=d.qs[+t.dataset.qt];q.t=t.value;q.ed=true}
 else if(t.id==='intro')d.intro=t.value;
 else if(t.dataset.ct){const c=d.check[+t.dataset.ct];if(!c.own){c.own=true;c.src=c.t}c.t=t.value}
 else return;
 if(t.classList.contains('ta'))grow(t);touch();if(t.dataset.qt||t.id==='intro')$('#mailQs').href='mailto:?subject='+encodeURIComponent('A few questions about '+(d.title||'the project'))+'&body='+encodeURIComponent(qText())});
document.addEventListener('change',e=>{const t=e.target;if(!d)return;
 if(t.dataset.ck){d.check[+t.dataset.ck].ok=t.checked;t.closest('li').classList.toggle('done',t.checked)}
 else if(t.dataset.qo){d.qs[+t.dataset.qo].on=t.checked;t.closest('li').classList.toggle('off',!t.checked);renderSummary();$('#mailQs').href='mailto:?subject='+encodeURIComponent('A few questions about '+(d.title||'the project'))+'&body='+encodeURIComponent(qText())}
 else return;touch()});
document.addEventListener('keydown',e=>{const t=e.target,typing=/INPUT|TEXTAREA/.test(t.tagName);
  if(e.key==='Escape'&&!$('#keyPop').hidden){$('#keyPop').hidden=true;$('#aiChip').focus();return}
 if(e.key==='Enter'&&(e.metaKey||e.ctrlKey)){if(t.id==='reqIn'){e.preventDefault();$('#reviewBtn').click()}else if(t.id==='reqEditIn'){e.preventDefault();$('#rerun').click()}else if(t.id==='replyIn'){e.preventDefault();$('#matchBtn').click()}else if(t.id==='newMsg'){e.preventDefault();$('#checkBtn').click()}else if(t.closest('form.answer')){e.preventDefault();t.closest('form').requestSubmit()}return}
 if(typing||e.metaKey||e.ctrlKey||e.altKey||document.querySelector('dialog[open]'))return;
 if(e.key==='n'||e.key==='N'){e.preventDefault();$('#newBtn').click();return}
 if(d){const k={'1':'review','2':'brief','3':'check','4':'qs','5':'scope'}[e.key];if(k)setTab(k)}});
$('.tabs').addEventListener('keydown',e=>{if(!/Arrow(Left|Right)/.test(e.key))return;e.preventDefault();const ids=TABS,n=ids[(ids.indexOf(tab)+(e.key==='ArrowRight'?1:ids.length-1))%ids.length];setTab(n);$('#t-'+n).focus()});
$('#toStart').addEventListener('click',e=>{e.preventDefault();if(location.hash)location.hash='';else showStart()});
const ro=new ResizeObserver(()=>growAll());ro.observe(document.body);if(document.fonts)document.fonts.ready.then(growAll);


/* ---------- answers and their history ---------- */
function setAnswer(f,text,src,quotes){const was=d.answers[f]||B.fields[f].items.map(i=>i.vague?'“'+i.q+'”':i.v).join(', ');if((d.answers[f]||'')===text)return false;
 d.answers[f]=text;d.bEd[f]=false;d.history.push({f,t:text,was,src,q:quotes||[],at:Date.now()});return true}
const when=t=>new Date(t).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'});
function histOf(f){const H=d.history.filter(x=>x.f===f);if(!H.length)return '';
 return `<details class="hist"><summary>History · ${H.length} ${H.length>1?'entries':'entry'}</summary><ol>${H.slice().reverse().map(x=>`<li><span class="hw">${when(x.at)} · ${esc(x.src)}</span>${x.t?`<span>“${esc(x.t)}”</span>`:'<span><i>Answer removed</i></span>'}${x.was&&x.t?`<span class="hwas">Before: ${esc(x.was)}</span>`:''}</li>`).join('')}</ol></details>`}

/* ---------- paste a client reply ---------- */
let props=[],replySrc='Pasted reply',replyFrom='';
const ST={new:'Answers a missing point',answers:'Settles an unclear point',change:'Changes what they said before',same:'Same as before'};
const fieldOpts=sel=>`<option value="">Not a point</option>`+FIELDS.map(f=>`<option value="${f.id}"${f.id===sel?' selected':''}>${esc(f.label)}</option>`).join('');
function propFor(f,text){const m=matchReply(text,A).props.find(p=>p.f===f),F=FL[f],s=A.fields[f];
 const p=m||{f,label:F.label,quotes:[text],kind:'c',why:'',status:s.status==='m'?'new':s.status==='u'?'answers':'change',conflict:'',was:summaryOf(F,s)==='Not mentioned'?'':summaryOf(F,s)};
 return {...p,text}}
function openReply(){if(!d)return;replySrc='Pasted reply';replyFrom='';$('#replyIn').value='';$('#replyStep1').hidden=false;$('#replyStep2').hidden=true;$('#replyH').textContent='Paste the client’s reply';$('#replyDlg').showModal();$('#replyIn').focus()}
async function matchIt(){const text=$('#replyIn').value.trim();if(!text){$('#replyIn').focus();return}
 const btn=$('#matchBtn'),lab=btn.querySelector('span');let r=matchReply(text,A),by='the built-in rules';
 if(key){btn.disabled=true;lab.textContent=`Matching with ${prov(key)}…`;
  try{const res=await fetch('/api/ai',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key,text,mode:'reply'})});const j=await res.json().catch(()=>({}));
   const ans=(j.result?.answers||[]).filter(a=>FL[a.field]&&a.quote&&text.toLowerCase().includes(String(a.quote).toLowerCase()));
   if(res.ok&&ans.length){const cl=clauses(text),low=text.toLowerCase(),byF=new Map();
    for(const a of ans){const i=low.indexOf(String(a.quote).toLowerCase()),c=cl.find(c=>i>=c.s&&i<=c.e)||{t:a.quote};const o=byF.get(a.field)||{q:[],u:false,why:''};if(!o.q.includes(c.t))o.q.push(c.t);if(a.kind==='u'){o.u=true;o.why=a.why||o.why}byF.set(a.field,o)}
    const usedQ=new Set([...byF.values()].flatMap(o=>o.q));
    r={props:[...byF].map(([f,o])=>{const p=propFor(f,o.q.join('. '));return {...p,quotes:o.q,kind:o.u?'u':p.kind,why:o.u?(o.why||'Still not settled.'):p.why}}),loose:cl.map(c=>c.t).filter(t=>!usedQ.has(t))};by=j.provider}
   else if(!res.ok)toast((j.error||'AI matching failed.')+' Used the built-in rules instead.',{ms:6000})}
  catch(e){toast('Could not reach '+prov(key)+'. Used the built-in rules instead.',{ms:6000})}
  finally{btn.disabled=false;lab.textContent='Match to points'}}
 showProps([...r.props.map(p=>({...p,on:p.status!=='same'&&p.kind==='c'})),...r.loose.map(t=>({f:'',text:t,quotes:[t],loose:true,on:false}))],`Matched by ${by}. Tick what to apply, and change the point or the wording if needed.`)}
function showProps(P,note){props=P;$('#replyStep1').hidden=true;$('#replyStep2').hidden=false;$('#backBtn').hidden=replySrc==='Client link';$('#matchNote').textContent=note;
 $('#props').innerHTML=props.map((p,i)=>p.ns?`<li class="prop ns"><div class="pl"><b>${esc(FL[p.f].label)}</b><span class="badge">Not sure yet</span></div><p class="fine">The client hasn’t decided. This point stays open.</p></li>`:
  `<li class="prop${p.on?'':' off'}" data-pi="${i}"><label class="pchk"><input type="checkbox" data-pon="${i}" ${p.on?'checked':''} aria-label="Apply"></label><div class="pmain">
   <div class="pl"><select data-pf="${i}" aria-label="Point">${fieldOpts(p.f)}</select>${p.loose?'<span class="badge">Not matched</span>':`<span class="badge ${p.status}">${ST[p.status]}</span>`}${p.kind==='u'&&!p.loose?'<span class="badge u">Still unclear</span>':''}</div>
   <textarea class="ta" data-pt="${i}" rows="1" aria-label="Answer to record">${esc(p.text)}</textarea>
   ${p.status==='change'&&p.was?`<p class="pwas"><span>Before:</span> ${esc(p.was)}</p>`:''}${p.conflict?`<p class="pconf">${esc(p.conflict)}</p>`:''}${p.kind==='u'&&p.why&&!p.loose?`<p class="why">${esc(p.why)}</p>`:''}</div></li>`).join('')||'<li class="empty">Nothing in the reply matched a point.</li>';
 countApply();requestAnimationFrame(()=>$$('#props .ta').forEach(grow))}
function countApply(){const n=new Set(props.filter(p=>p.on&&p.f&&!p.ns).map(p=>p.f)).size;$('#applyBtn').textContent=n?`Apply to ${n} point${n>1?'s':''}`:'Apply';$('#applyBtn').disabled=!n}
function applyProps(){const by=new Map();for(const p of props)if(p.on&&p.f&&!p.ns){by.set(p.f,[...(by.get(p.f)||[]),p])}
 const was={...d.answers},n=d.history.length;let k=0;
 for(const [f,ps] of by){const text=ps.map(p=>p.text.trim()).filter(Boolean).join('. ');if(text&&setAnswer(f,text,replySrc+(replyFrom?' from '+replyFrom:''),ps.flatMap(p=>p.quotes||[])))k++}
 $('#replyDlg').close();refresh();
 toast(k?`${k} point${k>1?'s':''} updated`:'Nothing changed',k?{act:'Undo',fn:()=>{d.answers=was;d.history.length=n;refresh()}}:{})}
async function importReply(code){let R=null;try{R=await BRLink.unpack(code)}catch(e){}
 const doc=R&&db.docs.find(x=>x.id===R.id);
 if(!doc){history.replaceState(null,'',location.pathname);d=null;showStart();toast(R?'That brief isn’t saved in this browser. Open the link where you made the brief.':'That answer link is broken. Ask the client to send it again.',{ms:7000});return}
 history.replaceState(null,'',location.pathname+'#'+doc.id);d=doc;B=base(d);derive(false);open=new Set();showDoc();setTab('review',false);
 replySrc='Client link';replyFrom=R.n||'';
 $('#replyH').textContent=`Answers from ${R.n||'your client'}`;
 showProps(R.a.map(a=>a.ns?{f:a.f,ns:true}:{...propFor(a.f,a.t),on:true}),`Sent ${when(R.at||Date.now())}. Check each answer, then apply.`);
 $('#replyDlg').showModal()}

/* ---------- send to client ---------- */
const me=()=>{try{return JSON.parse(ls.get('briefready.me','{}'))}catch(e){return {}}};
async function buildLink(){const qs=d.qs.filter(q=>q.on);
 const P={v:1,id:d.id,t:d.title,i:d.intro,by:$('#sendName').value.trim(),e:$('#sendEmail').value.trim(),q:qs.map(q=>({f:q.f,l:FL[q.f].label,t:q.t.trim(),p:q.pri,w:[...new Set(A.fields[q.f].items.filter(i=>!i.answered&&i.q).map(i=>i.q))].slice(0,2)}))};
 const link=location.origin+'/answer#'+await BRLink.pack(P);
 $('#sendLink').value=link;$('#previewLink').href=link;$('#sendCount').textContent=`${qs.length} question${qs.length>1?'s':''} · link is ${link.length.toLocaleString()} characters`;
 $('#mailLink').href=`mailto:?subject=${encodeURIComponent('A few questions about '+(d.title||'the project'))}&body=${encodeURIComponent(d.intro.trim()+'\n\nYou can answer here, it takes a few minutes:\n'+link+'\n\nThanks!'+(P.by?'\n'+P.by:''))}`;
 ls.set('briefready.me',JSON.stringify({n:P.by,e:P.e}));return link}
async function openSend(){if(!d.qs.some(q=>q.on)){toast('Tick at least one question to send');return}
 const m=me();$('#sendName').value=m.n||'';$('#sendEmail').value=m.e||'';await buildLink();$('#sendDlg').showModal()}
function markSent(){d.sent={at:Date.now(),n:d.qs.filter(q=>q.on).length};touch();renderQs()}

/* ---------- scope lock ---------- */
const lockedA=()=>withAnswers(base({req:d.lock.req,ai:d.lock.ai}),d.lock.answers||{});
function renderScope(){const L=d.lock;$('#scopeOpen').hidden=!!L;$('#scopeLocked').hidden=!L;
 $('#lockBadge').hidden=!L;if(L)$('#lockBadge').innerHTML=`${ICO.c}Scope locked ${when(L.at)}`;
 $('#sentNote').hidden=!d.sent;if(d.sent)$('#sentNote').textContent=`Answer link made on ${when(d.sent.at)} for ${d.sent.n} question${d.sent.n>1?'s':''}. When the client sends it back, open their link and the answers appear here for you to check.`;
 if(!L){const open=FIELDS.filter(f=>A.fields[f.id].status!=='c');$('#lockWarn').textContent=open.length?`${open.length} point${open.length>1?'s are':' is'} still open (${open.map(f=>f.label).join(', ')}). They will be listed as still to be confirmed.`:'Every point is confirmed.';return}
 $('#lockMeta').textContent=`Locked on ${when(L.at)}. This is the version you and the client agreed.`;
 $('#scopeDoc').innerHTML=scopeHTML(L);$('#newMsg').value=L.msg||'';if(L.msg&&!$('#checkOut').innerHTML)runCheck(false)}
const notIn=L=>{const a=(L.brief.out||'').split(/;\s*/).filter(Boolean),low=a.map(x=>x.toLowerCase());return [...a,...(L.no||[]).filter(x=>!low.includes(x.toLowerCase()))].join('; ')};
function scopeParts(L){const inc=FIELDS.filter(f=>L.brief[f.id]&&!isTbc(L.brief[f.id])).map(f=>[f.label,L.brief[f.id]]),tbc=FIELDS.filter(f=>!L.brief[f.id]||isTbc(L.brief[f.id])).map(f=>f.label);return {inc,tbc}}
function scopeHTML(L){const {inc,tbc}=scopeParts(L);
 return `<h3>${esc(L.title)}</h3><div class="sgrid"><section><h4>Included</h4><dl>${inc.map(([l,v])=>`<dt>${esc(l)}</dt><dd>${esc(v)}</dd>`).join('')||'<dd>Nothing confirmed yet.</dd>'}</dl></section>
  <section><h4>Not included</h4><p>${esc(notIn(L)||'Nothing ruled out.')}</p>${tbc.length?`<h4>Still to be confirmed</h4><p>${esc(tbc.join(', '))}</p>`:''}<h4>Deliverables</h4><ul>${L.check.map(t=>`<li>${esc(t)}</li>`).join('')||'<li>None listed</li>'}</ul></section></div>`}
const scopeText=L=>{const {inc,tbc}=scopeParts(L);return `# Agreed scope: ${L.title}\n_Locked on ${when(L.at)}._\n\n## Included\n${inc.map(([l,v])=>`- **${l}:** ${v}`).join('\n')||'- Nothing confirmed yet.'}\n\n## Not included\n${notIn(L)||'Nothing ruled out.'}\n`+(tbc.length?`\n## Still to be confirmed\n${tbc.join(', ')}\n`:'')+`\n## Deliverables\n${L.check.map(t=>'- '+t).join('\n')||'- None listed'}\n\n## Original request\n${L.req.split('\n').map(l=>'> '+l).join('\n')}\n`};
function lockScope(){const G=agreedOf(A);d.lock={at:Date.now(),req:d.req,ai:d.ai,answers:{...d.answers},brief:{...d.brief},no:[...G.no].map(v=>v.replace(/^\w/,c=>c.toUpperCase())),title:d.title,check:d.check.filter(c=>!c.tbc).map(c=>c.t)};touch();$('#checkOut').innerHTML='';renderDoc();toast('Scope locked')}
const KG=[['new','Outside the agreed scope'],['excluded','Ruled out when the scope was agreed'],['unknown','Possibly new work'],['change','Changes to what was agreed'],['drop','Removed by the client'],['in','Already agreed']];
let lastCR='';
function runCheck(save=true){const msg=$('#newMsg').value.trim();if(!msg){$('#newMsg').focus();return}
 const items=scopeCheck(lockedA(),msg),L=d.lock;if(save){L.msg=msg;touch()}
 lastCR=changeRequest(items,{title:L.title||'the project',date:when(L.at)});const bad=items.filter(x=>['new','excluded','unknown','change'].includes(x.kind)).length;
 $('#checkOut').innerHTML=`<p class="verdict ${bad?'bad':'ok'}">${bad?`${ICO.u}${bad} thing${bad>1?'s':''} in this message ${bad>1?'go':'goes'} beyond the agreed scope.`:`${ICO.c}Everything in this message is within the agreed scope.`}</p>`+
  KG.map(([k,l])=>{const xs=items.filter(x=>x.kind===k);return xs.length?`<h4 class="kg">${l}</h4><ul class="kl">${xs.map(x=>`<li class="k-${k}"><b>${esc(x.kind==='unknown'?'“'+x.quote+'”':x.v)}</b>${x.kind!=='unknown'?`<span class="kq">They wrote “${esc(x.quote)}”</span>`:''}${x.agreed&&k!=='in'?`<span class="ka">Agreed: ${esc(x.agreed)}</span>`:''}</li>`).join('')}</ul>`:''}).join('')+
  (lastCR?`<div class="cr"><div class="phead"><h4>Change request</h4><div class="acts"><button class="btn sm" id="copyCR">Copy</button><a class="btn sm" id="mailCR" href="#">Email</a></div></div><textarea class="ta" id="crText" rows="6">${esc(lastCR)}</textarea></div>`:'');
 if(lastCR){$('#mailCR').href='mailto:?subject='+encodeURIComponent('Re: '+(L.title||'the project'))+'&body='+encodeURIComponent(lastCR);requestAnimationFrame(()=>grow($('#crText')))}}
function printScope(){const w=window.open('','_blank');if(!w){toast('Allow pop-ups to print');return}
 w.document.write(`<!doctype html><title>${esc('Scope: '+d.lock.title)}</title><style>body{font:15px/1.6 Inter,system-ui,sans-serif;max-width:720px;margin:48px auto;padding:0 24px;color:#000}h3{font-size:28px;font-weight:400;margin:0 0 4px}h4{font-size:13px;text-transform:uppercase;letter-spacing:.06em;margin:28px 0 8px}dt{font-weight:600;margin-top:10px}dd{margin:0}.sgrid{display:block}.meta{color:#555}</style><p class="meta">Agreed scope · locked ${esc(when(d.lock.at))}</p>${scopeHTML(d.lock)}`);
 w.document.close();w.focus();w.print()}

document.addEventListener('click',e=>{const t=e.target,c=x=>t.closest(x);let el;
 if(c('[data-close]')){c('dialog')?.close();return}
 if(!d)return;
 if(c('#pasteReply')){openReply();return}
 if(c('#matchBtn')){matchIt();return}
 if(c('#backBtn')){$('#replyStep1').hidden=false;$('#replyStep2').hidden=true;$('#replyH').textContent='Paste the client’s reply';replySrc='Pasted reply';return}
 if(c('#applyBtn')){applyProps();return}
 if(c('#sendClient')){openSend();return}
 if(c('#copyLink')){copy($('#sendLink').value,'Answer link');markSent();return}
 if(c('#mailLink')){markSent();return}
 if(c('#lockBtn')){lockScope();return}
 if(c('#unlockBtn')){const L=d.lock;d.lock=null;touch();renderDoc();toast('Scope unlocked',{act:'Undo',fn:()=>{d.lock=L;touch();renderDoc()}});return}
 if(c('#checkBtn')){runCheck();return}
 if(c('#copyCR')){copy($('#crText').value,'Change request');return}
 if(c('#dlScope')){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([scopeText(d.lock)],{type:'text/markdown'}));a.download='scope-'+(d.lock.title||'brief').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')+'.md';document.body.appendChild(a);a.click();a.remove();return}
 if(c('#printScope')){printScope();return}});
document.addEventListener('change',e=>{const t=e.target;
 if(t.dataset.pon!=null){const p=props[+t.dataset.pon];p.on=t.checked;t.closest('li').classList.toggle('off',!t.checked);countApply()}
 else if(t.dataset.pf!=null){const p=props[+t.dataset.pf];p.f=t.value;if(t.value&&!p.on){p.on=true;t.closest('li').querySelector('[data-pon]').checked=true;t.closest('li').classList.remove('off')}countApply()}});
document.addEventListener('input',e=>{const t=e.target;
 if(t.dataset.pt!=null){props[+t.dataset.pt].text=t.value;grow(t)}
 else if(t.id==='sendName'||t.id==='sendEmail')buildLink()});
$('#replyForm').addEventListener('submit',e=>e.preventDefault());$('#sendForm').addEventListener('submit',e=>e.preventDefault());

/* ---------- start ---------- */
persist();renderKey();route();
}
