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
const FL=Object.fromEntries(FIELDS.map(f=>[f.id,f]));
const ICO={c:'<svg class="si c" viewBox="0 0 14 14" aria-hidden="true"><circle cx="7" cy="7" r="6.2"/><path d="M4.4 7.2l1.8 1.8 3.5-3.7"/></svg>',u:'<svg class="si u" viewBox="0 0 14 14" aria-hidden="true"><circle cx="7" cy="7" r="5.5"/><path d="M7 3.6a3.4 3.4 0 0 1 0 6.8z"/></svg>',m:'<svg class="si m" viewBox="0 0 14 14" aria-hidden="true"><circle cx="7" cy="7" r="5.5"/></svg>',o:'<svg class="si o" viewBox="0 0 14 14" aria-hidden="true"><circle cx="7" cy="7" r="5.5"/><path d="M4 10L10 4"/></svg>'};
const CHEV='<svg class="chev" viewBox="0 0 12 12" aria-hidden="true"><path d="M4.5 2.5L8 6l-3.5 3.5"/></svg>';
const ls={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:v}catch(e){return d}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}},del(k){try{localStorage.removeItem(k)}catch(e){}}};

/* ---------- state ---------- */
let db={docs:[]};try{db=JSON.parse(ls.get(DBKEY,'null'))||db}catch(e){}
if(!Array.isArray(db.docs))db={docs:[]};
try{const v1=JSON.parse(ls.get('briefready.v1','null'));if(v1?.reviewed&&!db.docs.length){db.docs.push(newDoc(v1.reviewed));ls.del('briefready.v1')}}catch(e){}
let key=ls.get(KKEY,''),d=null,B=null,A=null,tab='review',open=new Set(),editing=new Set(),busy=false;
const persist=()=>ls.set(DBKEY,JSON.stringify(db));
function newDoc(req){return {id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),req,title:'',tEd:false,ai:null,answers:{},brief:{},bEd:{},check:[],ckDel:[],qs:[],intro:INTRO,created:Date.now(),updated:Date.now()}}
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
function route(){const id=location.hash.slice(1),doc=db.docs.find(x=>x.id===id);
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
 renderSummary();renderMarked();renderReview();renderBrief();renderCheck();renderQs();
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
 if(s.answered&&!editing.has(f.id))return h+`<div class="answered"><p><small>Client’s answer</small>${esc(s.answered)}</p><button class="btn sm" data-editans="${f.id}">Edit</button><button class="btn sm ghost" data-clearans="${f.id}">Remove</button></div>`;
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
function setTab(id,save=true){tab=id;for(const t of ['review','brief','check','qs']){$('#t-'+t).setAttribute('aria-selected',t===id);$('#p-'+t).hidden=t!==id}if(save){const top=$('.dhead').offsetTop+$('.dhead').offsetHeight-60;if(scrollY>top)scrollTo(0,top)}requestAnimationFrame(growAll)}
function grow(el){if(!el.offsetParent)return;el.style.height='auto';el.style.height=el.scrollHeight+2+'px'}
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
  d.answers[f.dataset.ans]=v;d.bEd[f.dataset.ans]=false;editing.delete(f.dataset.ans);refresh();toast(FL[f.dataset.ans].label+' confirmed');return}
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
 if((el=c('[data-clearans]'))){const f=el.dataset.clearans,was=d.answers[f];delete d.answers[f];refresh();toast('Answer removed',{act:'Undo',fn:()=>{d.answers[f]=was;refresh()}});return}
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
 if(e.key==='Enter'&&(e.metaKey||e.ctrlKey)){if(t.id==='reqIn'){e.preventDefault();$('#reviewBtn').click()}else if(t.id==='reqEditIn'){e.preventDefault();$('#rerun').click()}else if(t.closest('form.answer')){e.preventDefault();t.closest('form').requestSubmit()}return}
 if(typing||e.metaKey||e.ctrlKey||e.altKey)return;
 if(e.key==='n'||e.key==='N'){e.preventDefault();$('#newBtn').click();return}
 if(d){const k={'1':'review','2':'brief','3':'check','4':'qs'}[e.key];if(k)setTab(k)}});
$('.tabs').addEventListener('keydown',e=>{if(!/Arrow(Left|Right)/.test(e.key))return;e.preventDefault();const ids=['review','brief','check','qs'],n=ids[(ids.indexOf(tab)+(e.key==='ArrowRight'?1:3))%4];setTab(n);$('#t-'+n).focus()});
$('#toStart').addEventListener('click',e=>{e.preventDefault();if(location.hash)location.hash='';else showStart()});
const ro=new ResizeObserver(()=>growAll());ro.observe(document.body);if(document.fonts)document.fonts.ready.then(growAll);

/* ---------- start ---------- */
persist();renderKey();route();
}
