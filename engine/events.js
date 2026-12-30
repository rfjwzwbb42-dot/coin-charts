// Event research (30 Dec 2026, after ICNT; docs/EVENTS.md): every event whose DIRECTION passed an exam, followed minute by minute, day and night. Until now only an open page saw them.
// The rules of the plans live in ONE place, signals.js. Here nothing is chosen and no rule is made: this program writes down six things that must not be mixed up:
//   1 direction (after 1, 4, 24, 72 hours, alone and against the middle of 30 big coins)   2 entry (how far against us, when)   3 was the stop hit before the move came   4 was the target ever reachable
//   5 real costs (funding fee by fee, the order book at the entry, 10 minutes later by hand)   6 the whole plan after everything
// Runs last of all, may fail, touches no card of the learning engine. An event found after its entry is marked late: worked out afterwards from public prices, nothing about it was live.
const fs=require('fs'),path=require('path'),{get,pool}=require('./engine.js'),near=f=>require(fs.existsSync(path.join(__dirname,f))?path.join(__dirname,f):path.join(__dirname,'..',f)),SIG=near('signals.js'),D=process.argv[2],M=60,H=3600;
const file=f=>path.join(D,f),read=(f,d)=>fs.existsSync(file(f))?JSON.parse(fs.readFileSync(file(f),'utf8')):d,clock=()=>+process.env.NOW||Date.now()/1000,r5=x=>Number.isFinite(x)?+x.toFixed(5):null,wait=ms=>new Promise(r=>setTimeout(r,ms));
const BIG='BTC ETH SOL XRP DOGE ADA LINK AVAX SUI LTC DOT UNI AAVE NEAR APT ARB OP FIL ATOM TIA SEI INJ TAO WLD ENA ONDO RENDER HBAR XLM TRX'.split(' ');      // fixed list, chosen by size before the first event
const web=async u=>{for(let i=0;;i++){try{const r=await fetch(u,{headers:{accept:'application/json'}});if(r.status===404||r.status===400)return null;if(!r.ok)throw Error(r.status);return await r.json()}catch(e){if(i>=3)throw e;await wait(1500*(i+1))}}};
const UP='https://api.upbit.com/v1/',GT='https://api.gateio.ws/api/v4/futures/usdt/',row=a=>a.map(Number);

// closed 1-minute candles [t, o, h, l, c] from a to b
async function minutes(venue,s,a,b){const m=new Map(),n=venue==='Gate'?1900:200;for(let x=a;x<b;x+=n*M){const y=Math.min(b,x+n*M);
    if(venue==='Gate')for(const r of await web(`${GT}candlesticks?contract=${s}_USDT&interval=1m&from=${x}&to=${y-M}`)||[])m.set(+r.t,row([r.t,r.o,r.h,r.l,r.c]));
    else for(const r of await get(`history-candles?symbol=${encodeURIComponent(s)}USDT&granularity=1m&limit=200&startTime=${x*1000}&endTime=${y*1000}&productType=usdt-futures`)||[])m.set(r[0]/1000,[r[0]/1000,...row(r.slice(1,5))])}
  return[...m.values()].filter(r=>r[0]>=a&&r[0]+M<=b&&r[4]>0).sort((p,q)=>p[0]-q[0])}
const hours=c=>{const o=[];for(const r of c){const t=Math.floor(r[0]/H)*H,z=o.at(-1);if(z&&z[0]===t){z[2]=Math.max(z[2],r[2]);z[3]=Math.min(z[3],r[3]);z[4]=r[4];z.last=r[0]}else{const n=[t,...r.slice(1)];n.last=r[0];o.push(n)}}return o.filter(z=>z.last===z[0]+H-M||z!==o.at(-1))};      // only whole hours
// funding fees after a and up to b, as a share of the position; the sign is what the trade got (+) or paid (-)
async function fees(venue,s,side,a,b){const L=venue==='Gate'?(await web(`${GT}funding_rate?contract=${s}_USDT&limit=1000`)||[]).map(x=>[+x.t,+x.r]):(await get(`history-fund-rate?symbol=${encodeURIComponent(s)}USDT&productType=usdt-futures&pageSize=100`)||[]).map(x=>[x.fundingTime/1000,+x.fundingRate]);return{L,sum:(x,y)=>-side*L.reduce((s,[t,r])=>s+(t>x&&t<=y?r:0),0),whole:L.length>0&&Math.min(...L.map(x=>x[0]))<=a+8*H}}

