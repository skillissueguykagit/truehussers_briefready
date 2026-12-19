/* BriefReady AI reading: forwards one request to Grok (xAI) or Groq with the user's own key.
   The key comes from the user's browser with each call and is never stored or logged here. */
const {FIELDS}=require('../engine.js');

const PROVIDERS={
 xai:{name:'Grok',base:'https://api.x.ai/v1',model:'grok-4-fast-non-reasoning',pick:/grok/i},
 groq:{name:'Groq',base:'https://api.groq.com/openai/v1',model:'llama-3.3-70b-versatile',pick:/llama|gpt-oss|qwen/i}
};
const providerOf=key=>/^gsk_/.test(key)?'groq':'xai';

const SYSTEM=`You review a client's project request for a freelancer or small studio. You never invent requirements.
Check the request against these points (id: label):
${FIELDS.map(f=>`- ${f.id}: ${f.label}`).join('\n')}

Return JSON only, in exactly this shape:
{"items":[{"field":"<id>","kind":"c"|"u","value":"<short plain summary>","quote":"<exact words from the request>","why":"<only for u: why it needs a decision>","ask":"<only for u: one short question for the client>"}],
 "vague":[{"field":"<id>","quote":"<the vague word or phrase, exact>","why":"<why it is vague>","ask":"<one short question>"}],
 "excluded":[{"value":"<what the client ruled out>","quote":"<exact words>"}]}

Rules:
- "quote" must be copied character for character from the request. Keep it short: the phrase that proves the point.
- kind "c" (confirmed) only when the request states it clearly and firmly. Use "u" (unclear) for hedged, partial, relative or ambiguous wording (maybe, around, soon, before an event, a month without a date).
- If a point is not mentioned at all, leave it out. Do not guess or assume defaults.
- "vague" is for taste or effort words with no measurable meaning: modern, clean, simple, fast, ASAP, cheap, user-friendly, SEO, etc.
- "excluded" is only for things the client explicitly says they do not want.
- One item per distinct fact. Use only the field ids listed above.`;

const SYSTEM_REPLY=`A freelancer sent a client questions about a project. You map the client's reply onto the project points. You never invent anything.
Points (id: label):
${FIELDS.map(f=>`- ${f.id}: ${f.label}`).join('\n')}

Return JSON only, in exactly this shape:
{"answers":[{"field":"<id>","quote":"<exact words from the reply that answer this point>","kind":"c"|"u","why":"<only for u: why it is still not settled>"}]}

Rules:
- "quote" must be copied character for character from the reply: the clause that answers the point.
- kind "c" when the reply settles the point firmly; "u" when it is still vague or hedged (soon, maybe, around, before an event).
- A sentence may answer several points: give one entry per point, each with its own quote.
- Leave out small talk and anything that answers no point. Use only the field ids listed above.`;

async function chat(p,key,model,text,mode){
 return fetch(p.base+'/chat/completions',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},
  body:JSON.stringify({model,temperature:0,response_format:{type:'json_object'},messages:[{role:'system',content:mode==='reply'?SYSTEM_REPLY:SYSTEM},{role:'user',content:(mode==='reply'?'Client reply:':'Client request:')+'\n"""\n'+text+'\n"""'}]})})}
async function fallbackModel(p,key){
 try{const r=await fetch(p.base+'/models',{headers:{Authorization:'Bearer '+key}});if(!r.ok)return null;
  const ids=((await r.json()).data||[]).map(m=>m.id).filter(id=>p.pick.test(id)&&!/vision|image|imagine|guard|whisper|tts/i.test(id));
  return ids.find(id=>/fast|mini|instant|70b|versatile/i.test(id))||ids[0]||null}catch(e){return null}}
const msgOf=async r=>{try{const j=await r.json();return j.error?.message||j.error||j.message||JSON.stringify(j)}catch(e){return r.statusText}};

module.exports=async(req,res)=>{
 const send=(code,obj)=>{res.statusCode=code;res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store');res.end(JSON.stringify(obj))};
 if(req.method!=='POST')return send(405,{error:'Use POST'});
 let b=req.body;if(typeof b==='string'){try{b=JSON.parse(b)}catch(e){b=null}}
 const key=String(b?.key||'').trim(),text=String(b?.text||''),mode=b?.mode==='reply'?'reply':'request';
 if(!key)return send(400,{error:'Add an API key.'});
 if(!text.trim())return send(400,{error:'Paste a request first.'});
 if(text.length>20000)return send(400,{error:'The request is too long (over 20,000 characters).'});
 const id=providerOf(key),p=PROVIDERS[id];let model=String(b?.model||'').trim()||p.model;
 try{
  let r=await chat(p,key,model,text,mode);
  if(!r.ok&&(r.status===400||r.status===404)&&!b?.model){const m=await fallbackModel(p,key);if(m&&m!==model){model=m;r=await chat(p,key,model,text,mode)}}
  if(!r.ok)return send(r.status===401||r.status===403?401:502,{error:`${p.name} said: ${await msgOf(r)}`,provider:p.name,model});
  const j=await r.json(),raw=j.choices?.[0]?.message?.content||'';
  let result;try{result=JSON.parse(raw.replace(/^```(?:json)?\s*|\s*```$/g,''))}catch(e){return send(502,{error:`${p.name} did not return readable JSON.`,provider:p.name,model})}
  return send(200,{provider:p.name,model,result})
 }catch(e){return send(502,{error:'Could not reach '+p.name+'.',provider:p.name,model})}};
module.exports.config={maxDuration:60};
