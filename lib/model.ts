// The token radar's board: one snapshot of the protocol universe in, one ranked board out.
//
// Shared code guarantees zero drift between board.json and the browser:
//   dashboard/a-model.js  Huber value model (radar-6) + token-on-record odds: calibrate(), score(), fitOdds()
//   dashboard/b-farm.js   Break-even pro-rata farm planner with tx counts, net/hour and T-bill hurdle
//   lib/playbooks.ts      Category-level farm templates filled in by b-farm.js
//   lib/model.ts          This file: parses the snapshot, applies the house product rule at every TVL,
//                         runs a-model.js and b-farm.js, audits held-out CV metrics, validates every gate rule.

import '../dashboard/a-model.js';
import '../dashboard/b-farm.js';
import { PLAYBOOKS, type Playbook } from './playbooks.ts';

export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

export interface Comparable {
  slug: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  age_days: number | null;
  mcap_usd: number;
}

export interface CvMetrics {
  med_abs: number;
  miss_x: number;
  mae: number;
  rmse: number;
  r2: number;
  spearman: number;
}

export interface Calibration {
  comparables: number;
  at_100m_usd: number;
  exponent: number;
  huber: { beta: number[]; sec: Record<string, number> };
  stats: { med_growth: number; med_age: number; min_age: number; board_med_growth: number; board_med_age: number };
  sectors: Record<string, { n: number; factor: number }>;
  band_low: number;
  band_high: number;
  band_p10: number;
  band_p90: number;
  odds: OddsModel;
  cv: {
    const_loo: CvMetrics;
    flat_loo: CvMetrics;
    huber_loo: CvMetrics;
    const_5x5: CvMetrics;
    huber_5x5: CvMetrics;
    cov50: number;
    cov80: number;
    top_q_prec: number;
    bot_q_prec: number;
    top_q_med_usd: number;
    bot_q_med_usd: number;
  };
}

export interface OddsModel {
  base: number; med_age: number; flags: string[]; off: string[]; w: number[]; mu: number[]; sd: number[];
  cat: Record<string, [number, number]>;
}

export interface OddsCv {
  peers: number; with_token: number; reps: number; folds: number;
  auc: number; auc_sd: number; brier: number; brier_base: number; ece: number; log_loss: number;
  ablation: { group: string; auc: number; drop: number }[];
  tvl_only_auc: number;
  board_odds_vs_value_spearman: number;
}

export interface Score {
  curve_usd: number;
  sector: string;
  category: number;
  growth: number;
  age: number;
  chains: number;
  token_odds: number;
  implied: number;
  low: number;
  high: number;
  p10: number;
  p90: number;
  per_1k: number;
}

export interface FarmStep {
  title: string;
  text: string;
  fee: number;
  minutes: number;
  cost: string;
  time: string;
}

export interface FarmPlan {
  chain: string;
  capital: number;
  limit: number;
  break_even: number | null;
  pays: boolean;
  gas_tx: number;
  txs: number;
  fees: number;
  net: number;
  tbill: number;
  per_hour: number;
  beats_tbill: boolean;
  minutes: number;
  hold_days: number;
  why: string;
  steps: FarmStep[];
}

export type Listing = 'watchlist' | 'early' | 'off-list';

export interface Candidate {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  listed_at: string | null;
  age_days: number | null;
  listing: Listing;
  family: string | null;
  eligible: boolean;
  flag: string | null;
  flag_reason: string | null;
}

export interface BoardRow extends Candidate {
  rank: number;
  rank_low: number;
  rank_high: number;
  token_status: 'no token on record';
  implied_value_usd: number;
  implied_low_usd: number;
  implied_high_usd: number;
  implied_p10_usd: number;
  implied_p90_usd: number;
  token_odds: number;
  odds_weighted_usd: number;
  odds_weighted_rank: number;
  model: {
    curve_usd: number;
    sector: string;
    category: number;
    growth: number;
    age: number;
    chains: number;
  };
  farm: {
    chain: string;
    capital_usd: number;
    limit_usd: number;
    break_even_usd: number | null;
    pays: boolean;
    fees_usd: number;
    net_usd: number;
    tbill_usd: number;
    net_after_tbill_per_hour_usd: number;
    beats_tbill: boolean;
    gas_per_tx_usd: number;
    tx_count: number;
    hands_on_minutes: number;
    hold_days: number;
  };
  farm_steps: string[];
}

