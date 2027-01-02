// The one-minute look at the whole market, worked out on the phone while the page is open (version 9, 26 Dec 2026).
// Facts, not signals: in our test on two years of data no speed of looking earned anything (the next 5% was a coin toss).
// look = {t: seconds, m: Map(coin -> [price, open interest, volume of 24 h, change of 24 h])}
const SCAN={
  KEEP:66,MIN:2e5,THIN:5e5,SMALL:2e5,JUMP5:.025,JUMP15:.04,BURST:5,OI:.04,REST:3600,OLD:86400,RECORD:90*86400,
  SIZE:{ok:v=>v>=2e5,big:v=>v>=1e6,mid:v=>v>=2e5&&v<1e6,tiny:v=>v<2e5},      // the buttons on the Live page, Bitget futures volume in 24 hours. Alerts only from $200K
  same:(q,e)=>q.s===e.s&&q.k===e.k&&Math.abs(e.t-q.t)<SCAN.REST&&!(e.k==='jump'&&q.side*e.side<0),      // already told within the hour? Since version 10 a fast move the OTHER way is a new alert (TRUST, 28 Dec 2026: first -2.9%, then +17%, and the rise was never told)
  turned:(E,e)=>e.k==='jump'&&E.some(q=>q.s===e.s&&q.k==='jump'&&q.side*e.side<0&&e.t>=q.t&&e.t-q.t<SCAN.REST),
  thin:e=>e.v<SCAN.THIN,                         // traded less than $500K in the 24 hours before the alert: one small order can move such a coin
  ago(H,min){                                    // the look from `min` minutes before the newest one; null if there is none close enough
    const t=H.at(-1).t-min*60;let b=null;for(const h of H)if(Math.abs(h.t-t)<=Math.max(30,min*6)&&(!b||Math.abs(h.t-t)<Math.abs(b.t-t)))b=h;return b===H.at(-1)?null:b},
  rows(H){                                       // every coin of the newest look with its changes over 1, 5, 15 and 60 minutes
    const n=H.at(-1);if(!n)return[];const L=[1,5,15,60].map(m=>[m,SCAN.ago(H,m)]);
    return[...n.m].map(([s,[p,oi,v,ch]])=>{const r={s,p,v,ch,d:{},o:{}};
      for(const[m,h]of L){const q=h?.m.get(s);r.d[m]=q?p/q[0]-1:NaN;r.o[m]=q&&q[1]>0&&oi>0?oi/q[1]-1:NaN;
        if(m===5)r.b=q&&q[2]>0&&v>0?1+(v-q[2])/(v/288):NaN}      // first guess of "times normal": the 24 h figure grew by more than the same minutes of yesterday took away
      return r})},
  find(R){                                       // step 1, all coins, cheap: who deserves a closer look? the strongest first
    const o=[];for(const r of R){if(!(r.v>=SCAN.MIN))continue;const a=r.d[5],b=r.d[15];
      if(Math.abs(a)>=SCAN.JUMP5||Math.abs(b)>=SCAN.JUMP15)o.push({s:r.s,k:'jump',side:Math.sign(Math.abs(a)>=SCAN.JUMP5?a:b),w:Math.max(Math.abs(a||0)/SCAN.JUMP5,Math.abs(b||0)/SCAN.JUMP15)});
      else if(r.b>=SCAN.BURST&&Math.abs(a)<.015)o.push({s:r.s,k:'vol',side:0,w:r.b/SCAN.BURST});
      else if(Math.abs(r.o[15])>=SCAN.OI&&Math.abs(b)<.01)o.push({s:r.s,k:'oi',side:0,x:r.o[15],w:Math.abs(r.o[15])/SCAN.OI})}
    return o.sort((x,y)=>y.w-x.w)},
  med(a){const b=a.filter(Number.isFinite).sort((x,y)=>x-y);return b.length?b[b.length>>1]:NaN},
  check(c,h){                                    // step 2, real 1-minute candles [time, o, h, l, c, money]: is it unusual for THIS coin? -> facts or null
    if(c.length<200)return null;const n=c.length-1,p=c[n][4],r=m=>p/c[n-m][4]-1,sum=(a,b)=>{let q=0;for(let i=a;i<=b;i++)q+=c[i][5];return q};
    const mv=[],vo=[];for(let i=5;i<n-15;i+=5){mv.push(Math.abs(c[i][4]/c[i-5][4]-1));vo.push(sum(i-4,i))}
    const usual=SCAN.med(mv),x=sum(n-4,n)/(vo.reduce((a,b)=>a+b,0)/vo.length||Infinity),d5=r(5),d15=r(15);
    if(h.k==='jump'){const f=Math.abs(d5)>=SCAN.JUMP5?[5,d5]:Math.abs(d15)>=SCAN.JUMP15?[15,d15]:null;if(!f||Math.abs(f[1])<5*usual*Math.sqrt(f[0]/5))return null;return{m:f[0],d:f[1],x,side:Math.sign(f[1])}}
    if(h.k==='vol')return x>=SCAN.BURST&&Math.abs(d5)<.015?{m:5,d:d5,x,side:0}:null;
    return Math.abs(d15)<.01?{m:15,d:d15,x,oi:h.x,side:0}:null},
  past(c){                                       // the hour before the page was opened: the first minute in which a jump could be seen. Nothing later is used
    if(c.length<30)return null;const mv=[];
    for(let k=15;k<c.length;k++){const a=c[k][4]/c[k-5][4]-1,b=c[k][4]/c[k-15][4]-1,u=mv.length>=5?SCAN.med(mv):0;mv.push(Math.abs(a));
      const f=Math.abs(a)>=SCAN.JUMP5?[5,a]:Math.abs(b)>=SCAN.JUMP15?[15,b]:null;if(f&&Math.abs(f[1])>=4*u*Math.sqrt(f[0]/5))return{k:'jump',m:f[0],d:f[1],side:Math.sign(f[1]),t:c[k][0]+60,p:c[k][4]}}
    return null},
  late(c,h,open){                                // a jump seen just after opening: would the same rule have shown it before the page was open? Then it was not seen live
    for(let i=0;i<15;i++)if(SCAN.check(c.filter(r=>r[0]+60<=open-i*60),h))return true;return false},
  groups(E){                                     // seen live (normal, thin) and, apart, what came from before the page was open: that rule is softer and its time depends on when the page is opened
    const L=E.filter(e=>!e.past&&!e.turn);return{live:L.filter(e=>!SCAN.thin(e)),thin:L.filter(SCAN.thin),past:E.filter(e=>e.past),turn:E.filter(e=>!e.past&&e.turn)}},      // turn = the other way within an hour (new in version 10): counted apart, so the older lines keep their rule
  days(E,k='h1'){return new Set(E.filter(e=>e.k==='jump'&&Number.isFinite(e[k])).map(e=>Math.floor(e.t/86400))).size},      // on how many different days are there results? One day is one market, not many
  due(E,now){                                    // the results that can be read now, the oldest first, so that none waits for ever
    const o=[];for(const e of E)for(const[k,h]of[['h1',1],['h4',4],['h24',24]])if(!(k in e)&&now-e.t>=h*3600+90)o.push([e,k,e.t+h*3600]);return o.sort((a,b)=>a[2]-b[2])},
  LATE:1798268400,                               // version 9 (26 Dec 2026, 06:15-07:04 UTC) read the 1-hour price 2 minutes late, last at the alert of 06:34. All alerts before 07:00 are read once more
  reread(E){let n=0;for(const e of E)if(e.t<SCAN.LATE&&'h1'in e){delete e.h1;n++}return n},
  state(e,p,now){                                // [word, colour] of an alert, from the price now
    const g=p/e.p-1,min=(now-e.t)/60;if(!(p>0))return['','']; if(min>1440)return['Old',''];
    if(e.k==='jump'){const q=e.side*g;if(q>=Math.max(.01,Math.abs(e.d)*.5))return['Went on',e.side>0?'up':'dn'];if(q<=-Math.abs(e.d)*.5)return['Turned back',e.side>0?'dn':'up']}
    else if(Math.abs(g)>=.02)return[g>0?'Moved up':'Moved down',g>0?'up':'dn'];
    return min<=10?['New','new']:['No clear move yet','']},
  score(E,k='h1'){                               // how the alerts did 1, 4 or 24 hours later (k = h1, h4, h24)
    const j=E.filter(e=>e.k==='jump'&&Number.isFinite(e[k])),o=E.filter(e=>e.k!=='jump'&&Number.isFinite(e[k]));
    return{n:j.length,on:j.filter(e=>e.side*e[k]>0).length,avg:j.length?j.reduce((a,e)=>a+e.side*e[k],0)/j.length:NaN,qn:o.length,q2:o.filter(e=>Math.abs(e[k])>=.02).length}},
  story(E,s,now){                                // everything that was written down about one coin in the last 24 hours, the oldest first: [time, what, price, alert]
    const o=[];for(const e of E)if(e.s===s&&now-e.t<SCAN.OLD){o.push([e.t,'alert',e.p,e]);if(e.tb)o.push([e.tb,'back',NaN,e]);if(e.wo)o.push([e.wo,'on',NaN,e])}return o.sort((a,b)=>a[0]-b[0])},
  pulse(R,m,ok=SCAN.SIZE.ok){                                    // the whole market in one picture: 13 columns from -3% to +3%
    const x=R.filter(r=>ok(r.v)).map(r=>r.d[m]).filter(Number.isFinite),B=Array(13).fill(0),w={1:.001,5:.002,15:.003,60:.005}[m];
    for(const v of x)B[Math.max(0,Math.min(12,Math.round(v/w)+6))]++;return{n:x.length,up:x.filter(v=>v>0).length,med:SCAN.med(x),B,w}},
  FEE:.004,                                      // what such a quick trade costs with fees and bad fills, in all
  follow(S){                                     // S = the engine's record of fast moves {live, thin: {h1: [n, further on, sum]}} -> what following every one of them gave on average, before costs. null = fewer than 100 with a result after 4 hours
    const o={};for(const h of['h1','h4','h24']){let n=0,s=0;for(const g of['live','thin'])if(S?.[g]?.[h]){n+=S[g][h][0];s+=S[g][h][2]}o[h]={n,avg:n?s/n:NaN}}
    return o.h4.n<100?null:{...o,paid:['h1','h4','h24'].some(h=>o[h].n>=100&&o[h].avg>SCAN.FEE)}}
};
if(typeof module!=='undefined')module.exports=SCAN;
