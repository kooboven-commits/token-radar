# Token Radar

[![make.fun bounty](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01)
[![make.fun rank](https://make.fun/badge/token-radar-01/kooboven-commits/token-radar/rank.svg)](https://make.fun/bounty/token-radar-01)
[![make.fun reward](https://make.fun/badge/token-radar-01/kooboven-commits/token-radar/reward.svg)](https://make.fun/bounty/token-radar-01)

**758 accounted, 198 ranked · value miss 2.76× vs 3.55× (5×5 CV) · token-on-record odds AUC 0.805, Brier 0.179 (held out, 442 peers) · 116 of 151 clean plans beat T-bills.**

A static, offline dashboard that ranks protocols with no token on record by what their token would be worth if priced like the live tokens in the same snapshot (`radar-6`). Every row carries held-out error ranges, an independent peer token-on-record odds, and a costed farm plan: tx counts, gas per tx, hands-on hours, break-even capital, and net per hour over a T-bill hurdle. An entry for make.fun's [token-radar-01 bounty](https://make.fun/bounty/token-radar-01).

### Integrity strip (2026-11-14 snapshot; every metric held out and scoped)

| Metric | Value | Scope / evaluation |
| --- | --- | --- |
| **Accounting** | **758 = 198 ranked + 416 token on record + 144 house-rule products** | Every protocol lands in exactly one bucket. `40/40` watchlist covered |
| **Coverage** | **198** ranked = **151 clean** + **47 flagged** (7 family token, 7 pegged ticker, 12 chain-native, 7 wrapper, 14 parent) | The house's own watchlist product rule applied at every TVL: 40 watchlist + 138 below the `$50M` floor + 20 above it with a parent. `$20.71B` TVL (`$13.08B` clean). Board opens on **Clean only** |
| **Valuation typical miss** | **2.76×** (5×5 CV) · **2.66×** (LOO) vs **3.55×** / **3.45×** for a constant median cap (**−22%**) | `n = 88` live comparables; flat cap/TVL ratio is **4.90×** (LOO) |
| **Out-of-fold ranking** | **73.6%** of the top quartile beat the live median vs **17.3%** of the bottom quartile | 5×5 CV; median actual cap `$21.8M` vs `$3.3M` (**6.6×** spread) |
| **Value band calibration** | **50.2%** inside the 50% band (`0.36×–2.36×`) · **78.4%** inside the 80% band (`0.09×–8.68×`) | 5×5 CV audit of leave-one-out residual quantiles |
| **Token-on-record odds** | **AUC 0.805 ± 0.009** · Brier **0.179** vs **0.247** base · ECE **0.039** · log loss **0.546** | 5×5 stratified CV on **442** house-rule peers (244 with a token, 198 without); all encoding refit inside each fold. TVL alone: AUC **0.557** |
| **Per-factor held-out test (odds)** | AUC drop when a factor is removed: age **−0.067** · category **−0.014** · chains **−0.012** · TVL **−0.010** · growth **−0.008** | Same 5×5 folds with one feature group removed and refit |
| **Farm verdicts** | **160 / 198** pay inside the retail cap (**124 / 151** clean, **0** losing) · **146 / 198** beat T-bills (**116 / 151** clean, median **$14.80/h** over T-bill) | 10% pro-rata scenario, 4%/yr T-bill hurdle on the same capital for the same hold (stated assumption) |
| **Determinism & parity** | **198 / 198** rows recomputed in the browser match `board.json`; two runs byte-identical | Node 22 stdlib only, no network, **65,525 / 65,536 B** dossier text (nothing cut) |

**Where the rules draw the line.** The bounty asks what a token would be worth if the record stayed as it is. It does not predict whether or when a token is issued. The token-on-record odds stay inside that line. They are a cross-sectional readiness index: how often protocols that look like this one (TVL, age, chains, growth, category) already record a token. They never forecast a launch. **Rank is implied value alone.** Odds × value is offered as a second sort (`odds_weighted_rank`) and never changes `rank`.

### Top 5 clean protocols by implied value

Implied value ranks what a token would be worth, not whether a retail deposit can farm it. The largest clean names hold `$199M–$2.75B` of TVL, which spreads a 10% pro-rata share thin. So 4 of these 5 break even only above the `$1,000` retail cap. The board states that exact break-even and prices a `$100` probe at its honest loss instead of inventing a profitable plan.

| Rank | Protocol | Category | TVL | Implied value (50% range) | Token odds (odds×value #) | Break-even | Plan · net (10% pro-rata) |
| ---: | --- | --- | ---: | ---: | ---: | ---: | --- |
| **#5** | **Steakhouse Financial** | Risk Curators | `$2.75B` | **`$36.4M`** (`$13.1M–$85.9M`) | 15% (#50) | `$5,500` | `$100` probe · `−$4.87` (13 tx, 45d) |
| **#6** | **OnRe** | RWA | `$308.9M` | **`$29.9M`** (`$10.8M–$70.7M`) | 48% (#6) | `$1,250` | `$100` probe · `−$4.03` (13 tx, 45d) |
| **#8** | **Gauntlet** | Risk Curators | `$1.58B` | **`$29.1M`** (`$10.5M–$68.6M`) | 34% (#23) | `$4,000` | `$100` probe · `−$4.82` (13 tx, 45d) |
| **#10** | **Nonce Capital** | Risk Curators | `$513.8M` | **`$28.2M`** (`$10.1M–$66.5M`) | 47% (#9) | `$1,300` | `$100` probe · `−$6.45` (33 tx, 90d) |
| **#11** | **Hive Protocol** | Chain | `$198.8M` | **`$26.7M`** (`$9.6M–$63.1M`) | 57% (#4) | **`$1,000`** | `$1,000` plan · **`+$0.44`**, under T-bill (13 tx, 45d) |

Ranks `#1–#4`, `#7` and `#9` are flagged rows, hidden by default under **Clean only**:
- `#1 Bittensor dTAO` (chain-native) and `#9 USDD` (pegged) are watchlist caveats.
- `#2–#4` and `#7` are above-floor protocols with a parent.

### Top 5 clean farm plans (pay even at the 50%-low value)

These are the highest-value clean protocols whose plan still clears fees at the pessimistic 50%-low valuation (`0.36×`); **83 / 124** clean paying plans pass this test.

| Rank | Protocol | Category · chain | Implied value | Plan · fees · tx | Net (central / 50%-low) | Net/h over T-bill |
| ---: | --- | --- | ---: | --- | ---: | ---: |
| **#17** | **Decibel** | Derivatives · Aptos | **`$22.7M`** | `$1,000` · `$9` · 15 tx, 60d | **`+$68.65`** / `+$18.96` | `$28.65/h` |
| **#18** | **Project X** | Dexs · HyperEVM | **`$22.2M`** | `$1,000` · `$14` · 13 tx, 45d | **`+$50.71`** / `+$9.30` | `$27.47/h` |
| **#24** | **Phoenix Perp** | Derivatives · Solana | **`$20.3M`** | `$1,000` · `$9` · 15 tx, 60d | **`+$81.34`** / `+$23.52` | `$34.50/h` |
| **#25** | **RISEx** | Derivatives · RISE | **`$20.3M`** | `$1,000` · `$9` · 15 tx, 60d | **`+$85.01`** / `+$24.84` | `$36.20/h` |
| **#26** | **BisonFi** | Dexs · Solana | **`$19.6M`** | `$500` (<180d) · `$10` · 33 tx, 90d | **`+$38.96`** / `+$7.63` | `$10.21/h` |

Two more leaders among clean plans:
- **Highest net** (the board's second hero card): **#71 Fluxion Network** (`$1,000` on Mantle, **`+$164.06`** over 60d, `$62.99/h` over T-bill).
- **Highest net per hour:** **#58 Manifest Trade** (`$63.76/h`).

Every figure is a 10% pro-rata scenario, not a forecast. The full deposit carries smart-contract and exit risk.

## Run it

Node 22 or later, standard library only, no install, no network.

```sh
mkdir -p /tmp/radar-out
MAKEFUN_OUTPUT_DIR=/tmp/radar-out node main.ts --input path/to/snapshot.json
```

Then open `/tmp/radar-out/dashboard/index.html`. With no arguments it reads `/input/snapshot.json` and writes to `/output`. Every run is deterministic and byte-identical. `main.ts` fails hard if the dossier text would be truncated or if `dossier.json` exceeds the 1.5 MiB gate limit.

The board opens on clean protocols (`#clean=1`, 151 rows). Any view can be linked by hash:
- `#p=steakhouse-financial` opens a detail view.
- `#sort=odds` sorts by token odds.
- `#watch=1&pays=1&clean=1&sort=be&dir=asc` lists clean paying watchlist plans by break-even.
- `#tab=live` lists the 416 protocols with a token on record.
- `#tab=method` opens the full audit.

## Coverage: the house rule at every TVL

The snapshot's watchlist comes from a stated rule: no token recorded, TVL at or above `$50M`, and not a product. The product test excludes these:
- categories Bridge, Canonical Bridge, Liquid Staking, Liquid Restaking, Restaked BTC and CEX
- a version marker (` V2`, ` 2.0`)
- the words wrapped, staked or staking
- an exchange-name prefix

Token Radar applies **exactly that product rule at every TVL**. The result is **198** ranked protocols: the 40 watchlist protocols, 138 below the floor, and 20 above the floor that DefiLlama leaves off the list because they record a parent. The other 144 pre-token protocols are house-rule products, shown in the accounting but not ranked.

Stricter generic screens then **flag** rows rather than drop them. Each flag is a badge, a muted row and a warning in the detail view, and flagged rows are hidden under **Clean only**:

| Flag | Generic snapshot test | Rows |
| --- | --- | ---: |
| **Family token** (`GMX trades`, …) | Leading name word matches a live protocol's ticker, `gecko_id` or second word | 7 |
| **Pegged asset** | General pegged-ticker pattern in `name` (`thUSD`, `USDD`, `avUSD`, `YUSD`, …) | 7 |
| **Chain-native** | Leading name word (≥ 3 chars) matches one of its own deployed `chains` | 12 |
| **Asset wrapper** | Category Cross Chain Bridge, Stablecoin Wrapper, Anchor BTC or Decentralized BTC, or named restaked/restaking | 7 |
| **Has a parent** | TVL ≥ floor yet absent from the watchlist | 14 |

There are no hardcoded protocol names anywhere in the model or the rules. Snapshot limits remain: the 10 fields omit `parentProtocol`, and a token trading off-record under an unrelated chain string cannot be detected.

## Value model (`radar-6`, unchanged from Round 8)

```
V = size_curve(TVL) × sector_factor × growth_tilt × age_factor × chains_factor
```

| Term | Formulation | 2026-11-14 snapshot (`n = 88`) |
| --- | --- | --- |
| **Size curve (TVL)** | Huber IRLS (δ = 0.8 × MAD, 25 iterations, L2 penalty `[0, 0.5, 25, 25, 25]`) on live comparables after dividing out the growth tilt | `$15.96M × (TVL / $100M)^0.398` |
| **Sector (pooled)** | Median residual shrunk toward 0 at 6 sectors by n/(n+10) (n ≥ 3), capped at 10× | Trading `×1.90` (15), Networks `×1.30` (15), Assets `×1.05` (12), Vaults `×0.92` (3), Yield `×0.91` (25), Lending `×0.83` (18) |
| **7-day growth (stated judgement)** | 1 + 0.20 · tanh((change_7d − live median) / 25); neutral when unreported | Live median `−9.19%`; ±20% cap |
| **Age on record (fitted)** | Log age clamped at the live 5th percentile (`205.7d`), plus an undated flag | β_age = `−0.1086`, β_undated = `−0.1674` (live median `852d`) |
| **Chains (fitted)** | log₂(max(1, chains)) | β_chains = `−0.1482` |

The comparables are the 88 protocols with `mcap_usd > 0`, `tvl_usd > 0`, and not a product under the stricter screen.

| Model | Protocol | Typical miss | MAE (log) | RMSE (log) | OOF R² | Spearman ρ |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Constant median cap | LOO | 3.45× | 1.571 | 2.066 | −0.001 | n/a |
| Constant median cap | 5×5 CV | 3.55× | 1.585 | 2.077 | −0.011 | n/a |
| Flat mcap / TVL ratio | LOO | 4.90× | 1.736 | 2.226 | −0.162 | 0.344 |
| **`radar-6`** | **LOO** | **2.66×** | **1.433** | **1.948** | **0.111** | **0.421** |
| **`radar-6`** | **5×5 CV** | **2.76×** | **1.447** | **1.957** | **0.102** | **0.387** |

Coefficients, sector factors and leave-one-out bands are refit inside every training fold. The model family and penalties were chosen on these same 88 tokens (Round 8 nested 8×5-fold selection gave `2.85×–2.97×`), so the fixed-setting CV above is slightly optimistic.

**Bootstrap rank ranges (`rank_low`–`rank_high`).** 200 seeded resamples of the comparables refit the value model and record each row's 10th–90th percentile rank. This measures model-refit stability only; for token-level uncertainty, use the dollar ranges.

## Token-on-record odds (Round 9, refit in Round 10)

**Peers.** Every protocol the house product rule keeps, token or not: **442** peers. The **244** with a token on record (`mcap_usd`, `gecko_id` or `symbol`) are positives. The **198** without are the board itself. The features never include `mcap_usd`, `gecko_id` or `symbol`.

**Model.** `fitOdds` in `dashboard/a-model.js` is an L2 logistic regression (penalised IRLS, λ = 10). Its inputs:
- log₁₀ TVL
- age in years, plus an undated flag and hinges at the peers' age quartiles
- log chains, plus **chain reach**: the min and mean log peer count of the protocol's chains (low for protocols that sit on chains few peers use)
- signed log of the 7-day growth, plus the growth clipped to the peers' 5–95% range and an unreported flag
- category log-odds, shrunk with k = 5 and computed leave-one-out on training rows so a row's own label never enters its own category term
- one flag per chain with ≥ 20 peers

**Validation.** `oddsAudit` in `lib/model.ts` runs 5 repeats × 5 stratified folds. Category encoding, chain counts and flags, age quartiles, growth clip, standardisation and the logistic fit are all refit on each training fold.

| Held-out metric | Value |
| --- | --- |
| AUC (mean ± sd over repeats) | **0.805 ± 0.009** (Round 9: 0.787) |
| Brier · base rate | **0.179** vs **0.247** (Round 9: 0.187) |
| ECE (10 bins) · log loss | **0.039** · **0.546** (Round 9: 0.031 · 0.564) |
| TVL-only AUC | 0.557 |
| AUC drop per factor removed | age 0.067 · category 0.014 · chains 0.012 · TVL 0.010 · growth 0.008 |
| Spearman of odds vs implied value (board rows) | 0.114, so the odds are close to independent of value |

The odds shown on the board come from the model fit on all 442 peers, so the board rows are among its training negatives. The held-out numbers above come only from the CV.

### Round 9 experiments (scratch CV, not shipped)

All rows use repeated stratified 5-fold CV, and every encoder is fit inside the fold. Seeds differ from the shipped audit, which is why the Round 9 model showed 0.787 there rather than 0.795.

| Model | Peer set | n (with token) | AUC | Brier (base) |
| --- | --- | --- | ---: | ---: |
| Logistic, no category | all 758 | 758 (416) | 0.716 | 0.212 (0.248) |
| Logistic + category log-odds + chain log-odds | all 758 | 758 (416) | 0.776 | 0.192 (0.248) |
| Logistic + category + chain flags | stricter non-product | 425 (235) | 0.797 | 0.182 (0.247) |
| **Logistic + category + chain flags (Round 9 shipped config)** | **house rule** | **442 (244)** | **0.795** | **0.184 (0.247)** |
| Same + TVL², age bins, name flags | house rule | 442 (244) | 0.796–0.797 | 0.182 |
| 27-setting sweep (k, λ, chain minimum) | house rule | 442 (244) | 0.788–0.800 | 0.181–0.187 |
| Logistic + version-marker / name-shape flags | category-only peers | 509 (302) | 0.810–0.813 | 0.171–0.173 |
| Gradient-boosted trees, depth 2 | house-like sets | 391–509 | 0.737–0.747 | 0.205–0.212 |
| Gradient-boosted trees, depth 3 | house-like sets | 391–509 | 0.711–0.728 | 0.221–0.233 |

**Why Round 9 stopped at 0.79.** The settings sweep was flat (0.788–0.800), so picking its best value would have been selection on the test folds. Boosted trees overfit 400–500 rows. The 0.81 configuration needed name-marker flags (a `V2`/`V3` name records a token 63 times in 74). That signal says "child listing of a family", not "readiness", and it only works on a peer set that keeps versioned products the board never ranks. Neither was shipped.

### Round 10 experiments (every candidate tried)

Protocol: the same 442 peers, folds and metric code as `oddsAudit`; every encoder, quantile, blend weight and λ choice is fit inside the training fold. ΔAUC and ΔBrier are paired against the Round 9 config on identical folds. **A** = the shipped audit seeds (5×5); **B** = 10 other repeats (10×5). Bar to ship: ΔAUC ≥ +0.010 on both, Brier not worse.

| Candidate | ΔAUC A / B | ΔBrier A / B |
| --- | ---: | ---: |
| Train on house fold + all 316 non-house rows (weight 0.25 / 0.5 / 1), test on house only | −0.000 / −0.006 · −0.003 / −0.008 · −0.011 / −0.017 | worse |
| log age · age × category · age vs category median · TVL × age · TVL × category | −0.001 to +0.000 | ±0.001 |
| Age quartile hinges | +0.002 / +0.001 | −0.001 |
| TVL rank inside category · category size · both | −0.002 to +0.000 | +0.000 to +0.001 |
| Shrunk chain log-odds (max, mean, first) with / without chain flags | −0.003 / −0.006 · +0.004 / −0.002 | mixed |
| \|growth\| · growth missing × age | −0.001 · 0.000 | 0.000 |
| Growth clipped 5–95% | +0.002 / +0.002 | −0.001 |
| **Chain reach** (min/mean log count of a protocol's chains) | **+0.008 / +0.008** (5/5, 10/10 repeats) | −0.004 |
| λ 10 / λ 20 alone | +0.001 / +0.001 · +0.002 / +0.001 | −0.001 |
| All interactions above, λ 10 | +0.002 / +0.001 | −0.001 |
| kNN (k = 25) · boosted trees depth 2 (± reach) | −0.008 / −0.016 · −0.044 to −0.058 | worse |
| Inner-CV blend: logistic + kNN · logistic + trees | +0.006 / +0.002 · +0.001 / −0.001 | −0.003 / −0.001 |
| Reach, λ 10 | +0.012 / +0.010 | −0.005 |
| Reach + clipped growth + age hinges, λ 3 / 10 / 20 | +0.012 / +0.010 · +0.016 / +0.013 · +0.018 / +0.014 | −0.005 to −0.008 |
| Same, λ 10, chain-flag minimum 30 · blended with trees | +0.018 / +0.012 · +0.011 / +0.009 | −0.009 · −0.005 |
| **Shipped: reach (training-fold chain counts) + clipped growth + age hinges, λ 10** | **+0.018 / +0.016** (0.805 / 0.813) | **−0.008 / −0.008** |
| Name-stem log-odds of siblings (leak check) · name-stem family size | +0.037 / +0.037 (0.824 / 0.834) · +0.013 / +0.012 | −0.017 · −0.005 |

**Selection disclosure.** The winner was picked after looking at A and B, so it was confirmed on a third set, **C** (20×5 repeats, untouched until then): reach λ 10 **+0.011**, the pre-declared three-feature λ 10 config **+0.014**, the same with λ chosen by inner CV **+0.014**, and the shipped training-fold-count variant **+0.017** (0.797 → 0.814). Each won 20 of 20 repeats with lower Brier. ECE moved from 0.031 to 0.039 in the shipped audit; log loss fell from 0.564 to 0.546.

**Leakage checks.** Chain reach reads only `chains` (no label), and the shipped version counts chains on the training fold only. It is not a family effect: on the 313 peers whose first name word is unique in the snapshot, AUC also rises (0.801 → 0.818 on A, 0.810 → 0.827 on B). Both reach weights are positive. At a given chain count, protocols that sit only on chains few peers use (for example Qubic, Reya Network, Strato, Canton, XION) record a token less often than those on well-used chains. That describes a deployment footprint, not a copied label.

**Why 0.83 is not reached honestly.** The only features that reach 0.83 are name-stem features, and those copy a sibling's label: in the 129 peer rows that share a first name word with another listing, 83 carry the exact symbol of a sibling (for example `Jupiter Lend` / `Jupiter Perpetual Exchange` → `JUP`). That is the Round 9 version-marker artefact in another form, and the board already flags family tokens, so neither name feature was shipped. Without them the curve is flat. On set C, training on 50 / 70 / 85 / 100% of each training fold gives 0.794 / 0.804 / 0.810 / 0.811, so the last 15% of data adds 0.001. Flexible models (kNN, trees) do worse than the logistic, and blends add nothing over it. The honest ceiling on these snapshot fields is about **0.81**.

## Farm planner

Each row gets **6 or 7** concrete steps (129 rows with 6, 69 with 7) from its category playbook, its cheapest well-served chain, TVL, age and 7-day drawdown. Every step carries its fee, its **tx count** (9–33 per plan, median 15) and its minutes.

- **Scenario:** `rate = 0.10 × implied_value / TVL`, an illustrative 10% pro-rata drop share.
- **Retail cap:** `min($1,000, 0.1% of TVL)`, halved under 180 days.
- **Sizing:** sizes from `$100` to the cap, in `$50` steps, are priced with real step fees. The plan takes the size with the highest net inside the cap. When no size pays, the plan states the exact break-even (up to `$50,000`) and a `$100` probe at its honest loss.
- **Hurdle:** the same capital in T-bills at **4%/yr** for the plan's hold. This rate is a stated assumption; the snapshot carries no rates. A plan's net minus that hurdle, divided by its hands-on hours, is its **net per hour over T-bill**.

**Results:**
- **160 / 198** rows pay inside the cap (**124 / 151** clean; **17 / 40** watchlist; **0** losing). Median net is `+$26.21` (`+$29.86` clean), and **100 / 160** still clear fees at the 50%-low value.
- **146 / 198** beat the T-bill hurdle (**116 / 151** clean). Median is **`$14.80/h`** over T-bill for clean rows (`$14.02/h` for all rows), up to `$63.76/h`. **14** rows pay but fall short of T-bills.
- **38** rows don't pay inside the cap. **34** of them have a finite break-even (`$550–$20,000`), and **4** are points-only.

## Files

The dashboard source files are named so the model and farm code sort first inside the 65,536-byte dossier text cap. The dossier text is currently **65,525 bytes**, from **65,096 bytes** of source, with nothing cut; `dossier.json` is **672,875 / 1,572,864 bytes**.

| Path | What it does |
| --- | --- |
| `main.ts` | Reads the snapshot; writes board, data and dossier; prints the accounting and odds CV; hard-fails on truncation |
| `lib/model.ts` | Snapshot parser, house rule at every TVL, flags, value 5×5 audit, odds 5×5 audit with ablation (`oddsAudit`), board builder, gate validator |
| `lib/playbooks.ts` | 23 category-level farm templates |
| `dashboard/a-model.js` | Shared Huber value model (`radar-6`), token-on-record odds (`fitOdds`, `oddsOf`), bootstrap rank ranges |
| `dashboard/b-farm.js` | Shared farm planner: tx counts, break-even, T-bill hurdle, net per hour |
| `dashboard/c-app.js`, `index.html`, `style.css` | Static offline UI: integrity strip, hero cards, odds column, itemised detail view, method and accuracy audit |
| `screenshots/` | Four 1440×1000 captures: default clean board, detail (`Steakhouse Financial`), watchlist RWA filter, token-trades tab |
| `vendor/makefun-board.ts` | Vendored make.fun dossier library, unchanged |

`main.ts` and the browser run the exact same `dashboard/a-model.js` and `dashboard/b-farm.js`. On load, the page recomputes all 198 rows and checks 198/198 exact dollar agreement with `board.json`.

## Limitations

- Cross-sectional DeFi market-cap/TVL noise is large: about 2.7×–3.0× typical miss on `n = 88`.
- Token odds describe peers in one snapshot. Age carries most of their signal, and they are not a launch forecast.
- "No token on record" reflects DefiLlama's snapshot fields only; a token may trade elsewhere. `listed_at` is the DefiLlama listing date, not the deployment date.
- The 4% T-bill rate and the 10% drop share are stated assumptions, and fee budgets are estimates, not live quotes. Not financial advice.
