import { LAMPORTS_PER_SOL, PublicKey } from '@solana/web3.js';
import type {
  AuditResult,
  NetworkCluster,
  RecentTxItem,
  RpcTelemetry,
  SecurityCheckFinding,
  TokenAccountItem,
  TokenAuditResult,
  WalletAuditResult,
  WalletDigestSummary,
} from '../types/solana';
import {
  fetchCoinGeckoTokenByMint,
  fetchWalletCoinGeckoChanges,
} from './coingeckoService';

export const SPL_TOKEN_PROGRAM_ID = new PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA');
export const TOKEN_2022_PROGRAM_ID = new PublicKey('TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb');
export const ASSOCIATED_TOKEN_PROGRAM_ID = new PublicKey('ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL');
export const WSOL_MINT = 'So11111111111111111111111111111111111111112';

const STABLE_MINTS = new Set([
  'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
  'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB',
  '2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo',
]);

export const DEFAULT_RPCS: Record<NetworkCluster, string> = {
  'mainnet-beta': 'https://solana-rpc.publicnode.com',
  devnet: 'https://api.devnet.solana.com',
};

interface KnownTokenMeta {
  symbol: string;
  name: string;
  program?: 'SPL Token' | 'Token-2022';
}

export const KNOWN_SOLANA_MINTS: Record<string, KnownTokenMeta> = {
  EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v: { symbol: 'USDC', name: 'USD Coin' },
  Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB: { symbol: 'USDT', name: 'Tether USD' },
  So11111111111111111111111111111111111111112: { symbol: 'WSOL', name: 'Wrapped SOL' },
  DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263: { symbol: 'BONK', name: 'Bonk' },
  JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN: { symbol: 'JUP', name: 'Jupiter' },
  '2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo': {
    symbol: 'PYUSD',
    name: 'PayPal USD',
    program: 'Token-2022',
  },
  mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So: { symbol: 'mSOL', name: 'Marinade Staked SOL' },
  J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn: { symbol: 'JitoSOL', name: 'Jito Staked SOL' },
  bSo13r4TkiE4KumL71LsHTPpL2euBYLFx6h9HP3piy1: { symbol: 'bSOL', name: 'BlazeStake Staked SOL' },
  rndrizKT3MK1iimdxRdWabcF7Zg7AR5T4nud4EkHBof: { symbol: 'RENDER', name: 'Render Token' },
  HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3: { symbol: 'PYTH', name: 'Pyth Network' },
  EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm: { symbol: 'WIF', name: 'dogwifhat' },
  '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R': { symbol: 'RAY', name: 'Raydium' },
  orcaEKTdK7LKz57vaAYr9QeNsVEPfiu6QeMU1kektZE: { symbol: 'ORCA', name: 'Orca' },
  hntyVP6YFm1Hg25TN9WGLqM12b8TQmcknKrdu1oxWux: { symbol: 'HNT', name: 'Helium' },
  '85VBFQZC9TZkfaptBWjvUw7YbZjy52A6mjtPGjstQAmQ': { symbol: 'W', name: 'Wormhole' },
  '7vfCXTUXx5WJV5JADk17DUJ4ksgau7utNKj4b963voxs': { symbol: 'ETH', name: 'Wormhole ETH' },
  '3NZ9JMVBmGAqocybic2c7LQCJScmgsAZ6vQqTDzcqmJh': { symbol: 'WBTC', name: 'Wrapped BTC (Portal)' },
  jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL: { symbol: 'JTO', name: 'Jito' },
  TNSRxcUxoT9xBG3de7PiJyTDYu7kskLqcpddxnEJAS6: { symbol: 'TNSR', name: 'Tensor' },
  MEW1gQWJ3nEXg2qgERiKu7FAFj79PHvQVREQUzScPP5: { symbol: 'MEW', name: 'cat in a dogs world' },
  KMNo3nJsBXfcpJTVhZcXLW7RmTwTt4GVFE7suUBo9sS: { symbol: 'KMNO', name: 'Kamino' },
  DriFtupJYLTosbwoN8koMbEYSx54aFAVLddWsbksjwg7: { symbol: 'DRIFT', name: 'Drift' },
};

async function rpcCall<T = any>(endpoint: string, method: string, params: unknown[] = []): Promise<T> {
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: Math.floor(Math.random() * 100000),
      method,
      params,
    }),
  });

  const json = await res.json();
  if (json.error) {
    throw new Error(json.error.message || `RPC error on ${method}`);
  }
  return json.result as T;
}

function chunkArray<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

export function deriveAta(owner: PublicKey, mint: PublicKey, tokenProgram: PublicKey): PublicKey {
  const [pda] = PublicKey.findProgramAddressSync(
    [owner.toBuffer(), tokenProgram.toBuffer(), mint.toBuffer()],
    ASSOCIATED_TOKEN_PROGRAM_ID
  );
  return pda;
}

