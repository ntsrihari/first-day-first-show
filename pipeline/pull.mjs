// Pulls Tamil films from Wikidata + English Wikipedia, cross-checks them, writes ../films.json for approval.
// First fill:  NODE_USE_ENV_PROXY=1 node pipeline/pull.mjs            (rebuilds the whole list)
// Weekly:      NODE_USE_ENV_PROXY=1 node pipeline/pull.mjs --add 25   (keeps every existing film, adds up to 25)
// Stopped by rate limits? Run the same command again the same day: finished requests are cached.
import {writeFileSync,readFileSync,existsSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {parseFilm} from './parse.mjs';
const ADD=process.argv[2]==='--add'?+process.argv[3]||25:0, MAX=240, LOOK=80, UA={'User-Agent':'TamilFilmQuizPipeline/0.1'};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const CACHE=new URL('../.cache/',import.meta.url);mkdirSync(CACHE,{recursive:true});
// one request at a time, spaced out, and cached for the day so a stopped run resumes where it left off
async function get(url){
  const f=new URL(createHash('sha1').update(new Date().toISOString().slice(0,10)+url).digest('hex')+'.json',CACHE);
  if(existsSync(f))return JSON.parse(readFileSync(f,'utf8'));
  await sleep(4000);const j=await ask(url);writeFileSync(f,JSON.stringify(j));return j}
async function ask(url,n=0){
  const r=await fetch(url,{headers:UA});
  if(r.ok)return r.json();
  if(n<12&&(r.status===429||r.status>=500)){await sleep(Math.max(+r.headers.get("retry-after")||0,Math.min(60,8+n*8))*1000);return ask(url,n+1)}
  throw new Error(`${r.status} ${url.slice(0,120)} ${(await r.text()).slice(0,200)}`);
}
const row=b=>({id:b.f.value.split('/').pop(), page:decodeURIComponent(b.a.value.split('/wiki/')[1]).replace(/_/g,' '),
  links:+b.links.value, dirs:b.dirs?.value.split('|').filter(Boolean)??[], cast:b.cast?.value.split('|').filter(Boolean)??[], langs:+b.langs.value, year:+b.year?.value||0});
const WIKI='?a schema:about ?f; schema:isPartOf <https://en.wikipedia.org/>.';
const query=inner=>`SELECT ?f ?a ?links (GROUP_CONCAT(DISTINCT ?dl;separator="|") AS ?dirs) (GROUP_CONCAT(DISTINCT ?cl;separator="|") AS ?cast) (COUNT(DISTINCT ?lang) AS ?langs) (MIN(YEAR(?date)) AS ?year) WHERE {
 ${inner}
 ?f wdt:P364 ?lang. OPTIONAL{?f wdt:P577 ?date}
 OPTIONAL{?f wdt:P57 ?d. ?d rdfs:label ?dl. FILTER(LANG(?dl)="en")}
 OPTIONAL{?f wdt:P161 ?c. ?c rdfs:label ?cl. FILTER(LANG(?cl)="en")}
} GROUP BY ?f ?a ?links`;
const wikidata=async inner=>(await get('https://query.wikidata.org/sparql?format=json&query='+encodeURIComponent(query(inner)))).results.bindings.map(row);
const popular=n=>wikidata(`{SELECT DISTINCT ?f ?a ?links WHERE{?f wdt:P364 wd:Q5885; wdt:P31 wd:Q11424; wikibase:sitelinks ?links. ${WIKI}} ORDER BY DESC(?links) LIMIT ${n}}`);
const recent=()=>{const y=new Date().getUTCFullYear()-1;return wikidata(`{SELECT DISTINCT ?f ?a ?links WHERE{?f wdt:P364 wd:Q5885; wdt:P31 wd:Q11424; wdt:P577 ?rd; wikibase:sitelinks ?links. ${WIKI} FILTER(?rd>="${y}-01-01T00:00:00Z"^^xsd:dateTime && ?rd<=NOW())} ORDER BY DESC(?links) LIMIT 150}`)};
const FILE=new URL('../films.json',import.meta.url),TRIED=new URL('../tried.json',import.meta.url);
const read=(f,d)=>existsSync(f)?JSON.parse(readFileSync(f,'utf8')):d;
const old=ADD?read(FILE,null):[];
if(!old?.length&&ADD)throw new Error('films.json is missing: refusing to add to an empty list');
const tried=read(TRIED,{});// id -> why it could not be used, so weekly runs do not fetch it again
let rows;
if(ADD){
  const have=new Set(old.map(f=>f.id)),fresh=(await recent()).filter(r=>!have.has(r.id)),ids=new Set(fresh.map(r=>r.id));
  // new releases are always retried, because their plot sections are often written later
  rows=fresh.slice(0,LOOK/2);rows.push(...(await popular(1500)).filter(r=>!have.has(r.id)&&!ids.has(r.id)&&!tried[r.id]).slice(0,LOOK-rows.length));
}else rows=await popular(800);
console.log('looking at',rows.length,'films');
const api='https://en.wikipedia.org/w/api.php?format=json&formatversion=2&';
const byPage=new Map(rows.map(r=>[r.page,r]));
for(let i=0;i<rows.length;i+=40){
  const titles=encodeURIComponent(rows.slice(i,i+40).map(r=>r.page).join('|'));
  const j=await get(api+'action=query&prop=revisions&rvprop=ids|content&rvslots=main&titles='+titles);
  for(const p of j.query.pages){const r=byPage.get(p.title),v=p.revisions?.[0];if(r&&v){r.rev=v.revid;r.wt=v.slots.main.content}}
  console.log('pages',Math.min(i+40,rows.length));
}
const films=[],dropped={};
for(const r of rows){const f=r.wt?parseFilm(r):{drop:'nopage'};if(f.drop){tried[r.id]=f.drop;dropped[f.drop]=(dropped[f.drop]||0)+1}else films.push(f)}
// readership decides who is famous. All or nothing: a half-applied boost would scramble the order
films.sort((a,b)=>b.fame-a.fame);
const short=films.slice(0,ADD?films.length:Math.round(MAX*1.25)),views=new Map();
for(let i=0;i<short.length;i+=50){
  const part=short.slice(i,i+50);let cont='';
  do{const k=await get(api+'action=query&prop=pageviews&pvipdays=30&titles='+encodeURIComponent(part.map(f=>f.page).join('|'))+cont);
    for(const p of k.query.pages)if(p.pageviews)views.set(p.title,Object.values(p.pageviews).reduce((a,b)=>a+(b||0),0));
    cont=k.continue?'&'+new URLSearchParams(k.continue):''}while(cont);
  console.log('readership',i+part.length)}
short.forEach(f=>f.fame+=Math.round(100*Math.log10(1+(views.get(f.page)||0))));
short.sort((a,b)=>b.fame-a.fame);
const add=short.slice(0,ADD||MAX),out=[...old,...add];
// films sharing a title need their years to be told apart; films already on the list keep their text
const bare=t=>t.toLowerCase().replace(/ \(\d{4}\)$/,''),count={};out.forEach(f=>count[bare(f.t)]=(count[bare(f.t)]||0)+1);
add.forEach(f=>{if(count[bare(f.t)]>1)f.t+=` (${f.y})`});
out.sort((a,b)=>b.fame-a.fame);
writeFileSync(FILE,'[\n'+out.map(f=>JSON.stringify(f)).join(',\n')+'\n]\n');
writeFileSync(TRIED,JSON.stringify(tried));
console.log(JSON.stringify({before:old.length,added:add.length,total:out.length,addedPassedChecks:add.filter(f=>!f.flags.length).length,titles:add.slice(0,30).map(f=>`${f.t} ${f.y}`),dropped},null,1));
