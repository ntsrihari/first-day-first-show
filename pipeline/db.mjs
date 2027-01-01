// Moves content between the database and the working files the pipeline uses. Nothing here can approve anything.
// node pipeline/db.mjs key     makes a key in .ingest-key and prints the SQL that switches it on for 6 hours
// node pipeline/db.mjs pull    writes films.json, trends.json, songs.json and the notes from the database
// node pipeline/db.mjs push    sends new or changed items. They wait on the censor board
import {createHash,randomBytes} from 'node:crypto';
import {existsSync,readFileSync,writeFileSync} from 'node:fs';
const at=p=>new URL('../'+p,import.meta.url),J=(p,d)=>existsSync(at(p))?JSON.parse(readFileSync(at(p),'utf8')):d;
const src=readFileSync(at('app/src/online/online.ts'),'utf8'),API=/API = '([^']+)'/.exec(src)[1],KEY=/KEY = '([^']+)'/.exec(src)[1];
const FILES={film:'films.json',meme:'trends.json',song:'songs.json'},NOTES={tried:'tried.json','songs-tried':'songs-tried.json'};
const call=async(fn,args)=>{const r=await fetch(`${API}/rest/v1/rpc/${fn}`,{method:'POST',headers:{apikey:KEY,'content-type':'application/json'},body:JSON.stringify({p_key:readFileSync(at('.ingest-key'),'utf8'),...args})});const t=await r.text();if(!r.ok)throw new Error(`${fn}: ${r.status} ${t.slice(0,300)}`);return JSON.parse(t)};
const cmd=process.argv[2];
if(cmd==='key'){const k=randomBytes(32).toString('hex');writeFileSync(at('.ingest-key'),k,{mode:0o600});console.log(`delete from private.ingest_keys; insert into private.ingest_keys values ('${createHash('sha256').update(k).digest('hex')}', now() + interval '6 hours');`)}
else if(cmd==='pull'){const d=await call('export_content');for(const[kind,f]of Object.entries(FILES)){const a=d.items.filter(x=>x.kind===kind).map(x=>({...x.data,id:x.id,flags:x.flags}));writeFileSync(at(f),'[\n'+a.map(x=>JSON.stringify(x)).join(',\n')+'\n]\n');console.log(f,a.length)}for(const[k,f]of Object.entries(NOTES))if(d.notes[k])writeFileSync(at(f),JSON.stringify(d.notes[k]))}
else if(cmd==='push'){const all=[];for(const[kind,f]of Object.entries(FILES))J(f,[]).forEach((x,i)=>{const{id,flags,...data}=x;if(kind==='song')data.tr=data.tr.map(s=>({t:s.t,by:s.by.filter(p=>p===data.m)}));all.push({id,kind,data,flags:flags??[],sort:i})});
  const notes=Object.fromEntries(Object.entries(NOTES).filter(([,f])=>existsSync(at(f))).map(([k,f])=>[k,J(f)]));let added=0,updated=0;for(let i=0;i<all.length;i+=200){const r=await call('ingest_content',{p_items:all.slice(i,i+200),p_notes:i?{}:notes});added+=r.added;updated+=r.updated}console.log({sent:all.length,added,updated})}
else console.log('key, pull or push');