interface DexMarketSnapshot {
  symbol?: string;
  name?: string;
  logoUrl?: string;
  priceUsd: number | null;
  change24hPct: number | null;
  liquidityUsd: number | null;
  volume24hUsd: number | null;
  fdvUsd: number | null;
  pairCount: number;
  topDexName: string | null;
}

async function fetchDexMarketBatch(mints: string[]): Promise<Record<string, DexMarketSnapshot>> {
  const unique = Array.from(new Set(mints.filter(Boolean)));
  const out: Record<string, DexMarketSnapshot> = {};
  if (unique.length === 0) return out;

  const batches = chunkArray(unique, 25);
  await Promise.all(
    batches.map(async (batch) => {
      try {
        const res = await fetch(`https://api.dexscreener.com/tokens/v1/solana/${batch.join(',')}`);
        if (!res.ok) return;
        const pairs: any[] = await res.json();
        if (!Array.isArray(pairs)) return;

        for (const mint of batch) {
          const matching = pairs.filter(
            (p) => p?.chainId === 'solana' && p?.baseToken?.address === mint
          );
          if (matching.length === 0) continue;

          matching.sort((a, b) => (Number(b?.liquidity?.usd) || 0) - (Number(a?.liquidity?.usd) || 0));
          const best = matching[0];
          const totalLiq = matching.reduce((acc, p) => acc + (Number(p?.liquidity?.usd) || 0), 0);
          const totalVol = matching.reduce((acc, p) => acc + (Number(p?.volume?.h24) || 0), 0);

          out[mint] = {
            symbol: best?.baseToken?.symbol,
            name: best?.baseToken?.name,
            logoUrl: best?.info?.imageUrl,
            priceUsd: best?.priceUsd ? Number(best.priceUsd) : null,
            change24hPct:
              typeof best?.priceChange?.h24 === 'number' ? Number(best.priceChange.h24) : null,
            liquidityUsd: totalLiq > 0 ? totalLiq : null,
            volume24hUsd: totalVol > 0 ? totalVol : null,
            fdvUsd: best?.fdv ? Number(best.fdv) : null,
            pairCount: matching.length,
            topDexName: best?.dexId || null,
          };
        }
      } catch {
        // Non-fatal fallback
      }
    })
  );

  for (const stableMint of STABLE_MINTS) {
    if (unique.includes(stableMint) && !out[stableMint]?.priceUsd) {
      out[stableMint] = {
        symbol: KNOWN_SOLANA_MINTS[stableMint]?.symbol,
        name: KNOWN_SOLANA_MINTS[stableMint]?.name,
        priceUsd: 1.0,
        change24hPct: 0,
        liquidityUsd: out[stableMint]?.liquidityUsd ?? null,
        volume24hUsd: out[stableMint]?.volume24hUsd ?? null,
        fdvUsd: out[stableMint]?.fdvUsd ?? null,
        pairCount: out[stableMint]?.pairCount ?? 0,
        topDexName: out[stableMint]?.topDexName ?? 'Solana DEX',
      };
    }
  }

  return out;
}

export async function fetchRpcTelemetry(
  endpoint: string,
  cluster: NetworkCluster
): Promise<RpcTelemetry> {
  const start = performance.now();
  try {
    const [slot, perfSamples] = await Promise.all([
      rpcCall<number>(endpoint, 'getSlot', []),
      rpcCall<any[]>(endpoint, 'getRecentPerformanceSamples', [3]).catch(() => []),
    ]);
    const latencyMs = Math.round(performance.now() - start);
    let tps: number | null = null;
    if (Array.isArray(perfSamples) && perfSamples.length > 0) {
      const s = perfSamples[0];
      if (s?.numTransactions && s?.samplePeriodSecs) {
        tps = Math.round(s.numTransactions / s.samplePeriodSecs);
      }
    }
    return { endpoint, cluster, latencyMs, slot, tps, healthy: true };
  } catch {
    return {
      endpoint,
      cluster,
      latencyMs: Math.round(performance.now() - start),
      slot: 0,
      tps: null,
      healthy: false,
    };
  }
}

export async function inspectSolanaAddress(
  rawAddress: string,
  endpoint: string,
  cluster: NetworkCluster
): Promise<AuditResult> {
  const trimmed = rawAddress.trim();
  let pubkey: PublicKey;
  try {
    pubkey = new PublicKey(trimmed);
  } catch {
    throw new Error('Invalid Solana Base58 address. Please paste a valid wallet or token mint address.');
  }

  const acctResp = await rpcCall<{ value: any | null }>(endpoint, 'getAccountInfo', [
    pubkey.toBase58(),
    { encoding: 'jsonParsed' },
  ]);

  const acct = acctResp?.value;
  const ownerProgram = acct?.owner;
  const parsedType = acct?.data?.parsed?.type;

  if (
    (ownerProgram === SPL_TOKEN_PROGRAM_ID.toBase58() ||
      ownerProgram === TOKEN_2022_PROGRAM_ID.toBase58()) &&
    parsedType === 'mint'
  ) {
    return inspectTokenMint(pubkey, acct, cluster);
  }

  return inspectWallet(pubkey, endpoint, cluster);
}

