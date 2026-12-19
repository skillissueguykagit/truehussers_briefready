/* BriefReady client page: shows the open questions packed into the link, collects the client's answers
   and packs them into a link back to the freelancer's brief. No server involved. */
{
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let P=null,back='',draftKey='';
const show=id=>{for(const x of ['loading','bad','form','done'])$('#'+x).hidden=x!==id;scrollTo(0,0)};
let tt;function toast(m){$('#toastMsg').textContent=m;$('#toast').classList.add('on');clearTimeout(tt);tt=setTimeout(()=>$('#toast').classList.remove('on'),2400)}
const save=()=>{try{localStorage.setItem(draftKey,JSON.stringify(collect()))}catch(e){}};

function render(){
 document.title='Questions about '+(P.t||'your project');
 $('#who').textContent=P.by?`From ${P.by}`:'Questions about your project';
 $('#ctitle').textContent=P.t||'Your project';
 $('#cintro').textContent=P.i||'';
 $('#cqs').innerHTML=P.q.map((q,i)=>`<li class="cq" data-i="${i}">
  <div class="cqh"><span class="pr ${esc(q.p)}">${esc(q.p)}</span><span>${esc(q.l)}</span></div>
  <label class="cqt" for="a${i}">${esc(q.t)}</label>
  ${q.w&&q.w.length?`<p class="cwrote">You wrote: ${q.w.map(w=>`<q>${esc(w)}</q>`).join(' ')}</p>`:''}
  <textarea id="a${i}" rows="2" placeholder="Your answer"></textarea>
  <label class="cns"><input type="checkbox" data-ns="${i}"> Not sure yet</label></li>`).join('');
 let d={};try{d=JSON.parse(localStorage.getItem(draftKey)||'{}')}catch(e){}
 (d.a||[]).forEach(a=>{const i=P.q.findIndex(q=>q.f===a.f);if(i<0)return;$('#a'+i).value=a.t||'';$(`[data-ns="${i}"]`).checked=!!a.ns;toggle(i)});
 if(d.n)$('#cname').value=d.n;
 progress();show('form')}
function toggle(i){const ns=$(`[data-ns="${i}"]`).checked;$('#a'+i).disabled=ns;$('#a'+i).closest('.cq').classList.toggle('ns',ns)}
function collect(){return {n:$('#cname').value.trim(),a:P.q.map((q,i)=>({f:q.f,t:$('#a'+i).value.trim(),ns:$(`[data-ns="${i}"]`).checked}))}}
function progress(){const c=collect(),n=c.a.filter(a=>a.t||a.ns).length;$('#progress').textContent=`${n} of ${P.q.length} answered`}

async function send(){const c=collect(),given=c.a.filter(a=>a.t||a.ns);
 if(!given.length){toast('Answer at least one question first');$('#a0')?.focus();return}
 const R={v:1,id:P.id,n:c.n,a:given,at:Date.now()};
 back=location.origin+'/app#reply='+await BRLink.pack(R);
 const lines=P.q.map((q,i)=>{const a=c.a[i];return `${i+1}. ${q.t}\n   ${a.ns?'Not sure yet':a.t||'(no answer)'}`}).join('\n\n');
 const to=P.e||'';
 $('#mailBack').href=`mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent('My answers: '+(P.t||'project'))}&body=${encodeURIComponent(`Hi${P.by?' '+P.by:''},\n\nHere are my answers. Open this link to add them to the brief:\n${back}\n\n${lines}\n\n${c.n||''}`)}`;
 $('#doneNote').textContent=to?`Email them to ${to} with the button below. The link inside adds your answers straight to the brief.`:'Send the answer link back to the person who asked. It adds your answers straight to their brief.';
 $('#csum').innerHTML=P.q.map((q,i)=>{const a=c.a[i];return `<li><b>${esc(q.l)}</b><span>${a.ns?'<i>Not sure yet</i>':a.t?esc(a.t):'<i>No answer</i>'}</span></li>`}).join('');
 save();show('done')}

document.addEventListener('input',e=>{if(e.target.matches('textarea,#cname')){progress();save()}});
document.addEventListener('change',e=>{const i=e.target.dataset.ns;if(i!=null){toggle(+i);progress();save()}});
$('#form').addEventListener('submit',e=>{e.preventDefault();send()});
$('#editAgain').addEventListener('click',()=>show('form'));
$('#copyBack').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(back);toast('Answer link copied')}catch(e){prompt('Copy this link:',back)}});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.metaKey||e.ctrlKey)&&!$('#form').hidden){e.preventDefault();send()}});

(async()=>{try{P=await BRLink.unpack(location.hash.slice(1));if(!P||!Array.isArray(P.q)||!P.q.length)throw 0;draftKey='briefready.answer.'+P.id;render()}catch(e){show('bad')}})();
}
