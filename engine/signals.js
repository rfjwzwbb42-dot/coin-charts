// Signal cards (version 9.8, 27 Dec 2026): setups whose REASON passed a locked exam. On paper, not proven as a trade, no money. Everything is worked out on the phone from public prices.
// U = first trade on Upbit: such coins fell more than similar coins in the next 72 hours. C = Upbit closes a coin: the last day before it.
const SIG={
  H:3600,COST:.003,TEN:.08,START:Date.UTC(2026,11,28)/1000,
  R:{U:{side:-1,stop:.15,name:'New on Upbit',why:'Upbit opened trading in this coin. In our exam (44 coins, the last 12 months) such coins fell 11 points more than similar coins in the 72 hours after it.',past:'As a trade it is not proven: on 63 older listings this plan won 65% and made +$19 each with $100 x 10 after costs, which can still be luck. Funding fees are not in that old number, and they can be large. It also assumes that the stop comes before Bitget closes the trade: with 10x that is not true for every coin.'},
    C:{side:-1,stop:.20,name:'Upbit closes this coin',why:'Trading there stops at a fixed time. Nobody is forced to sell: the coins can still be withdrawn for some weeks after it. But who wants to sell on Upbit must do it before. In our exam (14 coins) a short in the last day made +11% on average, after costs and funding.',past:'Early evidence only: 14 coins, one month made half of the result, and a coin can jump 20% or more in that day.'}},
  CLOSING:[['CVC',Date.UTC(2027,0,18,6)/1000,'17 February 2027']],      // [coin, trading stops, withdrawals until]: planned closures from Upbit's own notices, read on 27 Dec 2026 (withdrawal date: news reports of 18 Dec, added 28 Dec). No card: WAVES (11 Jan), REI, AHT (18 Jan): no futures; INIT (25 Jan): not in the won market and its futures price is 30% off the spot price
  KNOWN:new Set(`0G 1INCH 2Z A AAVE ADA AERO AGLD AHT AI AKT ALGO ALT ANIME ANKR API3 APT ARB ARDR ARK ARKM ARX ASTR ATH ATOM AUCTION AVAX AVNT AWE AXIS AXL AXS AZTEC B3 BABY BARD BAT BCH BEAM BERA BFC BIGTIME BIO BIRB BLEND BMT BNB BORA BOUNTY BREV BSB BSV BTC BTT CAP CARDS CARV CASHCAT CBK CC CELO CFG CFX CHIP CHZ CKB CLEAR COMP COW CP CRO CRV CT CTC CVC CYBER DATA DEEP DIA DKA DOGE DOOD DOS DOT DRV EDGE EGLD ELF ELSA ENA ENS ENSO ERA ESP ETC ETH ETHFI EUL EURC F FCT2 FF FIL FLOCK FLUID FOLD G GAME2 GAS GEOD GLM GMT GRT GRVT GTC HAEDAL HBAR HIVE HOLO HOME HP HUNT HYPE HYPER ICP ID IMX IN INJ IO IOST IOTA IOTX IQ IRYS JPYC JST JTO JUP KAIA KAITO KAT KAVA KERNEL KITE KMNO KNC LA LAYER LINEA LINK LIT LPT LSK MANA MASK MBL ME MED MEGA MEME2 MET2 META META2 MEW MINA MIRA MLK MMT MNT MOC MOCA MON MOODENG MORPHO MOVE MPLX MTL MVL NCT NEAR NEO NEWT NIL NMR NOT NXPC O ON ONDO ONG ONT OP OPEN OPG ORBS ORCA ORDER PENDLE PENGU PEPE PIEVERSE PLUME POD POKT POL POLYX PONS POWR PRL PROM PROS PROVE PUFFER PUMP PUNDIX PYTH PYUSD QKC QTUM QUID RAY RE RED RENDER RITUAL RLUSD RSR SAFE SAHARA SANC SAND SC SEI SENT SHIB SIGN SKR SKY SLX SNT SOL SOMI SONIC SOON SPK SPX STABLE STEEM STRAX STRK STX SUI SUN SUPER SYRUP T TAIKO TAO TFUEL THETA TIA TOKAMAK TOSHI TRAC TREE TRUMP TRUST TRX UNI UP2 USD1 USDC USDE USDG USDS USDT VANA VET VIRTUAL VTHO VVV W WAL WAVES WAXP WCT WET WIF WLD WLFI XAUT XCN XEC XLM XPL XRP XTZ YGG ZAMA ZBT ZETA ZK ZKC ZKP ZORA ZRO ZRX`.split(' ')),      // coins in Upbit's won market on 27 Dec 2026: everything else is new
  STABLE:new Set(['USDT','USDC','USDS','USDE','USD1','USDG','OUSD','FDUSD','PYUSD','RLUSD','EURC','DAI','TUSD','JPYC']),
  upbit(first){const e=Math.floor(first/3600)*3600+7200;return{r:'U',t:e,end:e+72*3600,known:first}},      // the first hourly close at least 60 minutes after the hour of the first trade began
  closing(t){return{r:'C',t:t-86400,end:t-3600,known:t}},
  fresh(all){return all.filter(m=>/^KRW-[A-Z0-9]+$/.test(m)).map(m=>m.slice(4)).filter(s=>!SIG.KNOWN.has(s)&&!SIG.STABLE.has(s))},
  // leverage (since 2 Jan 2027, display only): with isolated margin Bitget closes a short when its loss has eaten the margin down to the maintenance share m. Returned as a share above the entry (0.078 = +7.8%)
  liq:(L,m)=>(1+1/L)/(1+m+.0006)-1,
  lev(stop,room,m,max=10){for(let L=Math.min(10,Math.floor(max));L>=1;L--)if(SIG.liq(L,m)>=stop+room)return L;return 0},      // the highest leverage at which the stop comes first, with room to spare; 0 = none
  ROOM:{order:.01,close:.05},                    // a stop order needs little room; a stop that waits for the end of an hour needs more, because the price can jump inside the hour
  state(k,c,now){                                // k = card, c = closed 1-hour candles [t, o, h, l, c, v] -> what happened so far. Only closing prices count
    const R=SIG.R[k.r],at=t=>c.find(x=>x[0]+3600===t);if(now<k.t+20)return{w:'WAIT'};
    const e=at(k.t);if(!e)return{w:'NOPRICE'};const p=e[4],stop=p*(1-R.side*R.stop),o={p,stop};
    for(const x of c){const t=x[0]+3600;if(t<=k.t||t>k.end)continue;if(R.side*(x[4]-stop)<=0)return{...o,w:'STOP',q:x[4],at:t,res:R.side*(x[4]/p-1)-SIG.COST}}
    const z=at(k.end);if(z)return{...o,w:'DONE',q:z[4],at:k.end,res:R.side*(z[4]/p-1)-SIG.COST};
    if(now>k.end+7200)return{...o,w:'NOPRICE'};
    const l=c.filter(x=>x[0]+3600>=k.t).at(-1);return{...o,w:'OPEN',q:l[4],at:l[0]+3600,res:R.side*(l[4]/p-1)}},
  ten(k,c,now){                                  // the plan for $100 x 10 (P2-10x): same entry and end, stop and target 8% away as orders on the exchange, so highs and lows count; both in one hour = stop
    const s=SIG.R[k.r].side,at=t=>c.find(x=>x[0]+3600===t);if(now<k.t+20)return{w:'WAIT'};
    const e=at(k.t);if(!e)return{w:'NOPRICE'};const p=e[4],stop=p*(1-s*SIG.TEN),goal=p*(1+s*SIG.TEN),o={p,stop,goal},res=q=>s*(q/p-1)-SIG.COST;
    for(const x of c){const t=x[0]+3600;if(t<=k.t||t>k.end)continue;
      if(s<0?x[2]>=stop:x[3]<=stop){const q=s<0?Math.max(stop,x[1]):Math.min(stop,x[1]);return{...o,w:'STOP',q,at:t,res:res(q)}}
      if(s<0?x[3]<goal:x[2]>goal)return{...o,w:'TARGET',q:goal,at:t,res:res(goal)}}
    const z=at(k.end);if(z)return{...o,w:'DONE',q:z[4],at:k.end,res:res(z[4])};if(now>k.end+7200)return{...o,w:'NOPRICE'};
    const l=c.filter(x=>x[0]+3600>=k.t).at(-1);return{...o,w:'OPEN',q:l[4],at:l[0]+3600,res:res(l[4])}}
};
if(typeof module!=='undefined')module.exports=SIG;
