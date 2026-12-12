import type {
  CoinGeckoTokenIntel,
  CoinGeckoVenue,
  LongTailMover,
  OhlcCandle,
} from '../types/solana';

const CG_PUBLIC_BASE = 'https://api.coingecko.com/api/v3';
const CG_PRO_BASE = 'https://pro-api.coingecko.com/api/v3';

// Known Solana Mint -> CoinGecko ID fast-map (avoids extra round-trips for popular ecosystem assets)
export const MINT_TO_CG_ID: Record<string, string> = {
  So11111111111111111111111111111111111111112: 'solana',
  EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v: 'usd-coin',
  Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB: 'tether',
  DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263: 'bonk',
  JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN: 'jupiter-exchange-solana',
  '2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo': 'paypal-usd',
  mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So: 'msol',
  J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn: 'jito-staked-sol',
  bSo13r4TkiE4KumL71LsHTPpL2euBYLFx6h9HP3piy1: 'blazestake-staked-sol',
  rndrizKT3MK1iimdxRdWabcF7Zg7AR5T4nud4EkHBof: 'render-token',
  HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3: 'pyth-network',
  EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm: 'dogwifcoin',
  '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R': 'raydium',
  orcaEKTdK7LKz57vaAYr9QeNsVEPfiu6QeMU1kektZE: 'orca',
  hntyVP6YFm1Hg25TN9WGLqM12b8TQmcknKrdu1oxWux: 'helium',
  '85VBFQZC9TZkfaptBWjvUw7YbZjy52A6mjtPGjstQAmQ': 'wormhole',
  jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL: 'jito-governance-token',
  TNSRxcUxoT9xBG3de7PiJyTDYu7kskLqcpddxnEJAS6: 'tensor',
  MEW1gQWJ3nEXg2qgERiKu7FAFj79PHvQVREQUzScPP5: 'cat-in-a-dogs-world',
  KMNo3nJsBXfcpJTVhZcXLW7RmTwTt4GVFE7suUBo9sS: 'kamino',
  DriFtupJYLTosbwoN8koMbEYSx54aFAVLddWsbksjwg7: 'drift-protocol',
};

export const CG_ID_TO_MINT: Record<string, string> = Object.fromEntries(
  Object.entries(MINT_TO_CG_ID).map(([mint, id]) => [id, mint])
);

let runtimeApiKey = '';
let runtimeKeyMode: 'demo' | 'pro' = 'demo';

export function setCoinGeckoRuntimeKey(key: string, mode: 'demo' | 'pro' = 'demo') {
  runtimeApiKey = key.trim();
  runtimeKeyMode = mode;
}

export function getCoinGeckoRuntimeKey(): { key: string; mode: 'demo' | 'pro' } {
  return { key: runtimeApiKey, mode: runtimeKeyMode };
}

interface CacheEntry<T> {
  expiresAt: number;
  data: T;
}

const memCache = new Map<string, CacheEntry<any>>();

async function cgFetchCached<T>(pathAndQuery: string, ttlMs = 150_000): Promise<T> {
  const cacheKey = `cg_v2:${runtimeKeyMode}:${pathAndQuery}`;
  const now = Date.now();

  const mem = memCache.get(cacheKey);
  if (mem && mem.expiresAt > now) {
    return mem.data as T;
  }

  try {
    const raw = sessionStorage.getItem(cacheKey);
    if (raw) {
      const parsed: CacheEntry<T> = JSON.parse(raw);
      if (parsed.expiresAt > now) {
        memCache.set(cacheKey, parsed);
        return parsed.data;
      }
    }
  } catch {
    // sessionStorage unavailable
  }

  const isPro = Boolean(runtimeApiKey && runtimeKeyMode === 'pro');
  const baseUrl = isPro ? CG_PRO_BASE : CG_PUBLIC_BASE;
  const headers: Record<string, string> = { Accept: 'application/json' };

  if (runtimeApiKey) {
    headers[isPro ? 'x-cg-pro-api-key' : 'x-cg-demo-api-key'] = runtimeApiKey;
  }

  const res = await fetch(`${baseUrl}${pathAndQuery}`, { headers });
  if (!res.ok) {
    throw new Error(`CoinGecko HTTP ${res.status}`);
  }
  const data = (await res.json()) as T;

  const entry: CacheEntry<T> = { expiresAt: now + ttlMs, data };
  memCache.set(cacheKey, entry);
  try {
    sessionStorage.setItem(cacheKey, JSON.stringify(entry));
  } catch {
    // quota full
  }
  return data;
}

