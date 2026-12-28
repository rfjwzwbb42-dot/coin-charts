// One map of support and resistance per coin, the same on every timeframe (24 Dec 2026).
// Before, every timeframe had its own zones: four different supports for one coin, and clear lows that were touched once were hidden.
// levels(c, day): c = closed 4H candles [t, o, h, l, c, v], day = closed daily candles, both oldest first -> [{lo, hi, n, t, k, d}]
//   a turn = the price moved at least twice the coin's own average 4H range into it and out of it again
//   n = number of turns, t = time of the last one, k = 'zone' (2+ turns close together) | 'low' | 'high' (one turn that no 4H close has broken since), d = from the daily chart
// choose(all, price): the level the price is in, and up to 4 below (S1 = nearest) and 4 above (R1 = nearest). Display only, never a signal.
(function (root) {
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  function spread(c, n) {                                   // average candle range as a share of the price
    n = Math.min(n, c.length - 1); let s = 0;
    for (let i = c.length - n; i < c.length; i++) s += Math.max(c[i][2] - c[i][3], Math.abs(c[i][2] - c[i - 1][4]), Math.abs(c[i][3] - c[i - 1][4])) / c[i][4];
    return n < 1 ? 0 : s / n;
  }
  function turns(c, move) {                                 // what the eye sees: the price came down by `move` or more, turned, and went up by `move` or more (and the other way round)
    const out = []; let up = 0, hi = 0, lo = 0;             // up: 1 = looking for a high, -1 = for a low, 0 = not known yet; hi / lo = candle of the extreme so far
    for (let i = 1; i < c.length; i++) {
      const newHi = c[i][2] > c[hi][2], newLo = c[i][3] < c[lo][3];
      if (up >= 0 && newHi) hi = i;
      if (up <= 0 && newLo) lo = i;
      if (up >= 0 && (newHi ? c[i][4] : c[i][3]) <= c[hi][2] * (1 - move)) { if (up) out.push({i: hi, p: c[hi][2], k: 'high'}); up = -1; lo = i; }        // same candle as the new high: only its close counts, the order inside a candle is not known
      else if (up <= 0 && (newLo ? c[i][4] : c[i][2]) >= c[lo][3] * (1 + move)) { if (up) out.push({i: lo, p: c[lo][3], k: 'low'}); up = 1; hi = i; }
    }
    return out;
  }
  function crossed(c, from, lo, hi) {
    let x = 0, last = 0;
    for (let i = from; i < c.length; i++) { const s = c[i][4] > hi ? 1 : c[i][4] < lo ? -1 : 0; if (s && last && s !== last) x++; last = s || last; }
    return x;
  }
  function find(c, a, day) {
    const width = clamp(.6 * a, .006, .04), all = turns(c, clamp(2 * a, .02, .15)).sort((x, y) => x.p - y.p || x.i - y.i), groups = [], out = [];
    for (const t of all) { const g = groups[groups.length - 1]; if (g && t.p <= g[0].p * (1 + width)) g.push(t); else groups.push([t]); }
    for (const g of groups) {
      const time = g.slice().sort((x, y) => x.i - y.i);
      let zone = null;                                      // the newest turns of a group that belong together: old ones that the price has walked through again and again are left out
      for (let k = 0; k <= time.length - 2 && !zone; k++) {
        const r = time.slice(k), lo = Math.min(...r.map(t => t.p)), hi = Math.max(...r.map(t => t.p));
        if (crossed(c, r[0].i, lo, hi) <= Math.max(3, r.length)) zone = {lo, hi, n: r.length, t: c[r[r.length - 1].i][0], k: 'zone', d: day};
      }
      if (zone) { out.push(zone); continue; }
      for (const t of g) if (c.slice(t.i + 1).every(r => t.k === 'low' ? r[4] >= t.p : r[4] <= t.p)) out.push({lo: t.p, hi: t.p, n: 1, t: c[t.i][0], k: t.k, d: day});
    }
    return out;
  }
  function levels(c, dayC) {
    if (!c || c.length < 30) return Object.assign([], {gap: .01});
    const a = spread(c, 90), out = find(c, a, false), top = Math.max(...c.map(r => r[2])), low = Math.min(...c.map(r => r[3]));
    if (dayC && dayC.length >= 30) for (const z of find(dayC, spread(dayC, 60), true)) if (z.lo > top || z.hi < low) out.push(z);   // the daily chart only adds what lies outside the 4H history
    return Object.assign(out, {gap: clamp(.7 * a, .007, .04)});
  }
  function choose(all, p) {
    const res = all.filter(z => z.k === 'zone' && z.lo <= p && p <= z.hi).slice(0, 1).map(z => ({...z, side: 'IN', name: 'In'}));
    for (const side of ['S', 'R']) {
      const near = z => side === 'S' ? z.hi : z.lo, far = z => Math.abs(near(z) / p - 1);
      const L = all.filter(z => side === 'S' ? z.hi < p : z.lo > p).sort((x, y) => far(x) - far(y)), keep = [];
      for (const z of L) {
        const b = keep[keep.length - 1];
        if (!b || Math.abs(near(z) / near(b) - 1) >= all.gap) { if (keep.length === 4) break; keep.push(z); }
        else if (b.k !== 'zone' && z.k === 'zone') keep[keep.length - 1] = z;                                   // too close together: a zone wins over a single turn
      }
      keep.forEach((z, i) => res.push({...z, side, name: side + (i + 1)}));
    }
    return res;
  }
  root.levels = levels; root.chooseLevels = choose;
  if (typeof module !== 'undefined') module.exports = {levels, choose, turns};
})(typeof window === 'undefined' ? globalThis : window);