async function inspectTokenMint(
  mintPubkey: PublicKey,
  acct: any,
  cluster: NetworkCluster
): Promise<TokenAuditResult> {
  const mintStr = mintPubkey.toBase58();
  const isToken2022 = acct.owner === TOKEN_2022_PROGRAM_ID.toBase58();
  const program: 'SPL Token' | 'Token-2022' = isToken2022 ? 'Token-2022' : 'SPL Token';

  const info = acct?.data?.parsed?.info || {};
  const decimals = Number(info.decimals ?? 0);
  const rawSupply = Number(info.supply ?? 0);
  const uiSupply = decimals > 0 ? rawSupply / Math.pow(10, decimals) : rawSupply;
  const mintAuthority: string | null = info.mintAuthority || null;
  const freezeAuthority: string | null = info.freezeAuthority || null;

  const rawExtensions: any[] = Array.isArray(info.extensions) ? info.extensions : [];
  const extensions: string[] = rawExtensions
    .map((e) => e?.extension)
    .filter((name): name is string => typeof name === 'string');

  const tokenMetaExt = rawExtensions.find((e) => e?.extension === 'tokenMetadata')?.state;

  // Parallel fetch: CoinGecko v3 Market/OHLC/Venues + Solana DEX pool depth
  const [cgIntel, marketMap] = await Promise.all([
    cluster === 'mainnet-beta' ? fetchCoinGeckoTokenByMint(mintStr) : Promise.resolve(null),
    fetchDexMarketBatch([mintStr]),
  ]);

  const market = marketMap[mintStr];
  const known = KNOWN_SOLANA_MINTS[mintStr];

  const symbol =
    cgIntel?.symbol ||
    tokenMetaExt?.symbol ||
    market?.symbol ||
    known?.symbol ||
    mintStr.slice(0, 5).toUpperCase();
  const name =
    cgIntel?.name ||
    tokenMetaExt?.name ||
    market?.name ||
    known?.name ||
    `Solana ${program} (${mintStr.slice(0, 6)}…)`;

  let score = 100;
  const findings: SecurityCheckFinding[] = [];
  const plainReasons: string[] = [];

  // 1. CoinGecko Official Public Notice Check (surface the real notice text, not a generic label)
  if (cgIntel?.publicNotice) {
    score -= 25;
    const noticeText = cgIntel.publicNotice.replace(/\s+/g, ' ').trim();
    const shortNotice = noticeText.length > 140 ? `${noticeText.slice(0, 137)}…` : noticeText;
    plainReasons.push(`CoinGecko has posted an official notice: "${shortNotice}"`);
    findings.push({
      id: 'cg-notice',
      title: 'Official CoinGecko Notice',
      status: 'fail',
      badge: 'Read Before Buying',
      detail: noticeText.slice(0, 260),
    });
  }

  // 2. Mint Authority Check
  if (!mintAuthority) {
    findings.push({
      id: 'mint-auth',
      title: 'Mint Authority Revoked',
      status: 'pass',
      badge: 'Fixed Supply Cap',
      detail: 'No creator or contract can print extra tokens to dilute buyers.',
    });
  } else {
    score -= 22;
    plainReasons.push('Mint Authority is active (supply can be inflated)');
    findings.push({
      id: 'mint-auth',
      title: 'Mint Authority Active',
      status: 'warn',
      badge: `Active: ${mintAuthority.slice(0, 6)}…${mintAuthority.slice(-4)}`,
      detail:
        'An authority can mint new tokens. Normal for regulated stablecoins (USDC/PYUSD), but high dilution risk for community or meme tokens.',
    });
  }

  // 3. Freeze Authority Check
  if (!freezeAuthority) {
    findings.push({
      id: 'freeze-auth',
      title: 'Freeze Authority Revoked',
      status: 'pass',
      badge: 'Unfreezable',
      detail: 'Your wallet balance cannot be frozen or blacklisted by a central issuer.',
    });
  } else {
    score -= 18;
    plainReasons.push('Freeze Authority can lock individual wallets');
    findings.push({
      id: 'freeze-auth',
      title: 'Freeze Authority Enabled',
      status: 'warn',
      badge: `Active: ${freezeAuthority.slice(0, 6)}…${freezeAuthority.slice(-4)}`,
      detail:
        'The issuer can freeze holder token accounts (standard compliance control for regulated stablecoins, honeypot trap for unverified tokens).',
    });
  }

  // 4. Token-2022 Extensions Audit
  if (isToken2022) {
    const hasPermanentDelegate = extensions.includes('permanentDelegate');
    const hasTransferHook = extensions.includes('transferHook');
    const hasTransferFee = extensions.includes('transferFeeConfig');

    if (hasPermanentDelegate) {
      score -= 25;
      plainReasons.push('Token-2022 permanentDelegate allows an authority to move or burn tokens from any wallet');
      findings.push({
        id: 't22-delegate',
        title: 'Token-2022 Permanent Delegate Enabled',
        status: 'fail',
        badge: 'High-Privilege Extension',
        detail:
          'On-chain bytecode enables permanentDelegate, giving the designated delegate power to transfer or burn tokens from any holder account.',
      });
    }

    if (hasTransferHook || hasTransferFee) {
      score -= 8;
      findings.push({
        id: 't22-hooks',
        title: 'Token-2022 Transfer Hook / Tax Active',
        status: 'warn',
        badge: extensions.filter((e) => e === 'transferHook' || e === 'transferFeeConfig').join(', '),
        detail: 'Custom hook program or transfer fee executes automatically on every token swap.',
      });
    }

    if (!hasPermanentDelegate && !hasTransferHook && !hasTransferFee) {
      findings.push({
        id: 't22-clean',
        title: 'Token-2022 Extensions Clean',
        status: 'pass',
        badge: extensions.length > 0 ? `${extensions.length} benign ext` : 'Standard Token-2022',
        detail: 'No Permanent Delegate or hidden transfer tax extensions detected.',
      });
    }
  }

  // 5. CoinGecko Market Quality, Spread & Unlock Overhang Cross-Check
  const liq = market?.liquidityUsd ?? null;
  if (cgIntel) {
    if (cgIntel.trustDataAvailable) {
      if (cgIntel.greenTrustVenueCount >= 3 && (cgIntel.medianSpreadPct ?? 1) <= 0.6) {
        findings.push({
          id: 'cg-venues',
          title: 'Verified CoinGecko Market Depth & Tight Spread',
          status: 'pass',
          badge: `${cgIntel.greenTrustVenueCount} Green-Trust Markets`,
          detail: `Listed across verified venues on CoinGecko with a tight ${cgIntel.medianSpreadPct ?? 0.1}% median bid-ask spread.`,
        });
      } else if (cgIntel.greenTrustVenueCount === 0) {
        score -= 12;
        plainReasons.push('zero green-trust exchanges verified on CoinGecko');
        findings.push({
          id: 'cg-venues',
          title: 'Limited Verified Venue Trust on CoinGecko',
          status: 'warn',
          badge: `${cgIntel.trackedVenueCount} Unverified Venues`,
          detail: 'Few high-trust markets track this token; double-check pool slippage before swapping.',
        });
      }
    } else if (cgIntel.trackedVenueCount > 0) {
      // Trust scores not provided on the keyless tier: report venue coverage + spread factually, no penalty
      findings.push({
        id: 'cg-venues',
        title: 'CoinGecko Market Coverage',
        status: 'info',
        badge: `${cgIntel.trackedVenueCount} Tracked Venues`,
        detail: `CoinGecko tracks ${cgIntel.trackedVenueCount} active markets for this token${
          cgIntel.medianSpreadPct !== null ? ` with a ${cgIntel.medianSpreadPct}% median bid-ask spread` : ''
        }. Venue trust scores are not provided on the public API tier, so they are not scored.`,
      });
    }

    if (cgIntel.mcapToFdvRatio !== null && cgIntel.mcapToFdvRatio < 0.35) {
      score -= 10;
      plainReasons.push(`only ${(cgIntel.mcapToFdvRatio * 100).toFixed(0)}% of total token supply is circulating (unlock overhang)`);
      findings.push({
        id: 'cg-fdv',
        title: 'High Token Unlock Overhang (Low Circulating Ratio)',
        status: 'warn',
        badge: `MCap/FDV: ${(cgIntel.mcapToFdvRatio * 100).toFixed(0)}%`,
        detail:
          'Less than 35% of Fully Diluted Valuation is currently circulating according to CoinGecko — future vesting unlocks can pressure price.',
      });
    } else if (cgIntel.mcapToFdvRatio !== null && cgIntel.mcapToFdvRatio < 0.75) {
      findings.push({
        id: 'cg-fdv',
        title: 'Partial Supply Unlocked',
        status: 'info',
        badge: `${(cgIntel.mcapToFdvRatio * 100).toFixed(0)}% Circulating`,
        detail: `About ${(cgIntel.mcapToFdvRatio * 100).toFixed(0)}% of total supply is circulating per CoinGecko (MCap/FDV). Remaining tokens may unlock over time — check the project's vesting schedule.`,
      });
    } else if (cgIntel.mcapToFdvRatio !== null && cgIntel.mcapToFdvRatio >= 0.75) {
      findings.push({
        id: 'cg-fdv',
        title: 'Low Unlock Dilution Overhang',
        status: 'pass',
        badge: `${(cgIntel.mcapToFdvRatio * 100).toFixed(0)}% Circulating`,
        detail: 'Majority of total token supply is already unlocked and circulating per CoinGecko.',
      });
    }
  } else if (cluster === 'mainnet-beta') {
    score -= 12;
    plainReasons.push('not yet indexed on CoinGecko (unverified long-tail token)');
    findings.push({
      id: 'cg-unlisted',
      title: 'Unverified Long-Tail Token (Not Listed on CoinGecko)',
      status: 'warn',
      badge: 'Long-Tail Unlisted',
      detail:
        'This Solana mint is not yet verified on CoinGecko. Treat as high-volatility long-tail risk and verify exact contract address.',
    });
  }

  // 6. On-Chain DEX Pool Liquidity Check
  if (cluster === 'mainnet-beta') {
    if (liq !== null && liq >= 100_000) {
      findings.push({
        id: 'dex-liq',
        title: 'Healthy On-Chain Solana DEX Pool Depth',
        status: 'pass',
        badge: `$${(liq / 1_000_000).toFixed(2)}M Pool Depth`,
        detail: `Active liquidity across ${market?.pairCount || 1} Solana DEX pool(s) (primary: ${market?.topDexName || 'Solana DEX'}).`,
      });
    } else if (liq !== null && liq > 0) {
      score -= 15;
      plainReasons.push(`thin Solana DEX pool depth ($${Math.round(liq).toLocaleString()})`);
      findings.push({
        id: 'dex-liq',
        title: 'Thin Solana DEX Liquidity Pool',
        status: 'warn',
        badge: `$${Math.round(liq).toLocaleString()} Liquidity`,
        detail: 'Small pool reserves mean even modest market orders will suffer heavy slippage.',
      });
    }
  }

  score = Math.max(5, Math.min(100, score));
  const verdict: TokenAuditResult['verdict'] =
    score >= 80 ? 'LOW RISK' : score >= 50 ? 'MODERATE CAUTION' : 'HIGH RISK';

  const priceDisplay = cgIntel?.priceUsd ?? market?.priceUsd ?? null;
  const volDisplay = cgIntel?.volume24hUsd ?? market?.volume24hUsd ?? null;
  const fdvDisplay = cgIntel?.fdvUsd ?? market?.fdvUsd ?? null;

  const plainEnglishVerdict =
    verdict === 'LOW RISK'
      ? `Clear to trade (${score}/100): ${name} (${symbol}) has clean Solana mint permissions (revoked mint/freeze authorities) backed by ${
          cgIntel && cgIntel.trackedVenueCount > 0
            ? `${cgIntel.trackedVenueCount} CoinGecko-tracked markets${
                cgIntel.medianSpreadPct !== null ? ` and a ${cgIntel.medianSpreadPct}% median spread` : ''
              }`
            : 'verified on-chain DEX liquidity'
        }.`
      : `Caution before swapping (${score}/100): ${symbol} trades ${
          volDisplay ? `$${(volDisplay / 1_000_000).toFixed(2)}M in 24h volume` : 'on Solana'
        }, but our cross-audit flagged: ${plainReasons.join('; ')}.`;

  return {
    kind: 'token',
    mint: mintStr,
    cluster,
    symbol,
    name,
    logoUrl: cgIntel?.imageUrl || market?.logoUrl,
    program,
    decimals,
    uiSupply,
    mintAuthority,
    freezeAuthority,
    extensions,
    priceUsd: priceDisplay,
    liquidityUsd: liq,
    volume24hUsd: volDisplay,
    fdvUsd: fdvDisplay,
    dexPairCount: market?.pairCount ?? 0,
    topDexName: market?.topDexName ?? null,
    securityScore: score,
    verdict,
    plainEnglishVerdict,
    findings,
    coingecko: cgIntel,
    scannedAt: new Date().toLocaleTimeString(),
  };
}

