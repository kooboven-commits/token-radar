// The value model, radar-3. This one file is the model: main.ts imports it to write board.json, and the
// page loads it to recompute every row it shows. No protocol is named anywhere in it.
//
//   implied = curve(TVL) x category x growth x age x chains
//
//   curve     M x (TVL / $100M) ^ B. M and B are fitted to the snapshot's own live tokens (market cap
//             against TVL) with a Theil-Sen line in log space: the median of all pairwise slopes, so one
//             odd token cannot bend it. B comes out below 1: ten times the TVL is worth far less than ten
//             times the market cap.
//   category  how far the category's live tokens sit off the curve (the median, capped at 10x either way),
//             pulled toward 1 when there are few: median ^ (n / (n + 5)). Fewer than three live tokens say
//             nothing reliable about a category, so it stays at exactly 1.
//   growth    1 + 0.35 x tanh((change_7d - median change_7d) / 25). Measured against the board's median
//             so a market-wide move in asset prices is not read as growth, and flattening so one wild
//             week moves the value by at most 35%. Unreported: 1.
//   age       0.6 + 0.4 x (1 - 2 ^ (-age_days / 365)). Days on record with no token: 0.6 when new, 0.8 at
//             one year, towards 1. A longer record is more likely to last. Undated: the board's median age.
//   chains    1 + 0.05 x log2(chains), at most 1.2. Deposits spread over chains are less fragile.
//
// Every fitted figure is rounded before it is used, so the numbers on screen reproduce the board exactly.
(function (root) {
  'use strict';

  var K = {
    version: 'radar-3',
    pivot_usd: 1e8,
    category_min: 3,
    category_shrink: 5,
    category_cap: 10,
    growth_weight: 0.35,
    growth_scale: 25,
    age_floor: 0.6,
    age_half_life: 365,
    chain_step: 0.05,
    chain_cap: 1.2,
    // Only for the "does farming pay" scenario. It never touches the implied value or the ranking.
    drop_share: 0.1
  };

  function round(n, places) { var f = Math.pow(10, places); return Math.round(n * f) / f; }
  function quantile(list, q) {
    if (!list.length) return null;
    var a = list.slice().sort(function (x, y) { return x - y; });
    var at = (a.length - 1) * q, lo = Math.floor(at), hi = Math.ceil(at);
    return a[lo] + (a[hi] - a[lo]) * (at - lo);
  }
  function median(list) { return quantile(list, 0.5); }
  function known(n) { return typeof n === 'number' && isFinite(n); }

  // The curve and the category factors, from live tokens alone: [{category, tvl_usd, mcap_usd}].
  function fit(live) {
    var x = live.map(function (p) { return Math.log(p.tvl_usd / K.pivot_usd); });
    var y = live.map(function (p) { return Math.log(p.mcap_usd); });
    var slopes = [];
    for (var i = 0; i < x.length; i++) {
      for (var j = 0; j < i; j++) if (x[i] !== x[j]) slopes.push((y[i] - y[j]) / (x[i] - x[j]));
    }
    var exponent = slopes.length ? round(median(slopes), 3) : 0.5;
    var offsets = y.map(function (v, k) { return v - exponent * x[k]; });
    var at100m = offsets.length ? Math.round(Math.exp(median(offsets)) / 1e4) * 1e4 : 1e7;
    var groups = {};
    live.forEach(function (p, k) {
      var name = p.category || 'Other';
      (groups[name] = groups[name] || []).push(offsets[k] - Math.log(at100m));
    });
    var categories = {};
    Object.keys(groups).sort().forEach(function (name) {
      var n = groups[name].length, mid = median(groups[name]), cap = Math.log(K.category_cap);
      categories[name] = { n: n, raw: round(Math.exp(mid), 2), factor: n < K.category_min ? 1 : round(Math.exp(Math.max(-cap, Math.min(cap, mid)) * n / (n + K.category_shrink)), 2) };
    });
    return { comparables: live.length, at_100m_usd: at100m, exponent: exponent, categories: categories };
  }

  function curve(tvl, cal) { return cal.at_100m_usd * Math.pow(tvl / K.pivot_usd, cal.exponent); }
  function categoryOf(p, cal) { return cal.categories[p.category || 'Other'] || { n: 0, raw: null, factor: 1 }; }

  // Everything fitted: the curve, the spread of live tokens around it, and the pre-token set's medians.
  function calibrate(live, pre) {
    var cal = fit(live);
    var spread = live.map(function (p) { return Math.log(p.mcap_usd / (curve(p.tvl_usd, cal) * categoryOf(p, cal).factor)); });
    cal.band_low = live.length ? round(Math.exp(quantile(spread, 0.25)), 2) : 1;
    cal.band_high = live.length ? round(Math.exp(quantile(spread, 0.75)), 2) : 1;
    cal.median_growth = round(median(pre.map(function (p) { return p.change_7d; }).filter(known)) || 0, 2);
    cal.median_age = Math.round(median(pre.map(function (p) { return p.age_days; }).filter(known)) || 365);
    return cal;
  }

  // Price each live token from a fit that never saw it. Returns the typical miss as a multiple, for this
  // curve and for one flat market cap / TVL ratio.
  function backtest(live) {
    var ours = [], flat = [];
    live.forEach(function (p) {
      var rest = live.filter(function (q) { return q !== p; });
      var cal = fit(rest);
      ours.push(Math.abs(Math.log(p.mcap_usd / (curve(p.tvl_usd, cal) * categoryOf(p, cal).factor))));
      var ratio = median(rest.map(function (q) { return Math.log(q.mcap_usd / q.tvl_usd); }));
      flat.push(Math.abs(Math.log(p.mcap_usd / p.tvl_usd) - ratio));
    });
    return { curve_miss: round(Math.exp(median(ours) || 0), 1), flat_miss: round(Math.exp(median(flat) || 0), 1) };
  }

  // One protocol's implied value with every factor that made it.
  function score(p, cal) {
    var age = known(p.age_days) ? p.age_days : cal.median_age;
    var f = {
      curve_usd: curve(p.tvl_usd, cal),
      category: categoryOf(p, cal).factor,
      growth: known(p.change_7d) ? 1 + K.growth_weight * Math.tanh((p.change_7d - cal.median_growth) / K.growth_scale) : 1,
      age: K.age_floor + (1 - K.age_floor) * (1 - Math.pow(2, -age / K.age_half_life)),
      chains: Math.min(K.chain_cap, 1 + K.chain_step * Math.log2(Math.max(1, p.chains.length)))
    };
    var value = f.curve_usd * f.category * f.growth * f.age * f.chains;
    f.implied = Math.max(1, Math.round(value));
    // The middle half of live tokens land inside this range around the model's figure.
    f.low = Math.max(1, Math.round(value * cal.band_low));
    f.high = Math.max(1, Math.round(value * cal.band_high));
    // Scenario: drop_share of the implied value paid to depositors pro rata, per $1,000 deposited.
    f.per_1k = f.implied * K.drop_share / p.tvl_usd * 1000;
    return f;
  }

  root.RadarModel = { K: K, calibrate: calibrate, backtest: backtest, score: score, curve: curve, categoryOf: categoryOf };
})(globalThis);
