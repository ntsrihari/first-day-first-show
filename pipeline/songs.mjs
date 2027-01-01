// Builds ../songs.json for Share Auto DJ: one record per album, from the track lists on Wikipedia.
// node pipeline/songs.mjs            looks up films in films.json that have no album yet (slow on purpose, Wikipedia limits speed)
// node pipeline/songs.mjs --saved pages.json soundtracks.json     uses pages already downloaded
// Existing albums are never changed, because approvals are stored by id.
import {existsSync,readFileSync,writeFileSync} from 'node:fs';
import {strip} from './parse.mjs';
const at=p=>new URL('../'+p,import.meta.url),J=(p,d)=>existsSync(at(p))?JSON.parse(readFileSync(at(p),'utf8')):d;
/** The composers who ride in the auto. Other spellings on the left. */
const WHO={'ilaiyaraaja':'Ilaiyaraaja','ilayaraja':'Ilaiyaraaja','ilaiyaraja':'Ilaiyaraaja','ilayaraaja':'Ilaiyaraaja','ilaiyaraja ':'Ilaiyaraaja','ar rahman':'A. R. Rahman','yuvan':'Yuvan Shankar Raja','g v prakash':'G. V. Prakash Kumar','g v prakash kumar ':'G. V. Prakash Kumar','sai abhyankar':'Sai Abhyankkar','sai abhyankkar ':'Sai Abhyankkar','imman':'D. Imman','a r rahman':'A. R. Rahman','yuvan shankar raja':'Yuvan Shankar Raja','harris jayaraj':'Harris Jayaraj','anirudh ravichander':'Anirudh Ravichander','sai abhyankkar':'Sai Abhyankkar','santhosh narayanan':'Santhosh Narayanan','g v prakash kumar':'G. V. Prakash Kumar','deva':'Deva','d imman':'D. Imman','vidyasagar':'Vidyasagar','hiphop tamizha':'Hiphop Tamizha','vijay antony':'Vijay Antony','m s viswanathan':'M. S. Viswanathan'};
const key=s=>s.toLowerCase().replace(/\([^)]*\)/g,'').replace(/[^a-z]+/g,' ').trim();
const fld=(t,k)=>(new RegExp('\\n\\s*\\|\\s*'+k+'\\s*=[ \\t]*((?:(?!\\n\\s*[|}])[\\s\\S])*)','i').exec(t)||[])[1]||'';
const people=s=>strip(s.replace(/<br\s*\/?>/gi,',').replace(/\{\{\s*(?:ubl|unbulleted list|plainlist|hlist|flatlist)\s*\|?/gi,'').replace(/\}\}/g,'').replace(/\]\]\s*(?:\n\s*\*|\|)/g,']],').replace(/\n\s*\*/g,',')).split(/,|&| and |\||\*|•|;/).map(x=>x.replace(/\([^)]*\)|["“”]/g,'').trim()).filter(x=>/^\p{Lu}/u.test(x)&&x.length<32);
const SKIP=/theme|instrumental|bgm|remix|reprise|unplugged|karaoke|score|interlude|version|mashup|medley|dialogue|title (?:track|song|card)|\bbit\b|background|teaser|trailer|motion poster|extended|glimpse|\bintro\b|fk?in\b|fuck|\bpart\b|opening|prelude|overture|humming/i;
export function tracks(t){
  const out=[];let cur=t.replace(/<!--[\s\S]*?-->/g,'');
  // a dubbed album repeats the songs in another language: keep to lists that are not marked as one
  const lists=[];for(const m of cur.matchAll(/\{\{\s*track\s*list(?:ing)?/gi)){let i=m.index+2,d=1;while(i<cur.length&&d){if(cur.startsWith('{{',i)){d++;i+=2}else if(cur.startsWith('}}',i)){d--;i+=2}else i++}const before=cur.slice(Math.max(0,m.index-160),m.index),body=cur.slice(m.index,i);if(!/telugu|hindi|malayalam|kannada|dubbed|score|other (?:songs|versions)/i.test(strip(fld(body,'headline'))+(before.match(/\n[=;'].*\n?[^\n]*$/)?.[0]??'')))lists.push(body)}
  for(const b of lists)for(const m of b.matchAll(/\n?\|\s*title(\d+)\s*=\s*([^\n]*?)(?=\n|\|\s*\w+\d*\s*=|$)/g)){const n=m[1],note=strip(fld(b,'note'+n)),by2=strip(fld(b,'music'+n));if(by2&&!WHO[key(by2)])continue;if(/compos|music by|tuned/i.test(note))continue;out.push({t:strip(m[2]),by:people(fld(b,'extra'+n)),note})}
  if(!out.length)for(const tb of cur.matchAll(/\n\{\|[\s\S]*?\n\|\}/g)){if(!/!\s*.*(?:song|title|track)/i.test(tb[0])||!/singer|vocal|artist/i.test(tb[0]))continue;
    for(const row of tb[0].split(/\n\|-/).slice(1)){const c=row.replace(/\n\|(?!\})/g,'||').replace(/\n!/g,'||').split('||').map(x=>x.replace(/^[^|[\]{}]*(?:style|align|rowspan|colspan|scope)[^|]*\|/i,'').trim()).filter(Boolean);const k=c.findIndex(x=>/^["“'].+["”']/.test(strip(x)));if(k>=0)out.push({t:strip(c[k]),by:people(c[k+1]||''),note:''})}}
  // once singers are listed, a track without one is a background cue
  const sung=out.filter(s=>s.by.length).length>=2,seen=new Set(),ok=[];
  for(const s of out){if(sung&&!s.by.length)continue;const name=s.t.replace(/\s+[–—-]\s+.*$/,'').replace(/\([^)]*\)/g,'').replace(/["“”]/g,'').replace(/^'+|'+$/g,'').replace(/\s+/g,' ').trim(),k=key(name);
    if(!k||seen.has(k)||name.length<4||name.length>30||SKIP.test(s.t+' '+s.note)||!/[a-z]/i.test(name)||/[={}[\]|<>]|https?/.test(name))continue;seen.add(k);ok.push({t:name,by:s.by.slice(0,4).map(x=>WHO[key(x)]??(key(x)==='anirudh'?'Anirudh Ravichander':x))})}
  return ok;
}
/** Singles that belong to no film. Source: the lead of the composer's Wikipedia page. */
const SINGLES=[{id:'S-sai-singles',f:'his own single',y:2024,m:'Sai Abhyankkar',d:[],s:[],tr:['Katchi Sera','Aasa Kooda','Sithira Puthiri','Vizhi Veekura','Pavazha Malli','Radhimaa'].map(t=>({t,by:[]})),h:1,page:'Sai Abhyankkar',flags:[]}];
const clean=p=>p.replace(/^:/,'').replace(/\s*\((?:\d{4} )?(?:\w+ )?(?:film|movie|soundtrack|album)\)$/i,'').trim();
const year=s=>+(/\b(19[3-9]\d|20[0-3]\d)\b/.exec(s)||[])[1]||0;
const slug=s=>s.normalize('NFD').replace(/[^A-Za-z0-9]+/g,'-').replace(/^-|-$/g,'').toLowerCase().slice(0,40);
/** page = film page text, snd = its soundtrack page when that has the list */
export function album(title,page,snd,rev,src){
  // h: how well known the album is, judged by how much Wikipedia has to say. 1 hit, 2 deep cut, 3 ultra niche
  const t=page||snd,flags=[],pop=(page||'').length+(snd||'').length;if(!t)return null;
  const lang=strip(fld(page||'','language').replace(/[{}|*]/g,' '));if(page&&lang&&!/Tamil/i.test(lang))return null;
  const music=people(fld(page||'','music')),artist=people(fld(snd||'','artist')),mine=[...new Set((artist.length&&!page?artist:music.length?music:artist).map(x=>WHO[key(x)]??'?'+x))];
  if(mine.length!==1||mine[0][0]==='?')return null; // shared albums have no single right passenger
  let tr=tracks(snd||'');if(tr.length<2)tr=tracks(page||'');if(tr.length<2)return null;
  const f=clean(title),y=year(fld(page||'','released'))||year(fld(snd||'','released'));if(!y)return null;
  tr=tr.filter(x=>key(x.t)!==key(f)).slice(0,9);if(tr.length<2)return null;
  if(/Telugu|Hindi|Malayalam|Kannada/i.test(lang))flags.push('Film made in more than one language: check these are the Tamil song names');
  if(!page&&!/Tamil/i.test(snd.slice(0,2500)))flags.push('Could not confirm that this is a Tamil album');
  return{id:`S-${slug(f)}-${y}`,f,y,m:mine[0],d:people(fld(page||'','director')).slice(0,2),s:people(fld(page||'','starring')).slice(0,4),tr,h:pop>40000?1:pop>16000?2:3,page:src,rev,flags};
}
/** Same song name under two composers would give two right passengers, so it goes. */
export function dedupe(a){const c=new Map();for(const x of a)for(const s of x.tr)c.set(key(s.t),(c.get(key(s.t))??new Set()).add(x.m));return a.map(x=>({...x,tr:x.tr.filter(s=>c.get(key(s.t)).size===1)})).filter(x=>x.tr.length>1)}
const sndName=(n,t)=>{const m=[...t.matchAll(/\{\{\s*(?:Main|Main article|See also|further)\s*\|\s*([^}|]*(?:soundtrack|album)[^}|]*)/gi)].map(x=>x[1].replace(/^:/,'').trim());return m[0]??(/\|\s*title\d+\s*=/.test(t)?null:(/\[\[([^\]|#]*\(soundtrack\))/.exec(t)||[])[1]?.replace(/^:/,'')??null)};
async function wiki(titles){for(let n=0;n<12;n++){const r=await fetch('https://en.wikipedia.org/w/api.php',{method:'POST',headers:{'user-agent':'KollywoodGamePipeline/1.0','content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({action:'query',format:'json',formatversion:2,redirects:1,prop:'revisions',rvprop:'content|ids',rvslots:'main',titles:titles.join('|')})});
  if(r.ok){const q=(await r.json()).query,o={};for(const p of q.pages)if(p.revisions)o[p.title]={rev:p.revisions[0].revid,t:p.revisions[0].slots.main.content};for(const x of [...(q.normalized||[]),...(q.redirects||[])])if(o[x.to])o[x.from]=o[x.to];await new Promise(z=>setTimeout(z,12000));return o}
  await new Promise(z=>setTimeout(z,Math.max((+r.headers.get('retry-after')||0)*1000,30000+n*15000)))}throw new Error('Wikipedia is not answering')}
if(process.argv[1]===new URL(import.meta.url).pathname){
  const old=J('songs.json',[]),have=new Set(old.map(x=>x.id)),tried=new Set(J('songs-tried.json',[])),fresh=[];let P={},S={};
  const i=process.argv.indexOf('--saved');
  if(i>0){const r=p=>JSON.parse(readFileSync(p,'utf8'));for(const[k,v]of Object.entries(r(process.argv[i+1])))P[k]=typeof v==='string'?{t:v}:v;S=r(process.argv[i+2])}
  else{const want=J('films.json',[]).map(f=>f.page).filter(p=>!tried.has(p));for(let k=0;k<want.length;k+=20)Object.assign(P,await wiki(want.slice(k,k+20)));
    const s=Object.entries(P).map(([n,v])=>sndName(n,v.t)).filter(Boolean);for(let k=0;k<s.length;k+=20)Object.assign(S,await wiki(s.slice(k,k+20)));want.forEach(p=>tried.add(p));writeFileSync(at('songs-tried.json'),JSON.stringify([...tried]))}
  const used=new Set();
  for(const[n,v]of Object.entries(P)){const sn=sndName(n,v.t),q=sn&&S[sn];if(q)used.add(sn);const r=album(n,v.t,q?.t,q?.rev??v.rev,q?sn:n);if(r)fresh.push(r)}
  for(const[n,v]of Object.entries(S))if(!used.has(n)&&/\((?:\d{4} )?soundtrack\)|album/.test(n)){const r=album(n,'',v.t,v.rev,n);if(r)fresh.push(r)}
  const add=[];for(const r of fresh)if(!have.has(r.id)&&!old.some(o=>key(o.f)===key(r.f)&&Math.abs(o.y-r.y)<2)&&!add.some(o=>key(o.f)===key(r.f)&&Math.abs(o.y-r.y)<2))add.push(r);
  for(const r of SINGLES)if(!have.has(r.id))add.push(r);
  const all=dedupe([...old,...add]);writeFileSync(at('songs.json'),'[\n'+all.map(x=>JSON.stringify(x)).join(',\n')+'\n]\n');
  const n={};for(const a of all)n[a.m]=(n[a.m]??0)+a.tr.length;console.log({albums:all.length,added:add.length,songs:n,flagged:all.filter(x=>x.flags.length).length});
}
