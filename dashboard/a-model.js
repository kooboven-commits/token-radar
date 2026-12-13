// Value model (radar-6) + peer token odds for main.ts and browser; snapshot fields only, no names.
// Value = size_curve(TVL) * sector * growth * age * chains: Huber IRLS on live comparables, sector
// residuals shrunk n/(n+10), growth a stated +-20% tanh tilt, LOO bands.
// Token odds: L2 logistic over every protocol the house product rule keeps, token or not; a readiness
// index (how often look-alike peers record a token), never a launch forecast. Ranks use value only.
((root) => {
  'use strict';

  const K = {
    version: 'radar-6', pivot_usd: 1e8, huber_delta: 0.8, huber_iters: 25,
    huber_pen: [0, 0.5, 25, 25, 25], // [intercept, log TVL, log age, undated, log2 chains]
    growth_cap: 0.20, growth_scale: 25, cat_min: 3, sec_shrink: 10, cat_cap: 10,
    boot_draws: 200, boot_seed: 20261114, drop_share: 0.10, // Farm scenario share only; never enters value or rank.
  };

  const SECTORS = [
    ['Vaults', /curator|allocator/i], ['Lending', /lending|^cdp|collateral/i],
    ['Trading', /^dexs?$|derivative|prediction|otc|options/i], ['Yield', /yield|farm|basis|cedefi|liquidity|index/i],
    ['Assets', /rwa|stablecoin|payment|card|insurance/i], ['Networks', /./],
  ];

  const round = (n, p) => Math.round(n * 10 ** p) / 10 ** p, known = (n) => typeof n === 'number' && Number.isFinite(n);
  const mean = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
  const sectorOf = (cat) => (SECTORS.find(([, re]) => re.test(cat || '')) || SECTORS[5])[0];
  const quantile = (list, q) => {
    if (!list.length) return 0;
    const a = list.slice().sort((x, y) => x - y), at = (a.length - 1) * q, lo = Math.floor(at);
    return a[lo] + (a[Math.ceil(at)] - a[lo]) * (at - lo);
  };
  const median = (a) => quantile(a, 0.5);

  function rng32(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function solveLinear(A, b) {
    const n = b.length, M = A.map((r, i) => r.concat(b[i]));
    for (let c = 0; c < n; c++) {
      let piv = c;
      for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r;
      [M[c], M[piv]] = [M[piv], M[c]];
      const d = M[c][c] || 1e-12;
      for (let j = c; j <= n; j++) M[c][j] /= d;
      for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c]; for (let j = c; j <= n; j++) M[r][j] -= f * M[c][j]; }
    }
    return M.map((r) => r[n]);
  }

  function fitWeightedRidge(X, y, w, pen) {
    const p = X[0].length, A = Array.from({ length: p }, () => new Array(p).fill(0)), rhs = new Array(p).fill(0);
    for (let i = 0; i < X.length; i++) {
      const wi = w[i], xi = X[i], yi = y[i];
      for (let j = 0; j < p; j++) { rhs[j] += wi * xi[j] * yi; for (let k = j; k < p; k++) A[j][k] += wi * xi[j] * xi[k]; }
    }
    for (let j = 0; j < p; j++) { A[j][j] += pen[j]; for (let k = 0; k < j; k++) A[j][k] = A[k][j]; }
    return solveLinear(A, rhs);
  }

  function fitHuber(X, y, pen) {
    let w = new Array(X.length).fill(1), beta = fitWeightedRidge(X, y, w, pen);
    for (let it = 0; it < K.huber_iters; it++) {
      const res = y.map((yi, i) => yi - dot(X[i], beta));
      const cut = K.huber_delta * Math.max(0.1, median(res.map(Math.abs)) * 1.4826);
      w = res.map((r) => (Math.abs(r) <= cut ? 1 : cut / Math.abs(r)));
      beta = fitWeightedRidge(X, y, w, pen);
    }
    return beta;
  }

  function trainStats(live) {
    const gr = live.map((p) => p.change_7d).filter(known), ag = live.map((p) => p.age_days).filter(known);
    return { med_growth: gr.length ? median(gr) : 0, med_age: ag.length ? median(ag) : 365, min_age: ag.length ? Math.max(60, quantile(ag, 0.05)) : 90 };
  }

  const growthTilt = (change7d, medGrowth) => (known(change7d) ? 1 + K.growth_cap * Math.tanh((change7d - medGrowth) / K.growth_scale) : 1);

  function features(p, st) {
    const ageVal = known(p.age_days) ? Math.max(st.min_age, p.age_days) : st.med_age;
    return [1, Math.log(p.tvl_usd / K.pivot_usd), Math.log(ageVal / st.med_age), known(p.age_days) ? 0 : 1, Math.log2(Math.max(1, (p.chains || []).length))];
  }

  function fitHierarchy(live, resids) {
    const cap = Math.log(K.cat_cap), secG = {}, sec = {};
    live.forEach((p, i) => {
      const s = sectorOf(p.category || 'Other');
      (secG[s] = secG[s] || []).push(resids[i]);
    });
    const clamp = (v) => Math.max(-cap, Math.min(cap, v));
    Object.keys(secG).sort().forEach((s) => { const a = secG[s]; sec[s] = a.length >= K.cat_min ? (clamp(median(a)) * a.length) / (a.length + K.sec_shrink) : 0; });
    return { sec };
  }
  const hierVal = (h, c) => (h.sec[sectorOf(c)] || 0);

  function fitRaw(live) {
    const st = trainStats(live), X = live.map((p) => features(p, st));
    const yAdj = live.map((p) => Math.log(p.mcap_usd / growthTilt(p.change_7d, st.med_growth)));
    const beta = fitHuber(X, yAdj, K.huber_pen);
    const hier = fitHierarchy(live, yAdj.map((v, i) => v - dot(X[i], beta)));
    return { st, beta, hier };
  }

  function predRaw(m, p) {
    return dot(features(p, m.st), m.beta) + hierVal(m.hier, p.category) + Math.log(growthTilt(p.change_7d, m.st.med_growth));
  }

  // Odds x (fit-peer stats): TVL, age, undated, chains, growth, unreported, shrunk LOO category log-odds,
  // age quartile hinges, growth clip 5-95%, chain reach (min/mean log peer count), chain flags.
  const ODDS = { k: 5, lam: 10, chain_min: 20 }, GROUPS = 'tvl age age chains growth growth category age age age growth'.split(' ');
  function oddsX(m, p, y) {
    const c = m.cat[p.category || 'Other'] || [0, 0], n = c[0] - (y === undefined ? 0 : 1), h = c[1] - (y || 0), g = known(p.change_7d) ? p.change_7d : 0;
    const x = [Math.log10(p.tvl_usd), (known(p.age_days) ? p.age_days : m.med_age) / 365, known(p.age_days) ? 0 : 1, Math.log(1 + p.chains.length),
      Math.sign(g) * Math.log1p(Math.abs(g)), known(p.change_7d) ? 0 : 1, Math.log((h + ODDS.k * m.base) / (n - h + ODDS.k * (1 - m.base)))];
    const reach = p.chains.map((k) => Math.log1p(m.ch[k] || 0));
    m.age_q.forEach((q) => x.push(Math.max(0, x[1] - q)));
    x.push(Math.max(m.g_lo, Math.min(m.g_hi, g)), quantile(reach, 0), mean(reach));
    m.flags.forEach((k) => x.push(p.chains.includes(k) ? 1 : 0));
    return x.map((v, j) => (m.off.includes(GROUPS[j] || 'chains') ? 0 : (v - (m.mu?.[j] ?? 0)) / (m.sd?.[j] ?? 1)));
  }
  function fitOdds(peers, off = []) {
    const cat = {}, ch = {}, ag = peers.map((p) => p.age_days).filter(known);
    peers.forEach((p) => { const c = (cat[p.category || 'Other'] ||= [0, 0]); c[0]++; c[1] += p.y; p.chains.forEach((k) => { ch[k] = (ch[k] || 0) + 1; }); });
    const gr = peers.map((p) => p.change_7d).filter(known), m = { base: mean(peers.map((p) => p.y)), cat, ch, med_age: ag.length ? median(ag) : 365,
      age_q: [0.25, 0.5, 0.75].map((q) => quantile(ag, q) / 365), g_lo: quantile(gr, 0.05), g_hi: quantile(gr, 0.95), flags: Object.keys(ch).filter((k) => ch[k] >= ODDS.chain_min).sort(), off };
    const X0 = peers.map((p) => oddsX(m, p, p.y));
    m.mu = X0[0].map((_, j) => mean(X0.map((x) => x[j])));
    m.sd = X0[0].map((_, j) => Math.sqrt(mean(X0.map((x) => (x[j] - m.mu[j]) ** 2))) || 1);
    const X = peers.map((p) => [1, ...oddsX(m, p, p.y)]), pen = X[0].map((_, j) => (j ? ODDS.lam : 0));
    let w = pen.map(() => 0);
    for (let it = 0; it < 25; it++) {
      const q = X.map((x) => 1 / (1 + Math.exp(-dot(x, w)))), h = q.map((v) => Math.max(1e-6, v * (1 - v)));
      w = fitWeightedRidge(X, X.map((x, i) => dot(x, w) + (peers[i].y - q[i]) / h[i]), h, pen);
    }
    m.w = w.map((v) => round(v, 6));
    return m;
  }
  const oddsOf = (m, p) => 1 / (1 + Math.exp(-dot([1, ...oddsX(m, p)], m.w)));

  function calibrate(live, pre, peers) {
    const raw = fitRaw(live), yAll = live.map((p) => Math.log(p.mcap_usd));
    const oofPred = [], oofFlat = [], oofConst = [], oofRes = [];
    for (let i = 0; i < live.length; i++) {
      const tr = live.filter((_, j) => j !== i), pr = predRaw(fitRaw(tr), live[i]);
      oofPred.push(pr); oofRes.push(yAll[i] - pr);
      oofFlat.push(Math.log(live[i].tvl_usd) + median(tr.map((q) => Math.log(q.mcap_usd / q.tvl_usd))));
      oofConst.push(median(tr.map((q) => Math.log(q.mcap_usd))));
    }
    const roundMap = (obj) => Object.fromEntries(Object.keys(obj).sort().map((k) => [k, round(obj[k], 4)]));
    const sectors = {}, secN = {};
    live.forEach((p) => { const s = sectorOf(p.category); secN[s] = (secN[s] || 0) + 1; });
    Object.keys(secN).sort().forEach((s) => { sectors[s] = { n: secN[s], factor: round(Math.exp(raw.hier.sec[s] || 0), 2) }; });

    return {
      comparables: live.length, at_100m_usd: Math.round(Math.exp(raw.beta[0]) / 1e4) * 1e4, exponent: round(raw.beta[1], 3),
      huber: { beta: raw.beta.map((v) => round(v, 4)), sec: roundMap(raw.hier.sec) },
      stats: {
        med_growth: round(raw.st.med_growth, 2), med_age: Math.round(raw.st.med_age), min_age: round(raw.st.min_age, 1),
        board_med_growth: round(median(pre.map((p) => p.change_7d).filter(known)) || 0, 2), board_med_age: Math.round(median(pre.map((p) => p.age_days).filter(known)) || 365),
      },
      sectors,
      band_low: round(Math.exp(quantile(oofRes, 0.25)), 2), band_high: round(Math.exp(quantile(oofRes, 0.75)), 2),
      band_p10: round(Math.exp(quantile(oofRes, 0.10)), 2), band_p90: round(Math.exp(quantile(oofRes, 0.90)), 2),
      odds: fitOdds(peers),
      _oof: { yAll, oofFlat, oofConst, oofPred },
    };
  }

  const curve = (tvl, cal) => Math.exp(cal.huber.beta[0] + cal.huber.beta[1] * Math.log(tvl / K.pivot_usd));

  function score(p, cal) {
    const f = features(p, cal.stats), b = cal.huber.beta, c = p.category || 'Other';
    const hLog = hierVal(cal.huber, c), gRaw = growthTilt(p.change_7d, cal.stats.med_growth);
    const curveUsd = Math.exp(b[0] + b[1] * f[1]), ageRaw = Math.exp(b[2] * f[2] + b[3] * f[3]), chRaw = Math.exp(b[4] * f[4]);
    const logVal = b[0] + b[1] * f[1] + hLog + Math.log(gRaw) + b[2] * f[2] + b[3] * f[3] + b[4] * f[4], val = Math.exp(logVal);
    const usdCap = (v) => Math.max(1, Math.min(1e14, Math.round(v))), implied = usdCap(val);
    return {
      curve_usd: curveUsd, sector: sectorOf(c), category: round(Math.exp(hLog), 2), growth: round(gRaw, 3), age: round(ageRaw, 3), chains: round(chRaw, 3),
      token_odds: round(oddsOf(cal.odds, p), 4), implied,
      low: usdCap(val * cal.band_low), high: usdCap(val * cal.band_high), p10: usdCap(val * cal.band_p10), p90: usdCap(val * cal.band_p90),
      per_1k: (implied * K.drop_share / p.tvl_usd) * 1000,
    };
  }

  // Refit stability only (bootstrap of live comparables), not per-token residual noise.
  function bootstrapRanks(live, pre) {
    const r = rng32(K.boot_seed), n = live.length, draws = pre.map(() => []);
    for (let b = 0; b < K.boot_draws; b++) {
      const m = fitRaw(Array.from({ length: n }, () => live[Math.floor(r() * n)]));
      pre.map((p, idx) => ({ idx, v: predRaw(m, p) }))
        .sort((a, b2) => b2.v - a.v || (pre[a.idx].slug < pre[b2.idx].slug ? -1 : 1))
        .forEach((o, rank) => draws[o.idx].push(rank + 1));
    }
    return Object.fromEntries(pre.map((p, idx) => [p.slug, { rank_low: Math.max(1, Math.round(quantile(draws[idx], 0.10))), rank_high: Math.min(pre.length, Math.round(quantile(draws[idx], 0.90))) }]));
  }

  root.RadarModel = { K, SECTORS, sectorOf, growthTilt, calibrate, score, curve, bootstrapRanks, fitRaw, predRaw, fitOdds, oddsOf, ODDS, quantile, rng32, mean, round };
})(globalThis);
