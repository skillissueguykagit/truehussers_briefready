/* BriefReady MCP server: stateless Streamable HTTP endpoint at /api/mcp.
   Connect from Claude Code:  claude mcp add --transport http briefready https://briefreadyapp.vercel.app/api/mcp
   Or in Claude: Settings > Connectors > Add custom connector, with the same URL. */
const {analyse,questions,briefOf,checklistOf,FIELDS,matchReply,scopeCheck,changeRequest}=require('../engine.js');

const SL={c:'Confirmed',u:'Unclear',m:'Missing'};
const VERSIONS=['2025-11-25','2025-06-18','2025-03-26','2024-11-05'];
const INPUT={type:'object',properties:{request:{type:'string',description:"The client's project request, pasted exactly as they sent it."}},required:['request']};
const TOOLS=[
 {name:'review_request',title:'Review a project request',
  description:"Checks a client's project request against 13 points (type, goal, pages, features, content, design, platform, devices, deadline, budget, definition of done, revisions, approvals). Each point is Confirmed, Unclear or Missing, with the client's exact words quoted. Also lists vague wording and anything the client ruled out. Rule-based: it never fills gaps by guessing.",
  inputSchema:INPUT,annotations:{readOnlyHint:true,openWorldHint:false}},
 {name:'draft_brief',title:'Draft a project brief',
  description:'Drafts a project brief from the request using only confirmed details; anything unsettled reads "To be confirmed". Includes a deliverables checklist and the open questions for the client, as Markdown.',
  inputSchema:INPUT,annotations:{readOnlyHint:true,openWorldHint:false}},
 {name:'client_questions',title:'Questions for the client',
  description:'A short, prioritised list of questions to send the client so the brief can be confirmed. Most important first.',
  inputSchema:{type:'object',properties:{request:INPUT.properties.request,max:{type:'integer',minimum:1,maximum:13,description:'How many questions to return (default 7).'}},required:['request']},
  annotations:{readOnlyHint:true,openWorldHint:false}},
 {name:'match_reply',title:'Match a client reply to the brief',
  description:"Takes the client's original request and their later reply (or a whole email thread). Splits the reply up and matches each part to the point it answers, says whether it fills a missing point, settles an unclear one or changes what the client said before (for example a different budget or date), and lists anything it could not place.",
  inputSchema:{type:'object',properties:{request:INPUT.properties.request,reply:{type:'string',description:"The client's reply, pasted exactly as they sent it."}},required:['request','reply']},
  annotations:{readOnlyHint:true,openWorldHint:false}},
 {name:'check_scope',title:'Check a message against the agreed scope',
  description:"Checks a new client message against the agreed scope (the original request plus any answers the client gave). Flags new features or pages, things the client ruled out before, and changes to the agreed deadline, budget or revisions, each with the client's exact words, then drafts a polite change-request message.",
  inputSchema:{type:'object',properties:{agreed:{type:'string',description:'The agreed scope: the original request, followed by any answers the client confirmed.'},message:{type:'string',description:"The client's new message."},title:{type:'string',description:'Optional project name for the change request.'}},required:['agreed','message']},
  annotations:{readOnlyHint:true,openWorldHint:false}}
];

const q=s=>'“'+s.replace(/\s+/g,' ').trim()+'”';
function review(text){const A=analyse(text),n=k=>FIELDS.filter(f=>A.fields[f.id].status===k).length;
 let o=`# Request review\n\n${n('c')} of ${FIELDS.length} points confirmed, ${n('u')} unclear, ${n('m')} missing.\n`;
 if(A.vague.length)o+=`\n**Vague wording:** ${[...new Set(A.vague.map(v=>v.q.toLowerCase()))].map(q).join(', ')}\n`;
 if(A.out.length)o+=`\n**Explicitly not included:** ${A.out.map(h=>`${h.v} (${q(h.q)})`).join('; ')}\n`;
 for(const k of ['m','u','c']){const fs=FIELDS.filter(f=>A.fields[f.id].status===k);if(!fs.length)continue;
  o+=`\n## ${SL[k]}\n`;
  for(const f of fs){const s=A.fields[f.id];
   if(k==='m'){o+=`- **${f.label}**: not mentioned. Ask: ${f.q}\n`;continue}
   o+=`- **${f.label}**\n`+s.items.map(i=>`  - ${SL[i.kind]}: ${i.vague?q(i.q):i.v}. Source: ${q(i.q)}${i.kind==='u'&&i.why?`. ${i.why}`:''}`).join('\n')+'\n'}}
 return o}
function brief(text){const A=analyse(text),b=briefOf(A),ck=checklistOf(A),qs=questions(A).slice(0,7);
 return `# Draft brief\n_Fields marked "To be confirmed" need the client's answer._\n\n`+
  FIELDS.map(f=>`## ${f.label}\n${b[f.id]||'To be confirmed'}`).join('\n\n')+
  (b.out?`\n\n## Not included\n${b.out}`:'')+
  `\n\n## Deliverables checklist\n${ck.map(c=>`- [ ] ${c.t}`).join('\n')}`+
  `\n\n## Open questions for the client\n${qs.map((x,i)=>`${i+1}. ${x.t}`).join('\n')||'None. Every point is confirmed.'}`+
  `\n\n## Original request\n${text.split('\n').map(l=>'> '+l).join('\n')}\n`}
function ask(text,max=7){const qs=questions(analyse(text)).slice(0,Math.max(1,Math.min(13,max|0||7)));
 return qs.length?qs.map((x,i)=>`${i+1}. [${x.pri}] ${x.t}`).join('\n'):'Nothing to ask. Every point in the request is confirmed.'}

