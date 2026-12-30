// Practice cards (28 Dec 2026): a card for every coin that comes close to a support or resistance; the best five are shown, ALL of them teach. Since version 11 the engine (engine/engine.js) makes them, not the page.
// On paper, not proven: 46,524 past cards with these rules lost $2.44 each. Judged by the rules of paper.js.
// A card = {id, s, side, e: limit, sl, tp, z: position in $, hold, p: price then, t, g: kind, x: what was expected, sh: 1 = shown, b, c: Bitcoin and coin in the 24 hours before, a: [first part of an hour quarter], r: result}
const PRAC={
  SIZE:1000,LOSS:[.01,.05],GOAL:[.02,.15],TIMES:2,HOLD:7*86400,      // since 10.2 stop and target come from the chart
  MIN:.003,MAX:.01,SHOW:5,SIDE:3,REST:86400,HARD:.05,Q:900,LOST:9.5*86400,KEEP:60*86400,MAXN:2500,
  START:{'L+c':-2.58,'L+h':-2.37,'L-c':-2.5,'L-h':-2.14,'S+c':-1.67,'S+h':-2.46,'S-c':-2.03,'S-h':-1.62},      // learned from 46,524 cards of March - November 2026 (plan B of docs/PRACTICE_PR2.md, 562 coins, $1,000 each): all eight kinds lost
  PAST:{n:46524,avg:-2.44,won:17,need:19},
  CHANCE:{'L+c':[0.889,0.3,0.159],'L+h':[0.92,0.296,0.141],'L-c':[0.871,0.301,0.156],'L-h':[0.868,0.322,0.146],'S+c':[0.832,0.329,0.192],'S+h':[0.891,0.309,0.147],'S-c':[0.876,0.334,0.185],'S-h':[0.908,0.327,0.161]},      // of 53,297 past cards (docs/LEARN_PR3.md): [share triggered, TP1 before the stop, won], the last two of the triggered ones
  RIPE:8*86400+3600,                              // a card teaches only when it has had its full time (1 day waiting, 7 days trade), however early it finished: fast trades are nearly all losers (half of all trades end within 4 hours, -$12.87 on average; all together -$2.44)
  WIND:.02,                                       // the engine "with Bitcoin": only shorts when Bitcoin fell 2% or more in 24 hours, only longs when it rose 2% or more, nothing between
  wind:k=>k.side*k.b>=PRAC.WIND,
  WEIGHT:100,DAY:5,                              // the old lesson weighs as much as 100 cards; one day counts for at most 5 cards of a kind (one day is one market)
  kind:(side,btc,ch)=>(side>0?'L':'S')+(btc>=0?'+':'-')+(-side*ch>=PRAC.HARD?'h':'c'),      // long or short, Bitcoin up or down in 24 hours, and did the coin run hard (5% or more) towards the level?
  name:g=>`${g[0]==='L'?'Long':'Short'}, Bitcoin ${g[1]==='+'?'up':'down'}, coin ${g[2]==='h'?(g[0]==='L'?'falling hard':'rising hard'):'calm'}`,
  end:k=>['TARGET','STOP','TIME','EXPIRED','NODATA'].includes(k.r?.w),
  won:k=>k.z>0&&PRAC.end(k)&&k.r.f!==undefined&&Number.isFinite(k.r.usd),      // finished AND filled: only these teach
  plan(side,z,o){                                // z = the zone of the order, o = the next level on the other side -> stop 0.3% behind the zone, target 0.2% before the next level, always $100 x 10 = $1,000; null = no room for a trade
    if(!o)return null;const e=side>0?z.hi:z.lo,sl=Math.max(PRAC.LOSS[0],side>0?1-z.lo*.997/e:z.hi*1.003/e-1),tp=Math.min(PRAC.GOAL[1],side>0?o.lo*.998/e-1:1-o.hi*1.002/e);
    return sl<=PRAC.LOSS[1]&&tp>=PRAC.GOAL[0]&&tp>=PRAC.TIMES*sl?{e,sl:+sl.toFixed(4),tp:+tp.toFixed(4),z:PRAC.SIZE}:null},
  why(side,z,o){                                 // why plan() said no, for the memory of rejected levels
    if(!o)return'no level on the other side';const e=side>0?z.hi:z.lo,sl=Math.max(PRAC.LOSS[0],side>0?1-z.lo*.997/e:z.hi*1.003/e-1),tp=Math.min(PRAC.GOAL[1],side>0?o.lo*.998/e-1:1-o.hi*1.002/e);
    return sl>PRAC.LOSS[1]?'stop too wide':tp<PRAC.GOAL[0]?'target too near':'target less than twice the stop'},
  full:k=>!(k.z>0)||k.z===PRAC.SIZE?k:{...k,z:PRAC.SIZE,...(Number.isFinite(k.r?.usd)?{r:{...k.r,usd:+(k.r.usd*PRAC.SIZE/k.z).toFixed(2)}}:{})},      // the first cards (28 Dec 2026, before 12:50 UTC) had smaller positions: the same card with $1,000
  net:k=>k.r.usd+(k.fu||0),                        // THE result of a card since 28 Dec 2026, 23:00 UTC: after costs AND funding. Every sum, average and lesson uses it; k.r.usd alone is the official judge's result before funding
  SEE:150,ACT:600,                               // a new card reaches an open page within about 2.5 minutes after it was published (GitHub's copy is up to 1 minute old, the page asks once a minute); a person needs 10 minutes to place the order
  fill:k=>k.r?.f===undefined?null:k.m1?.f??k.fm??k.r.f,      // the minute the order was triggered (r.f alone is the start of the quarter of an hour)
  hand(k){                                       // could a person have placed the order? record = counted from the moment the card was written down (as if every card had been shown), page = from the moment it really stood on the page; null = it never did
    const f=PRAC.fill(k),see=k.pt?(k.ps||k.pt)+PRAC.SEE:null,ok=t=>f===null||f>=t+PRAC.ACT;return{f,see,record:k.pub?ok(k.pc||k.pub):null,page:see===null?null:ok(see)}},
  could(k){                                      // could the order still be placed when the card was written down? Only then it teaches the engine whose cards stand on the page (since 30 Dec 2026, before the first card was ripe). Not known (the first cards of 28 Dec) = no
    const f=PRAC.fill(k);return f===null||!!k.pub&&f>=(k.pc||k.pub)},
  minute:k=>k.m1?.f??k.fm??null,                   // the minute of the trigger, only when it is known
  since:(k,n)=>typeof n==='number'?k.en.Q?.[k.en.R.indexOf(n)]??k.pub:k.en[n],      // when did the engine n (L, F, I, W or the number of a blind one) take this card?
  void(k,n){const f=PRAC.minute(k);return f!==null&&f<PRAC.since(k,n)},      // triggered before the engine took it: counts for nobody, and since 30 Dec 2026, 09:00 UTC the place is given back at the next run
  learn(K){                                      // K = all cards, shown or not -> {kind: {n, avg, x}}
    const D={},o={};for(const k of K)if(PRAC.won(k)){const d=(D[k.g]??={})[Math.floor(k.t/86400)]??=[0,0];d[0]++;d[1]+=PRAC.net(k)}
    for(const g in D){let w=0,s=0,n=0,q=0;for(const[c,u]of Object.values(D[g])){const m=Math.min(c,PRAC.DAY);w+=m;s+=m*u/c;n+=c;q+=u}o[g]={n,avg:q/n,x:(PRAC.START[g]*PRAC.WEIGHT+s)/(PRAC.WEIGHT+w)}}return o},
  expect:(M,g)=>M[g]?M[g].x:PRAC.START[g],
  near:(k,p)=>k.side>0?1-k.e/p:k.e/p-1,            // how far the price still has to go to the order
  fresh(C,K,now,btc){                            // C = [{s, side, e, sl, tp, z, p, ch, v, n}] coins near a level now -> new cards, none of them shown yet
    const o=[],last=new Set(K.filter(k=>now-k.t<PRAC.REST).map(k=>k.s+k.side));for(const c of C){const d=PRAC.near(c,c.p);if(!(d>=PRAC.MIN&&d<=PRAC.MAX)||last.has(c.s+c.side))continue;last.add(c.s+c.side);
      const g=PRAC.kind(c.side,btc,c.ch);o.push({id:c.s+(c.side>0?'L':'S')+now,s:c.s,side:c.side,e:c.e,sl:c.sl,tp:c.tp,z:c.z,hold:PRAC.HOLD,p:c.p,t:now,g,b:btc,c:c.ch,v:c.v,n:c.n})}return o},
  choose(E,live,score){                          // the places of one engine: E = cards that can still be traded, live = its open cards, score(k) = the higher, the earlier (then the most traded coin)
    const L=[...live],o=[];for(const k of E.map(k=>[score(k),k]).sort((a,b)=>b[0]-a[0]||b[1].v-a[1].v).map(x=>x[1]))if(L.length<PRAC.SHOW&&L.filter(q=>q.side===k.side).length<PRAC.SIDE&&!L.some(q=>q.s===k.s)){L.push(k);o.push(k)}return o},
  edge:t=>Math.ceil(t/PRAC.Q)*PRAC.Q,            // the next full quarter of an hour
  first(rows,t){                                 // the 1-minute candles from the card to the next quarter as ONE candle, so nothing between is missed. [] = there was no full minute
    const L=rows.filter(r=>r[0]>=t&&r[0]<PRAC.edge(t)).sort((a,b)=>a[0]-b[0]);return L.length?[t,L[0][1],Math.max(...L.map(r=>r[2])),Math.min(...L.map(r=>r[3])),L.at(-1)[4]]:[]},
  tidy(K,now){                                   // shown cards stay for the journal (two years), the others 60 days
    const S=K.filter(k=>k.sh&&now-k.t<730*86400),O=K.filter(k=>!k.sh&&now-k.t<PRAC.KEEP).sort((a,b)=>b.t-a.t).slice(0,PRAC.MAXN);return[...S,...O].sort((a,b)=>b.t-a.t)},
  check(K){                                      // does choosing help? The shown cards against all the others
    const f=L=>({n:L.length,avg:L.length?L.reduce((a,k)=>a+PRAC.net(k),0)/L.length:NaN,sum:L.reduce((a,k)=>a+PRAC.net(k),0),won:L.filter(k=>PRAC.net(k)>0).length}),W=K.filter(PRAC.won);return{shown:f(W.filter(k=>k.sh)),other:f(W.filter(k=>!k.sh))}}
};
if(typeof module!=='undefined')module.exports=PRAC;
