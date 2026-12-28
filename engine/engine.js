// The card engine (28 Dec 2026): makes, judges and learns from the signal cards day and night, without a phone. node engine/engine.js <folder of the data branch>
// Same rules and same files as the page (levels.js, paper.js, practice.js, journal.js). It looks at every closed quarter of an hour since its last run, so a late run loses nothing and gives the same cards.
// Only public prices of Bitget futures. No keys, no orders, no money: practice.
const fs=require('fs'),path=require('path'),near=f=>require(fs.existsSync(path.join(__dirname,f))?path.join(__dirname,f):path.join(__dirname,'..',f)),{levels,choose}=near('levels.js'),PAPER=near('paper.js'),PRAC=near('practice.js'),JOUR=near('journal.js'),FAM=near('family.js'),LAB=near('lab.js'),{createHash}=require('crypto'),VER=2;
const START=+process.env.START||Date.UTC(2026,11,28,11,30)/1000,Q=900,MINV=2e5,B='https://api.bitget.com/api/v2/mix/market/',STABLE=new Set(['USDT','USDC','USDS','USDE','USD1','USDG','OUSD','FDUSD','PYUSD','RLUSD','EURC','DAI','TUSD','JPYC']);
const wait=ms=>new Promise(r=>setTimeout(r,ms)),D=process.argv[2],file=f=>path.join(D,f),read=(f,d)=>fs.existsSync(file(f))?JSON.parse(fs.readFileSync(file(f),'utf8')):d;
async function get(u){for(let i=0;;i++)try{const r=await fetch(B+u,{signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('HTTP '+r.status);const d=await r.json();if(d.code!=='00000')throw Error(d.msg);return d.data}catch(e){if(i===4)throw e;await wait(700*2**i)}}
const row=x=>[x[0]/1000,+x[1],+x[2],+x[3],+x[4],+x[6]],num=r=>r.every(Number.isFinite)&&r[4]>0;
async function pool(L,n,f){const q=[...L],bad=[];await Promise.all(Array.from({length:n},async()=>{while(q.length){const x=q.shift(),t=Date.now();try{await f(x)}catch(e){bad.push(x)}await wait(Math.max(0,n*70-(Date.now()-t)))}}));return bad}      // at most about 14 questions a second

// one step: everything that is known at the close of the quarter t. X = {coin: {c: 15-minute candles, h: 4-hour candles}}, S = {open, done}
function step(t,X,S){
  for(const k of S.open){const L=(X[k.s]?.c||[]).filter(r=>r[0]>=k.t&&r[0]+Q<=t);let r=k.r||{w:'WAIT'};if(t-k.t>PRAC.LOST)r={w:'NODATA',at:t};else if(L.length&&L[0][0]===k.t)r=PAPER.judge(k,L,Q,t);
    if(Number.isFinite(r.usd))r.usd=+r.usd.toFixed(2);if(r.w!==(k.r?.w||'WAIT'))k.ch=t;k.r=r}
  S.done.push(...S.open.filter(PRAC.end));S.open=S.open.filter(k=>!PRAC.end(k));
  const at=(c,u)=>{const i=Math.round((u-c[0]?.[0])/Q);return c[i]?.[0]===u?i:c.findIndex(r=>r[0]===u)},b=X.BTC.c,i1=at(b,t-Q),i0=at(b,t-Q-86400);if(i1<0||i0<0)return 0;const btc=b[i1][4]/b[i0][4]-1,C=[];
  for(const s in X){const{c,h}=X[s];if(!h?.length||!c.length)continue;const i=at(c,t-Q);if(i<96||c[i-96][0]!==t-Q-86400)continue;let v=0;for(let j=i-95;j<=i;j++)v+=c[j][5];if(v<MINV)continue;
    const e=Math.floor(t/14400)*14400;if(X[s].e!==e){X[s].e=e;const a=h.filter(r=>r[0]+14400<=e).slice(-540);X[s].z=null;if(a.length>=96&&a.at(-1)[0]===e-14400){const l=levels(a);X[s].z=Object.assign(l.filter(z=>z.k==='zone'),{gap:l.gap})}}
    const Z=X[s].z,p=c[i][4];if(!Z?.length)continue;const N=choose(Z,p),f=n=>N.find(z=>z.name===n);if(f('In'))continue;
    for(const[z,o,side]of[[f('S1'),f('R1'),1],[f('R1'),f('S1'),-1]]){const P=z&&PRAC.plan(side,z,o);if(P)C.push({zo:z,s,side,...P,p,ch:p/c[i-96][4]-1,v:Math.round(v),n:z.n})}}
  const N=PRAC.fresh(C,[...S.open,...S.done],t,btc);if(N.length){const M=LAB.market(t,X);for(const k of N){const z=C.find(c=>c.s===k.s&&c.side===k.side).zo,h=PRAC.CHANCE[k.g];Object.assign(k,{b:+k.b.toFixed(5),c:+k.c.toFixed(5),ver:VER,lo:z.lo,hi:z.hi,pr:{fill:h[0],tp1:h[1],win:h[2]},m0:M,c0:LAB.context(k,z,t,X,M,levels)})}}S.open.push(...N);(S.born||=[]).push(...N);
  if(t%86400===0)for(const s in X){const c=X[s].c,i=at(c,t-Q);if(i<96||c[i-96][0]!==t-Q-86400)continue;const m=c[i][4]/c[i-96][4]-1;if(Math.abs(m)>=.2){let v=0;for(let j=i-95;j<=i;j++)v+=c[j][5];(S.movers||=[]).push({t,s,move:+m.toFixed(4),v:Math.round(v),cards:[...S.open,...S.done].filter(k=>k.s===s&&k.t>t-86400&&k.t<=t).map(k=>[k.id,k.side,k.r?.w||'WAIT'])})}}
  return C.length}

async function main(){
  const clock=()=>+process.env.NOW||Date.now()/1000,now=clock(),T=Math.floor((now-20)/Q)*Q,st=read('state.json',{v:1,start:START,last:START-Q,runs:0}),from=Math.max(st.last,T-5*86400);if(T<=st.last)return console.log('nothing new');
  if(from>st.last)(st.gaps||=[]).push([st.last,from]);
  const S={open:read('open.json',[]),done:[]},months={};for(const f of fs.existsSync(file('all'))?fs.readdirSync(file('all')).sort():[])if(f.endsWith('.jsonl'))for(const l of fs.readFileSync(file('all/'+f),'utf8').split('\n'))if(l)S.done.push(JSON.parse(l));
  S.open=S.open.map(PRAC.full);S.done=S.done.map(PRAC.full);
  const rwa=new Set((await get('contracts?productType=usdt-futures')).filter(x=>x.isRwa==='YES').map(x=>x.symbol)),A=(await get('tickers?productType=USDT-FUTURES')).filter(x=>x.symbol.endsWith('USDT')&&!rwa.has(x.symbol)&&!STABLE.has(x.symbol.slice(0,-4)));
  const need={BTC:from-7.1*86400,ETH:from-7.1*86400},say=(s,t)=>need[s]=Math.min(need[s]??1e12,t),big=new Set();for(const x of A)if(+x.usdtVolume>=MINV*.7){const s=x.symbol.slice(0,-4);big.add(s);say(s,from-86400)}
  const ripe=S.done.filter(k=>!k.mat&&k.r.w!=='NODATA'&&T>=k.t+PRAC.RIPE&&T-k.t<9.3*86400).slice(0,60);for(const k of ripe){say(k.s,k.t-86400)}
  const late=S.done.filter(k=>JOUR.traded(k)&&!k.af&&T-k.r.at<9*86400&&T>=k.r.at+86400);for(const k of S.open)say(k.s,k.t);for(const k of late)say(k.s,k.r.at);
  const X={},bad=await pool(Object.keys(need),10,async s=>{const n=Math.min(1000,Math.ceil((T-need[s])/Q)+4),c=(await get(`candles?symbol=${encodeURIComponent(s)}USDT&granularity=15m&limit=${n}&endTime=${T*1000}&productType=usdt-futures`)).map(row).filter(num).filter(r=>r[0]+Q<=T).sort((a,b)=>a[0]-b[0]);
    const h=big.has(s)?(await get(`candles?symbol=${encodeURIComponent(s)}USDT&granularity=4H&limit=600&productType=usdt-futures`)).map(row).filter(num).sort((a,b)=>a[0]-b[0]):[];X[s]={c,h}});
  if(!X.BTC?.c.length||bad.length>.1*Object.keys(need).length)throw Error(`too many coins without an answer (${bad.length}): nothing written, the next run takes these hours too`);
  let steps=0,seen=0;for(let t=from+Q;t<=T;t+=Q){seen=step(t,X,S);steps++}
  const seenAt=Math.floor(clock()),tick=Object.fromEntries(A.map(x=>[x.symbol.slice(0,-4),x])),soft=async f=>{try{return await f()}catch{return null}};
  // the originals: before 12:50 UTC on 28 Dec the position was risk-sized; what a card said then is kept beside the $1,000 version
  for(const k of[...S.open,...S.done])if(!k.ver&&!k.o&&k.t<=1798461900)k.o={z:k.id==='STXL1798457400'?660:Math.min(1000,Math.round(10/k.sl/10)*10)};      // checked against a copy of the 43 first cards
  for(const k of late)if(X[k.s]){const a=JOUR.after(k,X[k.s].c);if(a)k.af=a}
  // finished in this run: the same trade on 1-minute candles, and the funding fees
  for(const k of S.done.filter(k=>k.r.f!==undefined&&k.m1===undefined&&T-k.r.at<2*86400).slice(0,40)){const n=Math.ceil((k.r.at-k.t)/60)+1;k.m1=n>1000?null:await soft(async()=>{const c=(await get(`candles?symbol=${encodeURIComponent(k.s)}USDT&granularity=1m&limit=${Math.min(1000,n+1)}&endTime=${k.r.at*1000}&productType=usdt-futures`)).map(row).filter(num).filter(r=>r[0]>=k.t).sort((a,b)=>a[0]-b[0]);if(c[0]?.[0]!==k.t)return null;const q=FAM.sim(FAM.plans(k,k.e,.01).ORIG,c);return q.usd===null?null:{w:q.w,f:q.f,at:q.at+60,usd:+q.usd.toFixed(2)}});
    k.fu=Math.floor(k.r.f/3600)===Math.floor((k.r.at-1)/3600)?0:await soft(async()=>LAB.fees(k,await get(`history-fund-rate?symbol=${encodeURIComponent(k.s)}USDT&productType=usdt-futures&pageSize=100`)));await wait(80)}
  for(const k of S.done)if(k.r.f!==undefined&&k.bt===undefined&&T-k.r.at<2*86400){const b=X.BTC.c,u=LAB.at(b,Math.floor(k.r.f/Q)*Q-Q),v=LAB.at(b,Math.floor((k.r.at-1)/Q)*Q);k.bt=u<0||v<0?null:+(b[v][4]/b[u][4]-1).toFixed(5)}      // Bitcoin during the trade
  // ripe cards: the whole family on the same candles, the way of the price, the diagnosis
  for(const k of ripe){const c=X[k.s]?.c||[],i=LAB.at(c,k.t);if(i<0||LAB.at(c,k.t+8*86400-Q)<0)continue;const w=c.slice(i),a=k.c0?.range??(i>=96?LAB.range(c,i-1,96):null);if(!a)continue;const R=FAM.run(k,k.lo?(k.lo+k.hi)/2:k.e,a,w,FAM.rng(k.t+k.e*1e6));if(!k.lo)delete R.IN2;
    if(k.pub){const h=Math.ceil((k.pub+600)/Q)*Q,q=w.find(r=>r[0]===h),g=k.side;R.HAND=!q||w.some(r=>r[0]<h&&g*((g>0?r[3]:r[2])-k.e)<0)||g*(q[1]-k.e)<=0?{w:'EXPIRED',usd:0}:FAM.sim({...FAM.plans(k,k.e,a).ORIG,t0:h,wait:k.t+86400-h},w)}
    k.fam=Object.fromEntries(Object.entries(R).map(([n,x])=>[n,[x.w,x.usd===null?null:+x.usd.toFixed(2)]]));k.way=LAB.path(k,c,k.t,k.p);if(k.r.f!==undefined)k.out=LAB.path(k,c,k.r.at,k.e);k.mat=T}
  for(const k of S.done)if(k.r.w!=='NODATA')k.dx=LAB.diagnose(k);
  // new cards: what only the moment itself can show (order book, open interest, funding, who trades aggressively), with the time it was looked at
  const oi=read('oi.json',{h:[],o:{}}),hr=Math.floor(T/3600);if(oi.h.at(-1)!==hr){oi.h.push(hr);for(const s of big)(oi.o[s]||=Array(oi.h.length-1).fill(null)).push(+tick[s]?.holdingAmount||null);for(const s in oi.o)while(oi.o[s].length<oi.h.length)oi.o[s].push(null);while(oi.h.length>26){oi.h.shift();for(const s in oi.o)oi.o[s].shift()}for(const s in oi.o)if(oi.o[s].every(x=>x===null))delete oi.o[s]}
  const old=(s,h)=>{const i=oi.h.indexOf(hr-h),x=oi.o[s]?.[i],y=+tick[s]?.holdingAmount;return x>0&&y>0?+(y/x-1).toFixed(4):null};
  for(const k of(S.born||[])){k.made=seenAt;const x=tick[k.s];if(!x)continue;const p=+x.lastPr,[d,u]=await Promise.all([soft(()=>get(`merge-depth?productType=usdt-futures&symbol=${encodeURIComponent(k.s)}USDT&precision=scale0&limit=max`)),soft(()=>get(`taker-buy-sell?symbol=${encodeURIComponent(k.s)}USDT&period=5m`))]),h=(u||[]).sort((a,b)=>a.ts-b.ts).slice(-12),B=h.reduce((a,r)=>a+ +r.buyVolume,0),Z=h.reduce((a,r)=>a+ +r.sellVolume,0);
    k.n0={at:Math.floor(clock()),p,fund:+x.fundingRate||0,oi:Math.round(+x.holdingAmount*p)||null,oi1:old(k.s,1),oi4:old(k.s,4),oi24:old(k.s,24),gap:+x.askPr>0?+((+x.askPr-+x.bidPr)/p).toFixed(5):null,...(d?LAB.book(d,p):{}),buyers:B+Z>0?+(B/(B+Z)).toFixed(3):null};await wait(120)}
  // who gets a place? Four engines, the same list at the same moment: only cards whose order has not been reached, 0.3% to 2% away. sh = learning from ripe cards (shown on the page), fz = frozen, im = learning at once, rd = 20 that choose blindly
  const every=[...S.open,...S.done],ML=PRAC.learn(every.filter(k=>k.mat)),MI=PRAC.learn(every),E=S.open.filter(k=>{const d=PRAC.near(k,+tick[k.s]?.lastPr);return(k.r?.w||'WAIT')==='WAIT'&&T-k.t<=6*3600&&d>=PRAC.MIN&&d<=2*PRAC.MAX}),pubAt=Math.floor(clock())+15;
  for(const k of(S.born||[])){k.pub=pubAt;k.x=+PRAC.expect(ML,k.g).toFixed(2)}
  const seat=(has,score,give)=>{for(const k of PRAC.choose(E.filter(k=>k.ver&&!has(k)),S.open.filter(has),score))give(k)};
  seat(k=>k.sh,k=>PRAC.expect(ML,k.g),k=>{k.sh=1;k.pt=pubAt});seat(k=>k.fz,k=>PRAC.START[k.g],k=>k.fz=1);seat(k=>k.im,k=>PRAC.expect(MI,k.g),k=>k.im=1);
  for(let i=0;i<20;i++)seat(k=>k.rd?.includes(i),k=>FAM.rng(k.t+i*7919+k.id.split('').reduce((a,c)=>a*31+c.charCodeAt(0)|0,7))(),k=>(k.rd||=[]).push(i));
  // the first page of every card, written once and never changed; every line carries the fingerprint of the line before
  if(S.born?.length){fs.mkdirSync(file('born'),{recursive:true});let h=st.hash||'start',out={};for(const k of S.born){const{r,ch,...b}=k,l=JSON.stringify(b);h=createHash('sha256').update(h+l).digest('hex').slice(0,16);(out[new Date(k.t*1000).toISOString().slice(0,7)]??=[]).push(JSON.stringify({...b,h}))}st.hash=h;for(const m in out)fs.appendFileSync(file(`born/${m}.jsonl`),out[m].join('\n')+'\n');for(const k of S.born){delete k.m0;delete k.n0}}      // the market and the order book stay in that record, found by the id
  if(S.movers?.length)fs.appendFileSync(file('movers.jsonl'),S.movers.map(x=>JSON.stringify(x)).join('\n')+'\n');fs.writeFileSync(file('oi.json'),JSON.stringify(oi)+'\n');
  S.done.sort((a,b)=>a.r.at-b.r.at||(a.id<b.id?-1:1));for(const k of S.done)(months[new Date(k.r.at*1000).toISOString().slice(0,7)]??=[]).push(JSON.stringify(k));
  fs.mkdirSync(file('all'),{recursive:true});for(const m in months)fs.writeFileSync(file(`all/${m}.jsonl`),months[m].join('\n')+'\n');
  const K=[...S.open,...S.done],W=S.done.filter(PRAC.won),lab=LAB.summary(K,T,FAM.NAMES,PRAC),wk=Math.floor((T/86400+3)/7);if(st.week!==undefined&&st.week!==wk)fs.appendFileSync(file('weeks.jsonl'),JSON.stringify({t:T,cards:K.length,lab})+'\n');st.week=wk;      // every Monday the numbers of the laboratory are kept
  S.open.sort((a,b)=>b.t-a.t);Object.assign(st,{last:T,runs:st.runs+1,at:Math.round(clock()),coins:big.size,missing:bad});
  fs.writeFileSync(file('open.json'),'[\n'+S.open.map(k=>JSON.stringify(k)).join(',\n')+'\n]\n');fs.writeFileSync(file('state.json'),JSON.stringify(st)+'\n');
  fs.writeFileSync(file('cards.json'),JSON.stringify({v:1,start:st.start,last:T,at:st.at,coins:big.size,missing:bad.length,all:K.length,waiting:S.open.filter(k=>k.r?.w!=='OPEN').length,running:S.open.filter(k=>k.r?.w==='OPEN').length,filled:W.length,sum:+W.reduce((a,k)=>a+k.r.usd,0).toFixed(2),kinds:ML,check:PRAC.check(K),lab,cards:K.filter(k=>k.sh&&T-k.t<400*86400).sort((a,b)=>b.t-a.t)})+'\n');
  console.log(new Date(T*1000).toISOString(),'quarters',steps,'coins',big.size,'no answer',bad.length,'near a level now',seen,'| cards: open',S.open.length,'finished',S.done.length,'shown',K.filter(k=>k.sh).length)}
if(require.main===module)main().catch(e=>{console.error('STOPPED:',e.message);process.exit(1)});
module.exports={step,main};
