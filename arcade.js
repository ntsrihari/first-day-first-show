/* Meme arcade: three games that are not quizzes. Loaded after the main script and shares its helpers
   ($, el, store, show, cash, sfx, paper, shout, shake, roll, trends, finish). All art is drawn here. */
const TIER={1:['Mass',15,'#ffe58a'],2:['Deep cut',50,'#b9ecc3'],3:['Ultra niche',150,'#ffc2d6']};
const A={run:null,jobs:[],step:null,last:0,raf:0};
const stage=()=>$('stage');
const pick=a=>a[Math.floor(Math.random()*a.length)];
const shuf=a=>mix(a,Math.random);

/* one clock for everything, so leaving the tab or opening the exit box really pauses the game */
function after(ms,f){A.jobs.push({t:ms,f})}
function loop(now){if(run!==A.run||!run)return;const dt=Math.min(50,now-A.last);A.last=now;
 if(!run.paused){for(const j of [...A.jobs]){j.t-=dt;if(j.t<=0){A.jobs.splice(A.jobs.indexOf(j),1);j.f();if(run!==A.run||!run)return}}A.step?.(dt)}
 A.raf=requestAnimationFrame(loop)}
function begin(mode){wake();A.jobs=[];A.step=null;run=A.run={mode,arcade:true,pot:0,lives:3,mult:1,streak:0,log:[],times:[],marks:[],live:false,n:0,left:1};
 document.body.dataset.heat=1;show('arcade');stage().replaceChildren();stage().className=mode;$('acmd').textContent='';ahud();cancelAnimationFrame(A.raf);A.last=performance.now();A.raf=requestAnimationFrame(loop)}
function ahud(){const R=run;$('amoney').textContent=cash(R.pot);$('ainfo').textContent=R.info??'';$('alives').hidden=R.mode==='tower';
 $('alives').replaceChildren(...[0,1,2].map(i=>el('i',i<R.lives?'':'gone')));$('alives').setAttribute('aria-label',R.lives+' reels left')}
function earn(l,x,y,big){const R=run,from=R.pot;R.pot+=Math.round(l);ahud();roll($('amoney'),from,R.pot);paper(big?90:24,x??innerWidth/2,y??innerHeight/2,big?1.5:1)}
const heat=n=>document.body.dataset.heat=n>=9?5:n>=6?3:n>=3?2:1;
function over(title,note){const R=run;R.title=title;R.note=note;A.step=null;A.jobs=[];cancelAnimationFrame(A.raf);finish(true)}
const svg=(w,h,s,c='')=>{const d=el('div',c);d.innerHTML=`<svg viewBox="0 0 ${w} ${h}" aria-hidden="true">${s}</svg>`;return d};
const put=(n,x,y,w)=>{n.style.position='absolute';n.style.left=x+'%';n.style.top=y+'%';if(w)n.style.width=w+'%';stage().append(n);return n};
const face=(skin='#c98a5a',extra='')=>`<circle cx="50" cy="52" r="34" fill="${skin}"/><path d="M16 46q4-36 34-36t34 36q-14-14-34-14t-34 14z" fill="#1b1020"/><circle cx="38" cy="52" r="4" fill="#1b1020"/><circle cx="62" cy="52" r="4" fill="#1b1020"/><path d="M32 66q9-8 18 0 9-8 18 0-9 6-18 1-9 5-18-1z" fill="#1b1020"/>${extra}`;

