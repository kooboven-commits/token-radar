// The token radar's board: one snapshot of the protocol universe in, one ranked board out.
//
// The work is split so that the board and the page can never disagree:
//
//   dashboard/model.js  the value model: calibrate() fits it to the snapshot's live tokens, score() prices a row
//   dashboard/farm.js   the farm planner: plan() builds a protocol's steps from its own record
//   lib/playbooks.ts    the words of each category's farm plan, which plan() fills in
//   lib/model.ts        this file: reads the snapshot, decides who is ranked and who is set aside, runs the
//                       two files above, and checks the result against the gate's rules
//
// The page loads the same model.js and farm.js, so each number and step on screen is computed by the code
// that wrote board.json.
//
// The model, in one line (model.js documents every term):
//
//   implied = M x (TVL / $100M)^B  x  category  x  growth  x  age  x  chains
//
// M, B and the category factors are fitted to protocols in this snapshot whose token already trades. Only
// snapshot fields go in, no protocol is named, and the same function prices every row.
//
// Who is ranked (sortOut):
//   live     any token on record (a market cap, a CoinGecko id or a symbol): never ranked, shown apart
//   product  a bridge, a wrapper, an exchange, a liquid-staking or versioned product: no launch of its own
//   family   records no token, but a protocol of the same name family does ("Foo Swap" beside a live "Foo
//            Lend" whose token is FOO): set aside, because that token has in effect launched
//   ranked   everything else, plus every watchlist slug whatever the rules above say

import '../dashboard/model.js';
import '../dashboard/farm.js';
import { PLAYBOOKS, type Playbook } from './playbooks.ts';

/** The snapshot's protocol entry: exactly the ten fields the sealed input carries. */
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

/** The whole snapshot document. */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** What calibrate() fits from the snapshot. */
export interface Calibration {
  comparables: number;
  at_100m_usd: number;
  exponent: number;
  categories: Record<string, { n: number; raw: number; factor: number }>;
  band_low: number;
  band_high: number;
  median_growth: number;
  median_age: number;
}

/** One row's value and the factors that made it. */
export interface Score {
  curve_usd: number;
  category: number;
  growth: number;
  age: number;
  chains: number;
  implied: number;
  low: number;
  high: number;
  per_1k: number;
}

/** A farm step: the action, what it costs, and how long it takes. */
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
  fees: number;
  minutes: number;
  hold_days: number;
  steps: FarmStep[];
}

/**
 * Why a row is on the board: on the watchlist, below its floor, or above the floor but left off it. isProduct
 * applies every part of the watchlist's rule the snapshot's fields can show, so what keeps an off-list row off
 * is the one part they cannot: DefiLlama records a parent protocol for it. The page marks those rows.
 */
export type Listing = 'watchlist' | 'early' | 'off-list';

/** A pre-token protocol as the model, the planner and the page read it. */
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
  /** The token a protocol of the same name family records, or null. */
  family: string | null;
}

/** One row of board.json. */
export interface BoardRow extends Candidate {
  rank: number;
  token_status: 'no token on record';
  implied_value_usd: number;
  implied_low_usd: number;
  implied_high_usd: number;
  model: { curve_usd: number; category: number; growth: number; age: number; chains: number };
  farm: { chain: string; capital_usd: number; fees_usd: number; hands_on_minutes: number; hold_days: number };
  farm_steps: string[];
}

/** The page's row: it recomputes the factors and the plan itself, and checks the value against this one. */
export interface RadarRow extends Candidate {
  rank: number;
  implied_value_usd: number;
}

/** A protocol whose token is already on record: the market prices it, so the model does not. */
export interface LiveRow {
  slug: string;
  name: string;
  symbol: string | null;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  /** Whether the model is fitted to it. */
  comparable: boolean;
}

/** Everything the dashboard renders. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  calibration: Calibration;
  backtest: { curve_miss: number; flat_miss: number };
  counts: { protocols: number; live: number; product: number; family: number; ranked: number; watchlist: number; watchlist_covered: number; early: number; off_list: number };
  playbooks: Playbook[];
  rows: RadarRow[];
  live: LiveRow[];
}

interface Shared {
  RadarModel: {
    calibrate(live: { category: string | null; tvl_usd: number; mcap_usd: number }[], pre: Candidate[]): Calibration;
    backtest(live: { category: string | null; tvl_usd: number; mcap_usd: number }[]): { curve_miss: number; flat_miss: number };
    score(p: Candidate, cal: Calibration): Score;
  };
  RadarFarm: { plan(p: Candidate, playbooks: Playbook[]): FarmPlan; stepText(s: FarmStep): string };
}
const { RadarModel, RadarFarm } = globalThis as unknown as Shared;

/** Why the snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;

/** A whole day count from `from` to `to`, clamped at zero; null when either date is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/** Categories whose entries are products of another asset: the watchlist rule's own six, and two more of the same kind. */
const PRODUCT_CATEGORIES = new Set(['Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC', 'CEX', 'Cross Chain Bridge', 'Stablecoin Wrapper']);
/** A name ending in a release ("Foo V2") is one version of another protocol. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;
const PRODUCT_WORD = /\b(wrapped|staked|staking|restaked|restaking)\b/i;
/** The exchanges the watchlist rule names: their listed products wait on no launch. */
const EXCHANGE = /^(Binance|Coinbase|Bybit|Kraken|Bitget|OKX|Bitfinex|Gemini)\b/i;

const byCodeUnit = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;

