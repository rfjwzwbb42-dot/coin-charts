// The family of a card (docs/LEARN_PR3.md): the same opportunity with ONE thing changed, judged on the same candles. Used by the replay and by the engine. Relatives are never independent evidence.
const FAM=(()=>{const COST=.0014,THRU=.0005,DAY=86400;
// Since 28 Dec 2026, 23:00 UTC every result here includes the funding fees: o.fund = [[time, rate]], oldest first, paid by what is still open at that moment (long pays a rate above 0).
// o = {side, e, stop, t0, wait, hold, z, legs: [[share, price]], be: after the first leg the stop goes here, trail: [from, behind] as shares of the entry, guard: [from, price]: after that gain the stop goes to that price, tim: [seconds, least gain]} ; rows = [t, o, h, l, c]
function sim(o,rows){const g=o.side,up=g>0;let f=null,stop=o.stop,left=1,usd=0,best=0,last=o.e,i=0,fee=0,j=0;const F=o.fund||[],due=(t,and)=>{for(;j<F.length&&(F[j][0]<t||and&&F[j][0]===t);j++)if(F[j][0]>f)fee-=g*F[j][1]*o.z*left};let legs=o.legs.map(x=>[...x]);const pay=(q,s)=>o.z*s*(g*(q/o.e-1)-(o.cost||COST));
  for(;i<rows.length;i++){const[t,op,h,l,c]=rows[i];if(t<o.t0)continue;const bad=up?l:h,good=up?h:l;
    if(f===null){if(t>=o.t0+o.wait)return{w:'EXPIRED',usd:0};if(o.now){f=t}else if(g*(bad-o.e)<-THRU*o.e){f=t}else continue;if(g*(bad-stop)<=0)return{w:'STOP',f,at:t,usd:pay(stop,1)};last=c;continue}
    due(Math.min(t,f+o.hold));if(t>=f+o.hold)return{w:'TIME',f,at:t,usd:usd+fee+pay(last,left)};if(o.tim&&t>=f+o.tim[0]&&!o.td){o.td=1;if(g*(last/o.e-1)<o.tim[1])return{w:'TIME',f,at:t,usd:usd+fee+pay(last,left)}}due(t,1);
    if(g*(bad-stop)<=0)return{w:usd||stop!==o.stop?'STOP2':'STOP',f,at:t,usd:usd+fee+pay(g*(op-stop)<0?op:stop,left)};
    while(legs.length&&g*(good-legs[0][1])>0){const[s,q]=legs.shift();usd+=pay(q,s);left-=s;if(left<1e-9)return{w:'TARGET',f,at:t,usd:usd+fee};if(o.be)stop=g>0?Math.max(stop,o.be):Math.min(stop,o.be)}
    best=Math.max(best,g*(good/o.e-1));if(o.guard&&best>=o.guard[0])stop=g>0?Math.max(stop,o.guard[1]):Math.min(stop,o.guard[1]);if(o.trail&&best>=o.trail[0]){const q=o.e*(1+g*(best-o.trail[1]));stop=g>0?Math.max(stop,q):Math.min(stop,q)}last=c}
  return{w:f===null?'WAIT':'OPEN',f,usd:null}}
// k = card {side, e, sl, tp, p, t, z, hold}, m = middle of the zone, a = usual range of an hour (share)
function plans(k,m,a,fund){const g=k.side,S=k.e*(1-g*k.sl),T=k.e*(1+g*k.tp),b={side:g,e:k.e,stop:S,t0:k.t,wait:DAY,hold:k.hold,z:k.z,fund,legs:[[1,T]]},at=x=>k.e*(1+g*x),t1=2*k.sl,near=k.p*(1-g*.0005),e1=g>0?Math.min(k.e*(1+.25*a),near):Math.max(k.e*(1-.25*a),near),sv=Math.min(.08,Math.max(.01,3*a)),tr=k.tp>t1*1.02,one=[[1,T]];
  return{ORIG:b,IN1:{...b,e:e1},IN2:{...b,e:m},ST2:{...b,stop:k.e*(1-g*2*k.sl),z:k.z/2},STV:{...b,stop:k.e*(1-g*sv),z:Math.min(k.z,k.z*k.sl/sv)},
    MG1:{...b,legs:tr?[[.5,at(t1)],[.5,T]]:one},MG2:{...b,legs:tr?[[.5,at(t1)],[.5,T]]:one,be:k.e*(1+g*COST)},MG3:{...b,legs:tr?[[1/3,at(t1)],[1/3,at((t1+k.tp)/2)]]:one,trail:tr?[t1,2*k.sl]:null},
    TRL:{...b,legs:[],trail:[k.sl,1.5*k.sl]},TIM:{...b,tim:[DAY,.5*k.sl]},BE1:{...b,guard:[k.sl,k.e*(1+g*COST)]}}}
function run(k,m,a,rows,rnd,fund){const P=plans(k,m,a,fund),R={};for(const n in P)R[n]=sim(P[n],rows);const g=k.side,o=R.ORIG;
  const t2=k.t+1800,q=rows.find(r=>r[0]===t2);R.LATE=!q||rows.some(r=>r[0]<t2&&g*((g>0?r[3]:r[2])-k.e)<0)||g*(q[1]-k.e)<=0?{w:'EXPIRED',usd:0}:sim({...P.ORIG,t0:t2,wait:DAY-1800},rows);
  R.TURN=o.w==='STOP'?(()=>{const e=P.ORIG.stop,x=sim({side:-g,e,stop:k.e,t0:o.at+900,wait:1,now:1,hold:k.hold,z:k.z,fund,cost:.002,legs:[[1,e*(1-g*k.tp)]]},rows);return x})():o.w==='OPEN'||o.w==='WAIT'?{w:o.w,usd:null}:{w:'EXPIRED',usd:0};
  const d=Math.abs(k.e/k.p-1);let s=0,n=0,open=0;for(let i=0;i<10;i++){const x=rnd(),f=x<.5?.6+.5*x:1.15+.7*(x-.5),e=k.p*(1-g*d*f),y=sim({...P.ORIG,e,stop:e*(1-g*k.sl),legs:[[1,e*(1+g*k.tp)]]},rows);if(y.usd===null)open++;else{s+=y.usd;n++}}R.FAKE={w:open?'OPEN':'MADE',usd:open?null:s/n};return R}
const hour=rows=>{const L=rows.slice(-96),x=[];for(let i=0;i+4<=L.length;i+=4){const q=L.slice(i,i+4);x.push((Math.max(...q.map(r=>r[2]))-Math.min(...q.map(r=>r[3])))/q[3][4])}return x.reduce((a,b)=>a+b,0)/x.length};      // usual range of an hour, from the 96 candles before
const rng=s=>{let a=s>>>0;return()=>{a=a+0x6D2B79F5>>>0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}};
return{sim,plans,run,hour,rng,NAMES:['IN1','IN2','ST2','STV','MG1','MG2','MG3','TRL','TIM','BE1','LATE','TURN','FAKE']}})();
if(typeof module!=='undefined')module.exports=FAM;