/* ---------------------------------------------------------------- Meme Rush */
// each game gets win() and lose(); `hold` games are won by surviving until time runs out
const RUSH=[
{id:'vada',cmd:'Save the vada!',win:'Vada safe!',lose:'Vada poche!',go(win,lose){
  put(svg(100,60,`<ellipse cx="50" cy="46" rx="48" ry="11" fill="#fff"/><ellipse cx="50" cy="34" rx="28" ry="17" fill="#c9791f"/><ellipse cx="50" cy="31" rx="8" ry="5" fill="#7a4210"/>`),34,62,32);
  const c=el('button','obj');c.setAttribute('aria-label','Crow');c.append(svg(100,70,`<path d="M8 40q20-30 50-18 14-10 24-2l16 8-16 4q-4 22-34 22-22 0-40-14z" fill="#15101c"/><path d="M34 26Q40 0 62 4q-4 18-14 24z" fill="#2c2338"/><circle cx="76" cy="26" r="3" fill="#fff"/>`));put(c,2,4,30);let x=2,y=4,hits=0;
  c.onpointerdown=()=>{hits++;x=Math.max(-2,x-22);y=Math.max(0,y-24);sfx.tick();if(hits>=4)win()};
  return dt=>{x+=dt*.030*run.sp;y+=dt*.045*run.sp;c.style.left=x+'%';c.style.top=y+'%';if(y>52)lose()}}},
{id:'kondai',cmd:'Hide the kondai!',win:'Nobody saw it',lose:'Kondaya marandhutene!',go(win){
  put(svg(100,100,`<circle cx="50" cy="13" r="12" fill="#1b1020"/>${face()}`),28,34,44);
  const h=el('button','obj');h.setAttribute('aria-label','Hat, drag it onto the bun');h.append(svg(100,64,`<path d="M24 46V16q0-12 26-12t26 12v30z" fill="#c4162b"/><rect x="24" y="34" width="52" height="9" fill="#ffc81a"/><rect x="2" y="44" width="96" height="12" rx="6" fill="#8d0f1e"/>`));put(h,Math.random()<.5?2:66,72,32);
  drag(h,()=>{const a=h.getBoundingClientRect(),s=stage().getBoundingClientRect(),cx=(a.x+a.width/2-s.x)/s.width,cy=(a.y+a.height/2-s.y)/s.height;if(Math.abs(cx-.5)<.1&&cy>.26&&cy<.52)win()})}},
{id:'bus',cmd:'Tap only the bus!',win:'Vandhuruchu!',lose:'Varum, aana varaadhu',go(win,lose){
  const V={bus:`<rect x="4" y="10" width="92" height="40" rx="5" fill="#0c8a4b"/><path d="M12 17h15v13H12zM32 17h15v13H32zM52 17h15v13H52zM72 17h18v13H72z" fill="#dff3ff"/><circle cx="24" cy="52" r="8"/><circle cx="76" cy="52" r="8"/>`,auto:`<path d="M14 48V22q0-10 16-10h26q16 2 24 22l6 14z" fill="#ffc81a"/><path d="M34 18h20v16H34z" fill="#1b1020"/><circle cx="28" cy="52" r="8"/><circle cx="76" cy="52" r="8"/>`,cow:`<rect x="18" y="20" width="54" height="24" rx="11" fill="#fff"/><circle cx="36" cy="30" r="8" fill="#5a3a2a"/><path d="M68 12h20v20H72zM24 42h6v16h-6zM60 42h6v16h-6z" fill="#fff"/><circle cx="82" cy="20" r="2"/>`,lorry:`<rect x="4" y="8" width="60" height="40" fill="#c4162b"/><path d="M66 20h18l12 14v14H66z" fill="#2453d4"/><circle cx="22" cy="52" r="8"/><circle cx="80" cy="52" r="8"/>`};
  put(svg(100,12,`<rect width="100" height="12" fill="#2b2440"/><path d="M4 6h14M30 6h14M56 6h14M82 6h14" stroke="#fff" stroke-width="1.4"/>`),0,66,100);
  const seq=[...shuf(['auto','cow','lorry']).slice(0,1+Math.floor(Math.random()*2)),'bus'];let i=-1,b,x=0;
  const next=()=>{b?.remove();i++;if(i>=seq.length)return lose();b=el('button','obj');b.setAttribute('aria-label',seq[i]);b.append(svg(100,62,V[seq[i]]));put(b,-45,34,44);x=-45;const k=seq[i];b.onpointerdown=()=>k==='bus'?win():lose()};next();
  return dt=>{x+=dt*.125*run.sp*(seq.length>2?1.25:1);b.style.left=x+'%';if(x>102)next()}}},
{id:'thappu',cmd:'Wag the finger!',win:'Thambi, thappu!',lose:'Too polite',go(win){
  const f=put(svg(100,120,`<rect x="26" y="66" width="48" height="50" rx="14" fill="#c98a5a"/><rect x="40" y="6" width="19" height="72" rx="9" fill="#c98a5a"/><path d="M26 84h48M28 98h44" stroke="#8a5530" stroke-width="3"/>`),30,24,40);f.style.transformOrigin='50% 90%';
  const n=put(el('strong','tally num','0 / 7'),0,6,100);let lx=null,dir=0,k=0;
  const mv=x=>{if(lx==null){lx=x;return}const d=x-lx;if(Math.abs(d)>22){const nd=Math.sign(d);lx=x;f.style.transform=`rotate(${nd*24}deg)`;if(nd!==dir){dir=nd;k++;sfx.tick();n.textContent=`${Math.min(k,7)} / 7`;if(k>=7)win()}}};
  stage().onpointermove=e=>mv(e.clientX);stage().onpointerdown=e=>{lx=null;mv(e.clientX)}},hint:'Swipe left and right'},
{id:'amukku',cmd:'Amukku! Dumukku!',win:'Amal dumal!',lose:'Inna thala?',go(win){
  let k=0;const n=put(el('strong','tally num','0 / 10'),0,10,100),b=['Amukku','Dumukku'].map((t,i)=>{const e=el('button','slab',t);put(e,i?52:4,36,44);e.onpointerdown=()=>{if(k%2!==i){shake();return}k++;n.textContent=k+' / 10';sfx.hit(k);b[0].classList.toggle('now',k%2===0);b[1].classList.toggle('now',k%2===1);if(k>=10)win()};return e});b[0].classList.add('now')},hint:'One, then the other'},
{id:'buttons',cmd:'Undo every button!',win:'Evlo button!',lose:'Sattai mela evlo button?',go(win){
  put(svg(100,100,`<path d="M30 6l20 12L70 6l26 16-10 24-12-6v56H26V40l-12 6L4 22z" fill="#2453d4"/><path d="M50 18v78" stroke="#173a9e" stroke-width="2"/>`),10,8,80);
  let left=8;shuf([...Array(16).keys()]).slice(0,8).forEach(i=>{const b=el('button','dot');b.setAttribute('aria-label','Shirt button');put(b,34+(i%4)*9,21+Math.floor(i/4)*9.5);b.onpointerdown=()=>{if(!b.isConnected)return;const r=b.getBoundingClientRect();paper(5,r.x,r.y);b.remove();sfx.hit(8-left);if(!--left)win()}})}},
{id:'hammer',cmd:'Save Nesamani!',hold:true,win:'Nesamani is safe!',lose:'Pray for Nesamani',go(win,lose){
  const p=put(svg(100,100,face('#b9784a','<path d="M22 30q28-16 56 0" stroke="#fff" stroke-width="7" fill="none"/>')),39,70,22);let lane=1;const mv=()=>p.style.left=(7+lane*32)+'%';mv();
  stage().onpointerdown=e=>{const r=stage().getBoundingClientRect();lane=Math.max(0,Math.min(2,Math.floor((e.clientX-r.x)/r.width*3)));mv()};
  const hs=[];let t=0;return dt=>{t-=dt*run.sp;if(t<=0){t=560;const l=Math.random()<.55?lane:Math.floor(Math.random()*3),h=put(svg(60,80,`<rect x="25" y="26" width="9" height="52" rx="3" fill="#a8672c"/><path d="M6 8h42l8 8v14H6z" fill="#8f97a8"/>`),10+l*32,-18,15);hs.push({h,l,y:-18})}
   for(const o of hs){o.y+=dt*.062*run.sp;o.h.style.top=o.y+'%';if(o.y>60&&o.y<84&&o.l===lane&&!o.d){o.d=1;return lose()}}}},hint:'Tap where he should stand'},
{id:'pockets',cmd:'Show empty pockets!',win:'Onnu illa!',lose:'They took the wallet',go(win){
  put(svg(100,90,`<path d="M14 0h72l6 90H56L50 30l-6 60H8z" fill="#6b4a2e"/><rect x="12" width="76" height="9" fill="#2a1a10"/>`),12,10,76);let n=0;
  [[22,26],[60,26]].forEach(([x,y])=>{const b=el('button','pocket','Pull');put(b,x,y,18);let y0=null,done=0;b.onpointerdown=e=>{y0=e.clientY;b.setPointerCapture?.(e.pointerId)};b.onpointermove=e=>{if(y0==null||done)return;const d=Math.max(0,Math.min(70,e.clientY-y0));b.style.paddingBottom=14+d+'px';if(d>45){done=1;b.classList.add('out');b.textContent='Empty';sfx.hit(n);if(++n===2)win()}};b.onpointerup=()=>{y0=null;if(!done)b.style.paddingBottom=''}})},hint:'Drag both pockets down'},
{id:'sleep',cmd:'Wake only on the alarm!',win:'Sorry, naan thoongiten',lose:'Wrong timing!',go(win,lose){
  const b=el('button','obj');b.setAttribute('aria-label','Alarm clock');b.append(svg(100,100,`<circle cx="24" cy="22" r="14" fill="#c4162b"/><circle cx="76" cy="22" r="14" fill="#c4162b"/><circle cx="50" cy="56" r="38" fill="#ffc81a"/><circle cx="50" cy="56" r="29" fill="#fff"/><path d="M50 56V36M50 56l14 8" stroke="#1b1020" stroke-width="5" stroke-linecap="round"/>`));put(b,28,24,44);
  const z=put(el('strong','tally','Zzz'),0,6,100);let t=700+Math.random()*1100/run.sp,on=false;b.onpointerdown=()=>on?win():lose();
  return dt=>{t-=dt;if(t<=0&&!on){on=true;z.textContent='ட்ரிங்! Now!';b.classList.add('ring');sfx.whistle()}if(t<-1150/run.sp)lose()}}},
{id:'mamitha',cmd:'Matha, Pitha, Mamitha!',win:'Mamitha deivam!',lose:'Wrong order!',go(win,lose){
  let k=0;const o=['Matha','Pitha','Mamitha'],cols=['#ffc2d6','#ffe58a','#b9ecc3'];shuf([0,1,2]).forEach((w,i)=>{const b=el('button','slab',o[w]);b.style.background=cols[w];put(b,8+Math.random()*34,8+i*30,50);b.onpointerdown=()=>{if(b.disabled)return;if(w!==k)return lose();k++;b.disabled=true;b.style.opacity=.3;sfx.hit(k*2);if(k===3)win()}})},hint:'Tap them in order'},
{id:'topi',cmd:'Grab the topi!',win:'Topi topi!',lose:'Topi pochu!',go(win){
  const h=el('button','obj');h.setAttribute('aria-label','Flying cap');h.append(svg(100,50,`<path d="M10 40L26 8h50l14 32z" fill="#c4162b"/><path d="M10 40h80l-5-10H15z" fill="#ffc81a"/><path d="M34 14h32" stroke="#fff" stroke-width="5" stroke-linecap="round"/>`));let x=10+Math.random()*50,y=15+Math.random()*50,a=Math.random()<.5?1:-1,b=Math.random()<.5?1:-1;put(h,x,y,26);h.onpointerdown=win;
  return dt=>{x+=a*dt*.075*run.sp;y+=b*dt*.066*run.sp;if(x<0||x>74)a=x<0?1:-1;if(y<0||y>82)b=y<0?1:-1;h.style.left=x+'%';h.style.top=y+'%'}}},
{id:'blood',cmd:'Find the same blood!',win:'Same blood!',lose:'Why blood?',go(win,lose){
  const ear=[`<path d="M84 50v26" stroke="#e0112b" stroke-width="8" stroke-linecap="round"/>`,`<path d="M16 50v26" stroke="#e0112b" stroke-width="8" stroke-linecap="round"/>`,`<path d="M50 20v18" stroke="#e0112b" stroke-width="8" stroke-linecap="round"/>`],s=Math.floor(Math.random()*3),o=[0,1,2].filter(x=>x!==s);let a=0;
  shuf([s,s,o[0],o[1]]).forEach((k,i)=>{const b=el('button','obj');b.setAttribute('aria-label',['Bleeding from the right ear','Bleeding from the left ear','Bleeding from the forehead'][k]);b.append(svg(100,92,face(['#c98a5a','#a86a3e','#d9a172','#b9784a'][i],ear[k])));put(b,8+(i%2)*46,6+Math.floor(i/2)*46,38);b.onpointerdown=()=>{if(b.disabled)return;if(k!==s)return lose();b.disabled=true;b.classList.add('ok');sfx.hit(a*3);if(++a===2)win()}})},hint:'Tap the matching two'}];
