// The journal (version 10.3, 28 Dec 2026): every finished card, signal cards and own paper cards, how it ended, and the result by day, week and month. On paper, no money. Everything stays on this phone.
const JOUR=(()=>{const P=typeof PAPER!=='undefined'?PAPER:require('./paper.js');
const J={
  TP1:2,                                         // TP1 = the price has gone twice the stop our way. Only written down: the result counts one exit for the whole position
  WORD:{TARGET:['Target hit','up'],STOP:['Stop loss hit','dn'],TIME:['Closed by time',''],EXPIRED:['Not triggered',''],CANCEL:['Cancelled',''],NODATA:['No prices','warn']},
  TAGS:['Level held','Level broke','Whole market moved','News','Too early','Would take it again'],
  stop:k=>k.e*(1-k.side*k.sl),goal:k=>k.e*(1+k.side*k.tp),
  ended:k=>!!P.END[k.r?.w],
  traded:k=>J.ended(k)&&k.r.f!==undefined&&Number.isFinite(k.r.usd),      // filled and closed: only these have a result
  risk:k=>-P.usd(k,J.stop(k)),R:k=>k.r.usd/J.risk(k),                      // R = result in units of the planned loss
  tp1:k=>Number.isFinite(k.r?.mf)?k.r.mf>=J.TP1*k.sl:null,
  same:k=>!!k.m1?.f&&k.m1.w===k.r?.w,              // checked with 1-minute prices and the same ending: then its minutes are the better times. The official judge works with 15-minute candles, his times are the quarter of an hour
  in:k=>J.same(k)?k.m1.f:k.fm&&!k.m1?k.fm:k.r?.f,out:k=>J.same(k)&&k.m1.at?k.m1.at:k.r?.at,fine:k=>J.same(k)||!!k.fm&&!k.m1,      // triggered, closed, and is it known to the minute?
  at:k=>J.out(k)||k.ch||k.t,
  all(sig,own,which='both'){return[...(which==='own'?[]:sig.filter(k=>k.sh).map(k=>({k,own:0}))),...(which==='sig'?[]:own.map(k=>({k,own:1})))].sort((a,b)=>J.at(b.k)-J.at(a.k))},
  period(t,by){                                  // the first moment of the day, week (from Monday) or month of t, by the clock of this phone, in seconds
    const d=new Date(t*1000);d.setHours(0,0,0,0);if(by==='W')d.setDate(d.getDate()-(d.getDay()+6)%7);if(by==='M')d.setDate(1);return d.getTime()/1000},
  table(K,by){                                   // the newest period first: {t, n closed, won, no = not triggered, usd, sum = total up to and with this period}
    const m=new Map();for(const k of K)if(J.ended(k)){const t=J.period(J.at(k),by),o=m.get(t)||m.set(t,{t,n:0,won:0,no:0,usd:0}).get(t);if(J.traded(k)){o.n++;o.won+=k.r.usd>0;o.usd+=k.r.usd}else if(k.r.w==='EXPIRED')o.no++}
    let s=0;return[...m.values()].filter(o=>o.n||o.no).sort((a,b)=>a.t-b.t).map(o=>({...o,sum:s+=o.usd})).reverse()},
  since(K,by,now){const a=J.period(now,by);return K.filter(k=>J.traded(k)&&J.at(k)>=a).reduce((s,k)=>s+k.r.usd,0)},
  stats(K){                                      // the usual numbers of a trading journal
    const T=K.filter(J.traded).sort((a,b)=>J.at(a)-J.at(b)),W=T.filter(k=>k.r.usd>0),L=T.filter(k=>!(k.r.usd>0)),sum=(A,f=k=>k.r.usd)=>A.reduce((s,k)=>s+f(k),0),avg=(A,f)=>A.length?sum(A,f)/A.length:NaN;
    let s=0,top=0,fall=0,run=0,worst=0;for(const k of T){s+=k.r.usd;top=Math.max(top,s);fall=Math.max(fall,top-s);run=k.r.usd>0?0:run+1;worst=Math.max(worst,run)}
    const M=T.filter(k=>Number.isFinite(k.r.mf));
    return{n:T.length,won:W.length,sum:s,avg:avg(T),win:avg(W),loss:avg(L),factor:L.length&&sum(L)<0?sum(W)/-sum(L):NaN,R:avg(T,J.R),best:T.length?Math.max(...T.map(k=>k.r.usd)):NaN,worst:T.length?Math.min(...T.map(k=>k.r.usd)):NaN,fall,run:worst,
      time:avg(T,k=>J.out(k)-J.in(k)),tp1:M.filter(J.tp1).length,tpn:M.length,back:M.filter(k=>J.tp1(k)&&!(k.r.usd>0)).length,need:W.length&&L.length?-avg(L)/(avg(W)-avg(L)):NaN,
      ends:Object.fromEntries(Object.keys(J.WORD).map(w=>[w,K.filter(k=>k.r?.w===w).length]))}},
  account(K,now){                                // finished and open apart, and together. now(coin) = the price now. By hand: only cards that stood on the page, by the page's own rule -> {fin, open, both, hand: {fin, open, both}, fast}
    const A=f=>{const T=K.filter(k=>J.traded(k)&&f(k)),O=K.filter(k=>k.r?.w==='OPEN'&&now(k.s)>0&&f(k)),s=T.reduce((a,k)=>a+k.r.usd,0),l=O.reduce((a,k)=>a+P.usd(k,now(k.s)),0);return{fin:{n:T.length,won:T.filter(k=>k.r.usd>0).length,sum:s},open:{n:O.length,sum:l},both:{n:T.length+O.length,sum:s+l}}},
      hand=typeof PRAC!=='undefined'?PRAC.hand:require('./practice.js').hand,page=k=>k.pt?hand(k).page:null;return{...A(()=>true),hand:A(k=>page(k)===true),fast:A(k=>page(k)===false)}},
  span:s=>s<5400?Math.max(1,Math.round(s/60))+' minutes':s<129600?(s/3600).toFixed(1)+' hours':(s/86400).toFixed(1)+' days',
  after(k,c){                                    // c = 15-minute candles -> what the price did in the 24 hours after a trade was closed, seen from the entry: b = best, w = worst, g = did it reach the target?
    const L=c.filter(r=>r[0]>=k.r.at&&r[0]<k.r.at+86400);if(L.length<90)return null;const g=k.side,b=Math.max(...L.map(r=>g*((g>0?r[2]:r[3])/k.e-1))),w=Math.min(...L.map(r=>g*((g>0?r[3]:r[2])/k.e-1)));return{b:+b.toFixed(5),w:+w.toFixed(5),g:b>=k.tp}},
  lesson(k){                                     // what happened, in plain words, only from the prices
    const r=k.r||{w:'WAIT'},p=x=>(Math.abs(x)*100).toFixed(1)+'%',lv=k.side>0?'support':'resistance',o=[],a=k.af,t=r.f!==undefined&&r.at?J.span(J.out(k)-J.in(k)):'',m=Number.isFinite(r.mf);
    if(r.w==='TARGET'){o.push(`The ${lv} held and the price reached the target in ${t}.`);if(m)o.push(r.ma<-.3*k.sl?`On the way it was ${p(r.ma)} against you, ${Math.round(-r.ma/k.sl*100)}% of the way to the stop.`:'It was hardly ever against you.');if(a&&a.b>k.tp*1.2)o.push(`In the 24 hours after it the price went on to ${p(a.b)}.`)}
    if(r.w==='STOP'){o.push(!m?`The stop was hit after ${t}.`:J.tp1(k)?`The price was ${p(r.mf)} your way (TP1 reached), then it came back to the stop.`:r.mf>=.5*k.sl?`The price went ${p(r.mf)} your way, then the ${lv} broke.`:`The ${lv} did not hold: the price went almost straight to the stop, in ${t}.`);
      if(a)o.push(a.g?'In the 24 hours after it the price did reach the target: this time the stop was too close.':a.b>0?`In the 24 hours after it the price came back past your entry, up to ${p(a.b)}, but not to the target.`:`In the 24 hours after it the price stayed on the wrong side, up to ${p(a.w)} against you: the stop saved money.`)}
    if(r.w==='TIME'){o.push(`Neither the stop nor the target was hit in ${t}, so the card was closed.`);if(m)o.push(`Best point ${p(r.mf)} your way, worst ${p(r.ma)} against you.`)}
    if(r.w==='EXPIRED')o.push(r.nr===undefined?'The price never reached the order in 24 hours.':r.nr<=.0005?'The price only touched the order and turned: it was not filled.':`The price came as near as ${(r.nr*100).toFixed(2)}% to the order and turned away.`);
    if(r.w==='OPEN'&&m)o.push(`Best point so far ${p(r.mf)} your way, worst ${p(r.ma)} against you.`);return o.join(' ')},
  frame(k,now){                                  // the closest chart that still shows the whole card
    const age=now-k.t,d=(k.r?.at||now)-k.t;for(const[f,a,b]of[['15m',6.5,1.3],['1H',29,5],['4H',88,30]])if(age<a*86400&&d<b*86400)return f;return age<88*86400?'4H':'1D'},
  marks(k,c,all){                                // where on the chart c: made (only for the opened card), triggered, closed -> [{time, position, shape, text, up}]
    const o=[],r=k.r||{},L=k.side>0,put=(t,x)=>{if(t<c[0][0])return;const b=c.filter(q=>q[0]<=t).at(-1);o.push({time:b[0],...x})},m=x=>(x<0?'−$':'+$')+Math.abs(x).toFixed(0),side=L?'belowBar':'aboveBar',other=L?'aboveBar':'belowBar';
    if(all)put(k.t,{position:other,shape:'circle',text:(L?'LONG':'SHORT')+' card made'});if(r.f!==undefined)put(J.in(k),{position:side,shape:L?'arrowUp':'arrowDown',text:L?'long triggered':'short triggered'});
    if(J.traded(k))put(J.out(k)-1,{position:other,shape:'square',up:r.usd>0,text:`${{TARGET:'target',STOP:'stop loss',TIME:'time over'}[r.w]} ${m(r.usd)}`});else if(all&&r.w==='EXPIRED')put(r.at-1,{position:other,shape:'square',text:'not triggered'});
    return o.reduce((a,x)=>{const y=a.find(z=>z.time===x.time&&z.position===x.position);if(y){y.text+=', '+x.text;y.shape=x.shape}else a.push(x);return a},[])},
  csv(A){const q=x=>`"${String(x??'').replace(/"/g,'""').replace(/^([=+\-@])/,"'$1")}"`,i=t=>t?new Date(t*1000).toISOString().slice(0,16).replace('T',' '):'',f=(x,n=2)=>Number.isFinite(x)?x.toFixed(n):'';
    return['made UTC,coin,side,from,ended,filled UTC,closed UTC,limit,stop,target,exit,position $,result $,funding inside $,R,best %,worst %,TP1 reached,what happened,tags,note,written down UTC,published UTC,on the page UTC,first seen on this phone UTC',...A.map(({k,own,sv})=>{const T=J.traded(k),r=k.r||{};return[i(k.t),k.s,k.side>0?'long':'short',own?'my card':'signal card',J.ended(k)?J.WORD[r.w][0]:'open',i(J.in(k)),J.ended(k)?i(J.out(k)):'',k.e,+J.stop(k).toPrecision(6),+J.goal(k).toPrecision(6),T?+(+r.q).toPrecision(6):'',k.z||P.SIZE,T?f(r.usd):'',T?f(k.fu):'',T?f(J.R(k)):'',f(r.mf*100),f(r.ma*100),J.tp1(k)===null?'':J.tp1(k)?'yes':'no',q(J.lesson(k)),q((k.tg||[]).join('; ')),q(k.note),i(k.rec||k.made),i(k.pc||k.pub),i(k.ps||k.pt),i(sv)].join()})].join('\n')},
  join(old,neu){                                 // a backup into the cards of this phone: nothing is lost, a finished card wins over an open one, a note over none
    const m=new Map(old.map(k=>[k.id,k]));for(const k of neu){if(!k||typeof k.id!=='string'&&typeof k.id!=='number'||!(k.e>0)||!(k.t>0)||typeof k.s!=='string'||!/^[^<>"'&\s]{1,24}$/.test(k.s))continue;const o=m.get(k.id);
      if(!o)m.set(k.id,k);else m.set(k.id,{...(J.ended(k)&&!J.ended(o)?k:o),...(o.note||k.note?{note:o.note||k.note}:{}),...(o.tg?.length||k.tg?.length?{tg:o.tg?.length?o.tg:k.tg}:{})})}return[...m.values()].sort((a,b)=>b.t-a.t)}
};return J})();
if(typeof module!=='undefined')module.exports=JOUR;
