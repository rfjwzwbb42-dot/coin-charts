// The laboratory part of the engine (version 2, 28 Dec 2026; docs/LABORATORY.md): what was known when a card was made, what happened to it, and what it can teach. Facts first, explanations only as "maybe".
const Q=900,DAY=86400,r5=x=>x===null||!Number.isFinite(x)?null:+x.toFixed(5),r2=x=>x===null||!Number.isFinite(x)?null:+x.toFixed(2);
const at=(c,u)=>{if(!c.length)return-1;const i=Math.round((u-c[0][0])/Q);return c[i]?.[0]===u?i:c.findIndex(r=>r[0]===u)},ret=(c,i,n)=>i>=n&&c[i-n][0]===c[i][0]-n*Q?c[i][4]/c[i-n][4]-1:null;
const median=a=>{const b=a.filter(Number.isFinite).sort((x,y)=>x-y);return b.length?b[b.length>>1]:null},session=h=>[[0,8,'Asia'],[7,16,'London'],[13,22,'New York']].filter(([a,b])=>h>=a&&h<b).map(x=>x[2]).join('+')||'between';
const range=(c,i,n)=>{let s=0,k=0;for(let j=i;j-3>i-n&&j>=3;j-=4){const q=c.slice(j-3,j+1);s+=(Math.max(...q.map(r=>r[2]))-Math.min(...q.map(r=>r[3])))/q[3][4];k++}return k?s/k:null};

function market(t,X){                            // the whole market at the close of the quarter t, only from candles closed by then
  const o={},A={1:[],4:[],24:[]};for(const s in X){const c=X[s].c,i=at(c,t-Q);if(i<0)continue;for(const h of[1,4,24]){const r=ret(c,i,h*4);if(r!==null)A[h].push(r)}
    if(s==='BTC'||s==='ETH')o[s]={m15:r5(ret(c,i,1)),h1:r5(ret(c,i,4)),h4:r5(ret(c,i,16)),h24:r5(ret(c,i,96)),h72:r5(ret(c,i,288)),d7:r5(ret(c,i,672)),range:r5(range(c,i,96))}}
  for(const h of[1,4,24])o['up'+h]=A[h].length?r2(A[h].filter(x=>x>0).length/A[h].length):null,o['mid'+h]=r5(median(A[h]));o.coins=A[24].length;return o}

function context(k,z,t,X,M,levels){              // one card: everything measurable about the coin and the level at that moment
  const{c,h}=X[k.s],i=at(c,t-Q),g=k.side,p=c[i][4],a=range(c,i,96),r1=ret(c,i,4),r15=ret(c,i,1),r24=ret(c,i,96),L=c.slice(i-95,i+1),hi=Math.max(...L.map(r=>r[2])),lo=Math.min(...L.map(r=>r[3])),H=h.filter(r=>r[0]+14400<=t),n=H.length,rg=x=>x.reduce((s,r)=>s+(r[2]-r[3])/r[4],0)/x.length,l=c[i],w=l[2]-l[3];
  const v=j=>c.slice(i-j+1,i+1).reduce((s,r)=>s+r[5],0),b=X.BTC.c,bi=at(b,t-Q);let cor=null;if(k.s!=='BTC'&&bi>=96&&i>=96){const x=[],y=[];for(let j=0;j<96;j++){x.push(c[i-j][4]/c[i-j-1]?.[4]-1);y.push(b[bi-j][4]/b[bi-j-1]?.[4]-1)}const mx=x.reduce((q,u)=>q+u,0)/96,my=y.reduce((q,u)=>q+u,0)/96;let xy=0,xx=0,yy=0;for(let j=0;j<96;j++){xy+=(x[j]-mx)*(y[j]-my);xx+=(x[j]-mx)**2;yy+=(y[j]-my)**2}cor=xy/Math.sqrt(xx*yy)}
  const D=[];for(const r of H){const u=Math.floor(r[0]/DAY)*DAY,q=D.at(-1);if(q&&q[0]===u){q[2]=Math.max(q[2],r[2]);q[3]=Math.min(q[3],r[3]);q[4]=r[4]}else D.push([u,r[1],r[2],r[3],r[4],0])}const day=D.length>31?levels(D.slice(0,-1)).some(x=>x.k==='zone'&&x.lo<=z.hi*1.005&&x.hi>=z.lo*.995):null,d=new Date(t*1000);
  return{m15:r5(r15),h1:r5(r1),h4:r5(ret(c,i,16)),h24:r5(r24),h72:n>18?r5(p/H[n-19][4]-1):null,d7:n>42?r5(p/H[n-43][4]-1):null,range:r5(a),calm:n>42?r2(rg(H.slice(-6))/rg(H.slice(-42))):null,vol1:r2(v(4)/(v(96)/24)),place:r2((p-lo)/(hi-lo)),strong:M.mid24===null||r24===null?null:r5(r24-M.mid24),btc:r2(cor),
    speed:a?r2(-g*r1/a):null,push:a&&r15!==null?r2(-g*(4*r15-r1)/a):null,wick:w>0?r2((g>0?Math.min(l[1],l[4])-l[3]:l[2]-Math.max(l[1],l[4]))/w):null,zone:r5(z.hi/z.lo-1),turns:z.n,age:r2((t-z.t)/DAY),daily:day,hour:d.getUTCHours(),day:d.getUTCDay(),session:session(d.getUTCHours())}}