function drag(n,moved){let o=null;n.onpointerdown=e=>{const r=n.getBoundingClientRect();o=[e.clientX-r.x,e.clientY-r.y];n.setPointerCapture?.(e.pointerId)};
 n.onpointermove=e=>{if(!o)return;const s=stage().getBoundingClientRect();n.style.left=(e.clientX-o[0]-s.x)/s.width*100+'%';n.style.top=(e.clientY-o[1]-s.y)/s.height*100+'%';moved()};n.onpointerup=()=>o=null}
function rush(){begin('rush');let bag=[];
 const next=()=>{const R=run;if(!bag.length)bag=shuf(RUSH.filter(g=>g.id!==R.prev));const g=bag.pop();R.prev=g.id;R.sp=Math.min(2.3,1+R.n*.055);R.info=`Meme ${R.n+1}`;ahud();
  const st=stage();st.replaceChildren();st.onpointerdown=st.onpointermove=null;A.step=null;$('atime').style.width='100%';$('acmd').textContent=g.cmd;st.append(el('div','ready',g.hint??'Go!'));
  after(Math.max(420,850-R.n*25),()=>{st.replaceChildren();const total=4600/R.sp+(g.id==='bus'?900:400);let t=total,done=false;
   const end=ok=>{if(done)return;done=true;A.step=null;st.onpointerdown=st.onpointermove=null;st.inert=true;R.n++;R.marks.push(ok?'🟩':'🟥');
    if(ok){R.streak++;heat(R.streak);const left=Math.max(0,t/total),close=!g.hold&&left<.18;const gain=(10+R.n*2)*(1+(g.hold?.5:left))*(R.streak>=9?5:R.streak>=6?3:R.streak>=3?2:1)*(close?1.5:1);earn(gain,null,null,R.streak%3===0);R.streak%3===0?sfx.whistle():sfx.hit(R.streak);shout(close?'Just miss!':g.win);$('acmd').textContent=close?`Last moment bonus! +${cash(gain)}`:`${g.win} +${cash(gain)}`}
    else{R.streak=0;heat(0);R.lives--;ahud();sfx.miss();shake();navigator.vibrate?.(80);shout(g.lose);$('acmd').textContent=g.lose}
    after(ok?750:1100,()=>{st.inert=false;R.lives>0?next():over(`${R.marks.filter(x=>x==='🟩').length} memes survived!`,'Every three in a row raises your whistle multiplier.')})};
   const tick=g.go(()=>end(true),()=>end(false));
   A.step=dt=>{tick?.(dt);if(done)return;t-=dt;$('atime').style.width=Math.max(0,t/total*100)+'%';if(t<=0)end(!!g.hold)}})};
 next()}