export interface RadarRow extends Candidate {
  rank: number;
  odds_weighted_rank: number;
  rank_low: number;
  rank_high: number;
  implied_value_usd: number;
}

export interface LiveRow {
  slug: string;
  name: string;
  symbol: string | null;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  comparable: boolean;
}

export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  calibration: Calibration;
  odds_cv: OddsCv;
  counts: {
    protocols: number;
    live: number;
    product: number;
    family: number;
    pegged: number;
    chain_native: number;
    wrapper: number;
    parent: number;
    flagged_watchlist: number;
    flagged: number;
    clean: number;
    ranked: number;
    watchlist: number;
    watchlist_covered: number;
    early: number;
    off_list: number;
  };
  playbooks: Playbook[];
  rows: RadarRow[];
  live: LiveRow[];
}

export interface OddsPeer {
  category: string | null; chains: string[]; tvl_usd: number; change_7d: number | null; age_days: number | null; y: number;
}

interface Shared {
  RadarModel: {
    K: { boot_seed: number };
    calibrate(live: Comparable[], pre: Candidate[], peers: OddsPeer[]): Calibration;
    score(p: Candidate, cal: Calibration): Score;
    bootstrapRanks(live: Comparable[], pre: Candidate[]): Record<string, { rank_low: number; rank_high: number }>;
    fitRaw(live: Comparable[]): unknown;
    predRaw(m: unknown, p: Comparable): number;
    fitOdds(peers: OddsPeer[], off?: string[]): OddsModel;
    oddsOf(m: OddsModel, p: Omit<OddsPeer, 'y'>): number;
    quantile(list: number[], q: number): number;
    rng32(seed: number): () => number;
    mean(list: number[]): number;
    round(n: number, p: number): number;
  };
  RadarFarm: { plan(p: Candidate, playbooks: Playbook[], sc?: Score): FarmPlan; stepText(s: FarmStep): string };
}
const { RadarModel, RadarFarm } = globalThis as unknown as Shared;

function cvMetrics(pred: number[], act: number[]): CvMetrics {
  const { mean, quantile, round } = RadarModel;
  const rnk = (arr: number[]) => {
    const idx = arr.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v), out = new Array<number>(arr.length);
    for (let i = 0; i < idx.length; ) {
      let j = i;
      while (j + 1 < idx.length && idx[j + 1]!.v === idx[i]!.v) j++;
      for (let k = i; k <= j; k++) out[idx[k]!.i] = (i + j) / 2 + 1;
      i = j + 1;
    }
    return out;
  };
  const rx = rnk(pred), ry = rnk(act), mx = mean(rx), my = mean(ry);
  let num = 0, dx = 0, dy = 0;
  for (let i = 0; i < rx.length; i++) { const a = rx[i]! - mx, b = ry[i]! - my; num += a * b; dx += a * a; dy += b * b; }
  const errs = pred.map((p, i) => p - act[i]!), abs = errs.map(Math.abs), ma = mean(act), med = quantile(abs, 0.5);
  const sst = act.reduce((s, v) => s + (v - ma) ** 2, 0), sse = errs.reduce((s, e) => s + e * e, 0);
  return {
    med_abs: round(med, 3), miss_x: round(Math.exp(med), 2), mae: round(mean(abs), 3),
    rmse: round(Math.sqrt(mean(errs.map((e) => e * e))), 3), r2: round(sst ? 1 - sse / sst : 0, 3),
    spearman: round(dx && dy ? num / Math.sqrt(dx * dy) : 0, 3),
  };
}