// the order book of a coin, deep enough for 2%: Bitget gives 100 prices a side, for big coins that is only 0.03% to 1%. Then the next coarser book is asked too (since 29 Dec 2026; before, 6 of 133 first records were cut off). -> [[bids, asks, how far it reaches]], finest first
async function deep(get,s,need=.02){const o=[];for(const a of['scale0','scale1','scale2']){let d;try{d=await get(`merge-depth?productType=usdt-futures&symbol=${encodeURIComponent(s)}USDT&precision=${a}&limit=max`)}catch{break}if(!d?.bids?.length||!d.asks?.length)break;const B=d.bids.map(r=>[+r[0],r[0]*r[1]]),Z=d.asks.map(r=>[+r[0],r[0]*r[1]]),m=(B[0][0]+Z[0][0])/2,last=o.at(-1);o.push([B,Z,Math.min(1-B.at(-1)[0]/m,Z.at(-1)[0]/m-1),m]);if(o.at(-1)[2]>=need||last&&o.at(-1)[2]<=last[2])break}return o.length?o:null}
// dollars between the prices a and b on one side (1 buy, -1 sell), from the finest book that reaches that far
const money=(o,side,a,b)=>{const m=o[0][3],far=Math.max(Math.abs(a/m-1),Math.abs(b/m-1)),x=o.find(q=>q[2]>=far-1e-9)||o.at(-1);return Math.round(x[side>0?0:1].filter(r=>r[0]>=a&&r[0]<=b).reduce((s,r)=>s+r[1],0))};
const within=(o,side,p,w)=>side>0?money(o,1,p*(1-w),p*(1+w)):money(o,-1,p*(1-w),p*(1+w)),reach=o=>+Math.max(...o.map(x=>x[2])).toFixed(4),biggest=(o,side)=>{const x=o[0][side>0?0:1].filter(r=>Math.abs(r[0]/o[0][3]-1)<=.02).sort((a,b)=>b[1]-a[1])[0];return x?[x[0],Math.round(x[1])]:null};
const book=(o,p)=>({buy1:within(o,1,p,.01),buy2:within(o,1,p,.02),sell1:within(o,-1,p,.01),sell2:within(o,-1,p,.02),reach:reach(o)});
const fees=(k,F)=>{let s=0;for(const x of F||[])if(x[0]>k.r.f&&x[0]<k.r.at)s-=k.side*x[1]*k.z;return r2(s)};      // F = [[time, rate]]: longs pay a rate above 0. A trade that is closed inside a candle does not pay the fee at the end of it

// who hit the market? T = the public trades up to the signal time t (not one second later), newest first: [[time, side 1 buy | -1 sell, $]]; full = the whole hour is there
function trades(T,t){const L=T.filter(x=>x[0]<t&&x[0]>=t-3600),S=(A,f=x=>x[2])=>A.reduce((s,x)=>s+f(x),0),share=A=>{const v=S(A);return v>0?+(S(A.filter(x=>x[1]>0))/v).toFixed(3):null},v=S(L),old=T.length?T.at(-1)[0]:t,R=L.filter(x=>x[0]>=t-900);
  return{to:t,min:L.length?Math.round((t-Math.max(t-3600,T.full?t-3600:old))/60):null,n:L.length,usd:Math.round(v),buy60:share(L),buy15:share(R),big5:v>0?+(S([...L].sort((a,b)=>b[2]-a[2]).slice(0,5))/v).toFixed(3):null}}

