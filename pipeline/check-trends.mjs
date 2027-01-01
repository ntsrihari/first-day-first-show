// Validates ../trends.json and removes cards that expired over 60 days ago. Run after every edit: node pipeline/check-trends.mjs
import {readFileSync,writeFileSync} from 'node:fs';
const F=new URL('../trends.json',import.meta.url),a=JSON.parse(readFileSync(F,'utf8')),bad=[],ids=new Set(),day=/^\d{4}-\d\d-\d\d$/;
for(const c of a){const e=m=>bad.push(`${c.id}: ${m}`);
  if(!/^T-[a-z0-9-]+$/.test(c.id))e('id must look like T-short-name');if(ids.has(c.id))e('duplicate id');ids.add(c.id);
  if(!c.tag||!c.ask||c.ask.length>110)e('needs a tag and a question of at most 110 characters');
  if(!Array.isArray(c.lines)||c.lines.some(l=>l.length>140))e('lines must be short');
  if(c.opts?.length!==4||new Set(c.opts).size!==4||!c.opts.includes(c.ans)||c.opts.some(o=>o.length>34))e('needs 4 different short options including the answer');
  if(c.lines.concat(c.ask).some(l=>l.toLowerCase().includes(c.ans.toLowerCase())))e('the question gives away the answer');
  if(!day.test(c.from)||(c.until!==null&&!day.test(c.until)))e('from and until must be dates, or until null for evergreen');
  if(!Array.isArray(c.src)||c.src.some(s=>!s.startsWith('https://')))e('src must be https links');
  if(!c.src.length&&!c.flags.length)e('no source: add one or flag it')}
const uses={};a.filter(c=>!c.until||c.until>=new Date().toISOString().slice(0,10)).forEach(c=>(uses[c.ans]??=[]).push(c.id));
for(const[k,v]of Object.entries(uses))if(v.length>2)bad.push(`${k} is the answer to ${v.length} live cards: ${v.join(', ')}`);
for(const c of a)if(/\bmean(s|ing)?\b|\bpun\b|\btranslat/i.test(c.ask+' '+c.lines.join(' ')))bad.push(`${c.id}: asks for a word's meaning, which is too easy`);
// a meme question is about the meme itself. Film and music trivia belongs in the film games
for(const c of a)if(/which (19|20)?\d* ?film|from which film|which soundtrack|who (directed|composed|sang|stars|scored)|directed by|lead single|title card|box office|had .* films|which singer|acting debut/i.test(c.ask+' '+c.lines.join(' ')))bad.push(`${c.id}: this is a film fact, not a meme`);
for(const c of a)if(c.say){if(c.say.length<3||c.say.length>8||c.say.some(w=>w.length>17))bad.push(`${c.id}: say needs 3 to 8 short words`);if(!c.use||!c.by||![1,2,3].includes(c.tier))bad.push(`${c.id}: a line with say also needs use, by and tier 1, 2 or 3`);if(c.use&&c.say.length&&c.use.toLowerCase().includes(c.say.join(' ').toLowerCase()))bad.push(`${c.id}: use gives the line away`)}
if(bad.length){console.log(bad.join('\n'));process.exit(1)}
const cut=new Date(Date.now()-60*864e5).toISOString().slice(0,10),keep=a.filter(c=>!c.until||c.until>=cut);
writeFileSync(F,'[\n'+keep.map(x=>JSON.stringify(x)).join(',\n')+'\n]\n');
const t=new Date().toISOString().slice(0,10);console.log({cards:keep.length,live:keep.filter(c=>!c.until||c.until>=t).length,removed:a.length-keep.length});