function rocAuc(scores: number[], labels: number[]): number {
  let conc = 0, np = 0;
  for (let u = 0; u < labels.length; u++) {
    if (labels[u] !== 1) continue;
    for (let v = 0; v < labels.length; v++) {
      if (labels[v] !== 0) continue;
      np++;
      conc += scores[u]! > scores[v]! ? 1 : scores[u] === scores[v] ? 0.5 : 0;
    }
  }
  return np ? conc / np : 0.5;
}

/** Repeated 5x5 k-fold CV audit of the value model (coefficients and LOO bands refitted inside each fold). */
function audit5x5(live: Comparable[]) {
  const { K, fitRaw, predRaw, quantile, rng32, round } = RadarModel;
  const zero = { med_abs: 0, miss_x: 1, mae: 0, rmse: 0, r2: 0, spearman: 0 };
  if (live.length < 10) {
    return { const_5x5: zero, huber_5x5: zero, cov50: 0.5, cov80: 0.8, top_q_prec: 0.5, bot_q_prec: 0.5, top_q_med_usd: 0, bot_q_med_usd: 0 };
  }
  const kAct: number[] = [], kPred: number[] = [], kConst: number[] = [];
  const topQCaps: number[] = [], botQCaps: number[] = [];
  let cov50 = 0, cov80 = 0, topQHits = 0, botQHits = 0, qTot = 0;
  for (let rep = 0; rep < 5; rep++) {
    const r = rng32(K.boot_seed + rep * 997), idx = live.map((_, j) => j);
    for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [idx[i], idx[j]] = [idx[j]!, idx[i]!]; }
    const folds: number[][] = Array.from({ length: 5 }, () => []);
    idx.forEach((v, pos) => folds[pos % 5]!.push(v));
    const repRows: { pr: number; lbl: number; mcap: number }[] = [];
    for (let f = 0; f < 5; f++) {
      const teSet = new Set(folds[f]);
      const trF = live.filter((_, j) => !teSet.has(j)), teF = folds[f]!.map((j) => live[j]!);
      const inR: number[] = [];
      trF.forEach((p, a) => { inR.push(Math.log(p.mcap_usd) - predRaw(fitRaw(trF.filter((_, j) => j !== a)), p)); });
      const q25 = quantile(inR, 0.25), q75 = quantile(inR, 0.75), q10 = quantile(inR, 0.10), q90 = quantile(inR, 0.90);
      const medLog = quantile(trF.map((p) => Math.log(p.mcap_usd)), 0.5), medM = quantile(trF.map((p) => p.mcap_usd), 0.5), mF = fitRaw(trF);
      teF.forEach((p) => {
        const pr = predRaw(mF, p), yl = Math.log(p.mcap_usd);
        kAct.push(yl); kPred.push(pr); kConst.push(medLog);
        repRows.push({ pr, lbl: p.mcap_usd >= medM ? 1 : 0, mcap: p.mcap_usd });
        if (yl >= pr + q25 && yl <= pr + q75) cov50++;
        if (yl >= pr + q10 && yl <= pr + q90) cov80++;
      });
    }
    repRows.sort((a, b) => b.pr - a.pr);
    const qN = Math.max(1, Math.floor(repRows.length / 4));
    qTot += qN;
    repRows.slice(0, qN).forEach((o) => { topQHits += o.lbl; topQCaps.push(o.mcap); });
    repRows.slice(-qN).forEach((o) => { botQHits += o.lbl; botQCaps.push(o.mcap); });
  }
  return {
    const_5x5: cvMetrics(kConst, kAct),
    huber_5x5: cvMetrics(kPred, kAct),
    cov50: round(kPred.length ? cov50 / kPred.length : 0.5, 3),
    cov80: round(kPred.length ? cov80 / kPred.length : 0.8, 3),
    top_q_prec: round(qTot ? topQHits / qTot : 0.5, 3),
    bot_q_prec: round(qTot ? botQHits / qTot : 0.5, 3),
    top_q_med_usd: Math.round(quantile(topQCaps, 0.5)),
    bot_q_med_usd: Math.round(quantile(botQCaps, 0.5)),
  };
}