// WHEN was each piece of information known? b = a first record. b.av = until when the facts reach: m0, c0 and f0 are closed candles and finished trades up to the signal time t. But nobody HAD them at t: they were read about 45 seconds later.
// known() is the strict time since 30 Dec 2026: the moment the engine really held the group in its hands. made = the candles were read; n0.at is taken after both the order book and the trades have answered; pub = written down, the latest possible moment.
const GROUPS=['m0','c0','f0','n0'],known=b=>{const A=b.av||{plan:b.t,m0:b.t,c0:b.t,...(b.n0?{n0:b.n0.at}:{})},M=b.made||b.pub||Infinity,o={plan:Math.max(A.plan??b.t,M)};for(const g of GROUPS)if(b[g])o[g]=Math.max(A[g]??Infinity,M,g==='f0'?b.n0?.at??b.pub??Infinity:0);return o};
// the four states of a group for a decision at the moment `when` (docs/FUTURE_ALGORITHMS.md section 9): on time = held before the decision; reconstructed = written down later, but made of facts that were final before it; late = seen only after it; missing
const state=(b,when)=>{const K=known(b),A=b.av||{},o={};for(const g of GROUPS)o[g]=!b[g]?'missing':K[g]<=when?'on time':g!=='n0'&&(A[g]??b.t)<=when?'reconstructed':'late';return o};
// the records after the entry (today/: flow, open, books, entries): each line belongs to the quarter T but was written `at`, about a minute later. Only what was written before the decision may be used, so a line of quarter T can move the NEXT quarter at the earliest
const seen=(rows,when)=>rows.filter(r=>r.at<=when);
// THE ONLY DOOR for a model: what was known at the moment `when`. Never read the groups directly. A model that uses the order book (n0) may only be judged on cards that were still waiting at that moment, or the gap itself gives the answer away.
// What is missing is LEFT OUT, never null: in this language null counts as 0 in a sum, something that is not there does not (since 30 Dec 2026). An order book that does not reach 1% or 2% is missing for that width too.
function inputs(b,when){const A=known(b),o={},put=(n,v)=>{if(v!==null&&v!==undefined&&!Number.isNaN(v))o[n]=v},n=b.n0||{},cut=w=>n.reach!==undefined?n.reach<w-1e-4:n.buy1===n.buy2&&n.sell1===n.sell2;for(const g of GROUPS)if(b[g]&&A[g]<=when)for(const q in b[g]){const v=b[g][q];if(v!==null&&typeof v==='object')for(const w in v)put(`${g}.${q}.${w}`,v[w]);else if(!['at','to','tick','reach'].includes(q)&&!(g==='n0'&&/^(buy|sell)1$/.test(q)&&cut(.01))&&!(g==='n0'&&/^(buy|sell)2$/.test(q)&&cut(.02)))put(`${g}.${q}`,v)}return o}
// what should be there and is not
const WANT={'Order book':b=>b.n0?.buy1,'Spread':b=>b.n0?.gap,'Funding rate':b=>b.n0?.fund,'Open interest now':b=>b.n0?.oi,'Open interest against 1 hour ago':b=>b.n0?.oi1,'Open interest against 4 hours ago':b=>b.n0?.oi4,'Open interest against 24 hours ago':b=>b.n0?.oi24,'Buyers against sellers, last hour':b=>b.f0?b.f0.buy60:b.n0?.buyers,'Whole market':b=>b.m0?.mid24,'Bitcoin':b=>b.m0?.BTC?.h24,'Coin: speed and range':b=>b.c0?.speed,'Coin: 7 days':b=>b.c0?.d7,'Coin: link with Bitcoin':b=>b.c0?.btc,'Coin: daily level':b=>b.c0?.daily};
const missing=b=>Object.keys(WANT).filter(w=>{const v=WANT[w](b);return v===null||v===undefined});
const LATE=['Order book','Spread','Funding rate','Open interest now','Open interest against 1 hour ago','Open interest against 4 hours ago','Open interest against 24 hours ago'];      // these come from the look at the live market, not from the signal time
function complete(K,PRAC){const V=K.filter(k=>k.mi),o={};for(const w in WANT){const x={ok:0,late:0,miss:0};for(const k of V){const f=PRAC.fill(k);if(k.mi.includes(w))x.miss++;else if(LATE.includes(w)&&f!==null&&k.na>f)x.late++;else x.ok++}o[w]=x}return{n:V.length,by:o}}

