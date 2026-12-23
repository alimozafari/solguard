# SolReceipt // SolGuard v3 — Solana Waste Receipt, Failed-Tx Autopsy & Browser RPC Chaos Lab

> **Print the hidden SOL cost of any Solana wallet — zero wallet connect, 100% live Solana Mainnet, cryptographically verifiable.**

**Live App:** https://alimozafari.github.io/solguard/  
**Built in public for:** Superteam Vietnam Build Station — Winter Challenge (`#WinterChallenge` `#RaceUpdates`)

---

## Why I Pivoted from SolGuard v2 to SolReceipt v3 (Honest Post-Mortem)

In Week 1–2 of the Winter Challenge, I built **SolGuard v2** (a CoinGecko + Solana pre-swap safety dashboard) and submitted it to the CoinGecko Long Tail track against 800+ apps — **and I did not win**.

Studying the winning products taught me two concrete lessons:
1. **Nobody shares another purple token-price dashboard.** Memorable consumer tools make an invisible on-chain cost *tangible* (like a thermal paper receipt you can verify and share).
2. **Real builder pain deserves open-source tooling.** During v1 development, our browser app silently broke on free public Solana RPCs (`api.mainnet-beta.solana.com` returning **HTTP 403**, and `publicnode` blocking `getTokenAccountsByOwner` with **`-32602`** while capping `getMultipleAccounts` to **5 pubkeys**).

**SolReceipt // SolGuard v3** turns both lessons into one focused 4-module Solana forensic workbench:

---

## 4 Live Mainnet Modules

### 01 · Wallet Waste Receipt (`ThermalReceiptCard`)
- Renders an authentic **thermal paper receipt** with serrated edges, deterministic SHA-256 barcode, and **1-click Download Receipt PNG**.
- Quantifies **trapped empty-ATA SOL rent**, **real lamports burned on recent failed transactions**, frozen empty ATAs, and Token-2022 risk exposure — with **zero wallet connection**.
- Includes **Verify Receipt Hash** (recomputes SHA-256 over the canonical receipt payload in-browser) and local Solana CLI rent-recovery commands.

![SolReceipt Thermal Paper Audit](docs/screenshots/01_v3_thermal_receipt.png)

### 02 · Failed-Transaction Autopsy (`TxAutopsyPanel`)
- Click **Autopsy →** on any failed transaction directly from a Wallet Receipt, paste any Base58 signature, or click **Fetch Live Failed Mainnet Tx** to pull a real failed swap live from Solana Mainnet.
- Decodes cryptic hex/Anchor/SPL errors (`0x1771` Slippage, `ExceededCUs`, `0x1` InsufficientFunds, `0xbc4` AccountNotInitialized, `InsufficientFundsForRent`, Anchor PDA constraints) into a **1-sentence diagnosis**, exact **SOL/USD burned**, live **`getRecentPrioritizationFees` p75 recommendation**, and a **copy-paste TypeScript fix snippet**.

![Failed Transaction Autopsy](docs/screenshots/02_v3_tx_autopsy.png)

### 03 · Browser RPC Chaos Lab (`RpcChaosPanel`)
- Runs a live **5-probe browser torture test** against public Solana RPCs (plus any custom Helius / FluxRPC / QuickNode URL you paste): `getSlot`, `getTokenAccountsByOwner`, `getMultipleAccounts (5)`, `getMultipleAccounts (12)`, and `getRecentPrioritizationFees`.
- Exposes real HTTP `403`, JSON-RPC `-32602`, and batch-cap traps live — and gives Solana builders a **1-click copyable `solana-zero-rpc-kit.ts`** (Hybrid ATA PDA derivation + 5-key chunked reader).

![Browser RPC Chaos Lab](docs/screenshots/03_v3_rpc_chaos_lab.png)

### 04 · SPL & Token-2022 Bytecode Audit (`TokenAuditPanel`)
- Preserves SolGuard v2's live Token-2022 bytecode audit (`PermanentDelegate`, `TransferHook`, `MintAuthority`, `FreezeAuthority`), CoinGecko public notices, and 7D OHLC candlesticks.

---

## Local Development & Automated Tests

```bash
npm install
npm test        # Runs 6 automated forensic error-decoder & SHA-256 tamper-detection tests
npm run dev     # Starts local Vite dev server
npm run build   # Type-checks (tsc -b) and builds production bundle
```

## Security Model
- **100% Read-Only:** Never requests a wallet connection, never handles private keys, never signs transactions.
- **Zero Paid Keys Required:** Works out of the box on live Solana Mainnet using keyless Hybrid ATA PDA + 5-key chunking fallback, with optional custom RPC support.
