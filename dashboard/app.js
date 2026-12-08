// The page. Rows come from window.RADAR (data.js, written by main.ts); values come from RadarModel.score
// (model.js) and farm plans from RadarFarm.plan (farm.js), the same two files that wrote board.json.
// Nothing is fetched. Any view can be linked by its hash: #tab=live, #watch=1&sort=tvl, #list=early, #p=<slug>.
(function () {
  'use strict';
  var D = window.RADAR, M = window.RadarModel, F = window.RadarFarm;
  function $(id) { return document.getElementById(id); }
  if (!D) { $('title').textContent = 'No data yet: run main.ts to write data.js'; return; }
  var cal = D.calibration, K = M.K, N = D.counts;

  // Price and plan every row here, then compare each value with board.json's.
  D.rows.concat(D.live).forEach(function (p) { p.category = p.category || 'Other'; });
  var rows = D.rows.map(function (r) { return Object.assign({}, r, { s: M.score(r, cal), plan: F.plan(r, D.playbooks) }); });
  var matched = rows.filter(function (r) { return r.s.implied === r.implied_value_usd; }).length;
  var bySlug = {};
  rows.forEach(function (r) { bySlug[r.slug] = r; });
  var comparables = D.live.filter(function (p) { return p.comparable; });

  // ---- formatting
  function usd(n) {
    if (n === null || n === undefined) return 'n/a';
    if (n >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (n >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (n >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return '$' + (n < 10 ? n.toFixed(2) : Math.round(n));
  }
  function short(v) { return usd(v).replace(/\.0+(?=\D|$)/, ''); }
  function pct(n) { if (n === null) return 'n/a'; if (Math.abs(n) < 0.05) return '0.0%'; return (n > 0 ? '+' : n < 0 ? '−' : '') + (Math.abs(n) >= 1000 ? Math.round(Math.abs(n)).toLocaleString('en-US') : Math.abs(n).toFixed(1)) + '%'; }
  function tone(n) { return n === null || Math.abs(n) < 0.05 ? '' : n > 0 ? '.up' : '.down'; }
  function age(d) { return d === null ? 'undated' : d < 365 ? d + ' days' : (d / 365).toFixed(1) + ' years'; }
  function times(n) { return '× ' + n.toFixed(2); }
  function hours(m) { return m < 60 ? m + ' min' : (m / 60).toFixed(1) + ' h'; }
  function chains(p) { var c = p.chains.map(F.chainLabel); return c.length > 2 ? c.slice(0, 2).join(', ') + ' +' + (c.length - 2) : c.join(', ') || 'chain not listed'; }
  function plural(n, word) { return n + ' ' + word + (n === 1 ? '' : 's'); }

  // ---- el('td.r', {title: 'x'}, child, ...). Text is never parsed as markup.
  function build(node, args) {
    var at = args[1];
    if (at) Object.keys(at).forEach(function (k) { if (typeof at[k] === 'function') node.addEventListener(k, at[k]); else if (at[k] !== null && at[k] !== false) node.setAttribute(k, at[k]); });
    for (var i = 2; i < args.length; i++) [].concat(args[i]).forEach(function (c) { if (c !== null && c !== undefined && c !== false) node.append(c); });
    return node;
  }
  function el(tag) { var t = tag.split('.'), n = document.createElement(t[0]); if (t[1]) n.className = t.slice(1).join(' ').trim(); return build(n, arguments); }
  var SVG = document.querySelector('.brand svg').namespaceURI;
  function sv(tag) { var t = tag.split('.'), n = document.createElementNS(SVG, t[0]); if (t[1]) n.setAttribute('class', t.slice(1).join(' ')); return build(n, arguments); }

  // ---- state, kept in the hash
  var state = { tab: 'board', q: '', category: '', chain: '', watch: '', list: '', sort: '', dir: '', p: '' };
  function readHash() {
    var h = new URLSearchParams(location.hash.slice(1));
    Object.keys(state).forEach(function (k) { state[k] = h.get(k) || ''; });
    if (['board', 'live', 'method'].indexOf(state.tab) < 0) state.tab = 'board';
  }
  function writeHash(push) {
    var h = new URLSearchParams();
    Object.keys(state).forEach(function (k) { if (state[k] && !(k === 'tab' && state[k] === 'board')) h.set(k, state[k]); });
    history[push ? 'pushState' : 'replaceState'](null, '', '#' + h.toString());
  }

  // One set of filters for the table, the scope and the live tokens.
  function matches(p) {
    if (state.category && p.category !== state.category) return false;
    if (state.chain && p.chains.indexOf(state.chain) < 0) return false;
    if (p.listing && (state.watch && p.listing !== 'watchlist' || state.list && p.listing !== state.list)) return false;
    var q = state.q.trim().toLowerCase();
    return !q || [p.name, p.slug, p.symbol, p.category].concat(p.chains, p.chains.map(F.chainLabel)).join(' ').toLowerCase().indexOf(q) >= 0;
  }

  // ---- sortable tables
  var LISTING = { watchlist: 'On the watchlist', early: 'Below the watchlist floor', 'off-list': 'Above the floor, but DefiLlama records a parent protocol' };
  var maxValue = rows[0].s.implied;
  var boardCols = [
    { key: 'rank', label: '#', dir: 'asc', get: function (r) { return r.rank; }, cell: function (r) { return el('td.rank', null, String(r.rank)); } },
    { key: 'name', label: 'Protocol', dir: 'asc', get: function (r) { return r.name.toLowerCase(); }, cell: function (r) {
      return el('td.who', null, el('button', { type: 'button' }, r.name), r.listing === 'watchlist' ? el('i.dot.on', { title: LISTING.watchlist, role: 'img', 'aria-label': LISTING.watchlist }) : null,
        r.listing === 'off-list' && el('span.tag', { title: LISTING['off-list'] }, 'Has a parent'), r.family && el('span.tag', { title: 'A protocol of the same name family has this token' }, r.family + ' trades'),
        el('small', null, r.category + ' on ' + chains(r))); } },
    { key: 'tvl', label: 'TVL', dir: 'desc', right: true, get: function (r) { return r.tvl_usd; }, cell: function (r) { return el('td.r', null, usd(r.tvl_usd)); } },
    { key: 'growth', label: '7 days', dir: 'desc', right: true, get: function (r) { return r.change_7d; }, cell: function (r) { return el('td.r' + tone(r.change_7d), null, pct(r.change_7d)); } },
    { key: 'age', label: 'No token for', dir: 'desc', right: true, opt: true, get: function (r) { return r.age_days; }, cell: function (r) { return el('td.r.opt', null, age(r.age_days)); } },
    { key: 'value', label: 'Implied value', dir: 'desc', right: true, get: function (r) { return r.s.implied; }, cell: function (r) {
      return el('td', null, el('div.value', null, el('div.track', { 'aria-hidden': 'true' }, el('i', { style: 'width:' + (r.s.implied / maxValue * 100).toFixed(1) + '%' })), el('b', null, usd(r.s.implied)))); } },
    { key: 'cost', label: 'Farm plan', dir: 'asc', right: true, opt: true, get: function (r) { return r.plan.capital * 1000 + r.plan.fees; }, cell: function (r) {
      return el('td.r.opt', null, '$' + r.plan.capital + ' + $' + r.plan.fees + ' fees', el('span.sub', null, r.plan.hold_days + ' days, ' + hours(r.plan.minutes) + ' of work')); } }
  ];
  var liveCols = [
    { key: 'name', label: 'Protocol', dir: 'asc', get: function (p) { return p.name.toLowerCase(); }, cell: function (p) { return el('td.who', null, el('b', null, p.name), el('small', null, p.category + ' on ' + chains(p))); } },
    { key: 'token', label: 'Token', dir: 'asc', get: function (p) { return p.symbol && p.symbol.toLowerCase(); }, cell: function (p) { return el('td', null, p.symbol || 'on record'); } },
    { key: 'tvl', label: 'TVL', dir: 'desc', right: true, get: function (p) { return p.tvl_usd; }, cell: function (p) { return el('td.r', null, usd(p.tvl_usd)); } },
    { key: 'growth', label: '7 days', dir: 'desc', right: true, opt: true, get: function (p) { return p.change_7d; }, cell: function (p) { return el('td.r.opt' + tone(p.change_7d), null, pct(p.change_7d)); } },
    { key: 'mcap', label: 'Market cap', dir: 'desc', right: true, get: function (p) { return p.mcap_usd; }, cell: function (p) { return el('td.r', null, p.mcap_usd === null ? 'not reported' : usd(p.mcap_usd)); } },
    { key: 'ratio', label: 'Cap / TVL', dir: 'desc', right: true, opt: true, get: function (p) { return p.mcap_usd === null ? null : p.mcap_usd / p.tvl_usd; }, cell: function (p) { return el('td.r.opt', null, p.mcap_usd === null ? '' : (p.mcap_usd / p.tvl_usd).toFixed(2)); } },
    { key: 'use', label: 'Teaches the model', dir: 'desc', opt: true, get: function (p) { return p.comparable ? 1 : 0; }, cell: function (p) { return el('td.opt', null, p.comparable ? 'Yes' : 'No'); } }
  ];

  var order = []; // the board as last drawn: Previous and Next follow it
  function drawTable(table, cols, list, fallback, onRow) {
    var col = cols.filter(function (c) { return c.key === state.sort; })[0] || cols.filter(function (c) { return c.key === fallback; })[0];
    var dir = col.key === state.sort && state.dir ? state.dir : col.dir, sign = dir === 'asc' ? 1 : -1;
    list = list.slice().sort(function (a, b) {
      var x = col.get(a), y = col.get(b);
      if (x === null || y === null) return (x === null) - (y === null); // unreported goes last
      return x < y ? -sign : x > y ? sign : a.slug < b.slug ? -1 : 1;
    });
    if (onRow) order = list;
    var head = el('tr', null, cols.map(function (c) {
      return el('th' + (c.right ? '.r' : '') + (c.opt ? '.opt' : ''), { scope: 'col', 'aria-sort': c === col ? dir + 'ending' : null }, el('button', { type: 'button', 'data-sort': c.key, click: function () {
        state.dir = c === col ? (dir === 'asc' ? 'desc' : 'asc') : c.dir;
        state.sort = c.key;
        draw();
        table.querySelector('[data-sort=' + c.key + ']').focus();
      } }, c.label));
    }));
    var body = el('tbody', null, list.map(function (r) {
      return el('tr', onRow ? { 'data-slug': r.slug, click: function () { onRow(r.slug); }, mouseenter: function () { heat(r.slug); }, mouseleave: function () { heat(''); } } : null, cols.map(function (c) { return c.cell(r); }));
    }));
    table.replaceChildren(el('thead', null, head), body);
    table.hidden = !list.length;
  }

  // ---- chart tooltip
  function tip(e, name, lines) {
    var t = $('tip');
    t.replaceChildren(el('b', null, name), ...lines);
    t.hidden = false;
    var box = e.target.getBoundingClientRect(), x = e.clientX || box.left, y = e.clientY || box.top;
    t.style.left = Math.max(8, Math.min(x + 14, innerWidth - t.offsetWidth - 8)) + 'px';
    t.style.top = Math.max(8, Math.min(y + 14, innerHeight - t.offsetHeight - 8)) + 'px';
  }
  function untip() { $('tip').hidden = true; }
  function heat(slug) {
    document.querySelectorAll('.hot').forEach(function (n) { n.classList.remove('hot'); });
    if (slug) document.querySelectorAll('[data-slug="' + slug + '"]').forEach(function (n) { n.classList.add('hot'); });
  }

  // ---- the scope: distance is implied value (log scale), the sector is the kind of protocol
  var SECTORS = [
    ['Vaults', /curator|allocator/i], ['Lending', /lending|^cdp|collateral/i], ['Trading', /^dexs?$|derivative|prediction|otc/i],
    ['Yield', /yield|farm|basis|cedefi|liquidity|index/i], ['Assets', /rwa|stablecoin|payment|card|insurance/i], ['Networks', /./]
  ];
  function sectorOf(p) { for (var i = 0; i < SECTORS.length; i++) if (SECTORS[i][1].test(p.category || '-')) return i; return 5; }
  function drawScope() {
    var R = 150, C = 170, lo = Math.log(rows[rows.length - 1].s.implied), hi = Math.log(maxValue), seen = [0, 0, 0, 0, 0, 0];
    function radius(v) { return 16 + (R - 22) * (hi - Math.log(v)) / (hi - lo || 1); }
    function at(a, r) { return [C + r * Math.sin(a), C - r * Math.cos(a)]; }
    var svg = sv('svg', { viewBox: '0 0 340 340', role: 'group', 'aria-label': 'Radar of all ranked protocols by implied value. The table lists the same protocols.' }, sv('circle.disc', { cx: C, cy: C, r: R }));
    var rings = [];
    for (var e = Math.floor(Math.log10(maxValue)); rings.length < 4 && e > 0; e--) [5, 2, 1].forEach(function (m) { var v = m * Math.pow(10, e); if (v < maxValue * 0.8 && Math.log(v) > lo && rings.length < 4) rings.push(v); });
    rings.forEach(function (v) { svg.append(sv('circle.grid', { cx: C, cy: C, r: radius(v) })); });
    SECTORS.forEach(function (s, i) {
      var a = i * Math.PI / 3, p = at(a, R), q = at(a + Math.PI / 6, R + 11), turn = (a + Math.PI / 6) * 180 / Math.PI;
      svg.append(sv('path.grid', { d: 'M' + C + ' ' + C + 'L' + p.join(' ') }),
        sv('text', { x: q[0], y: q[1], 'text-anchor': 'middle', 'dominant-baseline': 'middle', transform: 'rotate(' + (turn > 90 && turn < 270 ? turn - 180 : turn) + ' ' + q.join(' ') + ')' }, s[0]));
    });
    var dots = rows.map(function (r) {
      // Golden-ratio steps spread a sector's blips evenly, the same way every time.
      var k = sectorOf(r), turn = (seen[k]++ * 0.618034 + 0.5) % 1, a = (k + 0.07 + 0.86 * turn) * Math.PI / 3, p = at(a, radius(r.s.implied));
      var show = matches(r), size = 2.5 + Math.max(0, Math.log10(r.tvl_usd / 5e6)) * 1.5;
      var dot = sv('circle.pt' + (r.listing === 'watchlist' ? '.on' : '') + (show ? '' : '.off'), { cx: p[0], cy: p[1], r: size, 'data-slug': r.slug });
      return { on: r.listing === 'watchlist', nodes: [dot, show && sv('circle.hit', { cx: p[0], cy: p[1], r: Math.max(7, size + 2),
        click: function () { untip(); open(r.slug); }, mouseleave: function () { untip(); heat(''); },
        mousemove: function (e) { heat(r.slug); tip(e, r.name, ['Rank ' + r.rank + ', implied ' + usd(r.s.implied), el('br'), usd(r.tvl_usd) + ' TVL, ' + r.category]); } })] };
    });
    dots.sort(function (a, b) { return a.on - b.on; }).forEach(function (d) { build(svg, [0, null, d.nodes]); });
    rings.forEach(function (v) { svg.append(sv('text.halo', { x: C - 4, y: C - radius(v) - 3, 'text-anchor': 'end' }, short(v))); });
    $('scope').replaceChildren(svg);
  }

  // ---- live tokens against the fitted curve; `mark` is the protocol a detail view is about
  function span(list) { return [Math.log(Math.min.apply(null, list) * 0.75), Math.log(Math.max.apply(null, list) * 1.4)]; }
  function tvl(p) { return p.tvl_usd; }
  var xs = span(comparables.concat(rows).map(tvl)), ys = span(comparables.map(function (p) { return p.mcap_usd; }).concat(rows.map(function (r) { return r.s.implied; })));
  function decades(range, by) { var out = []; for (var e = Math.ceil(range[0] / Math.LN10); e * Math.LN10 < range[1]; e++) if (e % by === (by > 1 ? 1 : 0)) out.push(Math.pow(10, e)); return out; }
  function fitChart(mark, H) {
    var W = 440, L = 44, B = H - 30, x0 = xs[0], x1 = xs[1], y0 = ys[0], y1 = ys[1];
    function X(v) { return L + (W - L - 8) * (Math.log(v) - x0) / (x1 - x0); }
    function Y(v) { return Math.max(6, Math.min(B, B - (B - 24) * (Math.log(v) - y0) / (y1 - y0))); }
    function line(f) { return [Math.exp(x0), Math.exp(x1)].map(function (t) { return X(t) + ' ' + Y(M.curve(t, cal) * f); }); }
    var svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': comparables.length + ' live tokens: market cap rises with TVL, but more slowly.' });
    decades(ys, 2).forEach(function (v) { svg.append(sv('path.grid', { d: 'M' + L + ' ' + Y(v) + 'H' + (W - 8) }), sv('text', { x: L - 6, y: Y(v) + 4, 'text-anchor': 'end' }, short(v))); });
    decades(xs, 1).forEach(function (v) { svg.append(sv('text', { x: X(v), y: B + 15, 'text-anchor': 'middle' }, short(v))); });
    svg.append(sv('text', { x: W - 8, y: H - 1, 'text-anchor': 'end' }, 'TVL, log scale'), sv('text', { x: L + 4, y: 12 }, 'Market cap, log scale'));
    var up = line(cal.band_high), down = line(cal.band_low);
    svg.append(sv('path.band', { d: 'M' + up.join('L') + 'L' + down.reverse().join('L') + 'Z' }));
    comparables.forEach(function (p) {
      var same = mark && p.category === mark.category;
      svg.append(sv('circle.pt', { cx: X(p.tvl_usd), cy: Y(p.mcap_usd), r: 4, opacity: mark && !same ? 0.4 : 1 }), sv('circle.hit', { cx: X(p.tvl_usd), cy: Y(p.mcap_usd), r: 9, mouseleave: untip,
        mousemove: function (e) { tip(e, p.name + (p.symbol ? ' (' + p.symbol + ')' : ''), [usd(p.mcap_usd) + ' market cap', el('br'), usd(p.tvl_usd) + ' TVL, ' + p.category]); } }));
    });
    svg.append(sv('path.curve', { d: 'M' + line(1).join('L') }));
    if (mark) {
      var mx = X(mark.tvl_usd), my = Y(mark.s.implied), left = mx > W * 0.6;
      svg.append(sv('circle.pt.on.mark', { cx: mx, cy: my, r: 6 }), sv('text.lab.halo', { x: mx + (left ? -11 : 11), y: my + (my > B - 24 ? -11 : 18), 'text-anchor': left ? 'end' : 'start' }, mark.name));
    }
    return svg;
  }

  // ---- the detail view
  // Opening one from the page adds a history entry, so the browser's Back closes it.
  var dialog = $('detail'), pushed = false;
  function open(slug) {
    var r = bySlug[slug], fresh = !dialog.open && state.p !== slug;
    if (!r) { state.p = ''; return; }
    state.p = slug;
    writeHash(fresh);
    pushed = pushed || fresh;
    var s = r.s, c = M.categoryOf(r, cal), running = s.curve_usd, plan = r.plan;
    function factor(name, why, f) { running *= f; return el('tr', null, el('td', null, name, el('small', null, why)), el('td.r', null, times(f)), el('td.r', null, usd(running))); }
    var at = order.indexOf(r);
    function step(by, label) { var to = order[at + by]; return el('button.plain', { type: 'button', disabled: at < 0 || !to ? '' : null, click: function () { open(to.slug); } }, label); }
    var near = comparables.filter(function (p) { return p.category === r.category; });
    var alike = near.length >= K.category_min;
    near = (alike ? near : comparables).slice().sort(function (a, b) { return Math.abs(Math.log(a.tvl_usd / r.tvl_usd)) - Math.abs(Math.log(b.tvl_usd / r.tvl_usd)); }).slice(0, 3);
    var drop = s.per_1k * plan.capital / 1000, gain = drop - plan.fees;

    dialog.replaceChildren(
      el('div.d-head', null,
        el('div', null, el('h2', { id: 'detail-title', tabindex: -1, autofocus: '' }, r.name), el('p', null, 'Rank ' + r.rank + ' of ' + rows.length + '. ' + r.category + ' on ' + (r.chains.length > 6 ? r.chains.slice(0, 6).map(F.chainLabel).join(', ') + ' and ' + (r.chains.length - 6) + ' more' : r.chains.map(F.chainLabel).join(', ')) + '. ' + LISTING[r.listing] + '.')),
        step(-1, 'Previous'), step(1, 'Next'), el('button.plain', { type: 'button', click: function () { dialog.close(); } }, 'Close')),
      el('div.d-body', null,
        el('section', null,
          el('h3', null, 'Implied value'),
          el('div.big', null, el('strong', null, usd(s.implied)), el('span', null, 'Plausible range ' + usd(s.low) + ' to ' + usd(s.high))),
          r.family && el('p.warn', null, 'A protocol of the same name family already records the token ' + r.family + '. A separate token may never come.'),
          r.listing === 'off-list' && el('p.warn', null, 'It is off the watchlist because it belongs to a parent protocol. Any token could be the parent’s; the value is not discounted for that.'),
          el('table.build', null,
            el('thead', null, el('tr', null, el('th', null, 'Built from'), el('th.r', null, 'Factor'), el('th.r', null, 'Running value'))),
            el('tbody', null,
              el('tr', null, el('td', null, 'TVL on the curve', el('small', null, usd(r.tvl_usd) + ' locked; ' + cal.comparables + ' live tokens set the curve')), el('td.r', null, ''), el('td.r', null, usd(s.curve_usd))),
              factor('Category', !c.n ? 'No live token in this category to compare' : c.n < K.category_min ? 'Only ' + plural(c.n, 'live token') + ' in ' + r.category + ': too few, so neutral' : plural(c.n, 'live token') + ' in ' + r.category, s.category),
              factor('Seven-day growth', r.change_7d === null ? 'Not reported, so neutral' : pct(r.change_7d) + ' against a board median of ' + pct(cal.median_growth), s.growth),
              factor('Time with no token', r.age_days === null ? 'Undated, so the board median of ' + cal.median_age + ' days' : r.age_days + ' days since it was listed on ' + r.listed_at, s.age),
              factor('Chain spread', plural(r.chains.length, 'chain'), s.chains)),
            el('tfoot', null, el('tr', null, el('td', null, 'Implied value'), el('td', null, ''), el('td.r', null, usd(s.implied))))),
          el('p.check', null, 'Computed in this page: $' + s.implied.toLocaleString('en-US') + (s.implied === r.implied_value_usd ? ', the same figure as board.json.' : '. board.json says $' + r.implied_value_usd.toLocaleString('en-US') + ': the data is stale.')),
          el('h3', null, 'Against tokens that already trade'),
          el('p.note', null, (alike ? 'Closest by TVL in ' + r.category + ': ' : 'Closest by TVL in any category: ') + near.map(function (p) { return p.name + ' (' + usd(p.tvl_usd) + ' TVL, ' + usd(p.mcap_usd) + ' cap)'; }).join('; ') + '.'),
          el('div.fit', null, fitChart(r, 190))),
        el('section', null,
          el('h3', null, 'Farm plan on ' + plan.chain),
          el('dl.totals', null, [['Capital, returned', '$' + plan.capital], ['Fees, spent', '$' + plan.fees], ['Hands-on time', hours(plan.minutes)], ['Hold', plan.hold_days + ' days']].map(function (t) { return el('div', null, el('dt', null, t[0]), el('dd', null, t[1])); })),
          el('ol.steps', null, plan.steps.map(function (t) { return el('li', null, el('b', null, t.title), el('div', null, t.text), el('span', null, 'Cost: ', el('em', null, t.cost), '. Time: ', el('em', null, t.time), '.')); })),
          el('div.pays', null, el('h3', null, 'Would it pay?'),
            'If a token launched at the implied value and ' + K.drop_share * 100 + '% of it went to depositors by share of TVL, $' + plan.capital + ' would earn about ' + usd(drop) + ' against $' + plan.fees + ' in fees: ' +
            (gain >= 0 ? 'ahead by ' + usd(gain) : 'behind by ' + usd(-gain)) + ' before yield and losses. That share is an assumption, and no launch is promised. Capital can be lost.'))));
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
  }
  dialog.addEventListener('close', function () {
    untip();
    state.p = '';
    if (pushed) { pushed = false; history.back(); } else writeHash();
  });
  dialog.addEventListener('click', function (e) { if (e.target === dialog) dialog.close(); });

  // ---- the model in words
  function equation() { return el('p.equation', null, el('b', null, 'Implied value'), ' = curve(TVL) × category × growth × age × chains'); }
  var TERMS = [
    ['Curve', usd(cal.at_100m_usd) + ' × (TVL / $100M)^' + cal.exponent + ', fitted to ' + cal.comparables + ' live tokens'],
    ['Category', 'How its live tokens price against the curve; 1 if fewer than ' + K.category_min],
    ['Growth', '1 + ' + K.growth_weight + ' × tanh((7-day % − median) / ' + K.growth_scale + '), median ' + pct(cal.median_growth)],
    ['Age', K.age_floor + ' when new, ' + (1 - (1 - K.age_floor) / 2).toFixed(1) + ' after a year with no token, towards 1'],
    ['Chains', '1 + ' + K.chain_step + ' × log2(chains), at most ' + K.chain_cap]
  ];
  function terms() { return el('dl.terms', null, TERMS.map(function (t) { return el('div', null, el('dt', null, t[0]), el('dd', null, t[1])); })); }
  var giants = comparables.filter(function (p) { return p.tvl_usd >= 1e9; }).map(function (p) { return p.mcap_usd / p.tvl_usd; }).sort(function (a, b) { return a - b; });
  function method() {
    function p() { return el.apply(null, ['p', null].concat([].slice.call(arguments))); }
    function h(t) { return el('h2', null, t); }
    $('view-method').replaceChildren(
      h('What the number means'),
      p('Implied value is what a token might be worth if the protocol launched one today and the market priced it like the tokens already trading in this snapshot. It does not say whether or when a token will come.'),
      h('The formula'), equation(), terms(),
      h('Why a curve and not a flat multiple'),
      p('Among live tokens, ten times the TVL goes with only about ' + Math.pow(10, cal.exponent).toFixed(1) + ' times the market cap. A flat multiple would overprice the giants and underprice the small protocols this radar exists to find.'),
      p('To test it, each live token was priced by a fit that had never seen it. The typical miss was ' + D.backtest.curve_miss + '×, against ' + D.backtest.flat_miss + '× for a flat multiple. That is better but still wide, so each protocol shows a range: half of live tokens fall between ' + cal.band_low + '× and ' + cal.band_high + '× of the model. Growth, age and chain weights are judgements, kept small on purpose; the snapshot has no launches to fit them to.'),
      h('Why the largest vaults look cheap'),
      p('Because that is how the market prices size. The ' + giants.length + ' live tokens here with over $1B of TVL trade at a middle value of ' + (giants[giants.length >> 1] * 100).toFixed(1) + '% of it. So a small deposit in a giant rarely earns back its fees.'),
      h('Who is ranked'),
      el('table', null, el('tbody', null, [
        ['Protocols in the snapshot', N.protocols],
        ['A token is on record: shown under Token trades, never ranked', '−' + N.live],
        ['Bridges, wrappers, exchanges, liquid-staking and versioned products', '−' + N.product],
        ['No token itself, but one of the same name family has one', '−' + N.family],
        ['Ranked: ' + N.watchlist_covered + ' watchlist, ' + N.early + ' below its ' + usd(D.floor_usd).replace('.0', '') + ' floor, ' + N.off_list + ' above it that have a parent', N.ranked]
      ].map(function (r) { return el('tr', null, el('td', null, r[0]), el('td.r', null, String(r[1]))); }))),
      p('Rows marked “Has a parent” pass every watchlist rule the snapshot can show. The one left is a parent protocol on DefiLlama’s record, so a token may be the parent’s. They are priced like the rest; the Status filter separates them.'),
      h('How farm plans are made'),
      p('The category picks the playbook. The chain sets the wallet, the gas coin and the fee budget; a protocol on four or more chains gets a second, smaller position. TVL sets the position size and the level at which to leave. Age sets the hold, and for protocols under 180 days old adds a test withdrawal and halves the position, unless fees would then eat it. A fall of 12% or more in the week adds a wait before funding.'),
      h('Limits'),
      p('“No token” means none on record at DefiLlama; one may exist elsewhere. Age counts from the day DefiLlama listed the protocol, which can be later than its launch. Fees are budgets, not quotes. This is not financial advice.'),
      p('Source: ' + D.source.replace(/https?:\/\//, '') + '. This page recomputed all ' + rows.length + ' values on load and ' + matched + ' match board.json.'));
  }

  // ---- drawing
  function tally(list, pick) { var n = {}; list.forEach(function (p) { [].concat(pick(p) || []).forEach(function (k) { n[k] = (n[k] || 0) + 1; }); }); return n; }
  function fillFilters() {
    var list = state.tab === 'live' ? D.live : rows;
    [['category', 'All categories', function (p) { return p.category; }], ['chain', 'All chains', function (p) { return p.chains; }]].forEach(function (f) {
      var n = tally(list, f[2]), keys = Object.keys(n).sort(function (a, b) { return n[b] - n[a] || (a < b ? -1 : 1); });
      if (state[f[0]] && !n[state[f[0]]]) { keys.unshift(state[f[0]]); n[state[f[0]]] = 0; }
      $(f[0]).replaceChildren(el('option', { value: '' }, f[1]), ...keys.map(function (k) { return el('option', { value: k }, (f[0] === 'chain' ? F.chainLabel(k).replace(/^the /, '') : k) + ' (' + n[k] + ')'); }));
      $(f[0]).value = state[f[0]];
    });
    if ($('q').value !== state.q) $('q').value = state.q;
    $('watch').checked = !!state.watch;
    $('list').value = state.watch ? 'watchlist' : state.list;
  }
  function draw() {
    writeHash();
    document.querySelectorAll('[data-tab]').forEach(function (b) { if (b.dataset.tab === state.tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    ['board', 'live', 'method'].forEach(function (t) { $('view-' + t).hidden = t !== state.tab; });
    $('filters').hidden = state.tab === 'method';
    document.querySelector('.intro').hidden = state.tab === 'method';
    $('watch-label').hidden = $('list-label').hidden = state.tab !== 'board';
    $('clear').disabled = !(state.q || state.category || state.chain || state.tab === 'board' && (state.watch || state.list));
    if (state.tab === 'method') return;
    fillFilters();
    var all = state.tab === 'live' ? D.live : rows, shown = all.filter(matches);
    $('count').textContent = shown.length === all.length ? 'All ' + all.length + ' shown' : shown.length + ' of ' + all.length + ' shown';
    $(state.tab + '-empty').hidden = shown.length > 0;
    if (state.tab === 'live') drawTable($('live-table'), liveCols, shown, 'mcap');
    else { drawTable($('board-table'), boardCols, shown, 'value', open); drawScope(); }
  }
  function headline() {
    var live = state.tab === 'live';
    $('title').textContent = live ? 'These tokens already trade, so the market sets their value' : N.ranked + ' protocols with no token on record, ranked by what one could be worth';
    $('lede').textContent = live ? 'They are kept off the ranking. ' + cal.comparables + ' of them, with a reported market cap and a business of the same kind, teach the model how the market prices TVL.'
      : 'Each value is priced from TVL, seven-day growth and time without a token, on a curve learned from tokens that already trade. Open a protocol for its maths and a costed farm plan.';
  }
  function go() { headline(); draw(); }

  $('stamp').textContent = 'DefiLlama snapshot, ' + new Date(D.as_of + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  $('n-board').textContent = N.ranked;
  $('n-live').textContent = N.live;
  build($('stats'), [0, null, [['Watchlist covered', N.watchlist_covered + ' of ' + N.watchlist], ['TVL with no token', usd(rows.reduce(function (t, r) { return t + r.tvl_usd; }, 0))], ['Below the watchlist floor', N.early]].map(function (s) { return el('div', null, el('dt', null, s[0]), el('dd', null, String(s[1]))); })]);
  build($('formula'), [0, null, el('h2', null, 'How value is worked out'), equation(), terms()]);
  $('fit-note').textContent = 'Each dot is a live token. The line is the curve; the band holds the middle half of them once category is allowed for.';
  $('fit-chart').append(fitChart(null, 300));
  var used = tally(rows, function (r) { return r.category; });
  build($('factor-table'), [0, null, el('thead', null, el('tr', null, el('th', null, 'Category'), el('th.r', null, 'Live tokens'), el('th.r', null, 'Factor'))),
    el('tbody', null, Object.keys(cal.categories).filter(function (k) { return used[k]; }).sort(function (a, b) { return cal.categories[b].factor - cal.categories[a].factor; }).map(function (k) { var c = cal.categories[k]; return el('tr', null, el('td', null, k), el('td.r', null, String(c.n)), el('td.r', null, times(c.factor))); }))]);
  method();

  document.querySelectorAll('[data-tab]').forEach(function (b) { b.addEventListener('click', function () { state.tab = b.dataset.tab; state.sort = state.dir = ''; go(); }); });
  function listing(v) { state.watch = v === 'watchlist' ? '1' : ''; state.list = state.watch ? '' : v; } // the switch is a shortcut for one status
  $('q').addEventListener('input', function () { state.q = this.value; draw(); });
  ['category', 'chain', 'list'].forEach(function (k) { $(k).addEventListener('change', function () { state[k] = this.value; if (k === 'list') listing(this.value); draw(); }); });
  $('watch').addEventListener('change', function () { listing(this.checked ? 'watchlist' : ''); draw(); });
  $('clear').addEventListener('click', function () { state.q = state.category = state.chain = state.watch = state.list = ''; draw(); $('q').focus(); });
  document.querySelector('.skip').addEventListener('click', function (e) { e.preventDefault(); $('main').focus(); });
  $('filters').addEventListener('submit', function (e) { e.preventDefault(); });
  function view() { return JSON.stringify(Object.assign({}, state, { p: '' })); }
  var drawn = '';
  function fromHash() {
    var before = drawn && view();
    readHash();
    if (before !== view()) go(); // closing a detail view leaves the table, its scroll and its focus alone
    drawn = 'yes';
    if (state.p) open(state.p); else { pushed = false; if (dialog.open) dialog.close(); }
  }
  window.addEventListener('hashchange', fromHash);
  fromHash();
})();