// what the price did after the entry e at t (side -1 = short), up to `to`. first = minutes after the entry
function way(c,side,e,t,to){const P=c.filter(r=>r[0]>=t&&r[0]+M<=to),o={},bad=r=>side*((side<0?r[2]:r[3])/e-1),good=r=>side*((side<0?r[3]:r[2])/e-1);if(!P.length)return o;let a=0,b=0,ta=0,tb=0;
  for(const r of P){if(bad(r)<a){a=bad(r);ta=r[0]}if(good(r)>b){b=good(r);tb=r[0]}}o.against=[r5(a),(ta-t)/M];o.for=[r5(b),(tb-t)/M];
  const s8=P.find(r=>bad(r)<=-SIG.TEN),g8=P.find(r=>good(r)>=SIG.TEN);if(s8)o.stop=(s8[0]-t)/M;if(g8)o.goal=(g8[0]-t)/M;o.first=!s8&&!g8?null:!g8||s8&&s8[0]<=g8[0]?'stop':'target';
  for(const[k,h]of[['h1',1],['h4',4],['h24',24],['h72',72]]){const r=c.find(r=>r[0]+M===t+h*H);if(r&&t+h*H<=to)o[k]=r5(side*(r[4]/e-1))}return o}
// the plan with stop and target at 8%, by the minute, entered at the price of the minute that ends at t: for the hand that comes 10 minutes later
function plan(c,side,t,end){const x=c.find(r=>r[0]+M===t);if(!x)return null;const e=x[4],stop=e*(1-side*SIG.TEN),goal=e*(1+side*SIG.TEN);for(const r of c){if(r[0]<t||r[0]>=end)continue;if(side<0?r[2]>=stop:r[3]<=stop)return{e,w:'STOP',at:r[0],res:side*(stop/e-1)-SIG.COST};if(side<0?r[3]<=goal:r[2]>=goal)return{e,w:'TARGET',at:r[0],res:side*(goal/e-1)-SIG.COST}}
  const z=c.find(r=>r[0]+M===end);return z?{e,w:'DONE',at:end,res:side*(z[4]/e-1)-SIG.COST}:{e,w:'OPEN'}}
// what $1,000 loses in the order book against the middle price, now
const slip=(b,side)=>{const A=b.asks.map(row),B=b.bids.map(row),mid=(A[0][0]+B[0][0])/2;let left=1000,n=0;for(const[p,q]of side<0?B:A){const d=Math.min(left,p*q);n+=d/p;left-=d;if(left<=0)break}return left>0?null:r5(Math.abs(1000/n/mid-1))};