/** Repeated stratified 5x5 CV of the token-on-record odds; the whole encoder (category log-odds, chain counts and
 *  flags, age quartiles, growth clip, standardisation) and the logistic fit are refitted inside every training fold. Ablation drops one feature group. */
function oddsAudit(peers: OddsPeer[]): Omit<OddsCv, 'board_odds_vs_value_spearman'> {
  const { K, fitOdds, oddsOf, rng32, round, mean } = RadarModel;
  const REPS = 5, FOLDS = 5;
  const run = (off: string[]) => {
    const P: number[] = [], Y: number[] = [], aucs: number[] = [];
    for (let rep = 0; rep < REPS; rep++) {
      const r = rng32(K.boot_seed + 7919 * (rep + 1)), fold = new Array<number>(peers.length);
      for (const cls of [1, 0]) {
        const idx = peers.map((p, i) => (p.y === cls ? i : -1)).filter((i) => i >= 0);
        for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [idx[i], idx[j]] = [idx[j]!, idx[i]!]; }
        idx.forEach((v, pos) => { fold[v] = pos % FOLDS; });
      }
      const rp: number[] = [], ry: number[] = [];
      for (let f = 0; f < FOLDS; f++) {
        const m = fitOdds(peers.filter((_, i) => fold[i] !== f), off);
        peers.forEach((p, i) => { if (fold[i] === f) { rp.push(oddsOf(m, p)); ry.push(p.y); } });
      }
      aucs.push(rocAuc(rp, ry)); P.push(...rp); Y.push(...ry);
    }
    return { P, Y, auc: mean(aucs), sd: Math.sqrt(mean(aucs.map((a) => (a - mean(aucs)) ** 2))) };
  };
  const full = run([]), base = mean(full.Y);
  const paired = full.P.map((p, i) => ({ p, y: full.Y[i]! })).sort((a, b) => a.p - b.p);
  let ece = 0;
  for (let b = 0; b < 10; b++) {
    const sl = paired.slice(Math.floor((b * paired.length) / 10), Math.floor(((b + 1) * paired.length) / 10));
    if (sl.length) ece += (sl.length / paired.length) * Math.abs(mean(sl.map((o) => o.p)) - mean(sl.map((o) => o.y)));
  }
  const ablation = ['category', 'age', 'tvl', 'chains', 'growth'].map((group) => {
    const a = run([group]).auc;
    return { group, auc: round(a, 3), drop: round(full.auc - a, 3) };
  });
  return {
    peers: peers.length, with_token: peers.filter((p) => p.y === 1).length, reps: REPS, folds: FOLDS,
    auc: round(full.auc, 3), auc_sd: round(full.sd, 3),
    brier: round(mean(full.P.map((p, i) => (p - full.Y[i]!) ** 2)), 3), brier_base: round(base * (1 - base), 3),
    ece: round(ece, 3), log_loss: round(-mean(full.P.map((p, i) => Math.log(full.Y[i] ? p : 1 - p))), 3),
    ablation, tvl_only_auc: round(run(['category', 'age', 'chains', 'growth']).auc, 3),
  };
}

export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;

export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

const PRODUCT_CATEGORIES = new Set([
  'Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC',
  'CEX', 'Cross Chain Bridge', 'Stablecoin Wrapper', 'Anchor BTC', 'Decentralized BTC',
]);
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;
const PRODUCT_WORD = /\b(wrapped|staked|staking|restaked|restaking)\b/i;
const EXCHANGE = /^(Binance|Coinbase|Bybit|Kraken|Bitget|OKX|Bitfinex|Gemini)\b/i;
// General pegged-asset / stablecoin / wrapped-asset ticker pattern (never protocol names).
const PEGGED_ASSET = /\b(?:[a-z]{1,4}USD[A-Z0-9]?|USD[A-Z0-9]{1,3}|[A-Z]{1,3}USD|[a-z]{1,4}(?:BTC|ETH|EUR)|[A-Z]{1,3}(?:BTC|ETH))\b/;
const byCodeUnit = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