interface RawDiscoveredAccount {
  pubkey: string;
  account: any;
  program: 'SPL Token' | 'Token-2022';
}

async function discoverWalletTokenAccounts(
  owner: PublicKey,
  endpoint: string,
  recentSigs: any[]
): Promise<{
  accounts: RawDiscoveredAccount[];
  discoveryMode: WalletAuditResult['discoveryMode'];
}> {
  const ownerStr = owner.toBase58();

  try {
    const [splResp, t22Resp] = await Promise.all([
      rpcCall<{ value: any[] }>(endpoint, 'getTokenAccountsByOwner', [
        ownerStr,
        { programId: SPL_TOKEN_PROGRAM_ID.toBase58() },
        { encoding: 'jsonParsed' },
      ]),
      rpcCall<{ value: any[] }>(endpoint, 'getTokenAccountsByOwner', [
        ownerStr,
        { programId: TOKEN_2022_PROGRAM_ID.toBase58() },
        { encoding: 'jsonParsed' },
      ]),
    ]);

    const combined: RawDiscoveredAccount[] = [
      ...(splResp?.value || []).map((item) => ({
        pubkey: item.pubkey,
        account: item.account,
        program: 'SPL Token' as const,
      })),
      ...(t22Resp?.value || []).map((item) => ({
        pubkey: item.pubkey,
        account: item.account,
        program: 'Token-2022' as const,
      })),
    ];

    return { accounts: combined, discoveryMode: 'Full Owner Index Scan' };
  } catch {
    const candidateMints = new Set<string>(Object.keys(KNOWN_SOLANA_MINTS));

    const sampleSigs = recentSigs.slice(0, 4).map((s) => s.signature).filter(Boolean);
    const txResults = await Promise.all(
      sampleSigs.map((sig) =>
        rpcCall<any>(endpoint, 'getTransaction', [
          sig,
          { encoding: 'jsonParsed', maxSupportedTransactionVersion: 0 },
        ]).catch(() => null)
      )
    );

    for (const tx of txResults) {
      const balances = [
        ...(tx?.meta?.preTokenBalances || []),
        ...(tx?.meta?.postTokenBalances || []),
      ];
      for (const b of balances) {
        if (b?.owner === ownerStr && typeof b?.mint === 'string') {
          candidateMints.add(b.mint);
        }
      }
    }

    const candidateAtas: { ata: string; program: 'SPL Token' | 'Token-2022' }[] = [];
    const seenAtas = new Set<string>();

    for (const mintStr of candidateMints) {
      try {
        const mintPk = new PublicKey(mintStr);
        const knownProg = KNOWN_SOLANA_MINTS[mintStr]?.program;

        if (!knownProg || knownProg === 'SPL Token') {
          const splAta = deriveAta(owner, mintPk, SPL_TOKEN_PROGRAM_ID).toBase58();
          if (!seenAtas.has(splAta)) {
            seenAtas.add(splAta);
            candidateAtas.push({ ata: splAta, program: 'SPL Token' });
          }
        }

        if (!knownProg || knownProg === 'Token-2022') {
          const t22Ata = deriveAta(owner, mintPk, TOKEN_2022_PROGRAM_ID).toBase58();
          if (!seenAtas.has(t22Ata)) {
            seenAtas.add(t22Ata);
            candidateAtas.push({ ata: t22Ata, program: 'Token-2022' });
          }
        }
      } catch {
        // ignore invalid mint
      }
    }

    const chunks = chunkArray(candidateAtas, 5);
    const discovered: RawDiscoveredAccount[] = [];

    await Promise.all(
      chunks.map(async (chunk) => {
        try {
          const resp = await rpcCall<{ value: (any | null)[] }>(endpoint, 'getMultipleAccounts', [
            chunk.map((c) => c.ata),
            { encoding: 'jsonParsed' },
          ]);
          const vals = resp?.value || [];
          vals.forEach((acct, idx) => {
            if (acct && acct?.data?.parsed?.info) {
              discovered.push({
                pubkey: chunk[idx].ata,
                account: acct,
                program:
                  acct.owner === TOKEN_2022_PROGRAM_ID.toBase58() ? 'Token-2022' : 'SPL Token',
              });
            }
          });
        } catch {
          // skip failed chunk
        }
      })
    );

    return {
      accounts: discovered,
      discoveryMode: 'Hybrid ATA PDA + Recent-Tx Scan (Keyless RPC Fallback)',
    };
  }
}

