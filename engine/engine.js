// The card engine (28 Dec 2026): makes, judges and learns from the signal cards day and night, without a phone. node engine/engine.js <folder of the data branch>
// Same rules and same files as the page (levels.js, paper.js, practice.js, journal.js). It looks at every closed quarter of an hour since its last run, so a late run loses nothing and gives the same cards.
// Only public prices of Bitget futures. No keys, no orders, no money: practice.
const fs=require('fs'),path=require('path'),near=f=>require(fs.existsSync(path.join(__dirname,f))?path.join(__dirname,f):path.join(__dirname,'..',f)),{levels,choose}=near('levels.js'),PAPER=near('paper.js'),PRAC=near('practice.js'),JOUR=near('journal.js'),FAM=near('family.js'),LAB=near('lab.js'),TAPE=near('tape.js'),CODE=(process.env.GITHUB_SHA||'').slice(0,7)||null,{createHash}=require('crypto'),VER=3;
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
    for(const[z,o,side]of[[f('S1'),f('R1'),1],[f('R1'),f('S1'),-1]]){const P=z&&PRAC.plan(side,z,o);if(z&&!P){const d=PRAC.near({side,e:side>0?z.hi:z.lo},p);if(d>=PRAC.MIN&&d<=PRAC.MAX)(S.near||=[]).push({t,s,side,p,lo:z.lo,hi:z.hi,n:z.n,next:o?[o.lo,o.hi]:null,v:Math.round(v),why:PRAC.why(side,z,o)})}
      if(P)C.push({zo:z,s,side,...P,p,ch:p/c[i-96][4]-1,v:Math.round(v),n:z.n})}}
  const N=PRAC.fresh(C,[...S.open,...S.done],t,btc);if(N.length){const M=LAB.market(t,X);for(const k of N){const z=C.find(c=>c.s===k.s&&c.side===k.side).zo,h=PRAC.CHANCE[k.g];Object.assign(k,{b:+k.b.toFixed(5),c:+k.c.toFixed(5),ver:VER,code:CODE,lo:z.lo,hi:z.hi,pr:{fill:h[0],tp1:h[1],win:h[2]},m0:M,c0:LAB.context(k,z,t,X,M,levels)})}}S.open.push(...N);(S.born||=[]).push(...N);
  if(t%86400===0)for(const s in X){const c=X[s].c,i=at(c,t-Q);if(i<96||c[i-96][0]!==t-Q-86400)continue;const m=c[i][4]/c[i-96][4]-1;if(Math.abs(m)>=.2){let v=0;for(let j=i-95;j<=i;j++)v+=c[j][5];(S.movers||=[]).push({t,s,move:+m.toFixed(4),v:Math.round(v),cards:[...S.open,...S.done].filter(k=>k.s===s&&k.t>t-86400&&k.t<=t).map(k=>[k.id,k.side,k.r?.w||'WAIT'])})}}
  return C.length}