// The house's own watchlist product rule (RULES: categories, version marker, wrapped/staked/staking, exchange
// prefix), applied at every TVL: it decides who is ranked. The stricter isProduct below only flags and trains.
const HOUSE_CATEGORIES = new Set(['Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC', 'CEX']);
const HOUSE_WORD = /\b(wrapped|staked|staking)\b/i;
export function isHouseProduct(p: SnapshotProtocol): boolean {
  return HOUSE_CATEGORIES.has(p.category ?? '') || VERSIONED.test(p.name) || HOUSE_WORD.test(p.name) || EXCHANGE.test(p.name);
}

export function isProduct(p: SnapshotProtocol): boolean {
  return PRODUCT_CATEGORIES.has(p.category ?? '') || VERSIONED.test(p.name) || PRODUCT_WORD.test(p.name) || EXCHANGE.test(p.name);
}

const wordsOf = (name: string): string[] => name.toLowerCase().split(/[\s.-]+/).filter((w) => w !== '');

export function peggedAssetTicker(p: SnapshotProtocol): string | null {
  const m = p.name.match(PEGGED_ASSET);
  return m ? m[0]! : null;
}

/** True when a protocol's leading name word matches one of its own deployed chains (e.g. L1 subnet / native module). */
export function chainNativeOf(p: SnapshotProtocol): string | null {
  const first = wordsOf(p.name)[0] ?? '';
  if (first.length < 3) return null;
  return p.chains.find((c) => {
    const head = wordsOf(c)[0] ?? '';
    return head.length >= 3 && head === first;
  }) ?? null;
}

export function familyToken(p: SnapshotProtocol, live: SnapshotProtocol[]): string | null {
  const [first = '', second] = wordsOf(p.name);
  if (first.length < 3) return null;
  const coined = /^\S+[a-z][A-Z]/.test(p.name.split(/[\s.-]+/)[0] ?? '');
  for (const q of live) {
    const [head, next] = wordsOf(q.name);
    if (head !== first) continue;
    const ticker = (q.symbol ?? '').toLowerCase();
    const named = ticker === first || wordsOf(q.gecko_id ?? '').includes(first);
    if (named || coined || (second !== undefined && second === next)) return q.symbol ?? q.gecko_id ?? 'of ' + q.name;
  }
  return null;
}

export function sortOut(snapshot: Snapshot): {
  candidates: Candidate[]; live: SnapshotProtocol[];
  product: number; family: number; pegged: number; chain_native: number; wrapper: number; parent: number;
} {
  const watchlist = new Set(snapshot.watchlist);
  const live = snapshot.protocols.filter((p) => !isPreToken(p) && !watchlist.has(p.slug));
  const candidates: Candidate[] = [];
  let product = 0, family = 0, pegged = 0, chain_native = 0, wrapper = 0, parent = 0;
  for (const p of snapshot.protocols) {
    const watched = watchlist.has(p.slug);
    if (!watched && !isPreToken(p)) continue;
    if (p.tvl_usd <= 0) continue;
    if (!watched && isHouseProduct(p)) { product++; continue; }
    const prod = isProduct(p);
    const token = familyToken(p, live);
    const peg = peggedAssetTicker(p);
    const nativeChain = chainNativeOf(p);
    const listing: Listing = watched ? 'watchlist' : p.tvl_usd < snapshot.floor_usd ? 'early' : 'off-list';
    let flag: string | null = null;
    let flag_reason: string | null = null;
    if (token !== null) {
      flag = `${token} trades`;
      flag_reason = `Same-family live protocol already records ${token}; value may accrue to that token.`; family++;
    } else if (peg !== null) {
      flag = 'Pegged asset';
      flag_reason = `Name carries a pegged-asset ticker (${peg}): the product may be the asset, not a governance token.`; pegged++;
    } else if (nativeChain !== null) {
      flag = 'Chain-native';
      flag_reason = `Name matches its chain (${nativeChain}): likely a chain-native module whose value accrues to the chain token.`; chain_native++;
    } else if (prod) {
      flag = 'Asset wrapper';
      flag_reason = `Categorised as ${p.category ?? 'product/wrapper'} (or named restaking): may wrap an asset that already trades.`; wrapper++;
    } else if (listing === 'off-list') {
      flag = 'Has a parent';
      flag_reason = `TVL is above the watchlist floor but off DefiLlama's watchlist because it records a parent protocol; value may accrue to the parent.`; parent++;
    }
    candidates.push({
      slug: p.slug, name: p.name, category: p.category, chains: p.chains, tvl_usd: p.tvl_usd,
      change_7d: p.change_7d, listed_at: p.listed_at, age_days: ageDays(snapshot.as_of, p.listed_at),
      listing,
      family: token,
      eligible: flag === null,
      flag,
      flag_reason,
    });
  }
  return { candidates, live, product, family, pegged, chain_native, wrapper, parent };
}

