# Token Radar

[![make.fun bounty](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01)
[![make.fun rank](https://make.fun/badge/token-radar-01/kooboven-commits/token-radar/rank.svg)](https://make.fun/bounty/token-radar-01)
[![make.fun reward](https://make.fun/badge/token-radar-01/kooboven-commits/token-radar/reward.svg)](https://make.fun/bounty/token-radar-01)

A static dashboard that ranks protocols with no token on record by what a token could be worth, and gives each one a costed farm plan. An entry for make.fun's [token-radar-01 bounty](https://make.fun/bounty/token-radar-01).

On the 14 November 2026 snapshot it ranks 189 protocols: all 40 on the watchlist, 132 below its $50M floor, and 17 above the floor that the list leaves out because they have a parent protocol. The 416 protocols that already record a token are kept off the ranking and shown in their own view.

## Run it

Node 22 or later, no install, no network.

```sh
mkdir -p /tmp/radar-out
MAKEFUN_OUTPUT_DIR=/tmp/radar-out node main.ts --input path/to/snapshot.json
```

Then open `/tmp/radar-out/dashboard/index.html`. With no arguments it reads `/input/snapshot.json` and writes to `/output`.

Any view can be linked by its hash: `#p=steakhouse-financial` opens a protocol, `#watch=1&category=RWA` and `#list=early` filter, `#tab=live` and `#tab=method` switch view.

## The value model

```
implied = M x (TVL / $100M)^B  x  category  x  growth  x  age  x  chains
```

| Term | Formula | On this snapshot |
| --- | --- | --- |
| Curve | Theil-Sen fit of log market cap on log TVL over live tokens | M = $13.72M, B = 0.447, from 88 tokens |
| Category | (median gap from the curve, capped at 10x) ^ (n / (n + 5)); 1 with fewer than three live tokens | Lending 0.67, RWA 1.28, Dexs 1.16 |
| Growth | 1 + 0.35 x tanh((change_7d - board median) / 25) | median -3.77% |
| Age | 0.6 + 0.4 x (1 - 2^(-days / 365)) | undated rows use the median, 423 days |
| Chains | 1 + 0.05 x log2(chains), at most 1.2 | |

- **Only snapshot fields go in.** No protocol is named in the model, and the curve, category factors and medians are refitted from whatever snapshot it is given.
- **Tested on tokens it had not seen.** Pricing each live token from a fit without it misses by a typical 3.2x, against 4.9x for one flat market cap / TVL multiple. That is still wide, so each row also carries a range (0.33x to 2.81x, the middle half of live tokens).
- **Large TVL is priced low because the market prices it low.** The seven live tokens with over $1B of TVL trade at a median 1.7% of it. Dropping the staking networks among them was tried and made the test above slightly worse (3.3x), so they stay in.
- **Some weights are judgement.** The snapshot has no launches in it, so the growth, age and chain weights cannot be fitted. They are kept small.

### Who is not ranked

- Any protocol with a market cap, CoinGecko id or symbol on record.
- Bridges, stablecoin wrappers, exchanges, liquid-staking, restaking and versioned products: the snapshot's own watchlist rule, and two more categories of the same kind.
- A protocol whose name family already has a token: the same first word as a live one, where that word is coined, is in the token's ticker or id, or is followed by the same second word. A watchlist protocol in this position stays ranked and carries a warning.

Rows above the floor that the list leaves out are ranked at full value and marked "Has a parent", since any token could be the parent's.

## Farm plans

Each plan has six or seven steps, each with a cost and a time. Category picks the playbook; chain sets the wallet, gas coin and fees, and a protocol on four or more chains can get a second, smaller position; TVL sets the position size and the exit level; age sets the hold and whether a test withdrawal comes first; a steep weekly fall adds a wait. Fees are planning budgets written in `dashboard/farm.js`, because the snapshot has no gas prices.

The detail view also asks whether farming would pay if 10% of the implied value went to depositors. That 10% is an assumption and does not affect the ranking.

## Files

| Path | What it does |
| --- | --- |
| `main.ts` | Reads the snapshot, writes `board.json`, `data.js`, the dashboard, screenshots and `dossier.json` |
| `lib/model.ts` | Parses the snapshot, decides who is ranked, builds the board, checks it against the gate's rules |
| `lib/playbooks.ts` | The wording of each category's farm plan |
| `dashboard/model.js` | The value model |
| `dashboard/farm.js` | The farm planner |
| `dashboard/app.js`, `app.css`, `index.html` | The page |
| `screenshots/` | The three images the judge sees |
| `vendor/makefun-board.ts` | make.fun's dossier library, unchanged |
| `.makefun/owner.json` | The wallet that claims this repository on make.fun |

`main.ts` and the page run the same `model.js` and `farm.js`, so the screen and `board.json` cannot drift apart. The page recomputes each value and says whether it matches.