// what one finished card shows. fact = seen in the prices; maybe = a possible reason, never a proof. fam = the family (only when the card is mature), c = candles from the card on
function diagnose(k,PRAC){
  const r=k.r,f=k.fam,F=[],m=[],a=k.af,win=n=>f?.[n]&&f[n][1]!==null&&f[n][0]!=='EXPIRED'?f[n][1]:null;
  const H=k.pub&&r.f!==undefined?PRAC.hand(k):null;if(H&&H.f<(k.pc||k.pub))F.push('Triggered before the card was written down');else if(H&&!H.record)F.push('Triggered within 10 minutes of the record');if(H?.page===false)F.push('On the page too late to place it by hand');
  if(r.w==='EXPIRED'){const x=win('IN1');if(x>0)m.push('Entry a little too far');else if(x!==null&&x<0)m.push('Waiting saved a loss');else F.push('The price never came')}
  if(r.w==='STOP'){if(r.at-r.f<=Q)F.push('Straight through the level');if(r.mf>=2*k.sl)F.push('A gain was given back');if(a){if(a.g)m.push('Stop too close');else if(a.b<=0||a.w<=-3*k.sl)m.push('Wrong direction, the stop helped')}
    if(k.bt!==undefined&&k.bt!==null&&k.side*k.bt<=-.01)m.push('Bitcoin moved against it');if(k.c0?.speed>=2)m.push('Against a very fast move');if(!m.length)m.push('Normal loss or unknown')}
  if(r.w==='TARGET'){F.push(-r.ma<.5*k.sl?'Clean win':-r.ma>.8*k.sl?'Win, but nearly stopped':'Win');if(f?.FAKE?.[1]>0)m.push('Other levels won too: the market did it')}
  if(r.w==='TIME')F.push('No decision in 7 days');return{fact:F,maybe:m}}

function path(k,c,from,e){const o={};for(const[n,s]of[['m15',900],['h1',3600],['h4',14400],['h24',DAY],['h72',3*DAY],['d7',7*DAY]]){const i=at(c,from+s-Q);o[n]=i<0?null:r5(k.side*(c[i][4]/e-1))}return o}

