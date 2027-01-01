// Checks, tests and builds the site into the root of the repository, which GitHub Pages serves.
// Content is not in it: the game reads that from the database.
import {execSync} from 'node:child_process';
import {cpSync,rmSync,readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url)),run=c=>execSync(c,{cwd:root+'app',stdio:['ignore','ignore','inherit']});
run('npm run check');run('npm test');run('npm run build');
const out=readdirSync(root+'app/dist'),data=out.filter(f=>f.endsWith('.json'));if(data.length)throw new Error('content files in the build: '+data);
for(const d of ['assets','admin','stats'])rmSync(root+d,{recursive:true,force:true});
cpSync(root+'app/dist',root,{recursive:true});
console.log('built',out.join(' '));
