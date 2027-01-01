// Pure functions: wikitext in, one quiz-ready film record out.
const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
// same person, different transliteration: Raghavayya / Raghavaiah, Ajith / Ajith Kumar
function same(a,b){a=norm(a);b=norm(b);if(a===b||(Math.min(a.length,b.length)>3&&(a.includes(b)||b.includes(a))))return true;
  let d=[...Array(b.length+1).keys()];for(let i=1;i<=a.length;i++){let p=d[0];d[0]=i;for(let j=1;j<=b.length;j++){const t=d[j];d[j]=Math.min(d[j]+1,d[j-1]+1,p+(a[i-1]!==b[j-1]));p=t}}
  return d[b.length]<=Math.max(a.length,b.length)*.25}
export function strip(s){
  s=s.replace(/<!--[\s\S]*?-->/g,'').replace(/<ref[^>]*\/>/gi,'').replace(/<ref[\s\S]*?<\/ref>/gi,'');
  for(let p;p!==s;){p=s;s=s.replace(/\{\{(?:lang|transl|nowrap|abbr)\|(?:[^{}|]*\|)?([^{}|]*)\}\}/gi,'$1').replace(/\{\{[^{}]*\}\}/g,'')}
  return s.replace(/\[\[(?:File|Image):[^\]]*\]\]/gi,'').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g,'$1').replace(/<[^>]+>/g,' ').replace(/'{2,}/g,'').replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim();
}
function field(wt,name){
  const m=new RegExp('\\n\\s*\\|\\s*'+name+'\\s*=').exec(wt);if(!m)return'';
  let i=m.index+m[0].length,c=0,b=0,o='';
  for(;i<wt.length;i++){const two=wt.substr(i,2);
    if(two==='{{'){c++;o+=two;i++;continue} if(two==='}}'){if(!c)break;c--;o+=two;i++;continue}
    if(two==='[['){b++;o+=two;i++;continue} if(two===']]'){b--;o+=two;i++;continue}
    if(wt[i]==='\n'&&!c&&/^\n\s*\|/.test(wt.slice(i,i+12)))break; o+=wt[i]}
  return o;
}
function names(raw){
  raw=raw.replace(/<!--[\s\S]*?-->/g,'').replace(/<ref[^>]*\/>/gi,'').replace(/<ref[\s\S]*?<\/ref>/gi,'').replace(/<br\s*\/?>/gi,'\n').replace(/<[^>]+>/g,'').replace(/\{\{(?:efn|refn|small|sfn|cite)[^{}]*\}\}/gi,'');
  raw=raw.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g,'$1').replace(/\{\{\s*(?:ubl|unbulleted list|plainlist|plain list|flatlist|hlist|nowrap|ubli)\s*\|?/gi,'\n').replace(/\}\}/g,'\n');
  return [...new Set(raw.split(/[\n|*•]|,(?!\s*(?:Jr|Sr))/).map(s=>s.replace(/'{2,}/g,'').replace(/\([^)]*\)/g,'').replace(/&nbsp;/g,' ').replace(/^.*:\s*/,'').trim()).filter(s=>/^[\p{Lu}0-9]/u.test(s)&&s.length<40&&!/=|songs?$|score$|^\d+$/i.test(s)))];
}
const BAD=/\b(rap(?:e[ds]?|ists?|ing)|molest\w*|suicid\w*|sexual\w*|incest|prostitut\w*|pa?edophil\w*|caste|dalits?|terrorists?|abus\w+|brothels?|naked|nude)\b/i;
const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
function clues(plot,title,people){
  const words=[title,...title.split(/[\s:–-]+/).filter(w=>w.length>3),...people,...people.flatMap(p=>p.split(' ').filter(w=>w.length>4))];
  // trailing letters catch spelling variants such as plurals
  const re=new RegExp('(?<![\\p{L}])(?:'+words.sort((a,b)=>b.length-a.length).map(esc).join('|')+')(?:s|\'s|’s)?(?![\\p{L}])','giu');
  const ss=plot.replace(/\b(Dr|Mr|Mrs|Ms|St|Lt|Col|Capt|Inspt|No|vs|[A-Z])\.\s/g,'$1\u0001').split(/(?<=[.!?])\s+(?=[“"'A-Z])/).map(s=>s.replace(/\u0001/g,'. '));
  // only the first 60% of the plot, so the ending stays unspoiled
  const pool=ss.slice(0,Math.max(4,Math.ceil(ss.length*.6))).map((s,i)=>{
    const clean=s.replace(/\([^)]*\)/g,'').replace(/\s+([,.])/g,'$1').replace(/\s+/g,' ').trim();
    const t=clean.replace(re,'_____'),hid=(t.match(/_____/g)||[]).length;
    const proper=(t.slice(1).match(/(?<=[a-z,] )\p{Lu}\p{L}+/gu)||[]).length;
    return{i,t,hid,proper,bad:BAD.test(t),pron:/^(However|But|Then|Later|Meanwhile|So|Finally|Soon|Eventually|After|There|Also|One day|At|As|And|Now|While|Here|These|Those)\b/.test(t)||/\b(he|she|they|him|his|her|their|this|it)\b/i.test(t.split(' ').slice(0,5).join(' '))};
  }).filter(c=>c.t.length>=45&&c.t.length<=210&&!c.bad&&c.hid<=1&&!/[{}|=\[\]]/.test(c.t));
  const score=c=>(c.pron?-3:0)-c.hid-c.proper*.4-c.i*.3;
  const best=pool.sort((a,b)=>score(b)-score(a)).slice(0,3);
  return best.sort((a,b)=>a.proper-b.proper||a.i-b.i); // vaguest first
}
export function parseFilm(r){
  const wt=r.wt;
  if(!/\{\{\s*Infobox film/i.test(wt))return{drop:'noinfobox'};
  const title=r.page.replace(/\s*\((?:\d{4} )?(?:\w+ )?(?:film|movie|soundtrack)\)$/i,'');
  const dirs=names(field(wt,'director')),stars=names(field(wt,'starring')).slice(0,5),music=names(field(wt,'music')).slice(0,2);
  const rel=field(wt,'released'),year=+(/\b(19[3-9]\d|20[0-3]\d)\b/.exec(rel)||[])[1]||0;
  const lang=strip(field(wt,'language')+' '+(/\{\{/.test(field(wt,'language'))?field(wt,'language').replace(/[{}|*]/g,' '):''));
  if(lang&&!/Tamil/i.test(lang))return{drop:'nottamil'};
  if(!dirs.length||!stars.length||!year)return{drop:'missingcredits'};
  const sec=/\n==\s*(?:Plot|Synopsis|Plot summary|Story)\s*==\s*\n([\s\S]*?)(?=\n==[^=]|$)/i.exec(wt);
  if(!sec)return{drop:'noplot'};
  const cs=clues(strip(sec[1].replace(/\n===.*===\s*\n/g,'\n')),title,[...stars,...dirs]);
  if(cs.length<2)return{drop:'noclues'};
  const flags=[];
  if(r.dirs.length&&!dirs.some(d=>r.dirs.some(x=>same(x,d))))flags.push(`Director differs on Wikidata: ${r.dirs.join(', ')}`);
  if(r.year&&Math.abs(r.year-year)>1)flags.push(`Year differs on Wikidata: ${r.year}`);
  if(r.cast.length&&!stars.some(s=>r.cast.some(x=>same(x,s))))flags.push('No listed star matches Wikidata');
  if(r.langs>1||/Telugu|Hindi|Malayalam|Kannada/i.test(lang))flags.push('Made in more than one language');
  if(cs.filter(c=>!c.pron).length<2)flags.push('A clue starts mid-story');
  return{id:r.id,t:title,y:year,d:dirs.slice(0,2),s:stars,m:music,clues:cs.map(c=>c.t),flags,fame:Math.round(100*Math.log10(1+r.links)),page:r.page,rev:r.rev};
}
