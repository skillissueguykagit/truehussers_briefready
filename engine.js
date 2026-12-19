/* BriefReady engine: rule-based, no network. Every point is Confirmed (c), Unclear (u) or Missing. */
const FIELDS=[
 {id:'type',label:'Project type',w:5,q:'What exactly are we building: a marketing website, an online store, a web app, or something else?'},
 {id:'goal',label:'Goal & audience',w:3,q:'Who is the site for, and what is the main thing a visitor should do on it?'},
 {id:'pages',label:'Pages / screens',w:5,q:'Which pages do you need? A list of page names is enough to start.'},
 {id:'features',label:'Features',w:4,q:'Apart from information pages, what must the site do (e.g. contact form, booking, payments, login)?'},
 {id:'content',label:'Content (text & images)',w:4,q:'Who will provide the text and images, and by when?'},
 {id:'design',label:'Design & branding',w:3,q:'Do you have a logo, brand colours or example sites we should follow?'},
 {id:'platform',label:'Platform, domain & hosting',w:2,q:'Do you have a preferred platform (e.g. WordPress, Shopify, Webflow, custom code), and who handles the domain and hosting?'},
 {id:'devices',label:'Devices',w:1,q:'Should it work equally well on phones, tablets and desktop?'},
 {id:'deadline',label:'Deadline',w:5,q:'What is the exact date it needs to be live, and is that date fixed?'},
 {id:'budget',label:'Budget',w:3,q:'What budget range should we plan around?'},
 {id:'done',label:'Definition of done',w:4,q:'What needs to be true for you to call the project finished (e.g. live on your domain, approved by whom, files handed over)?'},
 {id:'revisions',label:'Revisions & support',w:2,q:'How many rounds of changes do you expect, and do you need support after launch?'},
 {id:'roles',label:'Responsibilities & approvals',w:2,q:'Who on your side gives feedback and final approval?'}
];
const MON='(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const CUR='(?:₹|rs\\.?|inr|\\$|usd|€|eur|£|gbp)';
const AMT='\\d[\\d,]*(?:\\.\\d+)?\\s?(?:k|lakhs?|lacs?|l|cr|crore)?';
const MONEY=`(?:${CUR}\\s?${AMT}|${AMT}\\s?(?:rupees|dollars|euros|pounds|inr|usd|eur|gbp))`;
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
const NUM={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,twelve:12,fifteen:15,twenty:20};
const PAGE_NAMES={home:'Home','home page':'Home',homepage:'Home',about:'About','about us':'About us',contact:'Contact','contact us':'Contact',services:'Services',pricing:'Pricing',blog:'Blog',portfolio:'Portfolio',gallery:'Gallery',faq:'FAQ',faqs:'FAQ',team:'Team',careers:'Careers',testimonials:'Testimonials',shop:'Shop',menu:'Menu',events:'Events','case studies':'Case studies','privacy policy':'Privacy policy',terms:'Terms','product page':'Product pages','product pages':'Product pages',projects:'Projects',booking:'Booking'};

const V={ /* vague-word groups: why it is vague + what to ask */
 look:{why:'is a matter of taste, not a spec',ask:'Could you share 2–3 websites whose look you like, and one you don’t?'},
 simple:{why:'doesn’t say how many pages or which features',ask:'What should that include: roughly how many pages, and which features?'},
 open:{why:'leaves the full list open',ask:'Could you list everything you expect to be included, so nothing is left to guesswork?'},
 qty:{why:'doesn’t give a number',ask:'How many exactly, and which ones?'},
 time:{why:'isn’t a date',ask:'What is the latest date it must be live, and is that date fixed?'},
 money:{why:'isn’t an amount',ask:'What budget range should we plan around?'},
 ux:{why:'can’t be checked as written',ask:'Which tasks must a visitor be able to finish easily?'},
 seo:{why:'can mean many different pieces of work',ask:'What do you need for SEO: page titles and descriptions, a Google Business profile, or ongoing content work?'},
 perf:{why:'has no measurable target',ask:'Is there a specific speed target, or is a standard, well-optimised site fine?'},
 scale:{why:'has no measurable target',ask:'What should it handle (visitors, data, logins) so we can size it properly?'}
};
const scopeOf=(rest)=>/^\W*\w*\s*(pages?|sections?|screens?)/i.test(rest)?'pages':/^\W*\w*\s*(changes|revisions?|rounds?|edits)/i.test(rest)?'revisions':'features';
const vg=(f,g)=>(m)=>({v:m[0],kind:'u',why:`“${m[0]}” ${V[g].why}.`,ask:V[g].ask,vague:true,f});