const ENG={learning:'L',frozen:'F',fast:'I',wind:'W'};      // k.en = {L: time, F: time, I: time, W: time, R: [numbers of the blind ones]}: who took the card. Counted since the fair start (state.json, fair): all of them began with five empty places at the same moment
function summary(K,T,NAMES,PRAC,fair){           // the numbers of the laboratory for the page and the reports. Every $ is after costs and funding (PRAC.net)
  const V=K.filter(k=>k.ver>=2),R=V.filter(k=>k.mat),N=PRAC.net,S=L=>{const F=L.filter(k=>k.r?.f!==undefined&&k.r.usd!==undefined&&PRAC.end(k));return{cards:L.length,trades:F.length,won:F.filter(k=>N(k)>0).length,sum:r2(F.reduce((s,k)=>s+N(k),0)),avg:F.length?r2(F.reduce((s,k)=>s+N(k),0)/F.length):null}},o={mature:R.length,days:new Set(R.map(k=>Math.floor(k.t/DAY))).size,fair,engines:{},family:{},notes:{},chances:null};
  // a trade counts for an engine only if the order was triggered in a minute that began after the engine had taken the card (since 30 Dec 2026, before the first ripe card, the same for all)
  const Y=K.filter(k=>k.ver>=3),YR=Y.filter(k=>k.mat),has=(k,n)=>typeof n==='number'?!!k.en?.R?.includes(n):!!k.en?.[n],took=n=>YR.filter(k=>has(k,n)&&!PRAC.void(k,n)),seats=n=>{const L=Y.filter(k=>has(k,n));return{chosen:L.length,open:L.filter(k=>!PRAC.end(k)&&!PRAC.void(k,n)).length}};
  for(const n in ENG)o.engines[n]={...S(took(ENG[n])),...seats(ENG[n])};o.engines.all={...S(YR),chosen:Y.length,open:Y.filter(k=>!PRAC.end(k)).length};
  const x=Array.from({length:20},(_,i)=>({...S(took(i)),...seats(i)})),t=x.filter(s=>s.trades),m1=f=>r2(x.reduce((s,q)=>s+f(q),0)/20);o.engines.random={runs:t.length,avg:t.length?r2(t.reduce((s,q)=>s+q.avg,0)/t.length):null,trades:m1(q=>q.trades),chosen:m1(q=>q.chosen),open:m1(q=>q.open)};
  for(const n of[...NAMES,'HAND','PAGE']){const P=R.filter(k=>k.fam?.[n]?.[1]!=null&&k.fam.ORIG?.[1]!=null);if(P.length)o.family[n]={n:P.length,avg:r2(P.reduce((s,k)=>s+k.fam[n][1],0)/P.length),more:r2(P.reduce((s,k)=>s+k.fam[n][1]-k.fam.ORIG[1],0)/P.length)}}
  for(const k of K)if(PRAC.end(k)&&k.dx)for(const q of['fact','maybe'])for(const w of k.dx[q]||[])(o.notes[w]??={n:0,shown:0,q}).n++,k.sh&&o.notes[w].shown++;
  const C=R.filter(k=>k.pr&&k.r.w!=='NODATA'),F=C.filter(k=>k.r.f!==undefined),avg=(L,f)=>L.length?r2(L.reduce((s,k)=>s+f(k),0)/L.length):null,b=(L,p,y)=>avg(L,k=>(k.pr[p]-y(k))**2),up=k=>+(k.r.mf>=2*k.sl||k.r.w==='TARGET');
  o.chances={cards:C.length,fill:[avg(C,k=>k.pr.fill),avg(C,k=>+(k.r.f!==undefined)),b(C,'fill',k=>+(k.r.f!==undefined))],tp1:[avg(F,k=>k.pr.tp1),avg(F,up),b(F,'tp1',up)],win:[avg(F,k=>k.pr.win),avg(F,k=>+(N(k)>0)),b(F,'win',k=>+(N(k)>0))]};
  // money, one way for everybody: before funding (the official judge), the funding, after it, and the same trades on 1-minute prices
  const D=K.filter(PRAC.won),m=D.filter(k=>k.m1);o.money={trades:D.length,gross:r2(D.reduce((s,k)=>s+k.r.usd,0)),funding:r2(D.reduce((s,k)=>s+(k.fu||0),0)),net:r2(D.reduce((s,k)=>s+N(k),0)),nofund:D.filter(k=>k.fu===null||k.fu===undefined).length};
  const live=K.filter(k=>!k.sh&&k.r?.w==='OPEN'&&Number.isFinite(k.r.usd));o.hidden={open:live.length,sum:r2(live.reduce((s,k)=>s+k.r.usd,0))};      // hidden cards that are still running, at their last price (since 1 Jan 2027, display only): finished trades alone look too bad, because losers finish first
  o.minute={n:m.length,other:m.filter(k=>k.m1.w!==k.r.w).length,not:D.length-m.length,sum15:r2(m.reduce((s,k)=>s+k.r.usd,0)),sum1:r2(m.reduce((s,k)=>s+k.m1.usd,0))};
  // by hand: only triggered cards say something. record = as if every card had been shown at once; page = cards that really stood on the page
  const h=V.filter(k=>k.pub&&k.r?.f!==undefined).map(PRAC.hand),p=h.filter(x=>x.page!==null);o.hand={n:h.length,record:h.filter(x=>x.record).length,before:V.filter(k=>k.pub&&k.r?.f!==undefined&&PRAC.fill(k)<(k.pc||k.pub)).length,shown:p.length,page:p.filter(x=>x.page).length};
  const ed=K.filter(k=>k.mat&&PRAC.won(k)),ok=ed.filter(PRAC.could);o.teach={yes:ok.length,no:ed.length-ok.length,waiting:K.filter(k=>!k.mat&&PRAC.won(k)&&!PRAC.could(k)).length,void:Y.reduce((s,k)=>s+[...Object.values(ENG),...(k.en?.R||[])].filter(n=>has(k,n)&&PRAC.void(k,n)).length,0)};      // which ripe trades teach the engine of the page; void = places that came after the trigger
  o.data=complete(Y,PRAC);      // cards of version 3: the older ones had no trades and no history of open interest, that cannot be repaired
  return o}
module.exports={market,context,book,deep,money,within,reach,biggest,fees,trades,inputs,known,state,seen,missing,complete,diagnose,path,summary,at,range};
