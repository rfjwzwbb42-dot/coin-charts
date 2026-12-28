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

const book=(d,p)=>{const S=(L,f)=>Math.round((L||[]).map(r=>[+r[0],+r[1]]).filter(r=>f(r[0])).reduce((s,r)=>s+r[0]*r[1],0));return{buy1:S(d.bids,x=>x>=p*.99),buy2:S(d.bids,x=>x>=p*.98),sell1:S(d.asks,x=>x<=p*1.01),sell2:S(d.asks,x=>x<=p*1.02)}};
const fees=(k,F)=>{let s=0;for(const x of F||[]){const t=+x.fundingTime/1000;if(t>k.r.f&&t<=k.r.at)s-=k.side*+x.fundingRate*k.z}return r2(s)};      // funding: longs pay when the rate is above 0

// what one finished card shows. fact = seen in the prices; maybe = a possible reason, never a proof. fam = the family (only when the card is mature), c = candles from the card on
function diagnose(k){
  const r=k.r,f=k.fam,F=[],m=[],a=k.af,win=n=>f?.[n]&&f[n][1]!==null&&f[n][0]!=='EXPIRED'?f[n][1]:null;
  if(k.pub&&r.f!==undefined&&(k.m1?.f??r.f)<k.pub+600)F.push('Too fast for a hand');
  if(r.w==='EXPIRED'){const x=win('IN1');if(x>0)m.push('Entry a little too far');else if(x!==null&&x<0)m.push('Waiting saved a loss');else F.push('The price never came')}
  if(r.w==='STOP'){if(r.at-r.f<=Q)F.push('Straight through the level');if(r.mf>=2*k.sl)F.push('A gain was given back');if(a){if(a.g)m.push('Stop too close');else if(a.b<=0||a.w<=-3*k.sl)m.push('Wrong direction, the stop helped')}
    if(k.bt!==undefined&&k.bt!==null&&k.side*k.bt<=-.01)m.push('Bitcoin moved against it');if(k.c0?.speed>=2)m.push('Against a very fast move');if(!m.length)m.push('Normal loss or unknown')}
  if(r.w==='TARGET'){F.push(-r.ma<.5*k.sl?'Clean win':-r.ma>.8*k.sl?'Win, but nearly stopped':'Win');if(f?.FAKE?.[1]>0)m.push('Other levels won too: the market did it')}
  if(r.w==='TIME')F.push('No decision in 7 days');return{fact:F,maybe:m}}

function path(k,c,from,e){const o={};for(const[n,s]of[['m15',900],['h1',3600],['h4',14400],['h24',DAY],['h72',3*DAY],['d7',7*DAY]]){const i=at(c,from+s-Q);o[n]=i<0?null:r5(k.side*(c[i][4]/e-1))}return o}

function summary(K,T,NAMES,PRAC){                // the numbers of the laboratory for the page and the reports
  const V=K.filter(k=>k.ver>=2),R=V.filter(k=>k.mat),net=k=>k.r.usd+(k.fu||0),S=L=>{const F=L.filter(k=>k.r?.f!==undefined&&k.r.usd!==undefined&&PRAC.end(k));return{cards:L.length,trades:F.length,won:F.filter(k=>k.r.usd>0).length,sum:r2(F.reduce((s,k)=>s+net(k),0)),avg:F.length?r2(F.reduce((s,k)=>s+net(k),0)/F.length):null}},o={mature:R.length,days:new Set(R.map(k=>Math.floor(k.t/DAY))).size,engines:{},family:{},notes:{},chances:null};
  o.engines={learning:S(R.filter(k=>k.sh)),frozen:S(R.filter(k=>k.fz)),fast:S(R.filter(k=>k.im)),all:S(R)};const x=Array.from({length:20},(_,i)=>S(R.filter(k=>k.rd?.includes(i)))).filter(s=>s.trades);o.engines.random={runs:x.length,avg:x.length?r2(x.reduce((s,q)=>s+q.avg,0)/x.length):null,trades:x.length?Math.round(x.reduce((s,q)=>s+q.trades,0)/x.length):0};
  for(const n of[...NAMES,'HAND']){const P=R.filter(k=>k.fam?.[n]?.[1]!=null&&k.fam.ORIG?.[1]!=null);if(P.length)o.family[n]={n:P.length,avg:r2(P.reduce((s,k)=>s+k.fam[n][1],0)/P.length),more:r2(P.reduce((s,k)=>s+k.fam[n][1]-k.fam.ORIG[1],0)/P.length)}}
  for(const k of K)if(PRAC.end(k)&&k.dx)for(const q of['fact','maybe'])for(const w of k.dx[q]||[])(o.notes[w]??={n:0,shown:0,q}).n++,k.sh&&o.notes[w].shown++;
  const C=R.filter(k=>k.pr&&k.r.w!=='NODATA'),F=C.filter(k=>k.r.f!==undefined),avg=(L,f)=>L.length?r2(L.reduce((s,k)=>s+f(k),0)/L.length):null,b=(L,p,y)=>avg(L,k=>(k.pr[p]-y(k))**2);
  o.chances={cards:C.length,fill:[avg(C,k=>k.pr.fill),avg(C,k=>+(k.r.f!==undefined)),b(C,'fill',k=>+(k.r.f!==undefined))],tp1:[avg(F,k=>k.pr.tp1),avg(F,k=>+(k.r.mf>=2*k.sl||k.r.w==='TARGET')),b(F,'tp1',k=>+(k.r.mf>=2*k.sl||k.r.w==='TARGET'))],win:[avg(F,k=>k.pr.win),avg(F,k=>+(k.r.usd>0)),b(F,'win',k=>+(k.r.usd>0))]};
  const m=K.filter(k=>k.m1);o.minute={n:m.length,other:m.filter(k=>k.m1.w!==k.r.w).length};const h=V.filter(k=>k.pub&&(k.r?.f!==undefined||PRAC.end(k)));o.hand={n:h.length,time:h.filter(k=>k.r.f===undefined||(k.m1?.f??k.r.f)>=k.pub+600).length};return o}
module.exports={market,context,book,fees,diagnose,path,summary,at,range};
