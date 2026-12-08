// The farm planner. Like model.js, it serves both sides: main.ts writes its steps to board.json and the
// page shows the same ones. A plan is built from the protocol's record:
//   category  picks the playbook: what to check, open, extend and repeat, and how to leave. The
//             playbooks are text from lib/playbooks.ts, carried to the page in data.js
//   chains    pick where to farm (a cheap, well-served listed chain first), the wallet, the gas coin, the
//             fees, and for a protocol on four or more chains a second one that gets a fifth of the money
//   TVL       sets the position size and the dollar level at which to leave
//   age       sets the hold, the size cut for a young protocol, and whether a test deposit comes first
//   change_7d adds a wait before funding when deposits are leaving fast
// Fees are planning budgets in dollars, not quotes: the snapshot carries no gas prices.
(function (root) {
  'use strict';

  // chain: [gas coin, budget per transaction in dollars, wallet]. Chains not listed use OTHER.
  var EVM = 'EVM', OTHER = ['gas coin', 0.2, 'chain-native'];
  var CHAINS = {
    Ethereum: ['ETH', 1.5, EVM], Binance: ['BNB', 0.2, EVM], BSquared: ['BTC', 0.2, EVM], Mezo: ['BTC', 0.2, EVM], RSK: ['RBTC', 0.2, EVM],
    Solana: ['SOL', 0.05, 'Solana'], Bitcoin: ['BTC', 2, 'Bitcoin'], Tron: ['TRX', 2, 'Tron'], Sui: ['SUI', 0.05, 'Sui'],
    Aptos: ['APT', 0.05, 'Aptos'], Stellar: ['XLM', 0.05, 'Stellar'], Ripple: ['XRP', 0.05, 'XRP Ledger'],
    Algorand: ['ALGO', 0.05, 'Algorand'], Stacks: ['STX', 0.2, 'Stacks'], Starknet: ['STRK', 0.1, 'Starknet'],
    Bittensor: ['TAO', 0.1, 'Bittensor']
  };
  // Every other EVM chain here costs about the same; each coin is followed by its chains.
  ['ETH,Base,Arbitrum,Optimism,Ink,Unichain,Linea,Scroll,Katana,Morph,World Chain,zkSync Era,Robinhood Chain,RISE,Manta,Fluent,Reya Network',
    'POL,Polygon', 'AVAX,Avalanche', 'MON,Monad', 'MNT,Mantle', 'BERA,Berachain', 'S,Sonic', 'FLR,Flare', 'XPL,Plasma', 'HYPE,Hyperliquid L1',
    'PLUME,Plume Mainnet', 'RON,Ronin', 'KAIA,Klaytn', 'KAVA,Kava', 'USDC,Arc'].forEach(function (g) {
    g.split(',').forEach(function (c, i, all) { if (i) CHAINS[c] = [all[0], 0.1, EVM]; });
  });
  var LABELS = { Binance: 'BNB Chain', 'Hyperliquid L1': 'HyperEVM', Ripple: 'the XRP Ledger', 'Plume Mainnet': 'Plume', Klaytn: 'Kaia', BSquared: 'B² Network', RSK: 'Rootstock' };
  function chainLabel(c) { return LABELS[c] || c; }

  function money(n) {
    if (n >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (n >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    return '$' + (n > 0 && n < 1 ? n.toFixed(2) : String(Math.round(n)));
  }
  function spend(n) { return n <= 0 ? 'nothing' : n < 1 ? 'under $1' : 'about $' + Math.ceil(n); }
  // Whole dollars from $1 up, so the totals are sums of the figures a reader sees.
  function whole(n) { return n < 1 ? n : Math.ceil(n); }

  // Cheap chains that exchanges and bridges serve best, in order of preference.
  var MAIN = ['Base', 'Arbitrum', 'Optimism', 'Polygon', 'Binance', 'Solana', 'Avalanche'];
  function cheap(c) { return CHAINS[c] && CHAINS[c][1] < 1; }
  function served(list) { return MAIN.filter(function (c) { return list.indexOf(c) >= 0; })[0]; }
  // The first listed chain if it is cheap and known, else the best cheap one listed, else any known one.
  function pickChain(chains) {
    if (cheap(chains[0])) return chains[0];
    return served(chains) || chains.filter(cheap)[0] || chains.filter(function (c) { return CHAINS[c]; })[0] || chains[0] || 'its main chain';
  }

  // p: {name, category, chains, tvl_usd, change_7d, age_days, family}. Returns the steps and their totals.
  // A playbook's `fee` is one round trip as a share of the position; `min` is minutes to check, open, extend, repeat.
  function plan(p, playbooks) {
    var book = playbooks.filter(function (b) { return new RegExp(b.on, 'i').test(p.category || ''); })[0];
    var chain = pickChain(p.chains), net = CHAINS[chain] || OTHER, where = chainLabel(chain);
    var tx = net[1], gas = net[0] === 'gas coin' ? 'the ' + where + ' gas coin' : net[0];
    var young = p.age_days !== null && p.age_days < 180, dated = p.age_days !== null;

    var cap = p.tvl_usd >= 1e9 ? 500 : p.tvl_usd >= 1e8 ? 300 : p.tvl_usd >= 2e7 ? 200 : 100;
    if (young) cap = cap / 2;
    if (tx >= 1) cap = Math.max(300, cap); // below this, fees on a costly chain eat the position
    var hold = !dated ? 60 : young ? 90 : p.age_days < 365 ? 60 : 45;
    var every = tx >= 1 ? 30 : p.tvl_usd < 2e7 || young ? 7 : 14;
    var times = Math.max(1, Math.floor(hold / every));

    // On four or more chains, a fifth of the money goes straight to a second main chain the same wallet can use.
    var second = p.chains.length >= 4 && cap >= 150 && served(p.chains.filter(function (c) { return c !== chain && CHAINS[c] && CHAINS[c][2] === net[2]; }));
    var side = second ? cap / 5 : 0, main = cap - side, there = second && chainLabel(second);

    function fill(s) {
      var v = { n: p.name, c: where, cap: '$' + main, half: '$' + main / 2, gas: gas };
      return s.replace(/\{(\w+)\}/g, function (_, k) { return v[k]; });
    }
    var steps = [];
    function add(title, text, fee, minutes, cost, time) {
      fee = whole(fee);
      steps.push({ title: title, text: text, fee: fee, minutes: minutes, cost: cost || spend(fee), time: time || minutes + ' minutes' });
    }

    add('Check', fill(book.check) + (p.family ? ' A protocol of the same family already records the token ' + p.family + ': find out whether rewards would be paid in that instead.' : ''), 0, book.min[0]);

    var txs = 6 + times * 2 + (young ? 2 : 0), buffer = Math.max(2, Math.ceil(txs * tx * 1.3));
    var falling = p.change_7d !== null && p.change_7d <= -12;
    var fundFee = (second ? 4 : 2) + tx;
    add('Fund', (falling ? 'TVL fell ' + Math.abs(p.change_7d).toFixed(1) + '% in the snapshot week, so wait for seven days without a further drop. Then set up' : 'Set up') +
      ' one separate ' + net[2] + ' wallet. On ' + where + ', send it $' + main + ' worth of ' + book.asset + ' plus $' + buffer + ' of ' + gas + ', the gas for the whole plan.' +
      (second ? ' On ' + there + ', send the same wallet $' + side + ' worth and $2 of ' + CHAINS[second][0] + '.' : '') +
      (chain !== p.chains[0] && p.chains.length ? ' ' + p.name + ' also runs on ' + chainLabel(p.chains[0]) + ', but ' + where + ' is ' + (CHAINS[p.chains[0]] ? 'cheaper' : 'easier to fund') + '.' : ''),
      fundFee, second ? 20 : 15, spend(fundFee) + ' in withdrawal and network fees');

    if (young) add('Test', 'Deposit $20 into ' + p.name + ' and withdraw it straight away. It has only ' + p.age_days + ' days on record, so prove the exit works before the rest goes in.', 2 * tx, 10);

    var openFee = 2 * tx + main * book.fee;
    add('Open', fill(book.open), openFee, book.min[1], '$' + main + ' of capital, plus ' + spend(openFee) + ' in fees');
    var extendFee = 2 * tx + main / 2 * book.fee;
    add('Extend', fill(book.extend), extendFee, book.min[2], spend(extendFee) + ' in fees, from the same capital');
    if (second) {
      var sideFee = 2 * CHAINS[second][1] + side * book.fee;
      add('Spread', p.name + ' runs on ' + p.chains.length + ' chains. Open the same kind of position on ' + there + ' with the $' + side + ' you sent there, so the wallet shows use of both.', sideFee, book.min[1], '$' + side + ' of capital, plus ' + spend(sideFee) + ' in fees');
    }

    var each = whole(tx * 2 + 20 * book.fee);
    add('Repeat', (times === 1 ? 'Once, about ' + every + ' days in: ' : 'Every ' + every + ' days, ' + times + ' times in all: ') + fill(book.repeat).replace(/^[A-Z](?![A-Z])/, function (c) { return c.toLowerCase(); }), each * times, book.min[3] * times,
      times === 1 ? spend(each) : spend(each) + ' each time, ' + spend(each * times) + ' in all',
      book.min[3] + ' minutes' + (times === 1 ? '' : ' each time, ' + book.min[3] * times + ' minutes in all'));

    var exitFee = 2 * tx + cap * book.fee;
    add('Leave', 'After ' + hold + ' days, or at once if TVL drops under ' + money(p.tvl_usd * 0.7) + ' (30% below the snapshot), ' + fill(book.leave) + (second ? ', on ' + where + ' and on ' + there : '') + '. Keep the wallet and its transaction list, and only ever claim from a link in the ' + p.name + ' documentation.', exitFee, 15);

    var fees = 0, minutes = 0;
    steps.forEach(function (s) { fees += s.fee; minutes += s.minutes; });
    return { chain: where, capital: cap, fees: Math.ceil(fees), minutes: minutes, hold_days: hold, steps: steps };
  }

  // A step as board.json carries it.
  function stepText(s) { return s.title + ': ' + s.text + ' Cost: ' + s.cost + '. Time: ' + s.time + '.'; }

  root.RadarFarm = { plan: plan, stepText: stepText, chainLabel: chainLabel };
})(globalThis);