/* ------------------------------------------------------------ Dialogue Drop */
const sayable=()=>trends().filter(c=>c.say);
const plain=w=>w.toLowerCase().replace(/[^a-z]/g,'');
function drop(){const all=sayable();if(all.length<6){$('note').textContent='No dialogues are approved yet.';return}
 begin('drop');const R=run;let bag=[];const words=all.flatMap(c=>c.say);
 const next=()=>{// nicher lines turn up more often the longer you last
  if(!bag.length)bag=shuf(all).sort((a,b)=>(a.tier-b.tier)+(Math.random()-.5)*2.4).reverse();
  const c=bag.pop(),st=stage(),need=c.say,T=TIER[c.tier];let k=0,t=0,since=0,lane=-1;const total=(7000+need.length*2300)*Math.max(.55,1-R.n*.03);let left=total;
  R.info=`Line ${R.n+1}`;ahud();st.replaceChildren();st.style.setProperty('--tc',T[2]);$('acmd').textContent=c.use;
  const line=put(el('div','line'),0,0,100);line.append(el('small','',`${T[0]}: ${cash(T[1])}`));const sl=need.map(()=>{const s=el('span','','?');line.append(s);return s});
  const fall=[];const kill=o=>{o.b.remove();fall.splice(fall.indexOf(o),1)};
  const spawn=()=>{const want=need[k],here=fall.some(o=>plain(o.w)===plain(want));let w;if(!here&&(since>=1||Math.random()<.6)){w=want;since=0}else{since++;const pool=Math.random()<.4&&need.length>k+1?need.slice(k+1):words;w=pick(pool)}
   lane=(lane+1+Math.floor(Math.random()*2))%3;const b=el('button','word',w),o={b,w,y:14};b.style.background=`var(--t${1+Math.floor(Math.random()*4)})`;put(b,1.5+lane*33,14,31);fall.push(o);
   b.onpointerdown=()=>{if(o.gone||k>=need.length)return;if(plain(w)===plain(need[k])){o.gone=1;const r=b.getBoundingClientRect();paper(8,r.x+r.width/2,r.y);sl[k].textContent=need[k];sl[k].classList.add('in');k++;sfx.hit(k+2);kill(o);if(k===need.length)done(true)}
     else{left-=2200;o.gone=1;b.classList.add('bad');sfx.miss();shake();after(160,()=>fall.includes(o)&&kill(o))}}};
  const done=ok=>{A.step=null;fall.forEach(o=>o.b.disabled=true);R.n++;R.marks.push(ok?['','🟨','🟩','🟪'][c.tier]:'🟥');sl.forEach((s,i)=>{s.textContent=need[i];s.classList.add('in')});
   const by=put(el('p','by',c.by),0,40,100);by.append(el('b','',need.join(' ')));fall.slice().forEach(kill);
   if(ok){R.streak++;heat(R.streak);const fast=1+Math.max(0,left/total),m=R.streak>=9?5:R.streak>=6?3:R.streak>=3?2:1,g=T[1]*fast*m,v=store.get('vault',[]),isNew=!v.includes(c.id);if(isNew){v.push(c.id);store.set('vault',v)}
     earn(g,null,null,c.tier>1);c.tier===3?sfx.win():c.tier===2?sfx.whistle():sfx.hit(8);shout(c.tier===3?'Ultra niche!':c.tier===2?'Deep cut!':'Mass!');$('acmd').textContent=`+${cash(g)}${isNew?', new in your meme vault':''}`;if(c.tier===3)R.niche=(R.niche??0)+1}
   else{R.streak=0;heat(0);R.lives--;ahud();sfx.miss();shake();shout('Theriyadha?');$('acmd').textContent='Now you know this one'}
   after(ok?1500:2400,()=>R.lives>0?next():over(`${R.marks.filter(x=>x!=='🟥').length} dialogues!`,R.niche?`You knew ${R.niche} ultra niche line${R.niche>1?'s':''}. Very few people do.`:'Ultra niche lines pay ten times a mass one.'))};
  A.step=dt=>{left-=dt;$('atime').style.width=Math.max(0,left/total*100)+'%';t-=dt;const sp=1+R.n*.06;if(t<=0){spawn();t=760/sp}
   for(const o of [...fall]){o.y+=dt*.021*sp;o.b.style.top=o.y+'%';if(o.y>100)kill(o)}if(left<=0)done(false)}};
 next()}
