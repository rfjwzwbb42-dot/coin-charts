// Fast moves of the whole market, day and night (30 Dec 2026; docs/LABORATORY.md section 10). Until now the page saw them only while it was open, so its record depended on when somebody looked.
// The same rule as the Live page (scan.js: find and check), on the closed 1-minute candles of every coin over $200K, every quarter of an hour, all 15 minutes of it. A late run reads the missed minutes too (up to 11 hours).
// Runs last, after the cards and the watch. It may fail or be slow, changes no card, chooses nothing and is no signal. Not here: volume and open interest alerts (the page needs a number every minute for them), and coins under $200K.
const fs=require('fs'),path=require('path'),{get,pool}=require('./engine.js'),near=f=>require(fs.existsSync(path.join(__dirname,f))?path.join(__dirname,f):path.join(__dirname,'..',f)),SCAN=near('scan.js'),D=process.argv[2],M=60,DAY=86400,H={h1:3600,h4:14400,h24:DAY},HOLD=DAY+7200,BACK=11*3600;
const file=f=>path.join(D,f),read=(f,d)=>fs.existsSync(file(f))?JSON.parse(fs.readFileSync(file(f),'utf8')):d,clock=()=>+process.env.NOW||Date.now()/1000,r5=x=>+x.toFixed(5);

// X = {coin: closed 1-minute candles [t, o, h, l, c, $]}, V = {coin: dollars in 24 hours}, L = the moves already told -> the new ones of the minutes that ended after `from` and not after `to`, oldest first
function find(X,V,L,from,to){
  const hit=[],own=[];for(const s in X){const c=X[s];if(!(V[s]>=SCAN.MIN))continue;for(let i=199;i<c.length;i++){const t=c[i][0]+M;if(t<=from||t>to)continue;const p=c[i][4],a=p/c[i-5][4]-1,b=p/c[i-15][4]-1;if(!(Math.abs(a)>=SCAN.JUMP5||Math.abs(b)>=SCAN.JUMP15))continue;
    const f=SCAN.check(c.slice(Math.max(0,i-299),i+1),{s,k:'jump'});if(f)hit.push({s,k:'jump',t,p,m:f.m,d:r5(f.d),x:+f.x.toFixed(1),side:f.side,v:Math.round(V[s])})}}
  hit.sort((a,b)=>a.t-b.t||(a.s<b.s?-1:1));for(const e of hit){const all=[...L,...own];if(all.some(q=>SCAN.same(q,e)))continue;if(SCAN.turned(all,e))e.turn=1;
    const mid=[];for(const s in X){const c=X[s],i=Math.round((e.t-M-c[0]?.[0])/M);if(c[i]?.[0]===e.t-M&&c[i-e.m])mid.push(c[i][4]/c[i-e.m][4]-1)}if(mid.length>=50)e.md=r5(SCAN.med(mid));own.push(e)}
  return own}
// the price 1, 4 and 24 hours later, from the same candles. null = there was no price any more
function results(L,X,to){for(const e of L)for(const k in H){const u=e.t+H[k];if(k in e||u>to)continue;const r=(X[e.s]||[]).find(r=>r[0]+M===u);if(r)e[k]=r5(r[4]/e.p-1);else if(to-u>=BACK/2)e[k]=null}}
const group=e=>e.turn?'turn':SCAN.thin(e)?'thin':'live',count=(S,e)=>{const g=S[group(e)]||={n:0};g.n++;for(const k in H)if(Number.isFinite(e[k])){const q=g[k]||=[0,0,0];q[0]++;q[1]+=e.side*e[k]>0;q[2]=+(q[2]+e.side*e[k]).toFixed(5)}return S};      // [with a result, further on, sum]

async function main(){
  const st=read('state.json',null);if(!st)return;const T=st.last,S=read('alerts.json',{v:1,start:T-900,last:T-900,gaps:[],old:{},days:[],L:[]});if(S.last>=T)return;const from=Math.max(S.last,T-BACK);if(from>S.last)S.gaps.push([S.last,from]);
  const t0=clock(),rwa=new Set((await get('contracts?productType=usdt-futures')).filter(x=>x.isRwa==='YES').map(x=>x.symbol)),V={};for(const x of await get('tickers?productType=USDT-FUTURES')){const s=x.symbol.slice(0,-4);if(x.symbol.endsWith('USDT')&&!rwa.has(x.symbol)&&+x.lastPr>0&&!['USDC','FDUSD','USDE'].includes(s))V[s]=+x.usdtVolume}
  const need=new Set(Object.keys(V).filter(s=>V[s]>=SCAN.MIN));for(const e of S.L)if(Object.keys(H).some(k=>!(k in e)&&e.t+H[k]<=T))need.add(e.s);
  const X={},n=Math.min(1000,Math.ceil((T-from)/M)+301),bad=await pool([...need],10,async s=>{X[s]=(await get(`candles?symbol=${encodeURIComponent(s)}USDT&granularity=1m&limit=${n}&endTime=${T*1000}&productType=usdt-futures`)).map(x=>[x[0]/1000,+x[1],+x[2],+x[3],+x[4],+x[6]]).filter(r=>r.every(Number.isFinite)&&r[4]>0&&r[0]+M<=T).sort((a,b)=>a[0]-b[0])});
  if(bad.length>.1*need.size)throw Error(`${bad.length} of ${need.size} coins did not answer: nothing written, the next run reads these minutes too`);
  const E=find(X,V,S.L,from,T);S.L.push(...E);results(S.L,X,T);const day=t=>new Date(t*1000).toISOString().slice(0,10),done=S.L.filter(e=>T-e.t>=HOLD);S.L=S.L.filter(e=>T-e.t<HOLD);
  if(done.length){fs.mkdirSync(file('today'),{recursive:true});fs.appendFileSync(file(`today/alerts-${day(T)}.jsonl`),done.map(e=>JSON.stringify(e)).join('\n')+'\n');for(const e of done)count(S.old,e)}
  for(const e of E){const d=Math.floor(e.t/DAY);if(!S.days.includes(d))S.days.push(d)}S.score=S.L.reduce(count,JSON.parse(JSON.stringify(S.old)));S.last=T;S.at=Math.floor(clock());S.coins=need.size;S.silent=bad.length?bad:undefined;
  fs.writeFileSync(file('alerts.json'),JSON.stringify(S)+'\n');console.log(`moves: ${E.length} new, ${S.L.length} in the last 26 hours, ${need.size} coins, ${Math.round(clock()-t0)} s`)}
module.exports={main,find,results,count};
if(require.main===module)main().then(()=>process.exit(0)).catch(e=>{console.error('moves:',e.message);process.exit(1)});