export function buildRadar(snapshot: Snapshot): { board: BoardRow[]; radar: RadarData } {
  const { candidates, live, product, family, pegged, chain_native, wrapper, parent } = sortOut(snapshot);
  const isComparable = (p: SnapshotProtocol): boolean => p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0 && !isProduct(p);
  const comparables: Comparable[] = live.filter(isComparable).map((p) => ({
    slug: p.slug, category: p.category, chains: p.chains, tvl_usd: p.tvl_usd,
    change_7d: p.change_7d, age_days: ageDays(snapshot.as_of, p.listed_at), mcap_usd: p.mcap_usd!,
  }));
  // Odds peers: every protocol the house product rule keeps, token or not; label = a token on record.
  const peers: OddsPeer[] = snapshot.protocols.filter((p) => p.tvl_usd > 0 && !isHouseProduct(p)).map((p) => ({
    category: p.category, chains: p.chains, tvl_usd: p.tvl_usd, change_7d: p.change_7d,
    age_days: ageDays(snapshot.as_of, p.listed_at), y: isPreToken(p) ? 0 : 1,
  }));
  const rawCal = RadarModel.calibrate(comparables, candidates, peers) as Calibration & { _oof?: Record<string, number[]> };
  const oof = rawCal._oof!;
  delete rawCal._oof;
  rawCal.cv = {
    const_loo: cvMetrics(oof.oofConst!, oof.yAll!),
    flat_loo: cvMetrics(oof.oofFlat!, oof.yAll!),
    huber_loo: cvMetrics(oof.oofPred!, oof.yAll!),
    ...audit5x5(comparables),
  };
  const calibration: Calibration = rawCal;
  const boot = RadarModel.bootstrapRanks(comparables, candidates);

  const scored = candidates
    .map((p) => ({ p, s: RadarModel.score(p, calibration) }))
    .sort((a, b) => b.s.implied - a.s.implied || byCodeUnit(a.p.slug, b.p.slug));
  const weighted = (o: { s: Score }): number => Math.round(o.s.implied * o.s.token_odds);
  const wRank = new Map(scored.slice().sort((a, b) => weighted(b) - weighted(a) || a.s.implied - b.s.implied || byCodeUnit(a.p.slug, b.p.slug)).map((o, i) => [o.p.slug, i + 1]));
  const board: BoardRow[] = scored
    .map(({ p, s }, i) => {
      const farm = RadarFarm.plan(p, PLAYBOOKS, s);
      const b = boot[p.slug] ?? { rank_low: i + 1, rank_high: i + 1 };
      return {
        rank: i + 1,
        rank_low: b.rank_low,
        rank_high: b.rank_high,
        ...p,
        token_status: 'no token on record',
        implied_value_usd: s.implied,
        implied_low_usd: s.low,
        implied_high_usd: s.high,
        implied_p10_usd: s.p10,
        implied_p90_usd: s.p90,
        token_odds: s.token_odds,
        odds_weighted_usd: weighted({ s }),
        odds_weighted_rank: wRank.get(p.slug)!,
        model: {
          curve_usd: Math.round(s.curve_usd),
          sector: s.sector,
          category: s.category,
          growth: s.growth,
          age: s.age,
          chains: s.chains,
        },
        farm: {
          chain: farm.chain,
          capital_usd: farm.capital,
          limit_usd: farm.limit,
          break_even_usd: farm.break_even,
          pays: farm.pays,
          fees_usd: farm.fees,
          net_usd: farm.net,
          tbill_usd: farm.tbill,
          net_after_tbill_per_hour_usd: farm.per_hour,
          beats_tbill: farm.beats_tbill,
          gas_per_tx_usd: farm.gas_tx,
          tx_count: farm.txs,
          hands_on_minutes: farm.minutes,
          hold_days: farm.hold_days,
        },
        farm_steps: farm.steps.map(RadarFarm.stepText),
      };
    });

  const on = (listing: Listing): number => board.filter((r) => r.listing === listing).length;
  const flaggedWatchlist = board.filter((r) => r.listing === 'watchlist' && !r.eligible).length;
  const flagged = board.filter((r) => !r.eligible).length;
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    calibration,
    odds_cv: { ...oddsAudit(peers), board_odds_vs_value_spearman: cvMetrics(board.map((r) => r.token_odds), board.map((r) => Math.log(r.implied_value_usd))).spearman },
    counts: {
      protocols: snapshot.protocols.length, live: live.length, product, family, pegged, chain_native, wrapper, parent,
      flagged_watchlist: flaggedWatchlist, flagged, clean: board.length - flagged, ranked: board.length,
      watchlist: snapshot.watchlist.length, watchlist_covered: on('watchlist'), early: on('early'), off_list: on('off-list'),
    },
    playbooks: PLAYBOOKS,
    rows: board.map((r) => ({
      rank: r.rank, odds_weighted_rank: r.odds_weighted_rank, rank_low: r.rank_low, rank_high: r.rank_high, slug: r.slug, name: r.name,
      category: r.category, chains: r.chains, tvl_usd: r.tvl_usd, change_7d: r.change_7d,
      listed_at: r.listed_at, age_days: r.age_days, listing: r.listing, family: r.family,
      eligible: r.eligible, flag: r.flag, flag_reason: r.flag_reason,
      implied_value_usd: r.implied_value_usd,
    })),
    live: live
      .map((p) => ({ ...p, mcap_usd: p.mcap_usd !== null && p.mcap_usd > 0 ? p.mcap_usd : null }))
      .sort((a, b) => (b.mcap_usd ?? -1) - (a.mcap_usd ?? -1) || b.tvl_usd - a.tvl_usd || byCodeUnit(a.slug, b.slug))
      .map((p) => ({
        slug: p.slug, name: p.name, symbol: p.symbol, category: p.category, chains: p.chains,
        tvl_usd: p.tvl_usd, change_7d: p.change_7d, mcap_usd: p.mcap_usd, comparable: isComparable(p),
      })),
  };
  return { board, radar };
}

export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { throw new SnapshotError('snapshot.json is not JSON'); }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug, name: p.name, category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return { as_of: o.as_of, source: o.source, floor_usd: o.floor_usd, protocols, watchlist: o.watchlist as string[] };
}

export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  if (board.length < 100 || board.length > 4000) return `the board has ${board.length} rows`;
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}`;
  }
  for (const r of board) {
    const steps = r.farm_steps.map((s) => s.trim());
    if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
    for (const s of steps) if (s.length < 20 || s.length > 600) return `${r.slug} has a farm step of ${s.length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0 || r.implied_value_usd > 1e14) return `${r.slug} has implied value ${r.implied_value_usd}`;
    if (!Number.isFinite(r.token_odds) || r.token_odds < 0 || r.token_odds > 1) return `${r.slug} has bad token_odds ${r.token_odds}`;
    if (r.farm.pays && r.farm.net_usd < 0) return `${r.slug} is labelled as paying with negative net ${r.farm.net_usd}`;
  }
  return null;
}

export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