function vault(){const v=new Set(store.get('vault',[])),all=sayable().sort((a,b)=>b.tier-a.tier);$('vcount').textContent=`${all.filter(c=>v.has(c.id)).length} of ${all.length}`;
 $('vgrid').replaceChildren(...all.map(c=>{const li=el('li',v.has(c.id)?'got':'');if(v.has(c.id))li.style.background=TIER[c.tier][2];li.append(el('small','',TIER[c.tier][0]),el('b','',v.has(c.id)?c.say.join(' '):'?'.repeat(c.say.length)));if(v.has(c.id))li.append(el('span','',c.by));return li}));show('vault')}

/* ------------------------------------------------------------ Cut-out Tower */
function tower(){begin('tower');const R=run,st=stage(),cv=el('canvas');st.append(cv);const g=cv.getContext('2d'),W=360,H=480,bh=30;cv.width=W*2;cv.height=H*2;g.scale(2,2);
 const cols=['#ffc81a','#c4162b','#ffffff','#0c8a4b','#ff8fb3','#2f6bff'];let bl=[{x:80,w:200}],cur,cam=0,bits=[],milk=0,perf=0,dead=0,headY=-200;
 R.info='0 floors';ahud();$('atime').style.width='0%';$('acmd').textContent='Tap to drop. Build the biggest cut-out in Tamil Nadu!';
 const fresh=()=>{const n=bl.length,l=Math.random()<.5;cur={w:bl[n-1].w,x:l?-bl[n-1].w:W,d:l?1:-1,v:.13+Math.min(.24,n*.0062)}};fresh();
 const dropIt=()=>{if(R.paused||!cur||dead)return;const p=bl[bl.length-1];let off=cur.x-p.x;const n=bl.length;
  if(Math.abs(off)<5){perf++;const w=Math.min(200,p.w+(perf>=3?10:0));bl.push({x:Math.max(0,p.x-(w-p.w)/2),w});milk=1;const gain=(8+n*1.5)*Math.min(5,1+perf);earn(gain);sfx.hit(perf+2);shout(perf>=5?'தலைவா!':perf>=3?'பால் அபிஷேகம்!':'Perfect!');if(perf%3===0)sfx.whistle();$('acmd').textContent=`Perfect ×${Math.min(5,1+perf)}: +${cash(gain)}${perf>=3?', and the cut-out grows back':''}`}
  else{const a=Math.max(cur.x,p.x),b=Math.min(cur.x+cur.w,p.x+p.w);if(b-a<=3){bits.push({x:cur.x,w:cur.w,n,y:0,v:0});cur=null;dead=1;sfx.miss();shake();shout('Poche!');after(1900,()=>over(`${bl.length-1} floor${bl.length===2?'':'s'} high!`,'Three perfect drops in a row pour the milk and widen the cut-out.'));return}
   perf=0;const gain=8+n*1.5,near=Math.abs(off)<10;bits.push(off>0?{x:b,w:cur.x+cur.w-b,n,y:0,v:0}:{x:cur.x,w:a-cur.x,n,y:0,v:0});bl.push({x:a,w:b-a});earn(gain);sfx.hit(1);$('acmd').textContent=near?`So close to perfect! +${cash(gain)}`:`+${cash(gain)}`}
  R.n=bl.length-1;R.info=`${R.n} floor${R.n===1?'':'s'}`;heat(Math.max(perf*2,Math.floor(R.n/6)));ahud();fresh()};
 st.onpointerdown=dropIt;R.key=dropIt;
 const panel=(x,y,w,n)=>{g.fillStyle=cols[n%6];g.fillRect(x,y,w,bh-2);g.fillStyle='#0003';g.fillRect(x,y+bh-7,w,5);g.fillStyle=n%6===2?'#c4162b':'#fff';for(let i=x+9;i<x+w-4;i+=18){g.beginPath();g.arc(i,y+10,2.6,0,7);g.fill()}};
 A.step=dt=>{if(cur){cur.x+=cur.d*cur.v*dt;if(cur.x>W-cur.w*.4)cur.d=-1;if(cur.x<-cur.w*.6)cur.d=1}
  const want=Math.max(0,bl.length*bh-230);cam+=(want-cam)*Math.min(1,dt*.006);milk=Math.max(0,milk-dt*.0012);const Y=n=>H-50-n*bh+cam;
  g.clearRect(0,0,W,H);const sky=g.createLinearGradient(0,0,0,H);sky.addColorStop(0,'#142a78');sky.addColorStop(1,bl.length>25?'#62105f':'#3d63d8');g.fillStyle=sky;g.fillRect(0,0,W,H);
  g.fillStyle='#ffffff55';for(let i=0;i<26;i++){const y=((i*97+cam*.3)%H+H)%H;g.fillRect(i*53%W,y,2,2)}
  g.fillStyle='#1b1020';g.fillRect(0,H-20+cam,W,60);for(let i=0;i<15;i++){g.beginPath();g.arc(12+i*25,H-20+cam-4+Math.sin(performance.now()/130+i)*3,10,0,7);g.fill()}
  bl.forEach((b,n)=>panel(b.x,Y(n),b.w,n));const top=bl[bl.length-1];if(milk>0){g.globalAlpha=milk;g.fillStyle='#fff';for(let x=top.x+4;x<top.x+top.w;x+=13)g.fillRect(x,Y(bl.length-1),6,(1-milk)*90+12+(x*7%23));g.globalAlpha=1}
  if(cur)panel(cur.x,Y(bl.length),cur.w,bl.length);bits.forEach(b=>{b.v+=dt*.0016;b.y+=b.v*dt;panel(b.x,Y(b.n)+b.y,b.w,b.n)});bits=bits.filter(b=>b.y<H+200);
  // the hero's head lands on whatever you managed to build
  if(dead){const end=Y(bl.length-1)-62;headY=Math.min(end,headY+dt*.5);const cx=top.x+top.w/2;g.save();g.translate(cx-50,headY-20);g.fillStyle='#c98a5a';g.beginPath();g.arc(50,46,34,0,7);g.fill();g.fillStyle='#1b1020';g.beginPath();g.moveTo(14,42);g.quadraticCurveTo(18,2,52,4);g.quadraticCurveTo(88,2,86,42);g.quadraticCurveTo(66,20,14,42);g.fill();g.fillRect(20,40,26,13);g.fillRect(54,40,26,13);g.fillRect(44,43,12,4);g.fillRect(34,62,32,6);g.strokeStyle='#ffc81a';g.lineWidth=8;g.beginPath();g.arc(50,70,26,.1,3.04);g.stroke();g.restore()}}}

window.ARCADE={rush,drop,tower};
$('bvault').onclick=vault;
addEventListener('keydown',e=>{if(e.code==='Space'&&run?.key&&$('arcade').classList.contains('on')&&e.target.tagName!=='BUTTON'){e.preventDefault();if(!e.repeat)run.key()}});
if($('home').classList.contains('on'))home();