function computeVolatilityPct(prices: number[]): number | null {
  if (!prices || prices.length < 6) return null;
  const returns: number[] = [];
  for (let i = 1; i < prices.length; i++) {
    if (prices[i - 1] > 0 && prices[i] > 0) {
      returns.push((prices[i] - prices[i - 1]) / prices[i - 1]);
    }
  }
  if (returns.length < 4) return null;
  const mean = returns.reduce((a, b) => a + b, 0) / returns.length;
  const variance = returns.reduce((acc, r) => acc + Math.pow(r - mean, 2), 0) / returns.length;
  // Scale sample std-dev across 7-day window percentage swing
  return Number((Math.sqrt(variance * returns.length) * 100).toFixed(2));
}

export async function fetchCoinGeckoOhlc(cgId: string): Promise<OhlcCandle[]> {
  try {
    const raw = await cgFetchCached<number[][]>(
      `/coins/${encodeURIComponent(cgId)}/ohlc?vs_currency=usd&days=7`,
      300_000
    );
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((row) => Array.isArray(row) && row.length >= 5)
      .map((row) => ({
        timestamp: Number(row[0]),
        open: Number(row[1]),
        high: Number(row[2]),
        low: Number(row[3]),
        close: Number(row[4]),
      }));
  } catch {
    return [];
  }
}

