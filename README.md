# Token Radar

[![make.fun bounty](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01)
[![make.fun rank](https://make.fun/badge/token-radar-01/kooboven-commits/token-radar/rank.svg)](https://make.fun/bounty/token-radar-01)
[![make.fun reward](https://make.fun/badge/token-radar-01/kooboven-commits/token-radar/reward.svg)](https://make.fun/bounty/token-radar-01)

A static, offline dashboard that ranks protocols with no token on record by what their token would be worth if priced like the live tokens in the same snapshot (`radar-6`), paired with realistic error ranges, peer-beating odds, and concrete break-even farm plans. An entry for make.fun's [token-radar-01 bounty](https://make.fun/bounty/token-radar-01).

On the 14 November 2026 snapshot (758 protocols ≥ $5M TVL), it ranks **171 protocols**: **151 clean** pre-token candidates (**34** clean watchlist + **117** early protocols below the `$50M` floor) plus **20 flagged** rows (**6** watchlist caveats kept for **40/40** watchlist coverage + **14** off-list protocols above the floor that DefiLlama leaves off the watchlist because they record a parent protocol). The **416** protocols that already record a token are kept off the ranking and shown in the *Token trades* tab, while **171** non-watchlist wrappers, same-family entries, pegged-asset tickers, and chain-native modules are excluded by generic snapshot-field rules.

### At a glance (2026-11-14 snapshot)

| Metric | Value | Scope / evaluation |
| --- | --- | --- |
| **Coverage & cleanliness** | **171** ranked (**151 clean** + **20** flagged: 6 watchlist caveats, 14 off-list parent), **40/40** watchlist, `$19.81B` TVL (`$13.08B` clean) | Snapshot fields only; 416 live tokens separated in *Token trades*; opens on **Clean only** (`#clean=1`) by default |
| **Valuation typical miss** | **2.66×** (LOO, **−22.9%**) · **2.76×** (5×5 CV, **−22.3%**) · **2.85×–2.97×** (nested 8×5 CV) | `n = 88` live comparables; vs **3.45×** LOO / **3.55×** 5×5 CV median baseline (**4.90×** flat cap/TVL, **−45.7%**) |
| **Out-of-fold ranking** | **73.6%** top-quartile beat live median vs **17.3%** bottom quartile (**6.6×** cap spread) | 5×5 CV (`81/110` vs `19/110`, median actual cap `$21.8M` vs `$3.3M`); LOO **72.7%** vs **13.6%** (`$22.2M` vs `$2.4M`, **9.1×**) |
| **Error band calibration** | **50.2%** in 50% band (`0.36×–2.36×`) · **78.4%** in 80% band (`0.09×–8.68×`) | Empirical held-out LOO quantiles audited via 5×5 CV |
| **Peer-odds ROC-AUC** | **0.725** (5×5 CV) · **0.729** (LOO; 90% CI **0.63–0.82**); Brier **0.2180**, ECE **0.0369** | `n = 88`, out-of-fold $P(\text{mcap} \ge \$8.87\text{M} \mid \text{trades})$; never predicts launch |
| **Break-even farm plans** | **135 / 171** pay inside retail cap (**124 / 151** clean; **17 / 40** watchlist, **14 / 34** clean watchlist; **0 / 135** losing) | 10% pro-rata scenario, peak-net sizing in cap; median paying size `$1,000`, median net `+$26.50` (`+$29.86` clean; `86 / 135` clear fees at 50%-low) |
| **Determinism & parity** | **171 / 171** live browser match with `board.json`, byte-identical builds | Node 22 stdlib only, 0 network calls, **65,389 / 65,536 B** dossier text (0 cut) |

### Top 5 clean protocols by implied value (2026-11-14 snapshot)

Implied value ranks what a token would be worth, not whether a retail deposit can farm it. The largest clean names hold `$199M–$2.75B` TVL, which spreads a 10% pro-rata share thin, so 4 of these 5 break even only above the `$1,000` retail cap. The board states that exact break-even and prices a `$100` probe at its honest loss instead of inventing a profitable plan.

| Rank | Protocol | Category | TVL | Implied value (50% range) | Break-even | Farm plan · Net (10% pro-rata) |
| ---: | --- | --- | ---: | ---: | ---: | --- |
| **#5** | **Steakhouse Financial** | Risk Curators | `$2.75B` | **`$36.4M`** (`$13.1M–$85.9M`) | `$5,500` | `$100` probe · `−$4.87` (`$5` fees, 45d) |
| **#6** | **OnRe** | RWA | `$308.9M` | **`$29.9M`** (`$10.8M–$70.7M`) | `$1,250` | `$100` probe · `−$4.03` (`$5` fees, 45d) |
| **#8** | **Gauntlet** | Risk Curators | `$1.58B` | **`$29.1M`** (`$10.5M–$68.6M`) | `$4,000` | `$100` probe · `−$4.82` (`$5` fees, 45d) |
| **#10** | **Nonce Capital** | Risk Curators | `$513.8M` | **`$28.2M`** (`$10.1M–$66.5M`) | `$1,300` | `$100` probe · `−$6.45` (`$7` fees, 90d) |
| **#11** | **Hive Protocol** | Chain | `$198.8M` | **`$26.7M`** (`$9.6M–$63.1M`) | **`$1,000`** | `$1,000` plan · **`+$0.44`** (`$13` fees, 45d) |

Ranks `#1–#4`, `#7`, and `#9` are flagged rows hidden by default under **Clean only** (`#1 Bittensor dTAO` and `#9 USDD` are watchlist caveats; `#2–#4` and `#7` are off-list parent protocols).

### Top 5 clean farm plans (pay even at the 50%-low value)

The highest-value clean protocols whose `$500–$1,000` plan still clears fees at the pessimistic 50%-low valuation (`0.36×`); **83 / 124** clean paying plans pass this test. On the board, **Pays under cap** (`#clean=1&pays=1`) lists all 124 clean paying plans in value order; this table keeps only the ones that survive the low case.

| Rank | Protocol | Category · chain | TVL | Implied value (50% range) | Plan · fees | Net (central / 50%-low) |
| ---: | --- | --- | ---: | ---: | --- | ---: |
| **#16** | **Decibel** | Derivatives · Aptos | `$29.3M` | **`$22.7M`** (`$8.2M–$53.6M`) | `$1,000` · `$9`, 60d | **`+$68.65`** / `+$18.96` |
| **#17** | **Project X** | Dexs · HyperEVM | `$34.4M` | **`$22.2M`** (`$8.0M–$52.5M`) | `$1,000` · `$14`, 45d | **`+$50.71`** / `+$9.30` |
| **#23** | **Phoenix Perp** | Derivatives · Solana | `$22.5M` | **`$20.3M`** (`$7.3M–$48.0M`) | `$1,000` · `$9`, 60d | **`+$81.34`** / `+$23.52` |
| **#24** | **RISEx** | Derivatives · RISE | `$21.6M` | **`$20.3M`** (`$7.3M–$47.8M`) | `$1,000` · `$9`, 60d | **`+$85.01`** / `+$24.84` |
| **#25** | **BisonFi** | Dexs · Solana | `$20.0M` | **`$19.6M`** (`$7.1M–$46.2M`) | `$500` (<180d) · `$10`, 90d | **`+$38.96`** / `+$7.63` |

Highest net overall among clean plans (the board's second hero card): **#60 Fluxion Network** (`$12.8M` implied, `$7.1M` TVL, `$1,000` plan on Mantle, **`+$164.06`** net over 60d). Every net figure is a 10% pro-rata scenario, not a forecast; the full deposit carries smart-contract and exit risk.

## Run it

Node 22 or later, standard library only, no install, no network.

```sh
mkdir -p /tmp/radar-out
MAKEFUN_OUTPUT_DIR=/tmp/radar-out node main.ts --input path/to/snapshot.json
```

Then open `/tmp/radar-out/dashboard/index.html`. With no arguments it reads `/input/snapshot.json` and writes to `/output`. Every run is deterministic and byte-identical. `main.ts` fails hard if dossier text would truncate or if `dossier.json` exceeds the 1.5 MiB gate limit.

The board opens on clean protocols (`#clean=1`, 151 rows) by default; unchecking **Clean only**, clicking **Clear filters**, or opening any explicit hash without `clean=1` shows flagged rows as well. Any view can be linked by hash: `#p=r25` opens a protocol detail modal, `#watch=1&pays=1&clean=1&sort=be&dir=asc` filters to clean paying watchlist plans sorted by break-even, `#tab=live` shows live tokens, and `#tab=method` opens the full methodology and accuracy audit.

## Plain-language guide to the methods

Only snapshot fields enter the model. No protocol name or slug appears in the model, and every parameter is refitted from the snapshot's **88** comparable live tokens (non-product protocols with `mcap_usd > 0` and `tvl_usd > 0`). Three standard statistical tools keep the estimates honest:

- **Huber regression (outlier-resistant curve fit):** Fits the relationship between market cap and TVL like ordinary regression on log scales, except extreme outliers are automatically downweighted (Huber IRLS, $\delta = 0.8 \times \text{MAD}$, with L2 regularization) so a handful of unusually large or tiny tokens cannot pull the valuation curve off course.
- **Leave-one-out (LOO) error bands:** Hides one live token at a time, refits the entire model on the other 87, and measures the real miss on the hidden token across all 88 live comparables. The middle 50% (`0.36×` to `2.36×`) and 80% (`0.09×` to `8.68×`) of those real held-out errors form every protocol's dollar range.
- **Platt scaling (calibrated peer odds):** Smoothly converts each implied value into a 0–100% probability (via L2-regularized logistic calibration on out-of-fold scores) of clearing the `$8.87M` live-peer median market cap *if* a token trades. It is a monotonic re-expression of implied value shown only in the detail view — never a prediction of whether or when a token will launch.

## Value model (`radar-6`)

Each protocol's implied value is a single multiplicative product:

```
V = size_curve(TVL) × sector_factor × growth_tilt × age_factor × chains_factor
```

| Term | Formulation | 2026-11-14 snapshot (`n = 88`) |
| --- | --- | --- |
| **Size curve (TVL)** | Huber IRLS ($\delta = 0.8 \times \text{MAD}$, 25 iterations) with L2 penalty `[0, 0.5, 25, 25, 25]` fitted on live comparables after dividing out the growth tilt | `$15.96M × (TVL / $100M)^0.398` ($\beta_0 = 16.5857$, $\beta_1 = 0.3981$); tighter $\delta = 0.8$ clips heavy-tailed `50×–400×` outliers |
| **Sector (pooled)** | Median residual shrunk toward 0 at the 6-sector level by $n/(n+10)$ ($n \ge 3$), capped at 10× | Trading `×1.90` (`n = 15`), Networks `×1.30` (`15`), Assets `×1.05` (`12`), Vaults `×0.92` (`3`), Yield `×0.91` (`25`), Lending `×0.83` (`18`). Dropping 27 sparse category offsets (18 of 27 have $n < 3$) cuts variance across every CV metric |
| **7-day growth (stated judgement)** | $1 + 0.20 \cdot \tanh((\text{change\_7d} - \text{live median}) / 25)$, neutral (`1.00`) when unreported | Stated positive judgement (±20% cap; live median `−9.19%`). The 88-token snapshot neither supports nor contradicts a small positive tilt; rising 7d TVL strictly increases implied value |
| **Age on record (fitted)** | Fitted log-age term clamped below at the live 5th percentile (`205.7d`) plus a fitted indicator for undated (`listed_at = null`) protocols | $\beta_{\text{age}} = -0.1086$, $\beta_{\text{undated}} = -0.1674$ (live median `852d`). Longer time without a token lowers implied value |
| **Chains deployed (fitted)** | Fitted $\log_2(\max(1, \text{chains}))$ term | $\beta_{\text{chains}} = -0.1482$ (retaining chains improves CV typical miss) |

### Uncertainty ranges, refit stability & peer odds

- **Leave-one-out value ranges:** Empirical held-out LOO residual quantiles give 50% (`0.36×` to `2.36×`) and 80% (`0.09×` to `8.68×`) ranges around each row's implied value. These are empirical held-out quantiles (not a formal conformal guarantee); 5×5 CV empirical coverage is **50.2%** (50% target) and **78.4%** (80% target).
- **Rank stability (`rank_low`–`rank_high`):** 200 seeded resamples of the 88 live comparables (`seed = 20261114`) refit the Huber model and record each protocol's 10th–90th percentile rank. This measures **model refit stability only**, not full token-level uncertainty (adding per-token residual noise widens rank #1 to roughly `5–130`; use the dollar ranges for token-level uncertainty).
- **Peer odds (`peer_odds`, detail view only):** Strictly respecting bounty rules, this model **never predicts whether or when a token will issue**. Platt scaling ($b = 0.8923 > 0$ on standardized log implied value) maps implied value strictly monotonically into $P(\text{mcap} \ge \$8.87\text{M} \mid \text{token trades})$. Because any strictly increasing transform preserves pairwise order, its ROC-AUC is identical to implied value's ROC-AUC and reflects the valuation model's cross-sectional ranking ability rather than a separate classifier. This is intentional by design: keeping peer odds monotonic in implied value guarantees that probabilities and implied-value rankings never contradict each other.

## Eligibility filtering & snapshot limits

All filtering relies strictly on generic snapshot fields (`mcap_usd`, `gecko_id`, `symbol`, `category`, `chains`, and general name/ticker syntax) — **zero hardcoded protocol names**:

| Rule | Snapshot fields used | Non-watchlist effect | Watchlist effect (40/40 gate) |
| --- | --- | --- | --- |
| **Live token on record** | `mcap_usd`, `gecko_id`, or `symbol` present | Moved to *Token trades* tab (`−416`) | None (all 40 record no token) |
| **Products, wrappers & exchanges** | `category` in wrapper/bridge/staking/BTC-wrapper set (`Stablecoin Wrapper`, `Anchor BTC`, `Decentralized BTC`, etc.), version suffix (`V2`, `2.0`), `wrapped`/`staked` word, or major CEX prefix | Excluded (`−151`) | Flagged `Asset wrapper` (`Saturn`) |
| **Same-family live token** | Leading word of `name` matches a live protocol's ticker, `gecko_id`, or second word | Excluded (`−6`) | Flagged `MEZO trades` (`Mezo Earn`) |
| **Pegged-asset ticker** | General ticker pattern in `name` (`thUSD`, `USDD`, `avUSD`, `YUSD`, `avETH`, `FIUSD`, etc.) | Excluded (`−5`, incl. **Theo Network thUSD**) | Flagged `Pegged asset` (incl. **USDD**) |
| **Chain-native module / subnet** | Leading word of `name` (`≥ 3` chars) matches leading word of one of its own deployed `chains` | Excluded (`−9`, e.g. Stellar DEX, Plasma One, XION Finance) | Flagged `Chain-native` (**Bittensor dTAO**, **Plume Vaults**, **Noble**) |
| **Off-list parent protocol** | `tvl_usd ≥ $50M` floor yet absent from `watchlist` (DefiLlama records a parent protocol) | Flagged `Has a parent` (`eligible: false`, **14** rows) | None (on watchlist) |

- **Why 20 rows are flagged instead of dropped:** **6** watchlist rows stay ranked to satisfy the **40/40** watchlist coverage gate, and **14** off-list protocols above the `$50M` floor stay ranked for universe coverage even though value may accrue to their parent protocol. All **20** carry `eligible: false`, muted row styling, an amber badge on the board, and a warning banner in the detail modal, and are hidden by default via the **Clean only** switch (`#clean=1`, **151** clean rows; composable with **Watchlist only** and **Pays under cap**).
- **Snapshot-field limits:** DefiLlama's 10 snapshot fields omit `parentProtocol`, an external L1-token flag, and an explicit stablecoin flag. Protocols whose token trades off-record under an unrelated chain string (e.g. `XRPL DEX` deployed on `Ripple`) cannot be detected cleanly from snapshot fields alone and remain noted as a data limit.

## Out-of-sample checks & honest error reporting

Coefficients, medians, sector factors, LOO bands, and Platt curves are refitted inside every training fold. Because the model family, regularization penalties, and shrinkage constants were selected on the same **88** comparable tokens, fixed-setting CV slightly flatters out-of-sample error. Both fixed-setting CV and nested selection CV are reported below on the same 88 comparables:

| Model | Protocol | Typical miss | MAE (log) | RMSE (log) | OOF R² | Spearman ρ | 50% cov |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Constant median cap | LOO | 3.45× | 1.571 | 2.066 | −0.001 | n/a | — |
| Constant median cap | 5×5 CV | 3.55× | 1.585 | 2.077 | −0.011 | n/a | — |
| Flat mcap / TVL ratio | LOO | 4.90× | 1.736 | 2.226 | −0.162 | 0.344 | 48.9% |
| **`radar-6` (sector Huber δ=0.8)** | **LOO** | **2.66×** | **1.433** | **1.948** | **0.111** | **0.421** | — |
| **`radar-6` (sector Huber δ=0.8)** | **5×5 CV** | **2.76×** | **1.447** | **1.957** | **0.102** | **0.387** | **50.2%** |
| **Nested selection (`radar-6`, 15 cfg)** | **8×5-fold** | **2.85×–2.97×** | **1.467–1.491** | **1.978–1.997** | — | **0.346–0.375** | — |

**Additional CV notes:**
- **Growth tilt check:** Removing the tilt (`c = 0`) gives LOO `2.71×` (MAE `1.439`) and 5×5 `2.80×` (MAE `1.450`, AUC `0.720`), vs `2.66×` / `2.76×` (MAE `1.433` / `1.447`, AUC `0.725`) with `c = 0.20` — the stated positive judgement tilt does not worsen CV.
- **Deposit-receipt check:** Excluding the 4 tokens with $|\ln(\text{mcap}/\text{TVL})| < 0.02$ worsened LOO error on the remaining 84 tokens (`2.77×` / MAE `1.501` vs `2.71×` / MAE `1.473`), so all 88 non-product comparables are retained.
- **Platt peer odds (out-of-fold):** 5×5 CV (`audit5x5`, threshold and Platt refitted inside every fold) yields Brier **0.2180** vs **0.2502** base, ECE **0.0369**, and ROC-AUC **0.725**; LOO ROC-AUC is **0.729** (1,000-draw seeded bootstrap 90% CI **0.63–0.82**).

## Break-even pro-rata farm planner

Each protocol receives **6 or 7** concrete, costed, timed steps (109 rows with 6 steps, 62 with 7 steps) driven by its category playbook, cheapest well-served chain, TVL, age, and 7-day drawdown:

- **Scenario rate:** `rate = 0.10 × implied_value / TVL` (illustrative 10% pro-rata airdrop share).
- **Retail capital cap:** `limit = min($1,000, 0.1% of TVL)`, halved (`$500`) when listed under 180 days.
- **Real-plan sizing & break-even reporting:** Real step fees (chain gas, protocol fees, rounding, and multi-chain spread) are evaluated on `$100, $150, ...` up to `limit`.
  - When at least one size clears fees inside the retail cap (`rate × size >= fees`), capital is set to the paying step inside `limit` that maximizes net profit after real step fees (preferring smaller capital on ties). This fixes the economic inversion of smaller arbitrary targets, ensuring high-yield protocols receive full risk-capped size (`$1,000`, or `$500` when `<180d`) while avoiding fee-rounding cliffs (e.g., `R25` peaks at `$900` with `$9` fees vs `$12` at `$1,000`). By construction, **0 of 135** paying plans lose on the central 10% scenario, and **86 of 135** (**63.7%**) still clear fees even at the 50%-low valuation bound (`0.36×`).
  - Giant-TVL leaders dilute pro-rata yield per dollar, so clearing fixed fees requires more than the `$1,000` retail cap (e.g., `#5 Steakhouse Financial` needs **$5,500** to break even; `#8 Gauntlet` needs **$4,000**; `#6 OnRe` needs **$1,250**). For these **36** rows, the board states exact break-even capital directly (evaluated up to `$50,000`: **32** rows have a finite break-even from `$550` to `$20,000`; **4** rows note **Points only** where proportional fees exceed the 10% pro-rata yield) and pairs it with a `$100` starter probe displaying its honest negative net.
- **Coverage on 2026-11-14 snapshot:** **135 / 171** protocols pay inside the retail cap (**124 / 151** clean, median net `+$29.86`, 75th percentile `+$50.84`, **83 / 124** clear fees at 50%-low; **17 / 40** watchlist, **14 / 34** clean watchlist; across all 135 paying rows: median paying size `$1,000`, median net `+$26.50`, 75th percentile `+$50.02`, max `+$164.06` on `#60 Fluxion Network`, **86 / 135** clear fees even at 50%-low).
- **Honest risk disclosure:** The entire deposit is exposed to smart-contract, oracle, depeg, or exit risk; dollar profits on `$500–$1,000` positions are modest (median `+$27` for 1–2 hours of work); fee budgets are estimates, not live quotes. Not financial advice.

## Limitations

- Cross-sectional DeFi market-cap/TVL noise is large (~2.7×–3.0× typical miss on `n = 88`), and at this sample size even the improvement over a constant median cap (`3.45×–3.55×`) has a wide confidence interval.
- "No token on record" reflects DefiLlama's snapshot fields only; a token may trade elsewhere.
- `listed_at` tracks DefiLlama listing date, not contract deployment.

## Files

Dashboard source files are named so model and farm code sort first inside the 65,536-byte dossier text cap (currently **65,389 bytes** dossier text from **64,960 bytes** of source, 0 bytes cut; `dossier.json` **703,995 / 1,572,864 bytes**):

| Path | What it does |
| --- | --- |
| `main.ts` | Reads snapshot, builds board/data/dossier, hard-fails on dossier truncation or >1.5 MiB |
| `lib/model.ts` | Snapshot parser, generic eligibility rules & caveat/parent flags, 5×5 CV audit, board builder & gate validator |
| `lib/playbooks.ts` | 23 category-level farm plan templates |
| `dashboard/a-model.js` | Shared sector-pooled Huber value model (`radar-6`, δ=0.8), growth tilt, Platt odds & refit stability |
| `dashboard/b-farm.js` | Shared break-even pro-rata farm sizer & 6–7 step planner (break-even grid up to $50k) |
| `dashboard/c-app.js`, `index.html`, `style.css` | Static offline UI defaulting to **Clean only** (`#clean=1`), hero cards for `#1 clean` and `Highest net · clean`, plain-language guides, caveat/parent badges & muted flagged rows, break-even display & itemized detail view |
| `screenshots/` | Four 1440×1000 captures: default clean board + hero cards, detail (`R25`), filtered clean paying watchlist plans sorted by break-even, and live tokens tab |
| `vendor/makefun-board.ts` | Vendored make.fun dossier library, unchanged |
| `.makefun/owner.json` | Repository claim file, unchanged |

`main.ts` and the browser execute the exact same `dashboard/a-model.js` and `dashboard/b-farm.js`; on load, the page recomputes all 171 rows and verifies 171/171 exact dollar agreement with `board.json`.