async function inspectWallet(
  ownerPubkey: PublicKey,
  endpoint: string,
  cluster: NetworkCluster
): Promise<WalletAuditResult> {
  const address = ownerPubkey.toBase58();

  const [balanceResp, sigsResp] = await Promise.all([
    rpcCall<{ value: number }>(endpoint, 'getBalance', [address]),
    rpcCall<any[]>(endpoint, 'getSignaturesForAddress', [address, { limit: 8 }]).catch(() => []),
  ]);

  const solBalance = (balanceResp?.value || 0) / LAMPORTS_PER_SOL;
  const recentSigs = Array.isArray(sigsResp) ? sigsResp : [];

  const { accounts: rawAccounts, discoveryMode } = await discoverWalletTokenAccounts(
    ownerPubkey,
    endpoint,
    recentSigs
  );

  const allMints = Array.from(
    new Set([
      WSOL_MINT,
      ...rawAccounts.map((a) => a.account?.data?.parsed?.info?.mint).filter(Boolean),
    ])
  );

  // Enrich wallet holdings simultaneously via CoinGecko Market Changes + Solana DEX fallback
  const [cgChangesMap, marketMap] = await Promise.all([
    fetchWalletCoinGeckoChanges(allMints),
    fetchDexMarketBatch(allMints),
  ]);

  const solCg = cgChangesMap[WSOL_MINT];
  const solUsdPrice = solCg?.priceUsd || marketMap[WSOL_MINT]?.priceUsd || 0;
  const solChange24hPct = solCg?.change24hPct ?? marketMap[WSOL_MINT]?.change24hPct ?? null;
  const solChange7dPct = solCg?.change7dPct ?? null;
  const solUsdValue = solBalance * solUsdPrice;

  const tokenAccounts: TokenAccountItem[] = rawAccounts.map((item) => {
    const info = item.account?.data?.parsed?.info || {};
    const tokenAmount = info.tokenAmount || {};
    const mint: string = info.mint || '';
    const rawAmount: string = tokenAmount.amount || '0';
    const uiAmount: number = Number(tokenAmount.uiAmount ?? 0);
    const decimals: number = Number(tokenAmount.decimals ?? 0);
    const lamports: number = Number(item.account?.lamports ?? 2039280);
    const rentSol = lamports / LAMPORTS_PER_SOL;
    const state: string = info.state || 'initialized';
    const isZero = rawAmount === '0' || uiAmount === 0;
    const isCloseableEmpty = isZero && state !== 'frozen';

    const known = KNOWN_SOLANA_MINTS[mint];
    const cg = cgChangesMap[mint];
    const market = marketMap[mint];

    const symbol =
      cg?.symbol || market?.symbol || known?.symbol || `${mint.slice(0, 4)}…${mint.slice(-3)}`;
    const name = cg?.name || market?.name || known?.name || `${item.program} Asset`;
    const usdPrice = cg?.priceUsd ?? market?.priceUsd ?? null;
    const usdValue = usdPrice !== null && uiAmount > 0 ? uiAmount * usdPrice : null;

    const change24hPct = cg?.change24hPct ?? market?.change24hPct ?? null;
    const change7dPct = cg?.change7dPct ?? null;

    const pnl24hUsd =
      usdValue !== null && change24hPct !== null
        ? usdValue - usdValue / (1 + change24hPct / 100)
        : null;
    const pnl7dUsd =
      usdValue !== null && change7dPct !== null
        ? usdValue - usdValue / (1 + change7dPct / 100)
        : null;

    return {
      pubkey: item.pubkey,
      mint,
      symbol,
      name,
      logoUrl: cg?.image || market?.logoUrl,
      program: item.program,
      uiAmount,
      rawAmount,
      decimals,
      lamports,
      rentSol,
      state,
      isCloseableEmpty,
      usdPrice,
      usdValue,
      change24hPct,
      change7dPct,
      pnl24hUsd,
      pnl7dUsd,
    };
  });

  tokenAccounts.sort((a, b) => {
    if (a.isCloseableEmpty !== b.isCloseableEmpty) return a.isCloseableEmpty ? -1 : 1;
    return (b.usdValue || 0) - (a.usdValue || 0);
  });

  const closeableList = tokenAccounts.filter((t) => t.isCloseableEmpty);
  const emptyCloseableCount = closeableList.length;
  const frozenEmptyCount = tokenAccounts.filter(
    (t) => (t.rawAmount === '0' || t.uiAmount === 0) && t.state === 'frozen'
  ).length;
  const activeHoldingsCount = tokenAccounts.filter((t) => t.uiAmount > 0).length;
  const token2022Count = tokenAccounts.filter((t) => t.program === 'Token-2022').length;

  const reclaimableSol = closeableList.reduce((acc, t) => acc + t.rentSol, 0);
  const reclaimableUsd = reclaimableSol * solUsdPrice;
  const tokensUsdTotal = tokenAccounts.reduce((acc, t) => acc + (t.usdValue || 0), 0);
  const totalPortfolioUsd = solUsdValue + tokensUsdTotal;

  // Weekly & 24h Wallet Digest powered by CoinGecko Market Data
  const solPnl24h =
    solChange24hPct !== null ? solUsdValue - solUsdValue / (1 + solChange24hPct / 100) : 0;
  const solPnl7d =
    solChange7dPct !== null ? solUsdValue - solUsdValue / (1 + solChange7dPct / 100) : 0;

  const tokensPnl24h = tokenAccounts.reduce((acc, t) => acc + (t.pnl24hUsd || 0), 0);
  const tokensPnl7d = tokenAccounts.reduce((acc, t) => acc + (t.pnl7dUsd || 0), 0);

  const portfolioPnl24hUsd = solPnl24h + tokensPnl24h;
  const portfolioPnl7dUsd = solPnl7d + tokensPnl7d;
  const base24h = totalPortfolioUsd - portfolioPnl24hUsd;
  const base7d = totalPortfolioUsd - portfolioPnl7dUsd;

  const portfolioPnl24hPct = base24h > 0 ? (portfolioPnl24hUsd / base24h) * 100 : 0;
  const portfolioPnl7dPct = base7d > 0 ? (portfolioPnl7dUsd / base7d) * 100 : 0;

  // Identify top mover across holdings > $5
  const significantHoldings: { symbol: string; pct7d: number }[] = [];
  if (solUsdValue > 5 && solChange7dPct !== null) {
    significantHoldings.push({ symbol: 'SOL', pct7d: solChange7dPct });
  }
  for (const t of tokenAccounts) {
    if ((t.usdValue || 0) > 5 && t.change7dPct !== null) {
      significantHoldings.push({ symbol: t.symbol, pct7d: t.change7dPct });
    }
  }
  significantHoldings.sort((a, b) => Math.abs(b.pct7d) - Math.abs(a.pct7d));
  const topMover = significantHoldings[0] || null;

  const stableUsd = tokenAccounts
    .filter((t) => STABLE_MINTS.has(t.mint))
    .reduce((acc, t) => acc + (t.usdValue || 0), 0);
  const altUsd = Math.max(0, tokensUsdTotal - stableUsd);

  const solSharePct = totalPortfolioUsd > 0 ? (solUsdValue / totalPortfolioUsd) * 100 : 0;
  const stableSharePct = totalPortfolioUsd > 0 ? (stableUsd / totalPortfolioUsd) * 100 : 0;
  const altSharePct = totalPortfolioUsd > 0 ? (altUsd / totalPortfolioUsd) * 100 : 0;

  const dirWord = portfolioPnl7dUsd >= 0 ? 'up' : 'down';
  const sign7d = portfolioPnl7dUsd >= 0 ? '+' : '-';
  const plainEnglishSummary = `Weekly Wallet Digest: Total holdings worth $${totalPortfolioUsd.toLocaleString(undefined, { maximumFractionDigits: 2 })} (${dirWord} ${sign7d}$${Math.abs(portfolioPnl7dUsd).toLocaleString(undefined, { maximumFractionDigits: 2 })} / ${portfolioPnl7dPct >= 0 ? '+' : ''}${portfolioPnl7dPct.toFixed(2)}% over 7d via CoinGecko)${
    topMover
      ? `, led by ${topMover.symbol} (${topMover.pct7d >= 0 ? '+' : ''}${topMover.pct7d.toFixed(1)}% 7d)`
      : ''
  }. ${
    emptyCloseableCount > 0
      ? `You also have +${reclaimableSol.toFixed(5)} SOL ($${reclaimableUsd.toFixed(2)}) in locked rent ready to reclaim from ${emptyCloseableCount} empty token account(s).`
      : 'Zero unused token accounts locking rent!'
  }`;

  const digest: WalletDigestSummary = {
    plainEnglishSummary,
    portfolioPnl24hUsd,
    portfolioPnl24hPct,
    portfolioPnl7dUsd,
    portfolioPnl7dPct,
    topMoverSymbol: topMover?.symbol ?? null,
    topMover7dPct: topMover?.pct7d ?? null,
    solSharePct,
    stableSharePct,
    altSharePct,
  };

  let hygieneScore = 100 - emptyCloseableCount * 6 - frozenEmptyCount * 10;
  hygieneScore = Math.max(35, Math.min(100, hygieneScore));

  const recentTxs: RecentTxItem[] = recentSigs.map((s) => ({
    signature: s.signature,
    slot: s.slot,
    blockTime: s.blockTime ?? null,
    status: s.err ? 'Failed' : 'Confirmed',
    errText: s.err ? JSON.stringify(s.err) : null,
    memo: s.memo ?? null,
  }));

  const cliCleanupScript =
    closeableList.length > 0
      ? [
          `# Safe Local Solana CLI Rent Recovery (${closeableList.length} empty account${closeableList.length > 1 ? 's' : ''} = ~${reclaimableSol.toFixed(5)} SOL)`,
          `# Run locally with official spl-token CLI — never share your seed phrase:`,
          ...closeableList.map((acct) => {
            const progFlag =
              acct.program === 'Token-2022'
                ? ` --program-id ${TOKEN_2022_PROGRAM_ID.toBase58()}`
                : '';
            return `spl-token close --address ${acct.pubkey}${progFlag} # Reclaims ${acct.rentSol.toFixed(5)} SOL (${acct.symbol})`;
          }),
        ].join('\n')
      : `# Clean wallet! 0 closeable zero-balance token accounts detected for ${address}.`;

  const tsCleanupScript = [
    `// Safe Batch Close via @solana/web3.js + @solana/spl-token (Max 20 instructions/tx for 1232-byte MTU)`,
    `import { PublicKey, Transaction } from '@solana/web3.js';`,
    `import { createCloseAccountInstruction, TOKEN_PROGRAM_ID, TOKEN_2022_PROGRAM_ID } from '@solana/spl-token';`,
    ``,
    `const owner = new PublicKey('${address}');`,
    `const emptyAccounts = [`,
    ...closeableList.map(
      (a) =>
        `  { pubkey: '${a.pubkey}', is2022: ${a.program === 'Token-2022'} }, // ${a.symbol} (${a.rentSol.toFixed(5)} SOL)`
    ),
    `];`,
    ``,
    `export function buildRentRecoveryTx(): Transaction {`,
    `  const tx = new Transaction();`,
    `  for (const item of emptyAccounts.slice(0, 20)) {`,
    `    tx.add(createCloseAccountInstruction(`,
    `      new PublicKey(item.pubkey),`,
    `      owner,`,
    `      owner,`,
    `      [],`,
    `      item.is2022 ? TOKEN_2022_PROGRAM_ID : TOKEN_PROGRAM_ID`,
    `    ));`,
    `  }`,
    `  return tx;`,
    `}`,
  ].join('\n');

  return {
    kind: 'wallet',
    address,
    cluster,
    discoveryMode,
    solBalance,
    solUsdPrice,
    solChange24hPct,
    solChange7dPct,
    solUsdValue,
    tokenAccounts,
    activeHoldingsCount,
    emptyCloseableCount,
    frozenEmptyCount,
    token2022Count,
    reclaimableSol,
    reclaimableUsd,
    totalPortfolioUsd,
    hygieneScore,
    digest,
    recentTxs,
    cliCleanupScript,
    tsCleanupScript,
    scannedAt: new Date().toLocaleTimeString(),
  };
}
