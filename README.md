# Token Radar

[![make.fun bounty](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01)
[![make.fun rank](https://make.fun/badge/token-radar-01/kooboven-commits/token-radar/rank.svg)](https://make.fun/bounty/token-radar-01)
[![make.fun reward](https://make.fun/badge/token-radar-01/kooboven-commits/token-radar/reward.svg)](https://make.fun/bounty/token-radar-01)

A static, offline dashboard that ranks protocols with no token on record by a Huber implied-valuation model (`radar-5`), with leave-one-out uncertainty ranges, Platt-calibrated peer odds, seeded refit-stability rank ranges, and break-even pro-rata farm plans. An entry for make.fun's [token-radar-01 bounty](https://make.fun/bounty/token-radar-01).

On the 14 November 2026 snapshot (758 protocols ≥ $5M TVL), it ranks **189 protocols**: all **40/40** on the watchlist, **132** early protocols below the $50M floor, and **17** above the floor that DefiLlama leaves off the watchlist because they record a parent protocol. The **416** protocols that already record a token are kept off the ranking and shown in the *Token trades* tab.

## Run it

Node 22 or later, standard library only, no install, no network.

```sh
mkdir -p /tmp/radar-out
MAKEFUN_OUTPUT_DIR=/tmp/radar-out node main.ts --input path/to/snapshot.json
```

Then open `/tmp/radar-out/dashboard/index.html`. With no arguments it reads `/input/snapshot.json` and writes to `/output`. Every run is deterministic and byte-identical. `main.ts` fails hard if dossier text would truncate or if `dossier.json` exceeds the 1.5 MiB gate limit.

Any view can be linked by hash: `#p=r25` opens a protocol detail modal, `#watch=1&pays=1&sort=be&dir=asc` filters to paying watchlist plans sorted by break-even, `#tab=live` shows live tokens, and `#tab=method` opens the full methodology and CV audit.

## Value model (`radar-5`)

Only snapshot fields enter the model. No protocol name or slug appears in the model, and every regression parameter, category/sector factor, leave-one-out range, and Platt calibration curve is refitted from the snapshot's **88** comparable live tokens (non-product protocols with `mcap_usd > 0` and `tvl_usd > 0`).

Each protocol's implied value is a single multiplicative product:

```
V = size_curve(TVL) × category_factor × growth_tilt × age_factor × chains_factor
```

| Term | Formulation | 2026-11-14 snapshot (`n = 88`) |
| --- | --- | --- |
| **Size curve (TVL)** | Huber IRLS ($\delta = 1.345 \times \text{MAD}$, 25 iterations) with L2 penalty `[0, 0.5, 25, 25, 25]` fitted on live comparables after dividing out the growth tilt | `$16.02M × (TVL / $100M)^0.419` ($\beta_0 = 16.5894$, $\beta_1 = 0.4189$) |
| **Category (shrunk to sector)** | Median residual shrunk toward 0 at the sector level by $n/(n+14)$ ($n \ge 3$), then category residual shrunk toward its sector by $n/(n+18)$ ($n \ge 3$), capped at 10× | 98/189 ranked rows sit in sparse categories ($n < 3$ live) and inherit their sector factor directly (e.g. Derivatives and Prediction Market inherit Trading `×1.80`, above Dexs `×1.55`) |
| **7-day growth (stated judgement)** | $1 + 0.20 \cdot \tanh((\text{change\_7d} - \text{live median}) / 25)$, neutral (`1.00`) when unreported | Stated positive judgement (±20% cap; live median `−9.19%`). The 88-token snapshot neither supports nor contradicts a small positive tilt; rising 7d TVL strictly increases implied value |
| **Age on record (fitted)** | Fitted log-age term clamped below at the live 5th percentile (`205.7d`) plus a fitted indicator for undated (`listed_at = null`) protocols | $\beta_{\text{age}} = -0.1613$, $\beta_{\text{undated}} = -0.2009$ (live median `852d`). Longer time without a token lowers implied value |
| **Chains deployed (fitted)** | Fitted $\log_2(\max(1, \text{chains}))$ term | $\beta_{\text{chains}} = -0.1278$ (retaining chains improves CV typical miss) |

### Uncertainty ranges, refit stability & peer odds

- **Leave-one-out value ranges:** Out-of-fold LOO residual quantiles give empirical 50% (`0.37×` to `2.66×`) and 80% (`0.08×` to `11.06×`) ranges around each row's implied value. These are empirical leave-one-out quantiles (not a formal conformal guarantee); 5×5 CV empirical coverage is **49.5%** (50% target) and **77.5%** (80% target).
- **Rank if model is refitted (`rank_low`–`rank_high`):** 200 seeded resamples of the 88 live comparables (`seed = 20261114`) refit the Huber model and record each protocol's 10th–90th percentile rank. This measures **model refit stability only**, not full token-level uncertainty (adding per-token residual noise widens rank #1 from `1–5` to roughly `5–130`; use the dollar ranges for token-level uncertainty).
- **Peer odds (`peer_odds`, detail view only):** Strictly respecting bounty rules, this model **never predicts whether or when a token will issue**. L2-regularized **Platt scaling** maps implied value monotonically into $P(\text{mcap} \ge \$8.87\text{M} \mid \text{token trades})$, the conditional probability of clearing the live-peer median market cap. Because it is a monotonic re-expression of implied value, it is shown only in the detail view and not as a redundant board column.

## Cross-validation & honest error reporting

Coefficients, medians, category/sector factors, leave-one-out ranges, and Platt parameters are refitted inside every training fold. However, the model family, regularization penalties, and shrinkage constants were selected on the same **88** comparable tokens, so fixed-setting CV slightly flatters out-of-sample error. Both fixed-setting CV and properly nested selection CV are reported below on the same 88 comparables:

| Model | Protocol | Typical miss | MAE (log) | RMSE (log) | OOF R² | Spearman ρ | 50% cov |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Constant median cap | LOO | 3.45× | 1.571 | 2.066 | −0.001 | n/a | — |
| Constant median cap | 5×5 CV | 3.55× | 1.585 | 2.077 | −0.011 | n/a | — |
| Flat mcap / TVL ratio | LOO | 4.90× | 1.736 | 2.226 | −0.162 | 0.344 | 48.9% |
| Old `radar-3` (full formula) | LOO | 3.33× | 1.528 | 2.029 | 0.035 | 0.304 | 47.7% |
| Old `radar-3` (full formula) | 5×5 CV | 3.36× | 1.558 | 2.053 | 0.012 | 0.239 | 43.6% |
| Round 1 `radar-4` (3-model ensemble) | LOO | 2.90× | 1.469 | 1.964 | 0.095 | 0.379 | 48.9% |
| Round 1 `radar-4` (3-model ensemble) | 5×5 CV | 3.02× | 1.480 | 1.975 | 0.086 | 0.350 | 49.5% |
| **Round 2 `radar-5` (Huber + 20% tilt)** | **LOO** | **2.71×** | **1.457** | **1.967** | **0.094** | **0.384** | — |
| **Round 2 `radar-5` (Huber + 20% tilt)** | **5×5 CV** | **2.83×** | **1.473** | **1.979** | **0.082** | **0.354** | **49.5%** |
| Nested selection (`radar-5` Huber, 15 settings) | 8×5-fold | **2.97×–3.06×** | 1.505–1.527 | 2.013–2.036 | — | — | — |
| Nested selection (`radar-4` ensemble, 105 settings) | 8×5-fold | **3.07×–3.13×** | 1.515–1.525 | 2.007–2.029 | — | — | — |

**Additional CV notes:**
- **Growth tilt check:** Removing the tilt (`c = 0`) gives LOO `2.83×` (MAE `1.460`) and 5×5 `2.94×` (MAE `1.475`), vs `2.71×` / `2.83×` with `c = 0.20` — the positive judgement tilt does not worsen CV.
- **Deposit-receipt check:** Excluding the 4 tokens with $|\ln(\text{mcap}/\text{TVL})| < 0.02$ (Looped Hype, Mansory, sDAI, XSY) worsened LOO error on the remaining 84 tokens (`2.83×` / MAE `1.507` vs `2.73×` / MAE `1.497` when trained on all 88), so all 88 non-product comparables are retained.
- **Platt peer odds (5×5 CV):** Brier **0.2230** vs base **0.2502**, ECE **0.0449**, ROC-AUC **0.707** (LOO 90% CI **0.61–0.80**).

## Break-even pro-rata farm planner

Each protocol receives **6 or 7** concrete, costed, timed steps (122 rows with 6 steps, 67 with 7 steps) driven by its category playbook, cheapest well-served chain, TVL, age, and 7-day drawdown:

- **Scenario rate:** `rate = 0.10 × implied_value / TVL` (illustrative 10% pro-rata airdrop share).
- **Capital limit:** `limit = min($1,000, 0.1% of TVL)`, halved (`$500`) when listed under 180 days.
- **Real-plan sizing:** Real step fees (including chain gas, protocol fees, rounding, and multi-chain spread when applicable) are evaluated on `$100, $150, ...` up to `limit`.
  - When at least one size clears fees (`rate × size >= fees`), capital is set to the first paying step at least `2×` break-even (or the largest paying step under `limit`). By construction, **0 of 157** paying plans lose on the central 10% scenario.
  - Otherwise, the protocol is labelled **"Does not pay at this size"**, displays its real break-even (up to `$20,000`, or `None`), and emits a `$100` trial plan.
- **Coverage on 2026-11-14 snapshot:** **157 / 189** protocols pay at sized capital (**20 / 40** watchlist; median paying size `$400`, median net `+$8.02`), up from 96/189 (3/40 watchlist) in round 1 and 6/189 (0/40 watchlist) in the original submission.
- **Honest risk disclosure:** The entire deposit is exposed to smart-contract, oracle, depeg, or exit risk; dollar profits on `$200–$1,000` positions are modest (often a few dollars for 1–2 hours of work); fee budgets are estimates, not live quotes. Not financial advice.

## Limitations

- Cross-sectional DeFi market-cap/TVL noise is large (~2.8×–3.1× typical miss on `n = 88`), and at this sample size even the improvement over a constant median cap (`3.45×–3.55×`) has a wide confidence interval.
- "No token on record" reflects DefiLlama's snapshot fields only; a token may trade elsewhere.
- `listed_at` tracks DefiLlama listing date, not contract deployment.

## Files

Dashboard source files are named so model and farm code sort first inside the 65,536-byte dossier text cap (currently **61,953 bytes**, 0 bytes cut):

| Path | What it does |
| --- | --- |
| `main.ts` | Reads snapshot, builds board/data/dossier, hard-fails on dossier truncation or >1.5 MiB |
| `lib/model.ts` | Snapshot parser, eligibility rules, 5×5 CV audit, board builder & gate validator |
| `lib/playbooks.ts` | 23 category-level farm plan templates |
| `dashboard/a-model.js` | Shared Huber value model (`radar-5`), growth tilt, sector→category shrinkage, Platt odds & refit stability |
| `dashboard/b-farm.js` | Shared break-even pro-rata farm sizer & 6–7 step planner |
| `dashboard/c-app.js`, `index.html`, `style.css` | Static offline UI with itemized detail breakdown, sortable break-even column & "Pays at this size" filter |
| `screenshots/` | Four 1440×1000 captures: board, detail (`R25`), filtered watchlist paying plans sorted by break-even, and live tokens tab |
| `vendor/makefun-board.ts` | Vendored make.fun dossier library, unchanged |
| `.makefun/owner.json` | Repository claim file, unchanged |

`main.ts` and the browser execute the exact same `dashboard/a-model.js` and `dashboard/b-farm.js`; on load, the page recomputes all 189 rows and verifies 189/189 exact dollar agreement with `board.json`.
