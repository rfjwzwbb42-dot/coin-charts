// Paper cards (version 9.9, 28 Dec 2026): a level chosen by eye, frozen before the price arrives, judged by fixed rules. No money.
// A card = {id, s, side: 1 long | -1 short, e: limit, sl, tp: shares, p: price then, t: time}. $100 x 10 = a position of $1,000.
// Rules, the same as in our exams: the order waits 24 hours; it counts as filled only when the price trades 0.05% through it;
// in the candle of the fill only the stop can count; later the stop comes first when one candle touches both; a jump over the stop is paid; out after 72 hours; $1.40 costs.
const PAPER={
  SIZE:1000,COST:1.4,WAIT:86400,HOLD:259200,THRU:.0005,MIN:.003,MAX:.10,MADE:20,
  END:{TARGET:1,STOP:1,TIME:1,EXPIRED:1,CANCEL:1,NODATA:1},
  away:(side,p,e)=>side>0?1-e/p:e/p-1,                                   // how far the price still has to go to the order; below 0 = it is already there
  bad(k){const d=PAPER.away(k.side,k.p,k.e);return !(k.e>0)?'Please type a price.':d<PAPER.MIN?'The price is already at this level. A card must be saved before the price arrives (at least 0.3% away).':d>PAPER.MAX?'This level is more than 10% away. Choose one that is nearer.':''},
  needed:(sl,tp)=>(PAPER.SIZE*sl+PAPER.COST)/(PAPER.SIZE*(sl+tp)),       // share of winners that pays for the losers
  usd:(k,q)=>(k.z||PAPER.SIZE)*k.side*(q/k.e-1)-PAPER.COST*(k.z||PAPER.SIZE)/PAPER.SIZE,      // k.z, k.hold: only the page's own signal cards (practice.js) have their own size and time
  judge(k,c,step,now){                                                   // c = candles [t,o,h,l,c,...] oldest first, the running one included
    const H=k.hold||PAPER.HOLD,up=k.side>0,stop=k.e*(1-k.side*k.sl),goal=k.e*(1+k.side*k.tp),L=c.filter(r=>r[0]>=k.t);g=k.side,far=(x,b)=>g*(x/k.e-1)>b?g*(x/k.e-1):b;let f=null,last=0,mf=0,ma=0,nr=9;      // mf, ma = the best and the worst point while the trade was open, as shares of the entry
    const end=(w,at,q)=>({w,f,at,q,usd:PAPER.usd(k,q),mf:+mf.toFixed(5),ma:+Math.min(ma,g*(q/k.e-1)).toFixed(5)});
    if(c.length&&c[0][0]>k.t+step||!c.length)return{w:'NODATA'};
    const never=()=>({w:'EXPIRED',at:k.t+PAPER.WAIT,usd:0,...(nr<9?{nr:+nr.toFixed(5)}:{})});      // nr = how near the price came to the order that was never filled
    for(const r of L){
      if(f===null){
        if(r[0]>=k.t+PAPER.WAIT)return never();nr=Math.min(nr,up?r[3]/k.e-1:1-r[2]/k.e);
        if(up?r[3]<k.e*(1-PAPER.THRU):r[2]>k.e*(1+PAPER.THRU)){f=r[0];last=r[4];if(up?r[3]<=stop:r[2]>=stop)return end('STOP',r[0]+step,stop);ma=Math.min(ma,g*((up?r[3]:r[2])/k.e-1));continue}
      }else{
        if(r[0]>=f+H)return end('TIME',f+H,last);
        if(up?r[3]<=stop:r[2]>=stop){const q=up?Math.min(stop,r[1]):Math.max(stop,r[1]);return end('STOP',r[0]+step,q)}
        if(up?r[2]>goal:r[3]<goal){mf=k.tp;return end('TARGET',r[0]+step,goal)}
        mf=far(up?r[2]:r[3],mf);ma=Math.min(ma,g*((up?r[3]:r[2])/k.e-1));last=r[4];
      }}
    if(f===null)return now>=k.t+PAPER.WAIT+step?never():{w:'WAIT'};
    if(now>=f+H+step)return end('TIME',f+H,last);const{at,...o}=end('OPEN',0,last);return o;
  },
  rng(n){let a=n>>>0;return()=>{a=a+0x6D2B79F5>>>0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}},
  made(k){const g=PAPER.rng(k.t%1e9),d=PAPER.away(k.side,k.p,k.e);return Array.from({length:PAPER.MADE},()=>{const x=g(),m=x<.5?.6+.5*x:1.15+.7*(x-.5);return{...k,e:k.p*(1-k.side*d*m)}})},     // the same card at 0.60-0.85 or 1.15-1.50 times the distance
  luck(k,c,step,now){const R=PAPER.made(k).map(x=>PAPER.judge(x,c,step,now));return R.every(r=>PAPER.END[r.w])?R.reduce((a,r)=>a+(r.usd||0),0)/R.length:null},     // only when all of them are finished
  score(K){                                                              // K = finished cards with r (result) and u (average of its made-up cards)
    const D=K.filter(k=>k.r&&['TARGET','STOP','TIME','EXPIRED'].includes(k.r.w)),F=D.filter(k=>k.r.f!==undefined),U=D.filter(k=>Number.isFinite(k.u)),avg=(L,f)=>L.length?L.reduce((a,x)=>a+f(x),0)/L.length:null;
    return{n:D.length,filled:F.length,won:F.filter(k=>k.r.usd>0).length,sum:D.reduce((a,k)=>a+k.r.usd,0),trade:avg(F,k=>k.r.usd),card:avg(U,k=>k.r.usd),luck:avg(U,k=>k.u),both:U.length}}
};
if(typeof module!=='undefined')module.exports=PAPER;