/** Whether a protocol records no token at all. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/** Whether a protocol is a wrapped, staked, bridged or versioned product of something else. */
export function isProduct(p: SnapshotProtocol): boolean {
  return PRODUCT_CATEGORIES.has(p.category ?? '') || VERSIONED.test(p.name) || PRODUCT_WORD.test(p.name) || EXCHANGE.test(p.name);
}

const wordsOf = (name: string): string[] => name.toLowerCase().split(/[\s.-]+/).filter((w) => w !== '');

/**
 * The live token a protocol's name family already has, or null. Sharing a first word is not enough ("Open",
 * "Super" and "Liquid" open many unrelated names): the word must be a coined one (a capital inside it, as in
 * "FooX"), or the two must share their first two words, or the token must carry the word in its ticker or id.
 */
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

/** The snapshot sorted into the ranked candidates and the counts of what was set aside. */
export function sortOut(snapshot: Snapshot): { candidates: Candidate[]; live: SnapshotProtocol[]; product: number; family: number } {
  const watchlist = new Set(snapshot.watchlist);
  const live = snapshot.protocols.filter((p) => !isPreToken(p) && !watchlist.has(p.slug));
  const candidates: Candidate[] = [];
  let product = 0;
  let family = 0;
  for (const p of snapshot.protocols) {
    const watched = watchlist.has(p.slug);
    const token = familyToken(p, live);
    if (!watched) {
      if (!isPreToken(p)) continue;
      if (isProduct(p)) {
        product++;
        continue;
      }
      if (token !== null) {
        family++;
        continue;
      }
    }
    if (p.tvl_usd <= 0) continue;
    candidates.push({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      change_7d: p.change_7d,
      listed_at: p.listed_at,
      age_days: ageDays(snapshot.as_of, p.listed_at),
      listing: watched ? 'watchlist' : p.tvl_usd < snapshot.floor_usd ? 'early' : 'off-list',
      family: token,
    });
  }
  return { candidates, live, product, family };
}

/** The ranked board and everything the dashboard renders, from the snapshot alone. */
export function buildRadar(snapshot: Snapshot): { board: BoardRow[]; radar: RadarData } {
  const { candidates, live, product, family } = sortOut(snapshot);
  // The model learns from live tokens of the same kind it prices: a market cap on record, not a product.
  const isComparable = (p: SnapshotProtocol): boolean => p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0 && !isProduct(p);
  const comparables = live.filter(isComparable).map((p) => ({ category: p.category, tvl_usd: p.tvl_usd, mcap_usd: p.mcap_usd! }));
  const calibration = RadarModel.calibrate(comparables, candidates);

  const board: BoardRow[] = candidates
    .map((p) => ({ p, s: RadarModel.score(p, calibration) }))
    .sort((a, b) => b.s.implied - a.s.implied || byCodeUnit(a.p.slug, b.p.slug))
    .map(({ p, s }, i) => {
      const farm = RadarFarm.plan(p, PLAYBOOKS);
      return {
        rank: i + 1,
        ...p,
        token_status: 'no token on record',
        implied_value_usd: s.implied,
        implied_low_usd: s.low,
        implied_high_usd: s.high,
        model: { curve_usd: Math.round(s.curve_usd), category: s.category, growth: round4(s.growth), age: round4(s.age), chains: round4(s.chains) },
        farm: { chain: farm.chain, capital_usd: farm.capital, fees_usd: farm.fees, hands_on_minutes: farm.minutes, hold_days: farm.hold_days },
        farm_steps: farm.steps.map(RadarFarm.stepText),
      };
    });

  const on = (listing: Listing): number => board.filter((r) => r.listing === listing).length;
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    calibration,
    backtest: RadarModel.backtest(comparables),
    counts: {
      protocols: snapshot.protocols.length,
      live: live.length,
      product,
      family,
      ranked: board.length,
      watchlist: snapshot.watchlist.length,
      watchlist_covered: on('watchlist'),
      early: on('early'),
      off_list: on('off-list'),
    },
    playbooks: PLAYBOOKS,
    rows: board.map((r) => ({
      rank: r.rank, slug: r.slug, name: r.name, category: r.category, chains: r.chains, tvl_usd: r.tvl_usd, change_7d: r.change_7d,
      listed_at: r.listed_at, age_days: r.age_days, listing: r.listing, family: r.family, implied_value_usd: r.implied_value_usd,
    })),
    live: live
      // The snapshot writes some missing market caps as 0 or -1: those are not prices.
      .map((p) => ({ ...p, mcap_usd: p.mcap_usd !== null && p.mcap_usd > 0 ? p.mcap_usd : null }))
      .sort((a, b) => (b.mcap_usd ?? -1) - (a.mcap_usd ?? -1) || b.tvl_usd - a.tvl_usd || byCodeUnit(a.slug, b.slug))
      .map((p) => ({ slug: p.slug, name: p.name, symbol: p.symbol, category: p.category, chains: p.chains, tvl_usd: p.tvl_usd, change_7d: p.change_7d, mcap_usd: p.mcap_usd, comparable: isComparable(p) })),
  };
  return { board, radar };
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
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
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return {
    as_of: o.as_of,
    source: o.source,
    floor_usd: o.floor_usd,
    protocols,
    watchlist: o.watchlist as string[],
  };
}

/** Why a board is not one the gate will take, or null: coverage, ranks, order, one shared implied value, and farm steps. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  if (board.length < 100 || board.length > 4000) return `the board has ${board.length} rows`;
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    const steps = r.farm_steps.map((s) => s.trim());
    if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
    for (const s of steps) if (s.length < 20 || s.length > 600) return `${r.slug} has a farm step of ${s.length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