export async function fetchCoinGeckoTokenByMint(
  mint: string
): Promise<CoinGeckoTokenIntel | null> {
  try {
    const knownId = MINT_TO_CG_ID[mint];
    const path = knownId
      ? `/coins/${encodeURIComponent(knownId)}?localization=false&tickers=true&market_data=true&community_data=false&developer_data=false&sparkline=true`
      : `/coins/solana/contract/${encodeURIComponent(mint)}`;

    const coin = await cgFetchCached<any>(path, 240_000);
    if (!coin || !coin.id) return null;

    const ohlc7d = await fetchCoinGeckoOhlc(coin.id);
    const md = coin.market_data || {};

    const rawTickers: any[] = Array.isArray(coin.tickers) ? coin.tickers : [];
    const validTickers = rawTickers.filter((t) => Number(t?.converted_volume?.usd) > 0);
    validTickers.sort(
      (a, b) => (Number(b?.converted_volume?.usd) || 0) - (Number(a?.converted_volume?.usd) || 0)
    );

    // Keyless public API returns trust_score: null for every ticker — treat null as "not provided", never as "untrusted"
    const trustDataAvailable = validTickers.some(
      (t) => t?.trust_score === 'green' || t?.trust_score === 'yellow' || t?.trust_score === 'red'
    );
    const trackedVenueCount = validTickers.length;
    const greenTrustVenueCount = validTickers.filter((t) => t?.trust_score === 'green').length;
    const anomalyVenueCount = validTickers.filter((t) => Boolean(t?.is_anomaly)).length;

    const spreads = validTickers
      .map((t) => Number(t?.bid_ask_spread_percentage))
      .filter((n) => Number.isFinite(n) && n > 0 && n < 50)
      .sort((a, b) => a - b);

    const medianSpreadPct =
      spreads.length > 0 ? Number(spreads[Math.floor(spreads.length / 2)].toFixed(3)) : null;

    const topVenues: CoinGeckoVenue[] = validTickers.slice(0, 6).map((t) => ({
      marketName: t?.market?.name || 'Exchange',
      pairLabel: `${String(t?.base || '').slice(0, 8)}/${String(t?.target || '').slice(0, 6)}`,
      lastUsd: Number(t?.converted_last?.usd ?? 0),
      volume24hUsd: Number(t?.converted_volume?.usd ?? 0),
      spreadPct:
        typeof t?.bid_ask_spread_percentage === 'number'
          ? Number(t.bid_ask_spread_percentage.toFixed(3))
          : null,
      trustScore:
        t?.trust_score === 'green' || t?.trust_score === 'yellow' || t?.trust_score === 'red'
          ? t.trust_score
          : 'unknown',
      isAnomaly: Boolean(t?.is_anomaly),
      tradeUrl: typeof t?.trade_url === 'string' ? t.trade_url : null,
    }));

    const sparklineRaw: number[] = Array.isArray(md?.sparkline_7d?.price)
      ? md.sparkline_7d.price.map(Number).filter(Number.isFinite)
      : ohlc7d.map((c) => c.close);

    const volatility7dPct = computeVolatilityPct(sparklineRaw);
    const mcap = typeof md?.market_cap?.usd === 'number' ? md.market_cap.usd : null;
    const fdv =
      typeof md?.fully_diluted_valuation?.usd === 'number'
        ? md.fully_diluted_valuation.usd
        : null;
    const ratio =
      typeof md?.market_cap_fdv_ratio === 'number'
        ? md.market_cap_fdv_ratio
        : mcap && fdv && fdv > 0
          ? Number((mcap / fdv).toFixed(3))
          : null;

    return {
      cgId: coin.id,
      symbol: String(coin.symbol || '').toUpperCase(),
      name: coin.name || coin.id,
      imageUrl: coin?.image?.large || coin?.image?.small,
      priceUsd: Number(md?.current_price?.usd ?? 0),
      marketCapUsd: mcap,
      marketCapRank: typeof coin?.market_cap_rank === 'number' ? coin.market_cap_rank : null,
      fdvUsd: fdv,
      mcapToFdvRatio: ratio,
      volume24hUsd: typeof md?.total_volume?.usd === 'number' ? md.total_volume.usd : null,
      high24hUsd: typeof md?.high_24h?.usd === 'number' ? md.high_24h.usd : null,
      low24hUsd: typeof md?.low_24h?.usd === 'number' ? md.low_24h.usd : null,
      change24hPct:
        typeof md?.price_change_percentage_24h === 'number'
          ? md.price_change_percentage_24h
          : null,
      change7dPct:
        typeof md?.price_change_percentage_7d === 'number' ? md.price_change_percentage_7d : null,
      change30dPct:
        typeof md?.price_change_percentage_30d === 'number'
          ? md.price_change_percentage_30d
          : null,
      athUsd: typeof md?.ath?.usd === 'number' ? md.ath.usd : null,
      athChangePct:
        typeof md?.ath_change_percentage?.usd === 'number' ? md.ath_change_percentage.usd : null,
      genesisDate: coin?.genesis_date || null,
      publicNotice:
        typeof coin?.public_notice === 'string' && coin.public_notice.trim()
          ? coin.public_notice.replace(/<[^>]+>/g, '')
          : null,
      categories: Array.isArray(coin?.categories) ? coin.categories.filter(Boolean).slice(0, 4) : [],
      greenTrustVenueCount,
      trustDataAvailable,
      trackedVenueCount,
      medianSpreadPct,
      anomalyVenueCount,
      topVenues,
      sparkline7d: sparklineRaw,
      ohlc7d,
      volatility7dPct,
    };
  } catch {
    // Graceful CoinGecko rate-limit fallback: reuse already-cached CoinGecko Solana ecosystem batch data
    // so rapid clicking across presets never falsely labels a CoinGecko-listed token as "unlisted"
    const knownId = MINT_TO_CG_ID[mint];
    if (knownId) {
      const radar = await fetchSolanaEcosystemRadar();
      const hit = radar.find((r) => r.cgId === knownId);
      if (hit) {
        const ratio =
          hit.marketCap > 0 && hit.fdv && hit.fdv > 0
            ? Number((hit.marketCap / hit.fdv).toFixed(3))
            : null;
        return {
          cgId: hit.cgId,
          symbol: hit.symbol,
          name: hit.name,
          imageUrl: hit.image || undefined,
          priceUsd: hit.currentPrice,
          marketCapUsd: hit.marketCap || null,
          marketCapRank: null,
          fdvUsd: hit.fdv,
          mcapToFdvRatio: ratio,
          volume24hUsd: hit.totalVolume || null,
          high24hUsd: null,
          low24hUsd: null,
          change24hPct: hit.change24hPct,
          change7dPct: hit.change7dPct,
          change30dPct: null,
          athUsd: null,
          athChangePct: hit.athChangePct,
          genesisDate: null,
          publicNotice: null,
          categories: ['Solana Ecosystem'],
          greenTrustVenueCount: 0,
          trustDataAvailable: false,
          trackedVenueCount: 1,
          medianSpreadPct: null,
          anomalyVenueCount: 0,
          topVenues: [],
          sparkline7d: hit.sparkline7d,
          ohlc7d: [],
          volatility7dPct: computeVolatilityPct(hit.sparkline7d),
        };
      }
    }
    return null;
  }
}

