export type NetworkCluster = 'mainnet-beta' | 'devnet';

export interface RpcTelemetry {
  endpoint: string;
  cluster: NetworkCluster;
  latencyMs: number;
  slot: number;
  tps: number | null;
  healthy: boolean;
}

export interface TokenAccountItem {
  pubkey: string;
  mint: string;
  symbol: string;
  name: string;
  logoUrl?: string;
  program: 'SPL Token' | 'Token-2022';
  uiAmount: number;
  rawAmount: string;
  decimals: number;
  lamports: number;
  rentSol: number;
  state: 'initialized' | 'frozen' | string;
  isCloseableEmpty: boolean;
  usdPrice: number | null;
  usdValue: number | null;
}

export interface RecentTxItem {
  signature: string;
  slot: number;
  blockTime: number | null;
  status: 'Confirmed' | 'Failed';
  errText: string | null;
  memo: string | null;
}

export interface WalletAuditResult {
  kind: 'wallet';
  address: string;
  cluster: NetworkCluster;
  discoveryMode: 'Full Owner Index Scan' | 'Hybrid ATA PDA + Recent-Tx Scan (Keyless RPC Fallback)';
  solBalance: number;
  solUsdPrice: number;
  solUsdValue: number;
  tokenAccounts: TokenAccountItem[];
  activeHoldingsCount: number;
  emptyCloseableCount: number;
  frozenEmptyCount: number;
  token2022Count: number;
  reclaimableSol: number;
  reclaimableUsd: number;
  totalPortfolioUsd: number;
  hygieneScore: number;
  recentTxs: RecentTxItem[];
  cliCleanupScript: string;
  tsCleanupScript: string;
  scannedAt: string;
}

export interface SecurityCheckFinding {
  id: string;
  title: string;
  status: 'pass' | 'warn' | 'fail' | 'info';
  badge: string;
  detail: string;
}

export interface TokenAuditResult {
  kind: 'token';
  mint: string;
  cluster: NetworkCluster;
  symbol: string;
  name: string;
  logoUrl?: string;
  program: 'SPL Token' | 'Token-2022';
  decimals: number;
  uiSupply: number;
  mintAuthority: string | null;
  freezeAuthority: string | null;
  extensions: string[];
  priceUsd: number | null;
  liquidityUsd: number | null;
  volume24hUsd: number | null;
  fdvUsd: number | null;
  dexPairCount: number;
  topDexName: string | null;
  securityScore: number;
  verdict: 'LOW RISK' | 'MODERATE CAUTION' | 'HIGH RISK';
  findings: SecurityCheckFinding[];
  scannedAt: string;
}

export type AuditResult = WalletAuditResult | TokenAuditResult;