const ST={new:'Fills a missing point',answers:'Settles an unclear point',change:'Changes what the client said before',same:'Same as before'};
function replyOut(request,reply){const r=matchReply(reply,analyse(request));
 let o=`# Reply matched to the brief\n\n${r.props.length} point${r.props.length===1?'':'s'} answered.\n`;
 for(const p of r.props)o+=`\n- **${p.label}** (${ST[p.status]}${p.kind==='u'?', still unclear':''}): ${q(p.text)}`+(p.status==='change'&&p.was?`. Before: ${p.was}`:'')+(p.conflict?`. ${p.conflict}`:'')+(p.kind==='u'&&p.why?` ${p.why}`:'');
 if(r.loose.length)o+=`\n\n**Not matched to a point:** ${r.loose.map(q).join('; ')}`;
 return o+'\n'}
const KL={new:'Outside the agreed scope',excluded:'Ruled out when the scope was agreed',unknown:'Possibly new work',change:'Changes to what was agreed',drop:'Removed by the client',in:'Already agreed'};
function scopeOut(agreed,message,title){const items=scopeCheck(analyse(agreed),message),bad=items.filter(x=>['new','excluded','unknown','change'].includes(x.kind));
 let o=`# Scope check\n\n${bad.length?`${bad.length} thing${bad.length>1?'s go':' goes'} beyond the agreed scope.`:'Everything in this message is within the agreed scope.'}\n`;
 for(const k of Object.keys(KL)){const xs=items.filter(x=>x.kind===k);if(!xs.length)continue;
  o+=`\n## ${KL[k]}\n`+xs.map(x=>`- ${x.kind==='unknown'?q(x.quote):`**${x.v}**. They wrote ${q(x.quote)}`}${x.agreed&&k!=='in'?`. Agreed: ${x.agreed}`:''}`).join('\n')+'\n'}
 const cr=changeRequest(items,{title:title||'the project'});if(cr)o+=`\n## Draft change request\n\n${cr}\n`;
 return o}

function call(name,args){
 if(name==='match_reply'||name==='check_scope'){const a=String((name==='match_reply'?args?.request:args?.agreed)||''),b=String((name==='match_reply'?args?.reply:args?.message)||'');
  if(!a.trim()||!b.trim())return {content:[{type:'text',text:name==='match_reply'?'Give both "request" and "reply".':'Give both "agreed" and "message".'}],isError:true};
  if(a.length+b.length>40000)return {content:[{type:'text',text:'The text is too long (over 40,000 characters).'}],isError:true};
  return {content:[{type:'text',text:name==='match_reply'?replyOut(a,b):scopeOut(a,b,args?.title)}]}}
 const text=typeof args?.request==='string'?args.request:'';
 if(!text.trim())return {content:[{type:'text',text:'Give the client\'s request as "request".'}],isError:true};
 if(text.length>20000)return {content:[{type:'text',text:'The request is too long (over 20,000 characters).'}],isError:true};
 const out=name==='review_request'?review(text):name==='draft_brief'?brief(text):name==='client_questions'?ask(text,args.max):null;
 if(out==null)return null;
 return {content:[{type:'text',text:out}]}}

function handle(msg){const {id,method,params}=msg||{};
 const ok=result=>({jsonrpc:'2.0',id,result}),err=(code,message)=>({jsonrpc:'2.0',id:id??null,error:{code,message}});
 if(!msg||msg.jsonrpc!=='2.0'||typeof method!=='string')return err(-32600,'Invalid request');
 if(id===undefined)return null; // notification
 switch(method){
  case 'initialize':{const want=params?.protocolVersion;
   return ok({protocolVersion:VERSIONS.includes(want)?want:VERSIONS[1],capabilities:{tools:{listChanged:false}},
    serverInfo:{name:'briefready',title:'BriefReady',version:'1.2.0'},
    instructions:"Use these tools when someone shares a client's project request. They separate what the client confirmed from what is unclear or missing and quote the client's words. Do not present Unclear or Missing points as facts."})}
  case 'ping':return ok({});
  case 'tools/list':return ok({tools:TOOLS});
  case 'tools/call':{const r=call(params?.name,params?.arguments||{});return r?ok(r):err(-32602,'Unknown tool: '+params?.name)}
  case 'resources/list':return ok({resources:[]});
  case 'prompts/list':return ok({prompts:[]});
  default:return err(-32601,'Method not found: '+method)}}

module.exports=async(req,res)=>{
 res.setHeader('Access-Control-Allow-Origin','*');
 res.setHeader('Access-Control-Allow-Headers','content-type, mcp-protocol-version, mcp-session-id, authorization');
 res.setHeader('Access-Control-Allow-Methods','POST, GET, OPTIONS');
 if(req.method==='OPTIONS'){res.statusCode=204;return res.end()}
 if(req.method==='GET'){res.statusCode=405;res.setHeader('Allow','POST');res.setHeader('Content-Type','application/json');return res.end(JSON.stringify({name:'BriefReady MCP',endpoint:'POST JSON-RPC here',tools:TOOLS.map(t=>t.name)}))}
 if(req.method!=='POST'){res.statusCode=405;return res.end()}
 let body=req.body;
 if(body==null||typeof body==='string'||Buffer.isBuffer(body)){try{body=JSON.parse(String(body||'')||'null')}catch(e){body=undefined}}
 if(body===undefined){res.statusCode=400;res.setHeader('Content-Type','application/json');return res.end(JSON.stringify({jsonrpc:'2.0',id:null,error:{code:-32700,message:'Parse error'}}))}
 const out=Array.isArray(body)?body.map(handle).filter(Boolean):handle(body);
 if(out==null||(Array.isArray(out)&&!out.length)){res.statusCode=202;return res.end()}
 res.statusCode=200;res.setHeader('Content-Type','application/json');res.end(JSON.stringify(out))};
module.exports.handle=handle;
