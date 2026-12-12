export type NetworkCluster = 'mainnet-beta' | 'devnet';

export interface RpcTelemetry {
  endpoint: string;
  cluster: NetworkCluster;
  latencyMs: number;
  slot: number;
  tps: number | null;
  healthy: boolean;
}

export interface OhlcCandle {
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
}

export interface CoinGeckoVenue {
  marketName: string;
  pairLabel: string;
  lastUsd: number;
  volume24hUsd: number;
  spreadPct: number | null;
  trustScore: 'green' | 'yellow' | 'red' | 'unknown';
  isAnomaly: boolean;
  tradeUrl: string | null;
}

export interface CoinGeckoTokenIntel {
  cgId: string;
  symbol: string;
  name: string;
  imageUrl?: string;
  priceUsd: number;
  marketCapUsd: number | null;
  marketCapRank: number | null;
  fdvUsd: number | null;
  mcapToFdvRatio: number | null;
  volume24hUsd: number | null;
  high24hUsd: number | null;
  low24hUsd: number | null;
  change24hPct: number | null;
  change7dPct: number | null;
  change30dPct: number | null;
  athUsd: number | null;
  athChangePct: number | null;
  genesisDate: string | null;
  publicNotice: string | null;
  categories: string[];
  greenTrustVenueCount: number;
  trustDataAvailable: boolean;
  trackedVenueCount: number;
  medianSpreadPct: number | null;
  anomalyVenueCount: number;
  topVenues: CoinGeckoVenue[];
  sparkline7d: number[];
  ohlc7d: OhlcCandle[];
  volatility7dPct: number | null;
}

export interface LongTailMover {
  cgId: string;
  symbol: string;
  name: string;
  image: string;
  currentPrice: number;
  marketCap: number;
  fdv: number | null;
  totalVolume: number;
  change24hPct: number | null;
  change7dPct: number | null;
  athChangePct: number | null;
  sparkline7d: number[];
  knownSolanaMint: string | null;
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
  change24hPct: number | null;
  change7dPct: number | null;
  pnl24hUsd: number | null;
  pnl7dUsd: number | null;
}

export interface RecentTxItem {
  signature: string;
  slot: number;
  blockTime: number | null;
  status: 'Confirmed' | 'Failed';
  errText: string | null;
  memo: string | null;
}

export interface WalletDigestSummary {
  plainEnglishSummary: string;
  portfolioPnl24hUsd: number;
  portfolioPnl24hPct: number;
  portfolioPnl7dUsd: number;
  portfolioPnl7dPct: number;
  topMoverSymbol: string | null;
  topMover7dPct: number | null;
  solSharePct: number;
  stableSharePct: number;
  altSharePct: number;
}

export interface WalletAuditResult {
  kind: 'wallet';
  address: string;
  cluster: NetworkCluster;
  discoveryMode: 'Full Owner Index Scan' | 'Hybrid ATA PDA + Recent-Tx Scan (Keyless RPC Fallback)';
  solBalance: number;
  solUsdPrice: number;
  solChange24hPct: number | null;
  solChange7dPct: number | null;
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
  digest: WalletDigestSummary;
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
  plainEnglishVerdict: string;
  findings: SecurityCheckFinding[];
  coingecko: CoinGeckoTokenIntel | null;
  scannedAt: string;
}

export type AuditResult = WalletAuditResult | TokenAuditResult;