/* Rules: f = field (or fn), re = pattern, v = value builder, fb = only used if the field has nothing better, ctx = segment must match */
const RULES=[
 // project type
 {f:'type',re:/\b(?:e-?commerce|online (?:store|shop)|shopify store)\b/i,v:()=>'Online store'},
 {f:'type',re:/\blanding page\b/i,v:()=>'Landing page'},
 {f:'type',re:/\b(?:one|single)[- ]page(?:r)?(?: (?:site|website))?\b/i,v:()=>'One-page website'},
 {f:'type',re:/\bportfolio (?:site|website)\b/i,v:()=>'Portfolio website'},
 {f:'type',re:/\b(?:web ?app|web application|saas|customer portal|admin dashboard)\b/i,v:()=>'Web app'},
 {f:'type',re:/\b(?:mobile|ios|android) app\b/i,v:m=>cap(m[0])},
 {f:'type',re:/\b(?:redesign|revamp|rebuild|refresh)\b/i,v:()=>'Redesign of an existing site'},
 {f:'type',re:/\b(?:website|web ?site|site)\b/i,v:()=>'Website',generic:true},
 // goal & audience
 {f:'goal',re:/\b(?:we(?:'re| are)|i(?:'m| am)|we run|i run|we own|i own|we have|i have)\s+(?:an?\s+)((?:[\w'&-]+\s){0,4}?(?:bakery|caf[eé]|restaurant|studio|agency|startup|clinic|school|shop|store|brand|business|company|firm|ngo|salon|gym|hotel|practice|band|label|consultancy|club|boutique|nonprofit|non-profit))\b/i,v:m=>'Business: '+m[1]},
 {f:'goal',re:/\b(?:for|of)\s+(?:our|my)\s+((?:[\w'&-]+\s){0,3}?(?:bakery|caf[eé]|restaurant|studio|agency|startup|clinic|school|shop|store|brand|business|company|firm|ngo|salon|gym|hotel|practice|band|label|consultancy|club|boutique|nonprofit|non-profit))\b/i,v:m=>'Business: '+m[1]},
 {f:'goal',re:/\b(?:for|aimed at|targeting|target audience(?: is| are|:)?)\s+(?:our\s+|my\s+)?((?:local |young |small |new |existing |potential |international |corporate )?(?:customers|clients|students|parents|patients|tourists|businesses|users|investors|members|shoppers|buyers|visitors|donors|families|professionals|developers|kids|children|teens|homeowners|recruiters|brides|couples))\b/i,v:m=>'Audience: '+m[1]},
 {f:'goal',re:/\b(?:get more|generate|increase|grow|boost|drive|collect)\s+(?:\w+\s)?(leads|sales|bookings|sign-?ups|enquiries|inquiries|traffic|orders|donations|applications|subscribers)\b/i,v:m=>'Goal: '+m[0].toLowerCase()},
 {f:'goal',re:/\b(?:so (?:that )?|where )(?:people|customers|clients|visitors|users|guests|parents|students)\s+can\s+([^,.;\n]{3,60})/i,v:m=>'Visitors can '+m[1].trim()},
 // pages
 {f:'pages',re:/\b(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty)[- ](?:pages?|screens?)\b/i,v:m=>{const n=NUM[m[1].toLowerCase()]||+m[1];return n===1?'Single page':n+' pages'}},
 {f:'pages',re:/\b(?:single[- ]page|one[- ]pager|landing page)\b/i,v:()=>'Single page'},
 {f:'pages',list:true,re:/\b(?:pages?|sections?|screens?)\b(?:\s+(?:website|site))?\s*(?::|–|—|-|like|including|such as|are|would be|incl\.?)?\s*\(([^)]{3,160})\)|\b(?:pages?|sections?|screens?)\s*(?::|–|—|like|including|such as|are|would be)\s*([^.;\n()]{3,160})/i,v:(m)=>{
   const body=m[1]||m[2], base=m[0].indexOf(body), out=[];const re=/[^,\/&]+/g;let x;
   while((x=re.exec(body))){for(const part of x[0].split(/\band\b/i)){const t=part.trim().replace(/^(?:a|an|the)\s+/i,'').replace(/\s+pages?$/i,'');if(t.length<2||t.length>32||/\b(?:etc|more|others?)\b/i.test(t))continue;
     const off=base+x.index+x[0].indexOf(part.trim());out.push({v:cap(t),off,len:part.trim().length})}}
   return out}},
 {f:'pages',ctx:/\bpages?\b|homepage|\bsections?\b|\btabs?\b/i,re:/\b(home ?page|home|about us|about|contact us|contact|services|pricing|blog|portfolio|gallery|faqs?|team|careers|testimonials|shop|menu|events|case studies|privacy policy|terms|product pages?|projects|booking)\b(?!\s*(?:form|me|button|\d|the|a|an|it|this|that|our|my|five|ten)\b)/i,v:(m,t)=>/\b(?:our|my|your|the)\s*$/i.test(t.slice(0,m.index))?null:PAGE_NAMES[m[1].toLowerCase().replace(/\s+/,' ')]||cap(m[1])},
 // features
 ...[['Contact form',/\b(?:contact (?:us )?form|enquiry form|inquiry form|quote form|lead form|get in touch form)\b/i],
   ['Online booking',/\b(?:online booking|book(?:ing)? (?:a |an )?(?:table|appointment|slot|session|class|room|call)|appointments?|reservations?|scheduling)\b/i],
   ['Online ordering',/\b(?:order\s+(?:\w+\s){0,2}online|online order(?:ing|s)?|place orders?)\b/i],
   ['Online payments',/\b(?:payments?|checkout|pay online|razorpay|stripe|paypal|upi)\b/i],
   ['User accounts / login',/\b(?:log ?in|sign ?in|sign ?up|user accounts?|member(?:s|ship)? area|registration|user profiles?)\b/i],
   ['Blog',/\bblog\b/i],
   ['Self-editing (CMS)',/\b(?:cms|admin panel|(?:update|edit|change|manage|add)\b(?:\s+[\w-]+){0,3}\s+(?:ourselves|myself|themselves|on our own|by ourselves))\b/i],
   ['Newsletter sign-up',/\b(?:newsletter|mailing list|email sign-?up)\b/i],
   ['Gallery',/\b(?:gallery|photo galler(?:y|ies)|image galler(?:y|ies))\b/i],
   ['Site search',/\bsearch\b(?!\s+engine)/i],
   ['Live chat / WhatsApp',/\b(?:live chat|chat ?bot|whatsapp)\b/i],
   ['Map & directions',/\b(?:google maps?|map|directions)\b/i],
   ['Analytics',/\b(?:analytics|tracking pixel|meta pixel)\b/i],
   ['Product catalogue',/\b(?:product (?:catalog(?:ue)?|listings?)|inventory)\b/i],
   ['Reviews / testimonials',/\b(?:testimonials|customer reviews|reviews)\b/i],
   ['Social media links',/\b(?:instagram(?: feed)?|facebook|linkedin|social (?:media )?(?:links|icons|feed))\b/i],
   ['Downloadable brochure',/\b(?:brochure|downloadable (?:pdf|menu|catalog(?:ue)?))\b/i],
   ['Video',/\b(?:video|showreel)\b/i],
   ['Animations',/\b(?:animations?|animated|parallax|3d)\b/i],
   ['Dark mode',/\bdark (?:mode|theme)\b/i]
 ].map(([n,re])=>({f:'features',re,v:()=>n,ctx:n==='Blog'?/^(?![\s\S]*\bpages?\b)/i:null})),
 {f:'features',re:/\b(?:in|languages?:?)\s+(english|hindi|bengali|bangla|marathi|tamil|telugu|spanish|french|german|arabic)(?:\s+(?:and|&|\+)\s+(english|hindi|bengali|bangla|marathi|tamil|telugu|spanish|french|german|arabic))?\b/i,v:m=>m[2]?`Two languages: ${cap(m[1])} and ${cap(m[2])}`:`Language: ${cap(m[1])}`},
 {f:'features',re:/\b(?:multi-?lingual|multiple languages|bilingual)\b/i,v:()=>({v:'More than one language',kind:'u',why:'Languages are not named.',ask:'Which languages, and who provides the translations?'})},
 // content
 {f:'content',re:/\b(?:we|i|our team|they)(?:'ll|\s+will|\s+can|\s+shall)?\s+(?:provide|supply|send|share|write|give you|hand over)\b[^.;\n]*?\b(?:content|copy|text|images|photos|pictures|product (?:photos|data|details|descriptions)|descriptions|articles|blog posts|captions|videos?)\b(?:\s+(?:and|&)\s+(?:[\w-]+\s){0,2}?(?:content|copy|text|images|photos|pictures|videos?)\b)?/i,v:m=>'Client provides '+m[0].replace(/^.*?\b(?:provide|supply|send|share|write|give you|hand over)\s+/i,'').replace(/^(?:you\s+)?(?:with\s+)?(?:all\s+)?(?:the\s+)?/i,'')},
 {f:'content',re:/\b(?:you(?:'ll|\s+will|\s+can|\s+should)?|please)\s+(?:write|create|source|find|handle|take care of|use)\b[^.;\n]*?\b(content|copy|text|images|photos|pictures|(?:product )?descriptions|articles|blog posts|captions)\b/i,v:m=>'Builder provides '+m[1]},
 {f:'content',re:/\bstock (?:photos|images|photography)\b/i,v:()=>'Use stock images'},
 {f:'content',fb:true,re:/\b(?:content|copy(?:writing)?)\b/i,v:()=>({v:'Content mentioned',kind:'u',why:'The request mentions content but not who provides it.',ask:'Who writes the text and supplies the images, and by when?'})},
 // design
 {f:'design',re:/\b(?:our|my|existing|current|the)\s+(logo|brand colou?rs|brand guidelines|branding|brand kit|style guide|fonts?|brand)\b/i,v:m=>'Use existing '+m[1].toLowerCase()},
 {f:'design',re:/\b(?:design|create|make)\s+(?:a\s+|our\s+|the\s+)?(?:new\s+)?logo\b|\blogo design\b/i,v:()=>'Logo design included'},
 {f:'design',re:/\b(?:figma|adobe xd|sketch)(?:\s+(?:file|design|mockups?))?\b|\b(?:mockups?|wireframes?)\b/i,v:m=>'Design files: '+m[0]},
 {f:'design',ctx:/\b(?:like|similar|inspired|reference|love|style|vibe|feel)\b/i,re:/\b(?:https?:\/\/|www\.)[^\s,;)]+|\b[a-z0-9-]+\.(?:com|in|io|co|org|net|design|studio|app)\b/i,v:m=>'Reference site: '+m[0]},
 {f:'design',re:/\b(?:similar to|like|inspired by|in the style of)\s+((?:[A-Z][\w&.-]*(?:'s)?\s?){1,3})/,v:m=>'Reference: '+m[1].trim().replace(/[.,]$/,'').replace(/'s$/,'')},
 {f:'design',re:/\b(?:colou?rs?|palette)\b[^.;\n]{0,30}?\b(?:black|white|blue|red|green|gold|pink|purple|orange|yellow|grey|gray|navy|teal|beige|maroon|#[0-9a-f]{3,6})\b(?:\s*(?:and|&|,)\s*(?:black|white|blue|red|green|gold|pink|purple|orange|yellow|grey|gray|navy|teal|beige|maroon))*/i,v:m=>'Colours: '+m[0].replace(/^.*?\b(?=black|white|blue|red|green|gold|pink|purple|orange|yellow|grey|gray|navy|teal|beige|maroon|#)/i,'')},
 // platform
 {f:'platform',re:/\b(wordpress|shopify|webflow|wix|squarespace|framer|woocommerce|react|next\.?js|vue|angular|laravel|django|ghost|magento|bubble|html\/css|static site)\b/i,v:m=>'Platform: '+m[1].replace(/^\w/,c=>c.toUpperCase())},
 {f:'platform',re:/\b(?:we|i)\s+(?:already\s+)?(?:have|own|bought)\s+(?:a\s+|the\s+|our\s+)?(domain|hosting|server)\b|\b(?:our|my)\s+(?:existing|current|own)\s+(domain|hosting|server)\b/i,v:m=>'Client already has the '+(m[1]||m[2]).toLowerCase()},
 {f:'platform',re:/\b(?:you|please)\s+(?:can\s+|will\s+|should\s+)?(?:set up|buy|handle|arrange|manage|register)\s+(?:the\s+|a\s+)?(domain|hosting)\b/i,v:m=>'Builder handles the '+m[1].toLowerCase()},
 {f:'platform',ctx:/\bdomain\b/i,re:/\b(?:https?:\/\/|www\.)?[a-z0-9-]+\.(?:com|in|io|co|org|net|design|studio|app|boutique)\b/i,v:m=>'Domain: '+m[0]},
 {f:'platform',fb:true,re:/\b(?:domain|hosting)\b/i,v:m=>({v:m[0]+' mentioned',kind:'u',why:'Domain or hosting is mentioned, but not who owns or arranges it.',ask:'Do you already own the domain and hosting, or should we arrange them?'})},
 // devices
 {f:'devices',re:/\b(?:mobile[- ]friendly|responsive|mobile[- ]first|works? (?:well )?on (?:mobile|phones?)|on (?:all )?(?:devices|phones|mobile)|tablets?|desktop)\b/i,v:m=>/first/i.test(m[0])?'Mobile-first':/tablet/i.test(m[0])?'Works on tablets':/desktop/i.test(m[0])?'Works on desktop':'Works on mobile and desktop'},
 // deadline
 {f:'deadline',re:new RegExp(`\\b(?:\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?(?:${MON}|may)|(?:${MON}|may)\\s+\\d{1,2}(?:st|nd|rd|th)?)\\b(?:,?\\s+\\d{4})?`,'i'),v:m=>m[0]},
 {f:'deadline',re:/\b\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}\b|\b\d{4}-\d{2}-\d{2}\b/,v:m=>m[0]},
 {f:'deadline',re:new RegExp(`\\b(?:end|start|beginning|middle|mid)[- ]?(?:of\\s+)?(?:${MON}|may)\\b(?:\\s+\\d{4})?`,'i'),v:m=>cap(m[0])},
 {f:'deadline',re:new RegExp(`\\b(?:by|in|before|during|until|till)\\s+(${MON})\\b(?!\\s+\\d)`,'i'),v:m=>({v:m[0],kind:'u',why:'Only a month is given, not a date.',ask:'Which exact date in '+cap(m[1])+'?'})},
 {f:'deadline',re:/\b(?:in|within|under|less than|inside)\s+(\d+|one|two|three|four|five|six|a|a couple of|a few)\s+(days?|weeks?|months?)\b/i,v:m=>/few|couple/i.test(m[1])?{v:m[0],kind:'u',why:`“${m[1]}” isn’t a number.`,ask:'What is the exact date it needs to be live?'}:{v:cap(m[0])+' (counted from when?)',kind:'c'}},
 {f:'deadline',re:/\b(?:by|before|on|until|till)\s+(?:this\s+|next\s+)?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b|\bend of (?:the |this |next )?(?:week|month|year|quarter)\b/i,v:m=>cap(m[0])+' (relative to when the message was sent)'},
 {f:'deadline',re:/\b(?:next|this|coming)\s+(?:week|month|year|quarter)\b/i,v:m=>({v:m[0],kind:'u',why:'A period, not a date.',ask:'Which exact date?'})},
 {f:'deadline',re:/\bbefore\s+(?:the\s+)?(diwali|durga puja|puja|christmas|eid|holi|new year|black friday|our launch|the launch|the event|the exhibition|the conference|the festival|the wedding|the season)\b/i,v:m=>({v:m[0],kind:'u',why:'Tied to an event, but no date is given.',ask:`What is the exact date of ${m[1]}, and must the site be live before it?`})},
 // budget
 {f:'budget',re:new RegExp(`${MONEY}(?:\\s?(?:-|–|to)\\s?(?:${MONEY}|${AMT}))?`,'i'),v:m=>'Budget: '+m[0]},
 {f:'budget',fb:true,re:/\bbudget\b[^.;\n\d]{0,25}(\d[\d,]*(?:\.\d+)?\s?(?:k|lakhs?)?)\b/i,v:m=>({v:'Budget: '+m[1],kind:'u',why:'An amount is given without a currency.',ask:'Which currency, and does the amount include taxes?'})},
 // done
 {f:'done',re:/\blive on (?:our|the|my)(?: existing| own| new)? domain\b|\bdeployed (?:to|on)\b[^.;\n]{0,30}/i,v:m=>cap(m[0])},
 {f:'done',re:/\b(?:source code|github repo(?:sitory)?|admin access|training|documentation|walkthrough|handover|hand-?off)\b/i,v:m=>'Handover: '+m[0].toLowerCase()},
 {f:'done',re:/\b(?:final\s+)?sign[- ]off\b|\bapproved by\b|\bfinal approval\b/i,v:()=>'Client sign-off required'},
 {f:'done',fb:true,re:/\b(?:go(?:es)? live|launch(?:ed|ing)?|publish(?:ed)?)\b/i,v:m=>({v:m[0]+' mentioned',kind:'u',why:'A launch is mentioned, but not what “finished” means.',ask:'What needs to be true for you to call it finished: live on your domain, approved by whom, files handed over?'})},
 // revisions & support
 {f:'revisions',re:/\b(\d+|one|two|three|four|five|unlimited)\s+(?:rounds?\s+of\s+)?(?:revisions?|changes|iterations|rounds)\b/i,v:m=>cap(m[0])},
 {f:'revisions',re:/\b\d+\s+(?:months?|weeks?|days?)\s+(?:of\s+)?(?:support|maintenance)\b|\b(?:support|maintenance)\s+for\s+\d+\s+(?:months?|weeks?|days?)\b/i,v:m=>cap(m[0])},
 {f:'revisions',fb:true,re:/\b(?:maintenance|support|retainer|updates after launch)\b/i,v:m=>({v:m[0]+' mentioned',kind:'u',why:'Support is mentioned without scope or duration.',ask:'What support do you need after launch, and for how long?'})},
 // roles
 {f:'roles',re:/\b(?:(?:our|my)\s+(?:founder|co-?founder|ceo|boss|manager|partner|director|owner|marketing team|team lead|head of \w+))(?:,?\s+[A-Z][a-z]+)?\b[^.;\n]{0,40}?\b(?:sign[- ]off|approv\w*|final say|feedback|review|decide)\w*/i,v:m=>cap(m[0])},
 {f:'roles',re:/\b[A-Z][a-z]+\s+(?:will|would|can|should)\s+(?:give|do|handle|provide)?\s*(?:the\s+)?(?:final\s+)?(?:sign[- ]off|approv\w*|feedback|review)\b/,v:m=>cap(m[0])},
 {f:'roles',gen:true,re:/\b(?:i|we)(?:'ll|\s+will)\s+([a-z]+(?:\s+[^.;,\n]{0,50})?)/i,v:m=>'Client: '+m[0]},
 {f:'roles',gen:true,re:/\byou(?:'ll|\s+will|\s+should|\s+need to)\s+([a-z]+(?:\s+[^.;,\n]{0,50})?)/i,v:m=>'Builder: '+m[0].replace(/^you/i,'you')},
 // vague wording
 {f:'design',re:/\bmodern\b/i,v:vg('design','look')},
 {f:'design',re:/\b(?:clean|sleek|minimal(?:ist(?:ic)?)?|elegant|stylish|premium|luxur(?:y|ious)|classy|fresh|cool|trendy|eye-?catching|attractive|beautiful|nice|good-looking|professional(?:-looking)?|unique|creative|high[- ]end|wow|world[- ]class|top[- ]notch|stunning|amazing)\b/i,v:vg('design','look')},
 {f:'features',re:/\b(?:simple|basic|standard|straightforward|small)\b/i,v:vg('features','simple')},
 {f:'features',re:/\b(?:etc\.?|and so on|and more|and stuff|all the usual|the usual|standard features|whatever (?:is needed|you think)|something like that|stuff like that|things like that)(?=\W|$)/i,v:vg('features','open')},
 {f:(m,t,i)=>scopeOf(t.slice(i+m[0].length-12)),re:/\b(?:a few|some|several|multiple|a couple of|a bunch of|various|many|more)\s+(?:pages?|sections?|screens?|features?|changes|revisions|edits)\b/i,v:vg(null,'qty')},
 {f:'deadline',re:/\b(?:asap|as soon as possible|quickly|quick|soon|urgent(?:ly)?|rush|right away|immediately|at the earliest|shortly|in no time|fast turnaround|tight deadline)\b/i,v:vg('deadline','time')},
 {f:(m,t,i)=>/^\s*(?:\w+\s)?(?:website|site|loading|load|page)/i.test(t.slice(i+m[0].length))?'platform':'deadline',re:/\bfast\b(?!\s+turnaround)/i,v:m=>null},
 {f:'budget',re:/\b(?:cheap|affordable|low[- ]cost|budget[- ]friendly|reasonable(?:\s+(?:price|budget|cost))?|not too expensive|tight budget|low budget|limited budget|inexpensive)\b/i,v:vg('budget','money')},
 {f:'features',re:/\b(?:user-?friendly|easy to use|easy to navigate|intuitive|seamless|engaging|interactive|smooth)\b/i,v:vg('features','ux')},
 {f:'features',re:/\b(?:seo[- ]friendly|seo[- ]optimi[sz]ed|good seo|rank (?:well|high|on google)|seo)\b/i,v:vg('features','seo')},
 {f:'platform',re:/\b(?:scalable|secure|robust|future[- ]proof)\b/i,v:vg('platform','scale')}
];
// "fast" gets its own vague handler so the field follows context
RULES.find(r=>String(r.re)===String(/\bfast\b(?!\s+turnaround)/i)).v=m=>({v:m[0],kind:'u',vague:true,why:'“fast” has no measurable target.',ask:'Fast how: the delivery date, or how quickly the pages load?'});

const HEDGE=/\b(?:maybe|perhaps|probably|possibly|might|may be|could be|not sure|unsure|i think|we think|i guess|ideally|if possible|nice[- ]to[- ]have|optional(?:ly)?|tbd|later|eventually|someday|roughly|approx(?:imately)?|or so|something like|kind of|sort of)\b|\b(?:around|about|roughly|approx(?:imately)?|~)\s*(?:₹|\$|€|£|rs\.?\s?)?\d[\d,]*(?:\.\d+)?\s?(?:k|lakhs?)?/i;
const NEG=/\b(?:no|not|without|don'?t|do not|doesn'?t|does not|never|skip|exclude|excluding|except|no need for)\b/i;

function segments(t){const out=[];let s=0;
 const push=(a,b)=>{const raw=t.slice(a,b),lead=raw.length-raw.trimStart().length,tx=raw.trim();if(tx)out.push({s:a+lead,e:a+lead+tx.length,t:tx})};
 for(let i=0;i<t.length;i++){const c=t[i],n=t[i+1];
  if(c==='\n'||c==='!'||c==='?'||c===';'||(c==='.'&&(n===undefined||/\s/.test(n))&&!/\b(?:rs|e\.g|i\.e|approx|vs|mr|ms|dr|no)$/i.test(t.slice(Math.max(0,i-6),i)))){push(s,i+1);s=i+1}}
 push(s,t.length);return out}
function subclause(seg,i){const t=seg.t;let a=0,b=t.length;const re=/,(?!\d{3})|\band\b|\bbut\b|\bor\b|\balso\b|\(|\)/gi;let m;
 while((m=re.exec(t))){if(m.index+m[0].length<=i)a=m.index+m[0].length;else if(m.index>i){b=m.index;break}}return [a,b]}

function analyse(text){
 const segs=segments(text);let hits=[];
 for(const g of segs){for(const r of RULES){if(r.ctx&&!r.ctx.test(g.t))continue;
   const re=new RegExp(r.re.source,r.re.flags.replace('g','')+'g');let m;
   while((m=re.exec(g.t))){if(!m[0]){re.lastIndex++;continue}
     let out=r.v(m,g.t);if(out==null)continue;if(!Array.isArray(out))out=[out];
     for(let o of out){if(typeof o==='string')o={v:o};
       const off=o.off??0,len=o.len??m[0].length,rel=m.index+off;
       const f=o.f||(typeof r.f==='function'?r.f(m,g.t,m.index):r.f);
       hits.push({f,a:g.s+rel,b:g.s+rel+len,rel,seg:g,v:o.v,kind:o.kind||'c',why:o.why||'',ask:o.ask||'',vague:!!o.vague,fb:!!r.fb,gen:!!r.gen,generic:!!r.generic,list:!!r.list,q:text.slice(g.s+rel,g.s+rel+len)})}}}}
 // negation -> out of scope ; hedging -> unclear
 for(const h of hits){if(h.kind!=='c')continue;const [a]=subclause(h.seg,h.rel);const before=h.seg.t.slice(a,h.rel);
  if(['type','features','pages'].includes(h.f)&&NEG.test(before)&&!/\bnot only\b/i.test(before)){h.f='out';h.v=h.v.replace(/^(?:Page|Platform): /,'');continue}
  const [sa,sb]=subclause(h.seg,h.rel),sub=h.seg.t.slice(sa,sb),hm=sub.match(HEDGE);
  if(hm){h.kind='u';h.why=`Hedged wording (“${hm[0].trim()}”), so not a firm requirement.`;h.hedge=hm[0].trim();h.sub=sub.trim().replace(/[.!?;,]+$/,'')}}
 // a date in a sentence about content is a content due date
 for(const h of hits)if(h.f==='deadline'&&h.kind==='c'&&hits.some(x=>x.f==='content'&&!x.fb&&x.seg===h.seg)){h.f='content';h.v='Content due: '+h.v}
 // drop field fallbacks when the field has something firmer, generic type when specific exists
 const firm=f=>hits.some(x=>x.f===f&&!x.fb&&!x.vague);
 hits=hits.filter(h=>!(h.fb&&firm(h.f)));
 if(hits.some(h=>h.f==='type'&&!h.generic&&h.kind==='c'))hits=hits.filter(h=>!(h.f==='type'&&h.generic));
 // generic "I will / you will" only when it isn't already covered
 hits=hits.filter(h=>!h.gen||!hits.some(x=>x!==h&&!x.gen&&x.seg===h.seg&&x.f!=='roles'&&!x.vague&&x.a<h.b&&x.b>h.a-40));
 // remove dupes and contained ranges in the same field
 hits.sort((x,y)=>x.a-y.a||(y.b-y.a)-(x.b-x.a));const keep=[];
 for(const h of hits){if(keep.some(k=>k.f===h.f&&(k.v.toLowerCase()===h.v.toLowerCase()||(!h.list&&k.a<=h.a&&k.b>=h.b&&!(k.vague||h.vague)))))continue;
  if(h.f==='pages'&&!h.list&&keep.some(k=>k.list&&k.f==='pages'&&Math.abs(k.a-h.a)<200&&k.v.toLowerCase()===h.v.toLowerCase()))continue;keep.push(h)}
 keep.forEach((h,i)=>h.id='h'+i);
 const fields={};
 for(const f of FIELDS){const items=keep.filter(h=>h.f===f.id);
  fields[f.id]={items,status:!items.length?'m':items.some(i=>i.kind==='u')?'u':'c'}}
 return {text,hits:keep,fields,out:keep.filter(h=>h.f==='out'),vague:keep.filter(h=>h.vague)}}

function questions(A){const qs=[];
 for(const f of FIELDS){const s=A.fields[f.id];if(s.status==='c')continue;let t;
  const u=s.items.filter(i=>i.kind==='u');
  if(!u.length)t=f.q;
  else{const vag=u.filter(i=>i.vague),first=u[0];
   if(vag.length){const seen=new Set(),terms=vag.map(i=>i.q).filter(x=>!seen.has(x.toLowerCase())&&seen.add(x.toLowerCase()));t=`You wrote ${terms.map(x=>'“'+x+'”').join(' and ')}. ${vag[0].ask}`}
   else if(first.hedge){const approx=/around|about|roughly|approx|~|or so/i.test(first.hedge);t=`You said “${short(first.sub,70)}”. `+(f.id==='budget'?'What is the firm budget range?':f.id==='deadline'?'What is the exact date?':f.id==='pages'&&approx?'How many pages exactly, and which ones?':['features','pages','type'].includes(f.id)?'Is this needed for launch, or can it come later?':f.id==='content'?'Who provides it, and by which date?':'Can you confirm this?')}
   else t=first.ask||f.q;}
  qs.push({id:'q'+f.id,f:f.id,t,pri:f.w>=4?'High':f.w===3?'Medium':'Low',score:f.w*10+(s.status==='m'?3:2)})}
 return qs.sort((a,b)=>b.score-a.score)}
function short(s,n){return s.length>n?s.slice(0,n-1).trim()+'…':s}

function briefOf(A){const b={};
 for(const f of FIELDS){const s=A.fields[f.id],c=s.items.filter(i=>i.kind==='c').map(i=>i.v),u=s.items.filter(i=>i.kind==='u');
  let t=c.join('; ');
  if(s.status!=='c'){const tbc='To be confirmed'+(u.length?` (request says “${[...new Set(u.map(i=>i.q))].join('”, “')}”)`:'');t=t?t+'. '+tbc:tbc}
  b[f.id]=t}
 b.out=A.out.map(h=>h.v).join('; ');return b}

function checklistOf(A){const L=[],F=A.fields,c=id=>F[id].items.filter(i=>i.kind==='c');
 c('type').forEach(i=>L.push('Build: '+i.v));
 c('pages').forEach(i=>L.push(/pages?$/.test(i.v)?'Total: '+i.v:'Page: '+i.v));
 c('features').forEach(i=>L.push('Feature: '+i.v));
 ['design','content','platform','devices'].forEach(id=>c(id).forEach(i=>L.push(i.v)));
 c('deadline').forEach(i=>L.push('Live by: '+i.v));
 ['done','revisions'].forEach(id=>c(id).forEach(i=>L.push(i.v)));
 const t=[],open=id=>F[id].status!=='c'&&!c(id).length;
 if(open('pages'))t.push('Page list: To be confirmed');
 if(open('features'))t.push('Feature list: To be confirmed');
 if(open('content'))t.push('Who provides content: To be confirmed');
 if(open('deadline'))t.push('Launch date: To be confirmed');
 if(open('done'))t.push('Definition of done: To be confirmed');
 return [...L.map(x=>({t:x,ok:false})),...t.map(x=>({t:x,ok:false,tbc:true}))]}

/* ---------- client replies, changes of mind and scope ---------- */
// words that point a clause at a field when no rule fires
const CUE={
 content:/\b(?:text|copy|content|photos?|images?|pictures?|write|writes|writing|wording|videos?|descriptions?)\b/i,
 budget:/(?:₹|\$|€|£|\b(?:budget|price|cost|pay|rupees|lakhs?|fee|quote|estimate)\b)/i,
 deadline:/\b(?:deadline|launch|go live|live by|date|diwali|asap|ready by|need it|weeks?|months?)\b/i,
 pages:/\b(?:pages?|sections?|screens?|home ?page)\b/i,
 features:/\b(?:form|booking|payments?|checkout|login|blog|newsletter|gallery|search|chat|whatsapp|map|feature|ordering|cms)\b/i,
 design:/\b(?:logo|colou?rs?|fonts?|brand(?:ing)?|look|style|design|theme)\b/i,
 platform:/\b(?:wordpress|shopify|webflow|wix|domain|hosting|server|platform)\b/i,
 devices:/\b(?:mobile|phones?|tablets?|desktop|responsive|devices?)\b/i,
 revisions:/\b(?:revisions?|rounds?|changes|edits|support|maintenance)\b/i,
 roles:/\b(?:approves?|approval|sign[- ]off|decides?|feedback|in charge|point of contact)\b/i,
 done:/\b(?:finished|complete|handover|hand over|deliver(?:ed|ables?)?)\b/i,
 goal:/\b(?:audience|customers?|visitors?|target|aim|goal|so that)\b/i,
 type:/\b(?:website|site|app|online store|landing page|portal)\b/i
};
const norm=v=>String(v||'').toLowerCase().replace(/^(?:page|feature|platform|budget|build|reference|reference site|domain|use existing|content due):\s*/,'').replace(/^use existing\s+/,'').replace(/[“”"'.]/g,'').trim();
function clauses(t){const out=[];
 for(const g of segments(t)){const re=/,(?!\d{3})\s*(?:and\s+|but\s+)?|;\s*|\s+(?:and|but|also|plus|though)\s+(?=(?:we|i|my|our|the|it|you|they|he|she|can|please|budget|no|also|there|let|that|for)\b)/gi;let a=0,m;
  const push=(x,y)=>{const raw=g.t.slice(x,y),lead=raw.length-raw.trimStart().length,tx=raw.trim().replace(/[.!?;,]+$/,'');if(tx.length>1)out.push({s:g.s+x+lead,e:g.s+x+lead+tx.length,t:tx})};
  while((m=re.exec(g.t))){push(a,m.index);a=m.index+m[0].length}push(a,g.t.length)}
 return out}
function amounts(t){const out=new Set(),re=new RegExp(MONEY,'gi');let m;
 while((m=re.exec(String(t||'')))){const n=m[0].match(/(\d[\d,]*(?:\.\d+)?)\s?(k|lakhs?|lacs?|l|cr|crore)?/i);if(!n)continue;
  const x=parseFloat(n[1].replace(/,/g,''))*({k:1e3,l:1e5,lakh:1e5,lakhs:1e5,lac:1e5,lacs:1e5,cr:1e7,crore:1e7}[(n[2]||'').toLowerCase()]||1);out.add(Math.round(x))}
 return out}
function dates(t){const out=new Set(),re=new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${MON}|may)|\\b(${MON}|may)\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b`,'gi');let m;
 while((m=re.exec(String(t||''))))out.add((+(m[1]||m[4]))+' '+(m[2]||m[3]).slice(0,3).toLowerCase());return out}
const counts=t=>new Set([...String(t||'').matchAll(/\b(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten)\b(?=[- ](?:pages?|screens?|rounds?|revisions?))/gi)].map(m=>NUM[m[1].toLowerCase()]||+m[1]));
const differ=(a,b)=>a.size&&b.size&&![...b].some(x=>a.has(x));
/* What the client has said so far for one field: values, quotes, numbers. */
function knownOf(A,f){const s=A.fields[f],items=s.items;
 const text=items.map(i=>i.answered?i.v:(i.q||i.v)).join(' · ');
 return {status:s.status,answered:s.answered||'',vals:new Set(items.filter(i=>!i.vague).map(i=>norm(i.v))),text,label:s.answered||items.filter(i=>!i.answered).map(i=>i.vague?'“'+i.q+'”':i.v).join(', ')}}
/* Map a client's free-form reply onto the 13 points.
   Returns proposals (one per point, with the client's words) and the clauses it could not place. */
function matchReply(reply,A){const R=analyse(reply),cl=clauses(reply),by=new Map(),used=new Set();
 const at=i=>cl.findIndex(c=>i>=c.s&&i<c.e+1);
 for(const h of R.hits){let f=h.f==='out'?'features':h.f;
  let a=at(h.a),b=at(Math.max(h.a,h.b-1));if(a<0)continue;if(b<a)b=a;
  const p=by.get(f)||{f,cl:new Set(),hits:[]};for(let k=a;k<=b;k++){p.cl.add(k);used.add(k)}p.hits.push({...h,removed:h.f==='out'});by.set(f,p)}
 cl.forEach((c,k)=>{if(used.has(k))return;let best=null,score=0;
  for(const [f,re] of Object.entries(CUE)){const n=(c.t.match(new RegExp(re.source,'gi'))||[]).length;if(n>score){score=n;best=f}}
  if(!best)return;const p=by.get(best)||{f:best,cl:new Set(),hits:[]};p.cl.add(k);used.add(k);by.set(best,p)});
 const props=FIELDS.filter(f=>by.has(f.id)).map(F=>{const p=by.get(F.id),idx=[...p.cl].sort((x,y)=>x-y),text=idx.map(k=>cl[k].t).join('. ').replace(/^\w/,c=>c.toUpperCase());
  const firm=p.hits.filter(h=>h.kind==='c'),vague=p.hits.filter(h=>h.kind==='u'&&!firm.length);
  const K=knownOf(A,F.id),vals=new Set(firm.map(h=>norm(h.removed?'no '+h.v:h.v)));
  let status=K.status==='m'?'new':K.status==='u'?'answers':'same',conflict='';
  const num=[[amounts,'amount'],[dates,'date'],[counts,'number']];
  for(const [fn,what] of num){if(differ(fn(K.text+' '+K.answered),fn(text))){status='change';conflict=`The ${what} differs from what the client said before.`;break}}
  if(status==='same'&&vals.size&&![...vals].every(v=>K.vals.has(v)))status='change';
  if(status==='same'&&!vals.size&&K.answered&&norm(K.answered)!==norm(text))status='change';
  if(p.hits.some(h=>h.removed)&&K.status!=='m'){status='change';conflict=conflict||'The client now rules this out.'}
  // for lists (features, pages) keep the confirmed items the reply does not touch
  let full=text;if(['features','pages'].includes(F.id)){const gone=new Set(p.hits.filter(h=>h.removed).map(h=>norm(h.v))),low=text.toLowerCase();
   if(K.answered&&!gone.size){if(!low.includes(K.answered.toLowerCase()))full=K.answered.replace(/[.\s]+$/,'')+'. '+text}else{const kept=A.fields[F.id].items.filter(i=>i.kind==='c'&&!i.answered&&!gone.has(norm(i.v))&&!low.includes(norm(i.v))).map(i=>i.v);if(kept.length)full=kept.join(', ')+'. '+text}}
  return {f:F.id,label:F.label,text:full,quotes:idx.map(k=>cl[k].t),kind:vague.length?'u':'c',why:vague[0]?.why||'',status,conflict,was:K.label,wasStatus:K.status}});
 const CHAT=/^(?:hi|hello|hey|dear\b.*|thanks?(?: a lot| so much)?|thank you(?: so much)?|cheers|regards|best(?: regards)?|kind regards|warm regards|hope (?:you(?:'re| are)|all is) (?:well|good)|ok(?:ay)?|sure|great|sounds good|awesome|perfect|yes|no worries)\W*$/i;
 return {props,loose:cl.filter((c,k)=>!used.has(k)&&!CHAT.test(c.t)).map(c=>c.t)}}

/* The agreed scope: everything confirmed in the request plus the client's answers. */
function agreedOf(A){const yes={},open={},no=new Set(A.out.map(h=>norm(h.v))),add=(o,f,v)=>{(o[f]=o[f]||new Set).add(norm(v))};
 for(const f of FIELDS){const s=A.fields[f.id];
  for(const i of s.items){if(i.answered){const X=analyse(i.v);for(const h of X.hits){if(h.f==='out')no.add(norm(h.v));else if(h.kind==='c')add(yes,h.f,h.v)}add(yes,f.id,i.v)}
   else if(i.kind==='c')add(yes,f.id,i.v);else if(!i.vague)add(open,f.id,i.v)}}
 return {yes,open,no}}
const SYN={'online store':/\b(?:shop|store|e-?commerce|sell(?:ing)?|checkout|cart)\b/i,'blog':/\b(?:blog|articles|posts)\b/i,'online payments':/\b(?:payments?|checkout|pay)\b/i};
const SCOPE=['type','pages','features','content','design','platform','devices','done'];
const ASKS=/\b(?:add|adding|also|another|one more|extra|additional|include|can (?:we|you)|could (?:we|you)|would like|we(?:'d| would) like|want|need|please make|instead)\b/i;
/* Check a new client message against the agreed scope. */
function scopeCheck(A,msg){const G=agreedOf(A),M=analyse(msg),cl=clauses(msg),out=[],covered=new Set();
 const clauseOf=h=>cl.find(c=>h.a>=c.s&&h.a<=c.e)||{t:h.q};
 const agreedText=f=>{const s=A.fields[f];return s.answered||s.items.filter(i=>i.kind==='c').map(i=>i.v).join('; ')};
 for(const h of M.hits){const c=clauseOf(h);if(h.vague)continue;covered.add(c.t);
  if(h.f==='out'){out.push({kind:'drop',f:'features',label:'Removed',v:h.v,quote:c.t});continue}
  if(h.f==='type'&&h.generic)continue;const v=norm(h.v),F=FL_[h.f];
  if(SCOPE.includes(h.f)){
   if(G.yes[h.f]?.has(v)){out.push({kind:'in',f:h.f,label:F.label,v:h.v,quote:c.t});continue}
   const kind=G.no.has(v)?'excluded':'new';out.push({kind,f:h.f,label:F.label,v:h.v,quote:c.t,agreed:agreedText(h.f)||'Not in the agreed scope'});continue}
  const was=agreedText(h.f);const num=h.f==='budget'?differ(amounts(was),amounts(h.q)):h.f==='deadline'?differ(dates(was),dates(h.q))||(!dates(h.q).size&&!!was&&norm(was)!==v):h.f==='revisions'?differ(counts(was),counts(h.q)):false;
  if(num||(!was&&['deadline','budget','revisions'].includes(h.f)))out.push({kind:'change',f:h.f,label:F.label,v:h.v,quote:c.t,agreed:was||'Not agreed yet'});
  else out.push({kind:'in',f:h.f,label:F.label,v:h.v,quote:c.t})}
 for(const c of cl){if(covered.has(c.t)||!ASKS.test(c.t))continue;
  const ex=[...G.no].find(v=>(SYN[v]||new RegExp('\\b'+v.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\b','i')).test(c.t));
  if(ex){out.push({kind:'excluded',f:'features',label:'Ruled out earlier',v:cap(ex),quote:c.t,agreed:'Left out of the agreed scope'});continue}
  out.push({kind:'unknown',f:null,label:'Possible new request',v:c.t,quote:c.t,agreed:'Not covered by the agreed scope'})}
 const seen=new Set();return out.filter(x=>{const k=x.kind+'|'+norm(x.v);return !seen.has(k)&&seen.add(k)})}
/* A polite change-request message for the items outside scope. */
function changeRequest(items,{title='the project',date='',name=''}={}){const xs=items.filter(x=>['new','excluded','change','unknown'].includes(x.kind));
 if(!xs.length)return '';
 const line=x=>x.kind==='change'?`- ${x.label}: ${x.v} (agreed: ${x.agreed})`:x.kind==='excluded'?`- ${x.v}: we agreed to leave this out (you wrote “${x.quote}”)`:x.kind==='unknown'?`- “${x.quote}”`:`- ${x.v} (you wrote “${x.quote}”)`;
 return `Hi${name?' '+name:''}, thanks for the message.\n\nTo keep us on the same page: ${date?`on ${date} `:''}we agreed the scope for ${title}. A few things in your message go beyond it:\n\n${xs.map(line).join('\n')}\n\nThese are new work, so I'll send a separate estimate for the extra time and cost before starting on them. Everything already agreed stays on track.\n\nShall I go ahead with the estimate?`}
const FL_=Object.fromEntries(FIELDS.map(f=>[f.id,f]));

if(typeof module!=='undefined')module.exports={analyse,questions,briefOf,checklistOf,FIELDS,matchReply,agreedOf,scopeCheck,changeRequest,clauses,segments};