async function main(){
  const clock=()=>+process.env.NOW||Date.now()/1000,st=read('state.json',{v:1,start:START,last:START-Q,runs:0}),early=st.last+Q+25-clock();if(!process.env.NOW&&early>0&&early<=900)await wait(early*1000);      // this quarter is done already: wait for the end of the next one, then every card is written down about a minute after its signal
  const now=clock(),T=Math.floor((now-20)/Q)*Q,from=Math.max(st.last,T-5*86400);if(T<=st.last)return console.log('nothing new');
  if(from>st.last)(st.gaps||=[]).push([st.last,from]);
  const S={open:read('open.json',[]),done:[]},months={};for(const f of fs.existsSync(file('all'))?fs.readdirSync(file('all')).sort():[])if(f.endsWith('.jsonl'))for(const l of fs.readFileSync(file('all/'+f),'utf8').split('\n'))if(l)S.done.push(JSON.parse(l));
  S.open=S.open.map(PRAC.full);S.done=S.done.map(PRAC.full);
  const CT=await get('contracts?productType=usdt-futures'),rwa=new Set(CT.filter(x=>x.isRwa==='YES').map(x=>x.symbol)),A=(await get('tickers?productType=USDT-FUTURES')).filter(x=>x.symbol.endsWith('USDT')&&!rwa.has(x.symbol)&&!STABLE.has(x.symbol.slice(0,-4)));
  const tickAt=Math.floor(clock()),need={BTC:from-7.1*86400,ETH:from-7.1*86400},say=(s,t)=>need[s]=Math.min(need[s]??1e12,t),big=new Set();for(const x of A)if(+x.usdtVolume>=MINV*.7){const s=x.symbol.slice(0,-4);big.add(s);say(s,from-86400)}
  const ripe=S.done.filter(k=>!k.mat&&k.r.w!=='NODATA'&&T>=k.t+PRAC.RIPE&&T-k.t<9.3*86400).slice(0,30);for(const k of ripe){say(k.s,k.t-86400)}
  const late=S.done.filter(k=>JOUR.traded(k)&&!k.af&&T-k.r.at<9*86400&&T>=k.r.at+86400);for(const k of S.open)say(k.s,k.t);for(const k of late)say(k.s,k.r.at);
  const X={},bad=await pool(Object.keys(need),10,async s=>{const n=Math.min(1000,Math.ceil((T-need[s])/Q)+4),c=(await get(`candles?symbol=${encodeURIComponent(s)}USDT&granularity=15m&limit=${n}&endTime=${T*1000}&productType=usdt-futures`)).map(row).filter(num).filter(r=>r[0]+Q<=T).sort((a,b)=>a[0]-b[0]);
    const h=big.has(s)?(await get(`candles?symbol=${encodeURIComponent(s)}USDT&granularity=4H&limit=600&productType=usdt-futures`)).map(row).filter(num).sort((a,b)=>a[0]-b[0]):[];X[s]={c,h}});
  if(!X.BTC?.c.length||bad.length>.1*Object.keys(need).length)throw Error(`too many coins without an answer (${bad.length}): nothing written, the next run takes these hours too`);
  let steps=0,seen=0;for(let t=from+Q;t<=T;t+=Q){seen=step(t,X,S);steps++}
  const seenAt=Math.floor(clock()),tick=Object.fromEntries(A.map(x=>[x.symbol.slice(0,-4),x])),soft=async f=>{try{return await f()}catch{return null}};
  // when did the run before really publish? (time of its commit): the true time of its new cards and new places
  const pushed=+process.env.SEEN||0;if(pushed)for(const k of[...S.open,...S.done])if(k.ver>=3){if(k.pub&&!k.pc&&!S.born?.includes(k))k.pc=pushed;if(k.pt&&!k.ps)k.ps=pushed}
  // new cards first, every second counts: what only the moment itself can show (order book, open interest, funding), with the time it was looked at, and who bought and sold until the signal
  const oi=read('oi.json',{h:[],o:{}}),hr=Math.floor(T/3600);if(oi.h.at(-1)!==hr){oi.h.push(hr);for(const s of big)(oi.o[s]||=Array(oi.h.length-1).fill(null)).push(+tick[s]?.holdingAmount||null);for(const s in oi.o)while(oi.o[s].length<oi.h.length)oi.o[s].push(null);while(oi.h.length>26){oi.h.shift();for(const s in oi.o)oi.o[s].shift()}for(const s in oi.o)if(oi.o[s].every(x=>x===null))delete oi.o[s]}
  const old=(s,h)=>{const i=oi.h.indexOf(hr-h),x=oi.o[s]?.[i],y=+tick[s]?.holdingAmount;return x>0&&y>0?+(y/x-1).toFixed(4):null},nr=x=>x!==undefined&&x!==null&&x!==''&&Number.isFinite(+x)?+x:null;
  const tape=async(s,t)=>{const L=[];let id='';for(let i=0;i<4;i++){const d=await get(`fills-history?symbol=${encodeURIComponent(s)}USDT&productType=usdt-futures&limit=1000&startTime=${(t-3600)*1000}&endTime=${t*1000-1}${id&&'&idLessThan='+id}`)||[];for(const x of d)L.push([x.ts/1000,x.side.toLowerCase()==='buy'?1:-1,x.size*x.price]);if(d.length<1000){L.full=true;break}id=d.at(-1).tradeId;await wait(60)}return L};      // every coin has this; Bitget's own buy/sell count exists only for a few big ones
  await pool(S.born||[],3,async k=>{k.made=seenAt;k.av={plan:k.t,m0:k.t,c0:k.t};const x=tick[k.s],[d,u]=await Promise.all([soft(()=>get(`merge-depth?productType=usdt-futures&symbol=${encodeURIComponent(k.s)}USDT&precision=scale0&limit=max`)),soft(()=>tape(k.s,k.t))]);if(u){k.f0=LAB.trades(u,k.t);k.av.f0=k.t}
    if(x){const p=+x.lastPr;k.n0={at:Math.floor(clock()),tick:tickAt,p,fund:nr(x.fundingRate),oi:Math.round(+x.holdingAmount*p)||null,oi1:old(k.s,1),oi4:old(k.s,4),oi24:old(k.s,24),gap:+x.askPr>0?+((+x.askPr-+x.bidPr)/p).toFixed(5):null,...(d?LAB.book(d,p):{})};k.av.n0=k.n0.at}
    k.mi=LAB.missing(k);if(k.n0)k.na=k.n0.at});
  // the originals: before 12:50 UTC on 28 Dec the position was risk-sized; what a card said then is kept beside the $1,000 version
  for(const k of[...S.open,...S.done])if(!k.ver&&!k.o&&k.t<=1798461900)k.o={z:k.id==='STXL1798457400'?660:Math.min(1000,Math.round(10/k.sl/10)*10)};      // checked against a copy of the 43 first cards
  for(const k of late)if(X[k.s]){const a=JOUR.after(k,X[k.s].c);if(a)k.af=a}
  // finished trades: the same trade on 1-minute candles, however long it was (1,000 minutes a question, 7 days = 11 questions), and the funding fees. What gets no answer is asked again in the next run
  let ask=150;const minutes=async(s,a,b)=>{const m=new Map();let done=false;for(let e=b;!done&&ask>0;){ask--;const L=(await get(`candles?symbol=${encodeURIComponent(s)}USDT&granularity=1m&limit=1000&endTime=${e*1000}&productType=usdt-futures`)).map(row).filter(num).filter(r=>r[0]>=a&&r[0]<b);const n=L.length?Math.min(...L.map(r=>r[0])):a;for(const r of L)m.set(r[0],r);done=n<=a||n>=e;e=n;await wait(70)}return Object.assign([...m.values()].sort((x,y)=>x[0]-y[0]),{done})};
  const rates=async(s,a)=>{const o=[];for(let p=1;p<=4;p++){ask--;const L=await get(`history-fund-rate?symbol=${encodeURIComponent(s)}USDT&productType=usdt-futures&pageSize=100&pageNo=${p}`)||[];for(const x of L)o.push([+x.fundingTime/1000,+x.fundingRate]);if(L.length<100||o.at(-1)[0]<=a)break;await wait(70)}return o.sort((x,y)=>x[0]-y[0])};
  for(const k of S.open)if(k.r?.f&&!k.fm&&ask>0)await soft(async()=>{const c=await minutes(k.s,k.r.f,k.r.f+Q),x=c.find(r=>k.side>0?r[3]<k.e*.9995:r[2]>k.e*1.0005);if(x)k.fm=x[0]});      // running trades: the minute of the entry
  for(const k of S.done)if(k.r.f!==undefined&&T-k.r.at<9*86400&&ask>0){
    if(!k.m1)await soft(async()=>{const c=await minutes(k.s,k.t,k.r.at),gone=Math.round((k.r.at-k.t)/60)-c.length;if(!c.done||!c.length||gone&&T-k.r.at<86400)return;const q=FAM.sim(FAM.plans(k,k.e,.01).ORIG,c),g=gone?{gone}:{};      // still open at the official end: 'TIME' when the official judge closed it by time (his 7 days start with the candle, not with the minute)
      k.m1=q.usd!==null&&q.w!=='EXPIRED'?{w:q.w,f:q.f,at:q.w==='TIME'?q.at:q.at+60,usd:+q.usd.toFixed(2),...g}:q.f?{w:k.r.w==='TIME'?'TIME':'OPEN',f:q.f,at:k.r.at,usd:+PAPER.usd(k,c.at(-1)[4]).toFixed(2),...g}:{w:'WAIT',usd:0,...g}});
    if(k.fv!==2)await soft(async()=>{k.fu=Math.ceil((k.r.f+1)/3600)*3600>=k.r.at?0:LAB.fees(k,await rates(k.s,k.r.f));k.fv=2})}
  for(const k of S.done)if(k.r.f!==undefined&&k.bt===undefined&&T-k.r.at<2*86400){const b=X.BTC.c,u=LAB.at(b,Math.floor(k.r.f/Q)*Q-Q),v=LAB.at(b,Math.floor((k.r.at-1)/Q)*Q);k.bt=u<0||v<0?null:+(b[v][4]/b[u][4]-1).toFixed(5)}      // Bitcoin during the trade
  // ripe cards: the whole family on the same candles, the way of the price, the diagnosis
  for(const k of ripe){const c=X[k.s]?.c||[],i=LAB.at(c,k.t);if(i<0||LAB.at(c,k.t+8*86400-Q)<0)continue;const w=c.slice(i),a=k.c0?.range??(i>=96?LAB.range(c,i-1,96):null);if(!a)continue;const F=await soft(()=>rates(k.s,k.t));if(!F)continue;const R=FAM.run(k,k.lo?(k.lo+k.hi)/2:k.e,a,w,FAM.rng(k.t+k.e*1e6),F);if(!k.lo)delete R.IN2;
    const hand=x=>{const h=Math.ceil(x/Q)*Q,q=w.find(r=>r[0]===h),g=k.side;return!q||w.some(r=>r[0]<h&&g*((g>0?r[3]:r[2])-k.e)<0)||g*(q[1]-k.e)<=0?{w:'EXPIRED',usd:0}:FAM.sim({...FAM.plans(k,k.e,a,F).ORIG,t0:h,wait:k.t+86400-h},w)},H=PRAC.hand(k);
    if(k.pub)R.HAND=hand((k.pc||k.pub)+PRAC.ACT);if(H.see)R.PAGE=hand(H.see+PRAC.ACT);
    k.fam=Object.fromEntries(Object.entries(R).map(([n,x])=>[n,[x.w,x.usd===null?null:+x.usd.toFixed(2)]]));k.way=LAB.path(k,c,k.t,k.p);if(k.r.f!==undefined)k.out=LAB.path(k,c,k.r.at,k.e);k.mat=T}
  for(const k of S.done)if(k.r.w!=='NODATA')k.dx=LAB.diagnose(k,PRAC);
  const blank=[...S.open,...S.done].filter(k=>k.ver===2&&!k.mi);if(blank.length){const M=new Map();for(const f of fs.existsSync(file('born'))?fs.readdirSync(file('born')):[])for(const l of fs.readFileSync(file('born/'+f),'utf8').split('\n'))if(l){const b=JSON.parse(l);M.set(b.id,b)}for(const k of blank){const b=M.get(k.id);k.mi=b?LAB.missing(b):[];k.na=b?.n0?.at}}      // cards of version 2: once, from their first record
  // who gets a place? The same list at the same moment for everybody: only cards of this version whose order has not been reached, 0.3% to 2% away. Everybody started with five empty places at the fair start (st.fair) and has the same rules: 5 open, 3 on one side, 1 per coin.
  // en.L = learning from ripe cards (on the page: sh), en.F = frozen, en.I = learning at once, en.W = with Bitcoin, en.R = the 20 that choose blindly
  st.fair??=T;const every=[...S.open,...S.done],ML=PRAC.learn(every.filter(k=>k.mat)),MI=PRAC.learn(every),E=S.open.filter(k=>{const d=PRAC.near(k,+tick[k.s]?.lastPr);return k.ver>=3&&(k.r?.w||'WAIT')==='WAIT'&&T-k.t<=6*3600&&d>=PRAC.MIN&&d<=2*PRAC.MAX}),pubAt=Math.floor(clock())+10;
  for(const k of(S.born||[])){k.pub=pubAt;k.x=+PRAC.expect(ML,k.g).toFixed(2)}
  const seat=(has,score,give,may=()=>true)=>{for(const k of PRAC.choose(E.filter(k=>!has(k)&&may(k)),S.open.filter(has),score)){k.en||={};give(k)}};
  seat(k=>k.en?.L,k=>PRAC.expect(ML,k.g),k=>{k.en.L=pubAt;k.sh=1;k.pt=pubAt});seat(k=>k.en?.F,k=>PRAC.START[k.g],k=>k.en.F=pubAt);seat(k=>k.en?.I,k=>PRAC.expect(MI,k.g),k=>k.en.I=pubAt);seat(k=>k.en?.W,k=>PRAC.START[k.g],k=>k.en.W=pubAt,PRAC.wind);
  for(let i=0;i<20;i++)seat(k=>k.en?.R?.includes(i),k=>FAM.rng(k.t+i*7919+k.id.split('').reduce((a,c)=>a*31+c.charCodeAt(0)|0,7))(),k=>(k.en.R||=[]).push(i));
  // the first page of every card, written once and never changed; every line carries the fingerprint of the line before
  if(S.born?.length){fs.mkdirSync(file('born'),{recursive:true});let h=st.hash||'start',out={};for(const k of S.born){const{r,ch,...b}=k,l=JSON.stringify(b);h=createHash('sha256').update(h+l).digest('hex').slice(0,16);(out[new Date(k.t*1000).toISOString().slice(0,7)]??=[]).push(JSON.stringify({...b,h}))}st.hash=h;for(const m in out)fs.appendFileSync(file(`born/${m}.jsonl`),out[m].join('\n')+'\n');for(const k of S.born){delete k.m0;delete k.n0;delete k.f0;delete k.av}}      // the market and the order book stay in that record, found by the id
  if(S.movers?.length)fs.appendFileSync(file('movers.jsonl'),S.movers.map(x=>JSON.stringify(x)).join('\n')+'\n');fs.writeFileSync(file('oi.json'),JSON.stringify(oi)+'\n');
  // the memory for later algorithms: it may fail or be slow, the cards go out anyway. After the first records: it must not touch them
  let memo=[];try{memo=await Promise.race([TAPE({D,T,A,C:CT,X,S,E,every,ML,MI,FAM,PRAC,get,pool,soft,trades:LAB.trades,clock,code:CODE,fills:tape}),new Promise(r=>setTimeout(()=>r(['slower than 45 seconds']),45000).unref())])}catch(e){memo=[e.message]}if(memo.length)console.log('memory:',memo.join(' | '));st.memo=memo.length?memo:undefined;
  S.done.sort((a,b)=>a.r.at-b.r.at||(a.id<b.id?-1:1));for(const k of S.done)(months[new Date(k.r.at*1000).toISOString().slice(0,7)]??=[]).push(JSON.stringify(k));
  fs.mkdirSync(file('all'),{recursive:true});for(const m in months)fs.writeFileSync(file(`all/${m}.jsonl`),months[m].join('\n')+'\n');
  const K=[...S.open,...S.done],W=S.done.filter(PRAC.won),lab=LAB.summary(K,T,FAM.NAMES,PRAC,st.fair),wk=Math.floor((T/86400+3)/7);if(st.week!==undefined&&st.week!==wk)fs.appendFileSync(file('weeks.jsonl'),JSON.stringify({t:T,cards:K.length,lab})+'\n');st.week=wk;      // every Monday the numbers of the laboratory are kept
  S.open.sort((a,b)=>b.t-a.t);Object.assign(st,{last:T,runs:st.runs+1,at:Math.round(clock()),coins:big.size,missing:bad});
  fs.writeFileSync(file('open.json'),'[\n'+S.open.map(k=>JSON.stringify(k)).join(',\n')+'\n]\n');fs.writeFileSync(file('state.json'),JSON.stringify(st)+'\n');
  fs.writeFileSync(file('cards.json'),JSON.stringify({v:1,start:st.start,last:T,at:st.at,coins:big.size,missing:bad.length,all:K.length,waiting:S.open.filter(k=>k.r?.w!=='OPEN').length,running:S.open.filter(k=>k.r?.w==='OPEN').length,filled:W.length,sum:+W.reduce((a,k)=>a+PRAC.net(k),0).toFixed(2),kinds:ML,check:PRAC.check(K),lab,cards:K.filter(k=>k.sh&&T-k.t<400*86400).sort((a,b)=>b.t-a.t)})+'\n');
  console.log(new Date(T*1000).toISOString(),'quarters',steps,'coins',big.size,'no answer',bad.length,'near a level now',seen,'| cards: open',S.open.length,'finished',S.done.length,'shown',K.filter(k=>k.sh).length)}
if(require.main===module)main().then(()=>process.exit(0)).catch(e=>{console.error('STOPPED:',e.message);process.exit(1)});
module.exports={step,main};
