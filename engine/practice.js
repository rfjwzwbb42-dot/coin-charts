// Practice cards (28 Dec 2026): a card for every coin that comes close to a support or resistance; the best five are shown, ALL of them teach. Since version 11 the engine (engine/engine.js) makes them, not the page.
// On paper, not proven: 46,524 past cards with these rules lost $2.44 each. Judged by the rules of paper.js.
// A card = {id, s, side, e: limit, sl, tp, z: position in $, hold, p: price then, t, g: kind, x: what was expected, sh: 1 = shown, b, c: Bitcoin and coin in the 24 hours before, a: [first part of an hour quarter], r: result}
const PRAC={
  SIZE:1000,LOSS:[.01,.05],GOAL:[.02,.15],TIMES:2,HOLD:7*86400,      // since 10.2 stop and target come from the chart
  MIN:.003,MAX:.01,SHOW:5,SIDE:3,REST:86400,HARD:.05,Q:900,LOST:9.5*86400,KEEP:60*86400,MAXN:2500,
  START:{'L+c':-2.58,'L+h':-2.37,'L-c':-2.5,'L-h':-2.14,'S+c':-1.67,'S+h':-2.46,'S-c':-2.03,'S-h':-1.62},      // learned from 46,524 cards of March - November 2026 (plan B of docs/PRACTICE_PR2.md, 562 coins, $1,000 each): all eight kinds lost
  PAST:{n:46524,avg:-2.44,won:17,need:19},
  WEIGHT:100,DAY:5,                              // the old lesson weighs as much as 100 cards; one day counts for at most 5 cards of a kind (one day is one market)
  kind:(side,btc,ch)=>(side>0?'L':'S')+(btc>=0?'+':'-')+(-side*ch>=PRAC.HARD?'h':'c'),      // long or short, Bitcoin up or down in 24 hours, and did the coin run hard (5% or more) towards the level?
  name:g=>`${g[0]==='L'?'Long':'Short'}, Bitcoin ${g[1]==='+'?'up':'down'}, coin ${g[2]==='h'?(g[0]==='L'?'falling hard':'rising hard'):'calm'}`,
  end:k=>['TARGET','STOP','TIME','EXPIRED','NODATA'].includes(k.r?.w),
  won:k=>k.z>0&&PRAC.end(k)&&k.r.f!==undefined&&Number.isFinite(k.r.usd),      // finished AND filled: only these teach
  plan(side,z,o){                                // z = the zone of the order, o = the next level on the other side -> stop 0.3% behind the zone, target 0.2% before the next level, always $100 x 10 = $1,000; null = no room for a trade
    if(!o)return null;const e=side>0?z.hi:z.lo,sl=Math.max(PRAC.LOSS[0],side>0?1-z.lo*.997/e:z.hi*1.003/e-1),tp=Math.min(PRAC.GOAL[1],side>0?o.lo*.998/e-1:1-o.hi*1.002/e);
    return sl<=PRAC.LOSS[1]&&tp>=PRAC.GOAL[0]&&tp>=PRAC.TIMES*sl?{e,sl:+sl.toFixed(4),tp:+tp.toFixed(4),z:PRAC.SIZE}:null},
  full:k=>!(k.z>0)||k.z===PRAC.SIZE?k:{...k,z:PRAC.SIZE,...(Number.isFinite(k.r?.usd)?{r:{...k.r,usd:+(k.r.usd*PRAC.SIZE/k.z).toFixed(2)}}:{})},      // the first cards (28 Dec 2026, before 12:50 UTC) had smaller positions: the same card with $1,000
  learn(K){                                      // K = all cards, shown or not -> {kind: {n, avg, x}}
    const D={},o={};for(const k of K)if(PRAC.won(k)){const d=(D[k.g]??={})[Math.floor(k.t/86400)]??=[0,0];d[0]++;d[1]+=k.r.usd}
    for(const g in D){let w=0,s=0,n=0,q=0;for(const[c,u]of Object.values(D[g])){const m=Math.min(c,PRAC.DAY);w+=m;s+=m*u/c;n+=c;q+=u}o[g]={n,avg:q/n,x:(PRAC.START[g]*PRAC.WEIGHT+s)/(PRAC.WEIGHT+w)}}return o},
  expect:(M,g)=>M[g]?M[g].x:PRAC.START[g],
  fresh(C,K,now,btc){                            // C = [{s, side, e, sl, tp, z, p, ch, v, n}] coins near a level now -> new cards, the best expectation first (then the most traded coin); five shown at the same time, three on one side, one per coin
    const M=PRAC.learn(K),o=[],live=K.filter(k=>k.sh&&!PRAC.end(k));
    for(const c of C){const d=c.side>0?1-c.e/c.p:c.e/c.p-1;if(!(d>=PRAC.MIN&&d<=PRAC.MAX)||K.some(k=>k.s===c.s&&k.side===c.side&&now-k.t<PRAC.REST)||o.some(k=>k.s===c.s&&k.side===c.side))continue;
      const g=PRAC.kind(c.side,btc,c.ch);o.push({id:c.s+(c.side>0?'L':'S')+now,s:c.s,side:c.side,e:c.e,sl:c.sl,tp:c.tp,z:c.z,hold:PRAC.HOLD,p:c.p,t:now,g,x:+PRAC.expect(M,g).toFixed(2),b:btc,c:c.ch,v:c.v,n:c.n})}
    o.sort((a,b)=>b.x-a.x||b.v-a.v);
    for(const k of o)if(live.length<PRAC.SHOW&&live.filter(q=>q.side===k.side).length<PRAC.SIDE&&!live.some(q=>q.s===k.s)){k.sh=1;live.push(k)}
    return o},
  edge:t=>Math.ceil(t/PRAC.Q)*PRAC.Q,            // the next full quarter of an hour
  first(rows,t){                                 // the 1-minute candles from the card to the next quarter as ONE candle, so nothing between is missed. [] = there was no full minute
    const L=rows.filter(r=>r[0]>=t&&r[0]<PRAC.edge(t)).sort((a,b)=>a[0]-b[0]);return L.length?[t,L[0][1],Math.max(...L.map(r=>r[2])),Math.min(...L.map(r=>r[3])),L.at(-1)[4]]:[]},
  tidy(K,now){                                   // shown cards stay for the journal (two years), the others 60 days
    const S=K.filter(k=>k.sh&&now-k.t<730*86400),O=K.filter(k=>!k.sh&&now-k.t<PRAC.KEEP).sort((a,b)=>b.t-a.t).slice(0,PRAC.MAXN);return[...S,...O].sort((a,b)=>b.t-a.t)},
  check(K){                                      // does choosing help? The shown cards against all the others
    const f=L=>({n:L.length,avg:L.length?L.reduce((a,k)=>a+k.r.usd,0)/L.length:NaN,sum:L.reduce((a,k)=>a+k.r.usd,0),won:L.filter(k=>k.r.usd>0).length}),W=K.filter(PRAC.won);return{shown:f(W.filter(k=>k.sh)),other:f(W.filter(k=>!k.sh))}}
};
if(typeof module!=='undefined')module.exports=PRAC;