async function follow(k,now){
  const R=SIG.R[k.r],side=R.side,to=Math.min(Math.floor(now/M)*M,k.end+2*H);if(!k.venue){k.venue=(await get(`candles?symbol=${encodeURIComponent(k.s)}USDT&granularity=1H&limit=5&productType=usdt-futures`).catch(()=>[])||[]).length?'Bitget':'Gate'}
  if(now>=k.t&&now<k.t+900&&k.venue==='Bitget'&&k.book===undefined)try{const b=await get(`merge-depth?symbol=${encodeURIComponent(k.s)}USDT&productType=usdt-futures&precision=scale0&limit=max`);k.book={at:Math.floor(clock()),sell:slip(b,-1),buy:slip(b,1)}}catch{}
  if(now<k.t+60)return;const from=Math.min(k.known-(k.known%H)-2*H,k.t-2*H),c=await minutes(k.venue,k.s,from,to),h=hours(c),z=SIG.state(k,h,now);if(z.w==='NOPRICE'){if(now>k.end+3*H)k.none=1;return}
  k.e=z.p;const before=c.filter(r=>r[0]<k.t);k.before=before.length?r5(k.e/before[0][4]-1):null;                 // how far the coin had already run from about two hours before the first trade there
  const f=await fees(k.venue,k.s,side,k.t,k.end),one=(z,name,till)=>({name,w:z.w,...(z.at?{at:z.at}:{}),...(z.stop?{stop:z.stop}:{}),...(z.goal?{goal:z.goal}:{}),...(z.q?{q:z.q}:{}),res:r5(z.res-(name==='slow'&&z.w==='OPEN'?SIG.COST:0)),fund:r5(f.sum(k.t,till??z.at??now)),...(till?{min:till}:{})});      // costs are always inside res; fund = funding fees, apart
  k.way=way(c,side,k.e,k.t,Math.min(to,k.end));k.plans=[one(z,'slow')];
  if(k.r==='U'){const x=SIG.ten(k,h,now);k.plans.push(one(x,'ten',x.w==='STOP'&&k.way.stop!==undefined?k.t+k.way.stop*M:x.w==='TARGET'&&k.way.goal!==undefined?k.t+k.way.goal*M:undefined));      // the hour comes from the rule, the minute decides which funding fees were still paid
    if(now>=k.t+660){const p=plan(c,side,k.t+600,k.end);if(p)k.hand={...p,res:r5(p.res),fund:r5(f.sum(k.t+600,p.at||now))}}}
  k.now=c.at(-1)[4];k.upto=to;
  // against the middle of 30 big coins, at the same moments
  for(const[n,q]of[['h1',1],['h4',4],['h24',24],['h72',72]])if(now>k.t+q*H+120&&k.way[n]!==undefined&&!(k.mid||={})[n]){const m=[];await pool(BIG,6,async s=>{const x=(await get(`history-candles?symbol=${s}USDT&granularity=1H&limit=200&startTime=${(k.t-H)*1000}&endTime=${(k.t+q*H)*1000}&productType=usdt-futures`)||[]).map(r=>[r[0]/1000,+r[4]]),a=x.find(r=>r[0]===k.t-H),b=x.find(r=>r[0]===k.t+(q-1)*H);if(a&&b)m.push(b[1]/a[1]-1)});if(m.length>=20){m.sort((a,b)=>a-b);k.mid[n]=r5(side*m[m.length>>1])}}
  if(now>k.end+600&&k.plans.every(p=>p.w!=='OPEN')&&f.whole&&k.way.h1!==undefined)k.done=Math.floor(now)}

async function main(){
  const now=clock(),S=read('events.json',{v:1,start:Math.floor(now),seen:{},E:[]});
  // Upbit's list of coins: what was not in its won market on 27 Dec 2026 is new
  const all=await web(UP+'market/all?isDetails=false');if(!Array.isArray(all)||all.length<100)throw Error('Upbit does not answer');
  for(const s of SIG.fresh(all.map(x=>x.market)).filter(s=>!S.seen[s]).slice(0,5)){await wait(300);const c=await web(`${UP}candles/minutes/60?market=KRW-${s}&count=200`);if(!Array.isArray(c)||!c.length)continue;const t=Math.min(...c.map(x=>Date.parse(x.candle_date_time_utc+'Z')/1000));if(c.length>=200||t<SIG.START){S.seen[s]={old:1};continue}
    const d=await get(`candles?symbol=${encodeURIComponent(s)}USDT&granularity=1D&limit=40&productType=usdt-futures`).catch(()=>[])||[],g=d.length?d:await web(`${GT}candlesticks?contract=${s}_USDT&interval=1d&limit=40`)||[];S.seen[s]={first:t,found:Math.floor(now),days:g.length};
    if(g.length>=30){const x=SIG.upbit(t);S.E.push({id:'U'+s+t,s,...x,found:Math.floor(now),...(now>x.t+900?{late:1}:{})})}}
  for(const[s,t]of SIG.CLOSING){const x=SIG.closing(t),id='C'+s+t;if(!S.E.some(k=>k.id===id))S.E.push({id,s,...x,found:Math.floor(now),...(now>x.t+900?{late:1}:{})})}
  const bad=[];for(const k of S.E)if(!k.done&&!k.none)try{await follow(k,clock())}catch(e){bad.push(k.s+': '+e.message)}
  S.last=Math.floor(clock());S.bad=bad.length?bad:undefined;fs.writeFileSync(file('events.json'),JSON.stringify(S)+'\n');console.log(`events: ${S.E.length}, open ${S.E.filter(k=>k.plans?.some(p=>p.w==='OPEN')).length}, waiting ${S.E.filter(k=>!k.plans).length}${bad.length?', trouble '+bad:''}`)}
module.exports={main,way,plan,slip,hours,follow};
if(require.main===module)main().then(()=>process.exit(0)).catch(e=>{console.error('events:',e.message);process.exit(1)});
