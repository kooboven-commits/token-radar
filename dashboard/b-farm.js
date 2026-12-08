// Break-even pro-rata farm planner. Shared by main.ts (board.json) and the browser.
//
// Sizing rule (10% illustrative pro-rata airdrop share):
//   rate  = 0.10 * implied_value / TVL
//   limit = min($1,000, 0.1% of TVL), halved when listed under 180 days
//   Evaluate real step fees at $100, $150, ... up to limit:
//   - If at least one size clears fees (rate * size >= fees), pick the first paying size >= 2x break-even
//     (else the largest paying size under limit). By construction, no paying plan loses on the 10% scenario.
//   - Otherwise report exact break-even capital (up to $50k, or note when proportional fees exceed the 10%
//     pro-rata rate) and emit a $100 starter probe plan with honest negative net on the $100 probe.
//
// Example category playbook fed from data.js (lib/playbooks.ts; 23 category rules, never protocol names):
//   { on: 'rwa', asset: 'USDC', fee: 0.002, min: [30, 15, 10, 5],
//     check: 'Read who may hold {n} assets: KYC, ticket size, custodian, redemption terms; stop free if ineligible.',
//     open: 'Buy {cap} of the main {n} asset on {c}.', extend: 'Use once outside {n} as collateral or LP on {c}.',
//     repeat: 'Record published NAV and reinvest any payout.', leave: 'redeem with issuer or sell if discount < fee' }
((root) => {
  'use strict';

  const DROP_SHARE = 0.10, MAX_LIMIT = 1000, MIN_CAP = 100, STEP = 50;
  const SIZES = Array.from({ length: 19 }, (_, i) => MIN_CAP + i * STEP); // $100..$1,000
  const BE_GRID = [...Array.from({ length: 39 }, (_, i) => MIN_CAP + i * STEP), ...Array.from({ length: 36 }, (_, i) => 2500 + i * 500), 25000, 30000, 35000, 40000, 45000, 50000]; // $100..$50,000
  const EVM = 'EVM', OTHER = ['gas coin', 0.2, 'chain-native'];
  const CHAINS = {
    Ethereum: ['ETH', 1.5, EVM], Binance: ['BNB', 0.2, EVM], BSquared: ['BTC', 0.2, EVM], Mezo: ['BTC', 0.2, EVM], RSK: ['RBTC', 0.2, EVM],
    Solana: ['SOL', 0.05, 'Solana'], Bitcoin: ['BTC', 2, 'Bitcoin'], Tron: ['TRX', 2, 'Tron'], Sui: ['SUI', 0.05, 'Sui'],
    Aptos: ['APT', 0.05, 'Aptos'], Stellar: ['XLM', 0.05, 'Stellar'], Ripple: ['XRP', 0.05, 'XRP Ledger'],
    Algorand: ['ALGO', 0.05, 'Algorand'], Stacks: ['STX', 0.2, 'Stacks'], Starknet: ['STRK', 0.1, 'Starknet'], Bittensor: ['TAO', 0.1, 'Bittensor'],
  };
  ['ETH,Base,Arbitrum,Optimism,Ink,Unichain,Linea,Scroll,Katana,Morph,World Chain,zkSync Era,Robinhood Chain,RISE,Manta,Fluent,Reya Network',
    'POL,Polygon', 'AVAX,Avalanche', 'MON,Monad', 'MNT,Mantle', 'BERA,Berachain', 'S,Sonic', 'FLR,Flare', 'XPL,Plasma', 'HYPE,Hyperliquid L1',
    'PLUME,Plume Mainnet', 'RON,Ronin', 'KAIA,Klaytn', 'KAVA,Kava', 'USDC,Arc'].forEach((g) => {
    g.split(',').forEach((c, i, all) => { if (i) CHAINS[c] = [all[0], 0.1, EVM]; });
  });
  const LABELS = { Binance: 'BNB Chain', 'Hyperliquid L1': 'HyperEVM', Ripple: 'the XRP Ledger', 'Plume Mainnet': 'Plume', Klaytn: 'Kaia', BSquared: 'B² Network', RSK: 'Rootstock' };
  const chainLabel = (c) => LABELS[c] || c;
  const whole = (n) => (n < 1 ? n : Math.ceil(n));
  const money = (n) => (n >= 1e9 ? `$${(n / 1e9).toFixed(2)}B` : n >= 1e6 ? `$${(n / 1e6).toFixed(1)}M` : `$${n > 0 && n < 1 ? n.toFixed(2) : Math.round(n)}`);
  const spend = (n) => (n <= 0 ? 'nothing' : n < 1 ? 'under $1' : `about $${Math.ceil(n)}`);
  const MAIN = ['Base', 'Arbitrum', 'Optimism', 'Polygon', 'Binance', 'Solana', 'Avalanche'];
  const cheap = (c) => CHAINS[c] && CHAINS[c][1] < 1;
  const served = (l) => MAIN.find((c) => l.includes(c));
  const pickChain = (cs) => (cheap(cs[0]) ? cs[0] : served(cs) || cs.find(cheap) || cs.find((c) => CHAINS[c]) || cs[0] || 'its main chain');

  function buildAt(p, book, cap, info, note) {
    const { chain, net, where, tx, gas, young, hold, every, times, falling } = info;
    // Mature multi-chain protocols spread 20% to a second chain; young protocols run a withdrawal test instead (strictly 6 or 7 steps).
    const second = !young && p.chains.length >= 4 && cap >= 200 && served(p.chains.filter((c) => c !== chain && CHAINS[c] && CHAINS[c][2] === net[2]));
    const side = second ? Math.round((cap / 5) / 5) * 5 : 0, main = cap - side, there = second && chainLabel(second);
    const fill = (s) => s.replace(/\{(\w+)\}/g, (_, k) => ({ n: p.name, c: where, cap: `$${main}`, half: `$${Math.round(main / 2)}`, gas }[k]));

    const steps = [];
    const add = (title, text, fee, minutes, cost, time) => {
      const f = whole(fee);
      steps.push({ title, text, fee: f, minutes, cost: cost || spend(f), time: time || `${minutes} minutes` });
    };

    add('Check', fill(book.check) + (p.flag ? ` Caveat (${p.flag}): confirm a separate protocol token is planned before depositing.` : p.family ? ` Same-family protocol records ${p.family}: confirm whether rewards pay in that instead.` : ''), 0, book.min[0]);
    const txs = 6 + times * 2 + (young ? 2 : 0), buffer = Math.max(2, Math.ceil(txs * tx * 1.3));
    const fundFee = (second ? 4 : 2) + tx;
    add('Fund',
      (falling ? `TVL fell ${Math.abs(p.change_7d).toFixed(1)}% this week; wait 7 days without another drop, then set up` : 'Set up') +
      ` a separate ${net[2] === where ? where : `${net[2]} wallet on ${where}`}${net[2] === where ? ' wallet' : ''} with $${main} of ${book.asset} plus $${buffer} of ${gas} for gas.` +
      (second ? ` On ${there}, send $${side} and $2 of ${CHAINS[second][0]}.` : '') +
      (note ? ` ${note}` : '') +
      (chain !== p.chains[0] && p.chains.length ? ` Picked over ${chainLabel(p.chains[0])} for lower fees.` : ''),
      fundFee, second ? 20 : 15, `${spend(fundFee)} in withdrawal and network fees`);

    if (young) add('Test', `Deposit $20 into ${p.name} and withdraw immediately. Only ${p.age_days} days on record, so prove exits work first.`, 2 * tx, 10);
    const openFee = 2 * tx + main * book.fee, extendFee = 2 * tx + (main / 2) * book.fee;
    add('Open', fill(book.open), openFee, book.min[1], `$${main} of capital, plus ${spend(openFee)} in fees`);
    add('Extend', fill(book.extend), extendFee, book.min[2], `${spend(extendFee)} in fees, from the same capital`);
    if (second) {
      const sideFee = 2 * CHAINS[second][1] + side * book.fee;
      add('Spread', `${p.name} spans ${p.chains.length} chains. Open the same position on ${there} with $${side} so activity covers both.`, sideFee, book.min[1], `$${side} of capital, plus ${spend(sideFee)} in fees`);
    }
    const each = whole(tx * 2 + 20 * book.fee), exitFee = 2 * tx + cap * book.fee;
    add('Repeat', (times === 1 ? `Once, about ${every} days in: ` : `Every ${every} days, ${times} times: `) +
      fill(book.repeat).replace(/^[A-Z](?![A-Z])/, (c) => c.toLowerCase()), each * times, book.min[3] * times,
      times === 1 ? spend(each) : `${spend(each)} each, ${spend(each * times)} total`,
      `${book.min[3]} min${times === 1 ? '' : ` each, ${book.min[3] * times} min total`}`);
    add('Leave', `After ${hold} days, or at once if TVL drops under ${money(p.tvl_usd * 0.7)} (30% under snapshot), ${fill(book.leave)}${second ? ` on ${where} and ${there}` : ''}. Full deposit carries smart-contract and exit risk; claim only via official ${p.name} docs.`, exitFee, 15);

    const fees = Math.ceil(steps.reduce((s, t) => s + t.fee, 0));
    const minutes = steps.reduce((s, t) => s + t.minutes, 0);
    return { steps, fees, minutes };
  }

  function plan(p, playbooks, sc) {
    const book = playbooks.find((b) => new RegExp(b.on, 'i').test(p.category || ''));
    const chain = pickChain(p.chains), net = CHAINS[chain] || OTHER, where = chainLabel(chain);
    const tx = net[1], gas = net[0] === 'gas coin' ? `the ${where} gas coin` : net[0];
    const young = p.age_days !== null && p.age_days < 180, dated = p.age_days !== null;
    const hold = !dated ? 60 : young ? 90 : p.age_days < 365 ? 60 : 45;
    const every = tx >= 1 ? 30 : p.tvl_usd < 2e7 || young ? 7 : 14;
    const times = Math.max(1, Math.floor(hold / every));
    const falling = p.change_7d !== null && p.change_7d <= -12;
    const info = { chain, net, where, tx, gas, young, dated, hold, every, times, falling };

    const rate = sc ? (sc.implied * DROP_SHARE) / p.tvl_usd : 0;
    const limit = Math.floor(Math.min(MAX_LIMIT, 0.001 * p.tvl_usd) * (young ? 0.5 : 1));
    const feesOf = (c) => buildAt(p, book, c, info, '').fees;
    const inLim = SIZES.filter((c) => c <= limit);
    const paying = inLim.filter((c) => rate * c >= feesOf(c));
    const pays = paying.length > 0;
    const cap = pays ? (paying.find((c) => c >= 2 * paying[0]) || paying[paying.length - 1]) : MIN_CAP;
    const breakEven = pays ? paying[0] : (BE_GRID.find((c) => rate * c >= feesOf(c)) || null);

    const fmt = (n) => `$${n.toLocaleString('en-US')}`;
    const note = pays
      ? `Breaks even at ${fmt(breakEven)} under the 10% scenario; sized to ${fmt(cap)} (cap ${fmt(limit)}${young ? ', halved <180d' : ''}).`
      : breakEven
        ? `Break-even is ${fmt(breakEven)} under the 10% scenario (above the ${fmt(limit)} retail cap); steps use a ${fmt(cap)} starter probe.`
        : `Proportional fees exceed the 10% pro-rata rate; steps use a ${fmt(cap)} starter probe for activity testing.`;
    const built = buildAt(p, book, cap, info, note);
    const netUsd = Math.round((rate * cap - built.fees) * 100) / 100;
    const why = pays
      ? `At ${(rate * 100).toFixed(2)}% pro-rata yield (10% of implied value / TVL), fees clear at ${fmt(breakEven)}; sized to ${fmt(cap)}${cap === limit ? ' (at retail cap)' : ' (2× break-even target)'} under the ${fmt(limit)} limit${young ? ' (halved because listed <180d)' : ''}.`
      : breakEven
        ? `At ${(rate * 100).toFixed(2)}% pro-rata yield (10% of implied value / TVL), clearing fees takes ${fmt(breakEven)} — above the ${fmt(limit)} retail cap${young ? ' (halved <180d)' : ''}. Steps below use a ${fmt(MIN_CAP)} starter probe (est. −$${Math.abs(netUsd).toFixed(2)} net); scale to ≥${fmt(breakEven)} only if comfortable risking more capital.`
        : `At ${(rate * 100).toFixed(2)}% pro-rata yield, proportional plan fees exceed the 10% pro-rata rate at any deposit size. Steps below use a ${fmt(MIN_CAP)} starter probe (est. −$${Math.abs(netUsd).toFixed(2)} net) — only worthwhile if rewards weight activity or points beyond pro-rata TVL.`;

    return {
      chain: where, capital: cap, limit, break_even: breakEven, pays,
      fees: built.fees, net: netUsd, minutes: built.minutes, hold_days: hold, why, steps: built.steps,
    };
  }

  const stepText = (s) => `${s.title}: ${s.text} Cost: ${s.cost}. Time: ${s.time}.`;
  root.RadarFarm = { plan, stepText, chainLabel, MAX_LIMIT, DROP_SHARE };
})(globalThis);