export async function fetchSolanaEcosystemRadar(): Promise<LongTailMover[]> {
  try {
    const rows = await cgFetchCached<any[]>(
      '/coins/markets?vs_currency=usd&category=solana-ecosystem&order=volume_desc&per_page=48&page=1&sparkline=true&price_change_percentage=24h,7d',
      180_000
    );
    if (!Array.isArray(rows)) return [];
    return rows.map((r) => ({
      cgId: r.id,
      symbol: String(r.symbol || '').toUpperCase(),
      name: r.name || r.id,
      image: r.image || '',
      currentPrice: Number(r.current_price ?? 0),
      marketCap: Number(r.market_cap ?? 0),
      fdv: typeof r.fully_diluted_valuation === 'number' ? r.fully_diluted_valuation : null,
      totalVolume: Number(r.total_volume ?? 0),
      change24hPct:
        typeof r.price_change_percentage_24h === 'number'
          ? r.price_change_percentage_24h
          : null,
      change7dPct:
        typeof r.price_change_percentage_7d_in_currency === 'number'
          ? r.price_change_percentage_7d_in_currency
          : null,
      athChangePct:
        typeof r.ath_change_percentage === 'number' ? r.ath_change_percentage : null,
      sparkline7d: Array.isArray(r?.sparkline_in_7d?.price)
        ? r.sparkline_in_7d.price.map(Number).filter(Number.isFinite)
        : [],
      knownSolanaMint: CG_ID_TO_MINT[r.id] || null,
    }));
  } catch {
    return [];
  }
}

export async function resolveSolanaMintForCgId(cgId: string): Promise<string | null> {
  if (CG_ID_TO_MINT[cgId]) return CG_ID_TO_MINT[cgId];
  try {
    const detail = await cgFetchCached<any>(
      `/coins/${encodeURIComponent(cgId)}?localization=false&tickers=false&market_data=false&community_data=false&developer_data=false`,
      600_000
    );
    const solMint = detail?.platforms?.solana || detail?.detail_platforms?.solana?.contract_address;
    if (typeof solMint === 'string' && solMint.trim().length >= 32) {
      CG_ID_TO_MINT[cgId] = solMint.trim();
      MINT_TO_CG_ID[solMint.trim()] = cgId;
      return solMint.trim();
    }
    return null;
  } catch {
    return null;
  }
}

