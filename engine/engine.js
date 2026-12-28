// The card engine (28 Dec 2026): makes, judges and learns from the signal cards day and night, without a phone. node engine/engine.js <folder of the data branch>
// Same rules and same files as the page (levels.js, paper.js, practice.js, journal.js). It looks at every closed quarter of an hour since its last run, so a late run loses nothing and gives the same cards.
// Only public prices of Bitget futures. No keys, no orders, no money: practice.
const fs=require('fs'),path=require('path'),near=f=>require(fs.existsSync(path.join(__dirname,f))?path.join(__dirname,f):path.join(__dirname,'..',f)),{levels,choose}=near('levels.js'),PAPER=near('paper.js'),PRAC=near('practice.js'),JOUR=near('journal.js');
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
    for(const[z,o,side]of[[f('S1'),f('R1'),1],[f('R1'),f('S1'),-1]]){const P=z&&PRAC.plan(side,z,o);if(P)C.push({s,side,...P,p,ch:p/c[i-96][4]-1,v:Math.round(v),n:z.n})}}
  const N=PRAC.fresh(C,[...S.open,...S.done],t,btc);for(const k of N){k.b=+k.b.toFixed(5);k.c=+k.c.toFixed(5)}S.open.push(...N);return C.length}

async function main(){
  const now=+process.env.NOW||Date.now()/1000,T=Math.floor((now-20)/Q)*Q,st=read('state.json',{v:1,start:START,last:START-Q,runs:0}),from=Math.max(st.last,T-5*86400);if(T<=st.last)return console.log('nothing new');
  if(from>st.last)(st.gaps||=[]).push([st.last,from]);
  const S={open:read('open.json',[]),done:[]},months={};for(const f of fs.existsSync(file('all'))?fs.readdirSync(file('all')).sort():[])if(f.endsWith('.jsonl'))for(const l of fs.readFileSync(file('all/'+f),'utf8').split('\n'))if(l)S.done.push(JSON.parse(l));
  S.open=S.open.map(PRAC.full);S.done=S.done.map(PRAC.full);
  const rwa=new Set((await get('contracts?productType=usdt-futures')).filter(x=>x.isRwa==='YES').map(x=>x.symbol)),A=(await get('tickers?productType=USDT-FUTURES')).filter(x=>x.symbol.endsWith('USDT')&&!rwa.has(x.symbol)&&!STABLE.has(x.symbol.slice(0,-4)));
  const need={BTC:from-86400},say=(s,t)=>need[s]=Math.min(need[s]??1e12,t),big=new Set();for(const x of A)if(+x.usdtVolume>=MINV*.7){const s=x.symbol.slice(0,-4);big.add(s);say(s,from-86400)}
  const late=S.done.filter(k=>JOUR.traded(k)&&!k.af&&T-k.r.at<9*86400&&T>=k.r.at+86400);for(const k of S.open)say(k.s,k.t);for(const k of late)say(k.s,k.r.at);
  const X={},bad=await pool(Object.keys(need),10,async s=>{const n=Math.min(1000,Math.ceil((T-need[s])/Q)+4),c=(await get(`candles?symbol=${encodeURIComponent(s)}USDT&granularity=15m&limit=${n}&endTime=${T*1000}&productType=usdt-futures`)).map(row).filter(num).filter(r=>r[0]+Q<=T).sort((a,b)=>a[0]-b[0]);
    const h=big.has(s)?(await get(`candles?symbol=${encodeURIComponent(s)}USDT&granularity=4H&limit=600&productType=usdt-futures`)).map(row).filter(num).sort((a,b)=>a[0]-b[0]):[];X[s]={c,h}});
  if(!X.BTC?.c.length||bad.length>.1*Object.keys(need).length)throw Error(`too many coins without an answer (${bad.length}): nothing written, the next run takes these hours too`);
  let steps=0,seen=0;for(let t=from+Q;t<=T;t+=Q){seen=step(t,X,S);steps++}
  for(const k of late)if(X[k.s]){const a=JOUR.after(k,X[k.s].c);if(a)k.af=a}
  S.done.sort((a,b)=>a.r.at-b.r.at||(a.id<b.id?-1:1));for(const k of S.done)(months[new Date(k.r.at*1000).toISOString().slice(0,7)]??=[]).push(JSON.stringify(k));
  fs.mkdirSync(file('all'),{recursive:true});for(const m in months)fs.writeFileSync(file(`all/${m}.jsonl`),months[m].join('\n')+'\n');
  const K=[...S.open,...S.done],W=S.done.filter(PRAC.won);S.open.sort((a,b)=>b.t-a.t);Object.assign(st,{last:T,runs:st.runs+1,at:Math.round(Date.now()/1000),coins:big.size,missing:bad});
  fs.writeFileSync(file('open.json'),'[\n'+S.open.map(k=>JSON.stringify(k)).join(',\n')+'\n]\n');fs.writeFileSync(file('state.json'),JSON.stringify(st)+'\n');
  fs.writeFileSync(file('cards.json'),JSON.stringify({v:1,start:st.start,last:T,at:st.at,coins:big.size,missing:bad.length,all:K.length,waiting:S.open.filter(k=>k.r?.w!=='OPEN').length,running:S.open.filter(k=>k.r?.w==='OPEN').length,filled:W.length,sum:+W.reduce((a,k)=>a+k.r.usd,0).toFixed(2),kinds:PRAC.learn(K),check:PRAC.check(K),cards:K.filter(k=>k.sh&&T-k.t<400*86400).sort((a,b)=>b.t-a.t)})+'\n');
  console.log(new Date(T*1000).toISOString(),'quarters',steps,'coins',big.size,'no answer',bad.length,'near a level now',seen,'| cards: open',S.open.length,'finished',S.done.length,'shown',K.filter(k=>k.sh).length)}
if(require.main===module)main().catch(e=>{console.error('STOPPED:',e.message);process.exit(1)});
module.exports={step};
