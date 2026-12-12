# SolGuard v2.0 — Plain-English Solana Pre-Swap Safety Companion, Weekly Wallet PnL Digest & Rent Inspector

**Live App:** [https://alimozafari.github.io/solguard/](https://alimozafari.github.io/solguard/)  
**Repository:** [https://github.com/alimozafari/solguard](https://github.com/alimozafari/solguard)  
*Price and market data provided by [CoinGecko API](https://www.coingecko.com/en/api).*

---

## Why SolGuard?
Newcomers and everyday Solana users face two painful traps:
1. **Blind Swapping on Long-Tail Tokens:** Market charts alone cannot reveal an on-chain `Token-2022 permanentDelegate` (allowing an issuer to move or burn tokens from any holder's wallet) or active `freezeAuthority`, while on-chain mint bytes alone cannot warn buyers about a 90% FDV unlock overhang, wide bid-ask spread, or severe AMM exit slippage.
2. **Wallet Clutter & Blind-Signing Fear:** Active Solana wallets silently lock `~0.00204 SOL` per empty Associated Token Account (ATA), yet users rightly fear connecting their wallet to closed-source "rent cleaner" websites.

**SolGuard v2.0** solves both in one simple, **zero-wallet-connect** web companion: paste any **Solana token mint** or **wallet address** and get an immediate **plain-English answer** combining live **CoinGecko market intelligence** with **on-chain Solana bytecode inspection**.

---

## Screenshots

### 1. Weekly Wallet PnL Digest, Allocation Breakdown & Reclaimable SOL Rent
![Weekly Wallet Digest & Rent Recovery](docs/screenshots/01_wallet_weekly_digest.png)

### 2. Plain-English Pre-Swap Token Check, 7D CoinGecko OHLC Candlesticks & Slippage Simulator
![Pre-Swap Check, 7D OHLC & Slippage Simulator](docs/screenshots/02_preswap_coingecko_ohlc_slippage.png)

### 3. Live Solana Long-Tail Token Radar (1-Click Discovery -> Pre-Swap Audit)
![Long-Tail Solana Token Radar](docs/screenshots/03_longtail_solana_radar.png)

---

## What Was Built from December 1 Onwards (Long Tail Hackathon Build)

The entire `SolGuard` project—and specifically the **v2.0 CoinGecko Consumer Intelligence Suite** (`src/services/coingeckoService.ts`, `src/components/MarketChart.tsx`, and the v2.0 Consumer Dashboard in `src/App.tsx`)—was built in December 2026:

1. **CoinGecko Market & Risk Engine (`src/services/coingeckoService.ts`):**
   - Multi-tier `memory + sessionStorage` TTL cache for fast, rate-limit-safe client-side queries, with optional runtime Demo (`x-cg-demo-api-key`) or Analyst/Pro (`x-cg-pro-api-key`) header support (zero keys committed).
   - **Pre-Swap Slippage & Venue Trust Simulator:** Combines CoinGecko verified venue `bid_ask_spread_percentage` and `trust_score` metrics with Solana DEX pool reserve depth (`$100` to `$25,000` trade simulation).
   - **Unlock Dilution Overhang & Official Notice Detector:** Flags tokens with low `Market Cap / FDV` circulating ratios (`<35%`) or active CoinGecko `public_notice` contract warnings.
2. **Interactive 7-Day CoinGecko OHLC Candlestick & Volatility Chart (`src/components/MarketChart.tsx`):**
   - Custom zero-dependency SVG chart toggling between **4-Hour OHLC Candlesticks** and **7-Day Hourly Price Curves** with hover inspection and realized 7-day volatility computation.
3. **Plain-English Weekly Wallet PnL Digest:**
   - Enriches discovered SPL & Token-2022 wallet holdings with CoinGecko 24h & 7d percentage changes to summarize weekly portfolio dollar PnL, top movers, and `SOL / Stablecoin / Ecosystem` allocation.
4. **Live Long-Tail Solana Ecosystem Radar:**
   - Pulls live Solana ecosystem tokens (`<$350M` market cap gems & 24h movers) with inline 7D SVG sparklines and on-demand Solana mint contract resolution for 1-click Pre-Swap Safety Checks.

---

## How CoinGecko API Is Used

SolGuard integrates CoinGecko REST API v3 directly as the market intelligence engine driving its risk scores and plain-English verdicts:
- **`GET /api/v3/coins/solana/contract/{mint}` & `GET /api/v3/coins/{id}?tickers=true&sparkline=true`:** Fetches live USD price, Market Cap, FDV (`market_cap_fdv_ratio` for unlock dilution warnings), 24h/7d/30d price changes, ATH drawdown, official `public_notice` alerts, 7-day hourly sparklines, and verified exchange/DEX `tickers` (`trust_score`, `bid_ask_spread_percentage`, `is_anomaly`).
- **`GET /api/v3/coins/{id}/ohlc?vs_currency=usd&days=7`:** Powers the interactive 4-hour OHLC candlestick chart and 7-day range analysis.
- **`GET /api/v3/coins/markets?vs_currency=usd&category=solana-ecosystem&sparkline=true&price_change_percentage=24h,7d`:** Powers both the **Long-Tail Solana Token Radar** and batch **Weekly Wallet PnL Digest** enrichment.
- **`GET /api/v3/simple/price`:** Fallback multi-asset USD valuation and 24h change lookup.

All views displaying CoinGecko data render visible hyperlinked attribution (`Data provided by CoinGecko`) in accordance with the CoinGecko Attribution Guide.

---

## How Solana Is Used

- **On-Chain SPL & Token-2022 Bytecode Audit (`@solana/web3.js`):** Queries `getAccountInfo` (`jsonParsed`) on Solana Mainnet-Beta and Devnet to verify `mintAuthority`, `freezeAuthority`, supply decimals, and all active **Token-2022 extensions** (`permanentDelegate`, `transferHook`, `transferFeeConfig`, `confidentialTransferMint`, etc.).
- **Keyless Hybrid ATA PDA Wallet Scanner:** Public Solana Mainnet RPC nodes block secondary-index `getTokenAccountsByOwner` calls (`HTTP 403`) and cap `getMultipleAccounts` batch sizes to 5 pubkeys. SolGuard attempts full owner-indexed scanning first (on Devnet or custom RPCs) and seamlessly falls back to deterministic Associated Token Account (ATA) PDA derivation (`PublicKey.findProgramAddressSync`) across SPL Token & Token-2022 programs plus recent-transaction mint extraction (`getSignaturesForAddress` + `getTransaction`) in parallel 5-account O(1) batches.
- **Zero-Connect Safe Rent Recovery:** Calculates exact locked lamports in closeable zero-balance ATAs and generates ready-to-run `spl-token close` CLI scripts and batched `@solana/spl-token` TypeScript `createCloseAccountInstruction` code (capped at 20 instructions/tx for Solana's 1232-byte packet limit).

---

## Run Locally (Judge Quickstart)

### 1. Clone & Install
```bash
git clone https://github.com/alimozafari/solguard.git
cd solguard
npm install
```

### 2. Optional Environment Configuration
Copy `.env.example` to `.env` if you want to customize defaults (no API key is required to run):
```bash
cp .env.example .env
```

### 3. Start Dev Server
```bash
npm run dev
```
Open `http://localhost:5173/` and paste any Solana wallet or token mint (or click any 1-click live Mainnet preset).

### 4. Production Build
```bash
npm run build
```