export async function fetchWalletCoinGeckoChanges(
  mints: string[]
): Promise<Record<string, { priceUsd: number; change24hPct: number | null; change7dPct: number | null; image?: string; symbol?: string; name?: string }>> {
  const out: Record<
    string,
    { priceUsd: number; change24hPct: number | null; change7dPct: number | null; image?: string; symbol?: string; name?: string }
  > = {};

  // Leverage ecosystem radar single batch request first (covers SOL + top 48 Solana tokens WITH 24h & 7d changes!)
  const radar = await fetchSolanaEcosystemRadar();
  const byCgId = new Map<string, LongTailMover>();
  for (const r of radar) byCgId.set(r.cgId, r);

  const missingCgIds: string[] = [];
  for (const mint of mints) {
    const cgId = MINT_TO_CG_ID[mint];
    if (!cgId) continue;
    const hit = byCgId.get(cgId);
    if (hit) {
      out[mint] = {
        priceUsd: hit.currentPrice,
        change24hPct: hit.change24hPct,
        change7dPct: hit.change7dPct,
        image: hit.image,
        symbol: hit.symbol,
        name: hit.name,
      };
    } else {
      missingCgIds.push(cgId);
    }
  }

  if (missingCgIds.length > 0) {
    try {
      const uniqueIds = Array.from(new Set(missingCgIds)).join(',');
      const simple = await cgFetchCached<Record<string, any>>(
        `/simple/price?ids=${encodeURIComponent(uniqueIds)}&vs_currencies=usd&include_24hr_change=true`,
        120_000
      );
      for (const mint of mints) {
        const cgId = MINT_TO_CG_ID[mint];
        if (cgId && simple?.[cgId]?.usd && !out[mint]) {
          out[mint] = {
            priceUsd: Number(simple[cgId].usd),
            change24hPct:
              typeof simple[cgId].usd_24h_change === 'number'
                ? simple[cgId].usd_24h_change
                : null,
            change7dPct: null,
          };
        }
      }
    } catch {
      // Non-fatal fallback
    }
  }

  return out;
}

export interface SlippageSimulation {
  tradeUsd: number;
  priceImpactPct: number;
  spreadCostPct: number;
  totalFrictionPct: number;
  estimatedLossUsd: number;
  riskLevel: 'low' | 'moderate' | 'severe';
  plainAdvice: string;
}

export function simulatePreSwapExecution(
  tradeUsd: number,
  dexLiquidityUsd: number | null,
  medianSpreadPct: number | null
): SlippageSimulation {
  const safeTrade = Math.max(10, tradeUsd || 100);
  const spreadCostPct = medianSpreadPct !== null ? medianSpreadPct / 2 : 0.15;

  // Constant-product AMM approximation: single-side reserve ~50% of total pool USD liquidity
  const effectiveReserveUsd = dexLiquidityUsd && dexLiquidityUsd > 0 ? dexLiquidityUsd * 0.5 : 0;
  const priceImpactPct =
    effectiveReserveUsd > 0 ? (safeTrade / (effectiveReserveUsd + safeTrade)) * 100 : 12.5;

  const totalFrictionPct = Number((priceImpactPct + spreadCostPct).toFixed(2));
  const estimatedLossUsd = Number(((safeTrade * totalFrictionPct) / 100).toFixed(2));

  const riskLevel: SlippageSimulation['riskLevel'] =
    totalFrictionPct <= 1.0 ? 'low' : totalFrictionPct <= 4.0 ? 'moderate' : 'severe';

  const plainAdvice =
    !dexLiquidityUsd || dexLiquidityUsd <= 0
      ? 'No verified Solana DEX pool depth found — executing a market swap risks extreme slippage.'
      : riskLevel === 'low'
        ? `Healthy execution depth: a $${safeTrade.toLocaleString()} swap faces minimal ~${totalFrictionPct}% price impact + spread.`
        : riskLevel === 'moderate'
          ? `Noticeable slippage (~${totalFrictionPct}% / ~$${estimatedLossUsd}): consider splitting a $${safeTrade.toLocaleString()} order or using Jupiter limit/DCA.`
          : `High slippage trap (~${totalFrictionPct}% / ~$${estimatedLossUsd} lost immediately!): pool depth is too thin for a $${safeTrade.toLocaleString()} market swap.`;

  return {
    tradeUsd: safeTrade,
    priceImpactPct: Number(priceImpactPct.toFixed(2)),
    spreadCostPct: Number(spreadCostPct.toFixed(2)),
    totalFrictionPct,
    estimatedLossUsd,
    riskLevel,
    plainAdvice,
  };
}
