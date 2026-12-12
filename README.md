# SolGuard — Zero-Connect Solana Wallet Rent & Token-2022 Security Inspector

Built for **Superteam Build Station: Winter Challenge** on Solana.

**SolGuard** lets any Solana user or developer paste a **wallet address**, **SPL Token mint**, or **Token-2022 mint** and inspect live on-chain data **without connecting a wallet or risking private keys**:

- **Reclaimable Rent Scanner:** Scans both `SPL Token` and `Token-2022` accounts to detect closeable zero-balance Associated Token Accounts (ATAs) locking ~`0.00203928 SOL` each, and generates safe local `spl-token close` CLI commands and `@solana/spl-token` TypeScript batch transaction code (respecting Solana's 1232-byte transaction packet limit).
- **Token-2022 & SPL Security Audit:** Inspects on-chain `mintAuthority`, `freezeAuthority`, active **Token-2022 extensions** (such as `permanentDelegate`, `transferHook`, and `transferFeeConfig`), supply metrics, and live Solana DEX pool liquidity.
- **Keyless Hybrid PDA Discovery Engine:** Public keyless Solana Mainnet RPC nodes block secondary-index `getTokenAccountsByOwner` calls (`403 / -32602`) and cap `getMultipleAccounts` batch sizes. SolGuard automatically attempts full owner-indexed scanning first (on Devnet or custom indexed RPCs) and seamlessly falls back to deterministic ATA PDA derivation + recent-transaction mint extraction in 5-account O(1) batches on keyless Mainnet RPCs.

## Tech Stack
- **React 18 + TypeScript + Vite**
- **`@solana/web3.js`** (PDA derivation, Base58 validation, Solana JSON-RPC)
- Live Solana Mainnet-Beta & Devnet RPC telemetry + DexScreener Solana liquidity feed

## Run Locally
```bash
npm install
npm run dev
```

## Build for Production
```bash
npm run build
```
