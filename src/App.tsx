import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Coins,
  Compass,
  Copy,
  Cpu,
  ExternalLink,
  Info,
  KeyRound,
  Layers,
  Loader2,
  Lock,
  RefreshCw,
  Scale,
  Search,
  Server,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Terminal,
  TrendingUp,
  Wallet,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_RPCS,
  fetchRpcTelemetry,
  inspectSolanaAddress,
} from './services/solanaInspector';
import {
  fetchSolanaEcosystemRadar,
  getCoinGeckoRuntimeKey,
  resolveSolanaMintForCgId,
  setCoinGeckoRuntimeKey,
  simulatePreSwapExecution,
} from './services/coingeckoService';
import { InteractiveCoinGeckoChart, MiniSparkline } from './components/MarketChart';
import type {
  AuditResult,
  LongTailMover,
  NetworkCluster,
  RpcTelemetry,
  TokenAuditResult,
  WalletAuditResult,
} from './types/solana';

const PRESETS = [
  {
    label: 'Toly.sol Wallet',
    tag: 'Weekly Digest + Rent',
    address: '86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY',
  },
  {
    label: 'BONK',
    tag: 'Official Notice Check',
    address: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
  },
  {
    label: 'PYUSD (PayPal)',
    tag: 'Token-2022 Risk Audit',
    address: '2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo',
  },
  {
    label: 'JUP (Jupiter)',
    tag: 'Unlock & Market Depth',
    address: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
  },
  {
    label: 'WIF (dogwifhat)',
    tag: 'Meme Liquidity Check',
    address: 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm',
  },
];

function formatUsd(val: number | null | undefined): string {
  if (val === null || val === undefined || Number.isNaN(val)) return '—';
  const abs = Math.abs(val);
  const sign = val < 0 ? '-' : '';
  if (abs >= 1_000_000_000) return `${sign}$${(abs / 1_000_000_000).toFixed(2)}B`;
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 1)
    return `${sign}$${abs.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  if (abs === 0) return '$0.00';
  return `${sign}$${abs.toPrecision(4)}`;
}

function formatPct(pct: number | null | undefined): string {
  if (pct === null || pct === undefined || Number.isNaN(pct)) return '—';
  return `${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%`;
}

function shorten(addr: string, chars = 6): string {
  if (!addr || addr.length <= chars * 2 + 2) return addr;
  return `${addr.slice(0, chars)}…${addr.slice(-chars)}`;
}

// Official CoinGecko Attribution Link Component (follows brand.coingecko.com/resources/attribution-guide)
function CoinGeckoAttribution({ label = 'Data provided by CoinGecko' }: { label?: string }) {
  return (
    <a
      href="https://www.coingecko.com/en/api"
      target="_blank"
      rel="noreferrer"
      className="link-ext"
      style={{
        fontSize: 11.5,
        fontWeight: 600,
        color: '#8cc63f',
        background: 'rgba(140, 198, 63, 0.1)',
        border: '1px solid rgba(140, 198, 63, 0.28)',
        padding: '3px 9px',
        borderRadius: 999,
      }}
    >
      🦎 {label} <ExternalLink size={10} />
    </a>
  );
}

export default function App() {
  const [cluster, setCluster] = useState<NetworkCluster>('mainnet-beta');
  const [customRpc, setCustomRpc] = useState<string>('');
  const [showRpcInput, setShowRpcInput] = useState<boolean>(false);

  const [showCgKeyModal, setShowCgKeyModal] = useState<boolean>(false);
  const [cgKeyInput, setCgKeyInput] = useState<string>(getCoinGeckoRuntimeKey().key);
  const [cgKeyMode, setCgKeyMode] = useState<'demo' | 'pro'>(getCoinGeckoRuntimeKey().mode);

  const [telemetry, setTelemetry] = useState<RpcTelemetry | null>(null);
  const [query, setQuery] = useState<string>(PRESETS[0].address);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AuditResult | null>(null);

  // Live CoinGecko Long-Tail Solana Radar
  const [showRadar, setShowRadar] = useState<boolean>(false);
  const [radarItems, setRadarItems] = useState<LongTailMover[]>([]);
  const [radarLoading, setRadarLoading] = useState<boolean>(false);
  const [radarFilter, setRadarFilter] = useState<'longtail' | 'movers' | 'all'>('longtail');
  const [resolvingCgId, setResolvingCgId] = useState<string | null>(null);

  const [accountFilter, setAccountFilter] = useState<'all' | 'empty' | 'active'>('all');
  const [codeTab, setCodeTab] = useState<'cli' | 'ts'>('cli');
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const [showEngineModal, setShowEngineModal] = useState<boolean>(false);

  const activeEndpoint = customRpc.trim() || DEFAULT_RPCS[cluster];

  const refreshTelemetry = async (ep = activeEndpoint, cl = cluster) => {
    const t = await fetchRpcTelemetry(ep, cl);
    setTelemetry(t);
  };

  const runScan = async (targetAddress: string, ep = activeEndpoint, cl = cluster) => {
    if (!targetAddress.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const [audit] = await Promise.all([
        inspectSolanaAddress(targetAddress, ep, cl),
        refreshTelemetry(ep, cl),
      ]);
      setResult(audit);
      setAccountFilter('all');
    } catch (err: any) {
      setError(err?.message || 'Failed to inspect Solana address on current RPC endpoint.');
    } finally {
      setLoading(false);
    }
  };

  const loadRadar = async () => {
    setRadarLoading(true);
    const items = await fetchSolanaEcosystemRadar();
    setRadarItems(items);
    setRadarLoading(false);
  };

  useEffect(() => {
    runScan(PRESETS[0].address, DEFAULT_RPCS['mainnet-beta'], 'mainnet-beta');
    loadRadar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleClusterSwitch = (nextCluster: NetworkCluster) => {
    setCluster(nextCluster);
    setCustomRpc('');
    const ep = DEFAULT_RPCS[nextCluster];
    refreshTelemetry(ep, nextCluster);
    if (query.trim()) {
      runScan(query, ep, nextCluster);
    }
  };

  const handleRadarInspect = async (item: LongTailMover) => {
    setResolvingCgId(item.cgId);
    setError(null);
    try {
      const mint = item.knownSolanaMint || (await resolveSolanaMintForCgId(item.cgId));
      if (!mint) {
        setError(
          `${item.name} (${item.symbol}) is native L1 SOL or has no SPL contract address — inspect a token mint or wallet instead.`
        );
        return;
      }
      setQuery(mint);
      setShowRadar(false);
      await runScan(mint);
    } finally {
      setResolvingCgId(null);
    }
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedText(label);
    setTimeout(() => setCopiedText(null), 1800);
  };

  const explorerClusterParam = cluster === 'devnet' ? '?cluster=devnet' : '';

  const filteredRadar = radarItems.filter((item) => {
    if (item.cgId === 'solana') return radarFilter === 'all';
    if (radarFilter === 'longtail') return item.marketCap > 0 && item.marketCap < 350_000_000;
    if (radarFilter === 'movers') return Math.abs(item.change24hPct || 0) >= 3.5;
    return true;
  });

  return (
    <div className="app-shell">
      {/* Live Network & CoinGecko Attribution Telemetry Bar */}
      <div className="telemetry-bar">
        <div className="telemetry-group">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <span className={`status-dot ${telemetry?.healthy === false ? 'warn' : ''}`} />
            <strong style={{ color: '#f3f6fc' }}>
              {cluster === 'mainnet-beta' ? 'Solana Mainnet-Beta' : 'Solana Devnet'}
            </strong>
          </span>
          {telemetry && telemetry.slot > 0 && (
            <>
              <span className="mono">Slot #{telemetry.slot.toLocaleString()}</span>
              {telemetry.tps && (
                <span className="mono" style={{ color: '#14f195' }}>
                  <Zap size={12} style={{ verticalAlign: 'middle', marginRight: 3 }} />
                  {telemetry.tps.toLocaleString()} TPS
                </span>
              )}
              <span className="mono">{telemetry.latencyMs} ms</span>
            </>
          )}
          <CoinGeckoAttribution label="Price & market data by CoinGecko" />
        </div>

        <div className="telemetry-group">
          <button
            type="button"
            className={`btn-ghost ${cluster === 'mainnet-beta' ? 'active' : ''}`}
            onClick={() => handleClusterSwitch('mainnet-beta')}
          >
            Mainnet
          </button>
          <button
            type="button"
            className={`btn-ghost ${cluster === 'devnet' ? 'active' : ''}`}
            onClick={() => handleClusterSwitch('devnet')}
          >
            Devnet
          </button>
          <button
            type="button"
            className={`btn-ghost ${cgKeyInput ? 'active' : ''}`}
            onClick={() => setShowCgKeyModal((v) => !v)}
          >
            <KeyRound size={13} />
            {cgKeyInput ? 'CG Key Active' : 'CG API Key'}
          </button>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => setShowRpcInput((v) => !v)}
          >
            <Server size={13} />
            {customRpc ? 'Custom RPC' : 'RPC'}
          </button>
        </div>
      </div>

      {showCgKeyModal && (
        <div className="panel-card" style={{ padding: 16, marginBottom: 18 }}>
          <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginBottom: 10 }}>
            <strong>Optional Runtime CoinGecko API Key</strong> (stored only in browser session —
            never committed to git. SolGuard works out of the box with CoinGecko public endpoints +
            smart caching).
          </div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <select
              value={cgKeyMode}
              onChange={(e) => setCgKeyMode(e.target.value as 'demo' | 'pro')}
              className="btn-ghost"
              style={{ height: 40, background: '#06080f' }}
            >
              <option value="demo">Demo Key (x-cg-demo-api-key)</option>
              <option value="pro">Analyst / Pro Key (x-cg-pro-api-key)</option>
            </select>
            <input
              className="search-input"
              style={{ padding: '9px 14px', fontSize: 13, flex: 1 }}
              type="password"
              placeholder="Paste optional CoinGecko Demo or Analyst API key..."
              value={cgKeyInput}
              onChange={(e) => setCgKeyInput(e.target.value)}
            />
            <button
              type="button"
              className="btn-primary"
              style={{ height: 40, padding: '0 18px', fontSize: 13 }}
              onClick={() => {
                setCoinGeckoRuntimeKey(cgKeyInput, cgKeyMode);
                setShowCgKeyModal(false);
                loadRadar();
                runScan(query);
              }}
            >
              Save Session Key
            </button>
          </div>
        </div>
      )}

      {showRpcInput && (
        <div className="panel-card" style={{ padding: 16, marginBottom: 18 }}>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <input
              className="search-input"
              style={{ padding: '10px 14px', fontSize: 13 }}
              placeholder="Paste optional custom Helius / QuickNode RPC URL for full owner-indexed Mainnet scans..."
              value={customRpc}
              onChange={(e) => setCustomRpc(e.target.value)}
            />
            <button
              type="button"
              className="btn-primary"
              style={{ height: 40, padding: '0 18px', fontSize: 13 }}
              onClick={() => runScan(query, customRpc.trim() || DEFAULT_RPCS[cluster], cluster)}
            >
              Apply RPC
            </button>
          </div>
        </div>
      )}

      {/* Brand Header */}
      <header className="nav-header">
        <div className="brand">
          <div className="brand-logo">
            <Shield size={22} />
          </div>
          <div>
            <div className="brand-title">
              SolGuard <span style={{ fontSize: 13, color: '#14f195' }}>v2.0</span>
              <span className="badge-pill">Zero-Connect Safety Companion</span>
              <span className="badge-pill purple">CoinGecko + Solana On-Chain</span>
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
              Plain-English Pre-Swap Token Check, Weekly Wallet PnL Digest &amp; Locked Rent Recovery
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            id="radar-toggle-btn"
            type="button"
            className={`btn-ghost ${showRadar ? 'active' : ''}`}
            onClick={() => setShowRadar((v) => !v)}
          >
            <Compass size={14} color="#14f195" />
            {showRadar ? 'Hide Long-Tail Radar' : 'Long-Tail Solana Radar'}
          </button>
          <button
            id="engine-code-btn"
            type="button"
            className={`btn-ghost ${showEngineModal ? 'active' : ''}`}
            onClick={() => setShowEngineModal((v) => !v)}
          >
            <Cpu size={14} />
            {showEngineModal ? 'Hide Engine Code' : 'Hybrid Engine'}
          </button>
          <a
            className="btn-ghost"
            href="https://github.com/alimozafari/solguard"
            target="_blank"
            rel="noreferrer"
            style={{ textDecoration: 'none' }}
          >
            <Terminal size={14} />
            GitHub
          </a>
        </div>
      </header>

      {showEngineModal && (
        <section
          id="engine-code-panel"
          className="panel-card"
          style={{ borderColor: 'rgba(153, 69, 255, 0.45)' }}
        >
          <div className="panel-header">
            <div className="panel-title">
              <Cpu size={18} color="#9945ff" />
              Hybrid Solana PDA + CoinGecko Market Cross-Audit Engine
            </div>
            <span className="badge-pill purple">Zero API Keys Required · Smart TTL Cache</span>
          </div>
          <pre className="code-block" style={{ fontSize: 12 }}>{`// Cross-audits live Solana Mint Bytecode (SPL + Token-2022) against CoinGecko v3 Market/OHLC/Venues:
const [acctResp, cgIntel] = await Promise.all([
  rpcCall(endpoint, 'getAccountInfo', [mint, { encoding: 'jsonParsed' }]),
  fetchCoinGeckoTokenByMint(mint), // /coins/solana/contract/{mint} + /coins/{id}/ohlc?days=7 (cached)
]);
// Keyless Wallet Fallback: bypasses Mainnet HTTP 403 on getTokenAccountsByOwner via 5-batch ATA PDAs
const [pda] = PublicKey.findProgramAddressSync([owner.toBuffer(), prog.toBuffer(), mint.toBuffer()], ATA_PROGRAM_ID);`}</pre>
        </section>
      )}

      {/* Live CoinGecko Long-Tail Solana Ecosystem Radar Drawer */}
      {showRadar && (
        <section id="longtail-radar-panel" className="panel-card" style={{ borderColor: 'rgba(20, 241, 149, 0.4)' }}>
          <div className="panel-header">
            <div>
              <div className="panel-title">
                <Compass size={19} color="#14f195" />
                Live Solana Long-Tail Token Radar
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                Discover active Solana ecosystem tokens and run a 1-click Pre-Swap On-Chain +
                Market Safety Check before buying.
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`btn-ghost ${radarFilter === 'longtail' ? 'active' : ''}`}
                onClick={() => setRadarFilter('longtail')}
              >
                Long-Tail (&lt;$350M MCap)
              </button>
              <button
                type="button"
                className={`btn-ghost ${radarFilter === 'movers' ? 'active' : ''}`}
                onClick={() => setRadarFilter('movers')}
              >
                Big 24h Movers
              </button>
              <button
                type="button"
                className={`btn-ghost ${radarFilter === 'all' ? 'active' : ''}`}
                onClick={() => setRadarFilter('all')}
              >
                All Solana ({radarItems.length})
              </button>
              <CoinGeckoAttribution />
            </div>
          </div>

          {radarLoading ? (
            <div style={{ padding: 20, color: 'var(--text-secondary)' }}>
              Loading live Solana ecosystem movers from CoinGecko...
            </div>
          ) : (
            <div className="data-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Token</th>
                    <th>Price</th>
                    <th>24h</th>
                    <th>7d</th>
                    <th>7D Trend</th>
                    <th>Market Cap / Vol</th>
                    <th>Pre-Swap Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRadar.slice(0, 10).map((item) => (
                    <tr key={item.cgId}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          {item.image && (
                            <img
                              src={item.image}
                              alt={item.symbol}
                              style={{ width: 26, height: 26, borderRadius: '50%' }}
                            />
                          )}
                          <div>
                            <div style={{ fontWeight: 700 }}>{item.symbol}</div>
                            <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                              {item.name}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="mono">{formatUsd(item.currentPrice)}</td>
                      <td
                        className="mono"
                        style={{
                          color: (item.change24hPct ?? 0) >= 0 ? '#14f195' : '#f87171',
                        }}
                      >
                        {formatPct(item.change24hPct)}
                      </td>
                      <td
                        className="mono"
                        style={{
                          color: (item.change7dPct ?? 0) >= 0 ? '#14f195' : '#f87171',
                        }}
                      >
                        {formatPct(item.change7dPct)}
                      </td>
                      <td>
                        <MiniSparkline
                          prices={item.sparkline7d.slice(-42)}
                          positive={(item.change7dPct ?? 0) >= 0}
                        />
                      </td>
                      <td className="mono" style={{ fontSize: 12 }}>
                        <div>MCap: {formatUsd(item.marketCap)}</div>
                        <div style={{ color: 'var(--text-muted)' }}>
                          24h Vol: {formatUsd(item.totalVolume)}
                        </div>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn-ghost"
                          disabled={resolvingCgId === item.cgId}
                          onClick={() => handleRadarInspect(item)}
                        >
                          <Shield size={13} color="#14f195" />
                          {resolvingCgId === item.cgId ? 'Resolving…' : 'Pre-Swap Check'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Hero Search & 1-Click Live Mainnet Presets */}
      <section className="hero-card">
        <h1 className="hero-headline">
          Check Any Solana Token Before You Swap — Or Digest Your Wallet in Seconds
        </h1>
        <p className="hero-subtitle">
          Paste any Solana token or wallet for a plain-English safety answer: cross-auditing live{' '}
          <strong style={{ color: '#f3f6fc' }}>CoinGecko 7-day OHLC, spread &amp; unlock dilution</strong>{' '}
          with <strong style={{ color: '#f3f6fc' }}>on-chain SPL / Token-2022 permissions</strong>{' '}
          and <strong style={{ color: '#f3f6fc' }}>reclaimable SOL rent</strong>—zero wallet connect required.
        </p>

        <form
          className="search-row"
          onSubmit={(e) => {
            e.preventDefault();
            runScan(query);
          }}
        >
          <div className="search-input-wrap">
            <Search size={18} className="search-icon" />
            <input
              id="solana-address-input"
              className="search-input"
              placeholder="Paste any Solana Wallet address, SPL Token Mint, or Token-2022 Mint..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <button id="inspect-btn" type="submit" className="btn-primary" disabled={loading}>
            {loading ? <Loader2 size={18} className="spin" /> : <Sparkles size={18} />}
            {loading ? 'Auditing Live…' : 'Run Safety Check'}
          </button>
        </form>

        <div className="presets-section">
          <span className="preset-label">Try 1-Click Live Scans:</span>
          {PRESETS.map((p) => (
            <button
              key={p.address}
              type="button"
              className="preset-chip"
              onClick={() => {
                setQuery(p.address);
                runScan(p.address);
              }}
            >
              <strong style={{ color: '#f3f6fc' }}>{p.label}</strong>
              <span style={{ color: 'var(--sol-green)', fontSize: 11 }}>· {p.tag}</span>
            </button>
          ))}
        </div>
      </section>

      {error && (
        <div className="error-banner">
          <strong>Inspection Notice:</strong> {error}
        </div>
      )}

      {result && result.kind === 'wallet' && (
        <WalletAuditView
          data={result}
          explorerClusterParam={explorerClusterParam}
          accountFilter={accountFilter}
          setAccountFilter={setAccountFilter}
          codeTab={codeTab}
          setCodeTab={setCodeTab}
          copiedText={copiedText}
          copyToClipboard={copyToClipboard}
          onInspectToken={(mint) => {
            setQuery(mint);
            runScan(mint);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      )}

      {result && result.kind === 'token' && (
        <TokenAuditView
          data={result}
          explorerClusterParam={explorerClusterParam}
          copiedText={copiedText}
          copyToClipboard={copyToClipboard}
        />
      )}

      {/* Footer Attribution & Architecture Card */}
      <section className="panel-card" style={{ marginTop: 28 }}>
        <div className="panel-header" style={{ marginBottom: 10 }}>
          <div className="panel-title">
            <Cpu size={18} color="#14f195" />
            How SolGuard v2.0 Combines CoinGecko Market Data with Solana Bytecode
          </div>
          <CoinGeckoAttribution label="Data provided by CoinGecko" />
        </div>
        <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.65 }}>
          Market numbers alone cannot detect a <code className="mono">Token-2022 permanentDelegate</code>{' '}
          drain risk, and on-chain mint bytes alone cannot warn you about a 90% FDV unlock overhang
          or thin bid-ask spread. SolGuard fuses{' '}
          <strong style={{ color: '#f3f6fc' }}>CoinGecko v3 price, 7D OHLC, venue trust &amp; dilution metrics</strong>{' '}
          with <strong style={{ color: '#f3f6fc' }}>keyless Solana RPC PDA &amp; extension inspection</strong>{' '}
          into one plain-English answer anyone can understand before swapping.
        </p>
      </section>
    </div>
  );
}

function WalletAuditView({
  data,
  explorerClusterParam,
  accountFilter,
  setAccountFilter,
  codeTab,
  setCodeTab,
  copiedText,
  copyToClipboard,
  onInspectToken,
}: {
  data: WalletAuditResult;
  explorerClusterParam: string;
  accountFilter: 'all' | 'empty' | 'active';
  setAccountFilter: (f: 'all' | 'empty' | 'active') => void;
  codeTab: 'cli' | 'ts';
  setCodeTab: (t: 'cli' | 'ts') => void;
  copiedText: string | null;
  copyToClipboard: (text: string, label: string) => void;
  onInspectToken: (mint: string) => void;
}) {
  const filteredAccounts = data.tokenAccounts.filter((t) => {
    if (accountFilter === 'empty') return t.isCloseableEmpty;
    if (accountFilter === 'active') return t.uiAmount > 0;
    return true;
  });

  const pnl7dPositive = data.digest.portfolioPnl7dUsd >= 0;

  return (
    <div>
      {/* Plain-English Weekly Wallet Digest Banner */}
      <div
        className="panel-card"
        style={{
          borderColor: 'rgba(20, 241, 149, 0.38)',
          background: 'linear-gradient(135deg, rgba(20, 241, 149, 0.08), rgba(15, 20, 35, 0.92))',
          marginBottom: 18,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
            marginBottom: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <TrendingUp size={19} color="#14f195" />
            <strong style={{ fontSize: 15.5 }}>Plain-English Weekly Wallet Digest</strong>
            <span className="badge-pill">{data.discoveryMode}</span>
          </div>
          <CoinGeckoAttribution label="Price data by CoinGecko" />
        </div>

        <p style={{ fontSize: 14.5, color: '#f3f6fc', lineHeight: 1.6, marginBottom: 14 }}>
          {data.digest.plainEnglishSummary}
        </p>

        {/* Visual Portfolio Allocation Bar */}
        <div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: 12,
              color: 'var(--text-secondary)',
              marginBottom: 6,
              flexWrap: 'wrap',
              gap: 8,
            }}
          >
            <span>
              <strong style={{ color: '#9945ff' }}>●</strong> Native SOL:{' '}
              {data.digest.solSharePct.toFixed(1)}%
            </span>
            <span>
              <strong style={{ color: '#00d1ff' }}>●</strong> Stablecoins:{' '}
              {data.digest.stableSharePct.toFixed(1)}%
            </span>
            <span>
              <strong style={{ color: '#14f195' }}>●</strong> Ecosystem Tokens:{' '}
              {data.digest.altSharePct.toFixed(1)}%
            </span>
            <span className="mono">
              Wallet: {shorten(data.address, 6)}{' '}
              <a
                className="link-ext"
                href={`https://solscan.io/account/${data.address}${explorerClusterParam}`}
                target="_blank"
                rel="noreferrer"
              >
                Solscan <ExternalLink size={11} />
              </a>
            </span>
          </div>
          <div
            style={{
              height: 9,
              borderRadius: 999,
              background: 'rgba(255,255,255,0.06)',
              overflow: 'hidden',
              display: 'flex',
            }}
          >
            <div style={{ width: `${data.digest.solSharePct}%`, background: '#9945ff' }} />
            <div style={{ width: `${data.digest.stableSharePct}%`, background: '#00d1ff' }} />
            <div style={{ width: `${data.digest.altSharePct}%`, background: '#14f195' }} />
          </div>
        </div>
      </div>

      {/* Top 4 KPI Stat Cards */}
      <div className="grid-4">
        <div className="stat-card">
          <div className="stat-label">
            <span>Total Portfolio Value</span>
            <Wallet size={15} color="#00d1ff" />
          </div>
          <div className="stat-value mono">{formatUsd(data.totalPortfolioUsd)}</div>
          <div className="stat-sub">
            {data.solBalance.toFixed(3)} SOL (@ {formatUsd(data.solUsdPrice)})
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-label">
            <span>7-Day Wallet PnL</span>
            <BarChart3 size={15} color={pnl7dPositive ? '#14f195' : '#f87171'} />
          </div>
          <div
            className="stat-value mono"
            style={{ color: pnl7dPositive ? '#14f195' : '#f87171' }}
          >
            {data.digest.portfolioPnl7dUsd >= 0 ? '+' : ''}
            {formatUsd(data.digest.portfolioPnl7dUsd)}
          </div>
          <div className="stat-sub">
            7d: {formatPct(data.digest.portfolioPnl7dPct)} · 24h:{' '}
            {formatPct(data.digest.portfolioPnl24hPct)}
          </div>
        </div>

        <div className="stat-card highlight">
          <div className="stat-label">
            <span style={{ color: '#14f195', fontWeight: 700 }}>Reclaimable Locked Rent</span>
            <RefreshCw size={15} color="#14f195" />
          </div>
          <div className="stat-value mono" style={{ color: '#14f195' }}>
            +{data.reclaimableSol.toFixed(5)} SOL
          </div>
          <div className="stat-sub">
            {formatUsd(data.reclaimableUsd)} in {data.emptyCloseableCount} empty closeable ATA
            {data.emptyCloseableCount === 1 ? '' : 's'}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-label">
            <span>Wallet Hygiene Score</span>
            <ShieldCheck size={15} color="#14f195" />
          </div>
          <div className="stat-value mono" style={{ color: '#14f195' }}>
            {data.hygieneScore} / 100
          </div>
          <div className="stat-sub">
            {data.tokenAccounts.length} accounts ({data.token2022Count} Token-2022)
          </div>
        </div>
      </div>

      {/* Token Accounts Table with CoinGecko 24h & 7d Movers */}
      <div className="panel-card">
        <div className="panel-header">
          <div className="panel-title">
            <Layers size={18} color="#9945ff" />
            Holdings, Movers &amp; Empty Rent Accounts
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`btn-ghost ${accountFilter === 'all' ? 'active' : ''}`}
              onClick={() => setAccountFilter('all')}
            >
              All ({data.tokenAccounts.length})
            </button>
            <button
              type="button"
              className={`btn-ghost ${accountFilter === 'empty' ? 'active' : ''}`}
              onClick={() => setAccountFilter('empty')}
            >
              Empty / Reclaimable ({data.emptyCloseableCount})
            </button>
            <button
              type="button"
              className={`btn-ghost ${accountFilter === 'active' ? 'active' : ''}`}
              onClick={() => setAccountFilter('active')}
            >
              Active Holdings ({data.activeHoldingsCount})
            </button>
          </div>
        </div>

        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Asset</th>
                <th>Program</th>
                <th>Balance</th>
                <th>USD Value</th>
                <th>24h / 7d Move</th>
                <th>Locked Rent</th>
                <th>Pre-Swap Audit</th>
              </tr>
            </thead>
            <tbody>
              {filteredAccounts.map((acct) => (
                <tr key={acct.pubkey}>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                      {acct.logoUrl && (
                        <img
                          src={acct.logoUrl}
                          alt={acct.symbol}
                          style={{ width: 24, height: 24, borderRadius: '50%' }}
                        />
                      )}
                      <div>
                        <div style={{ fontWeight: 700 }}>{acct.symbol}</div>
                        <div className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                          ATA: {shorten(acct.pubkey, 4)}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span className={`badge-pill ${acct.program === 'Token-2022' ? 'purple' : ''}`}>
                      {acct.program}
                    </span>
                  </td>
                  <td className="mono">
                    {acct.uiAmount === 0
                      ? '0'
                      : acct.uiAmount.toLocaleString(undefined, { maximumFractionDigits: 4 })}
                  </td>
                  <td className="mono">{formatUsd(acct.usdValue)}</td>
                  <td className="mono" style={{ fontSize: 12 }}>
                    <span
                      style={{
                        color: (acct.change24hPct ?? 0) >= 0 ? '#14f195' : '#f87171',
                      }}
                    >
                      {formatPct(acct.change24hPct)}
                    </span>
                    {acct.change7dPct !== null && (
                      <span style={{ color: 'var(--text-muted)', marginLeft: 6 }}>
                        ({formatPct(acct.change7dPct)} 7d)
                      </span>
                    )}
                  </td>
                  <td className="mono" style={{ color: acct.isCloseableEmpty ? '#14f195' : '' }}>
                    {acct.rentSol.toFixed(5)} SOL{' '}
                    {acct.isCloseableEmpty && (
                      <span className="badge-pill" style={{ marginLeft: 4 }}>
                        Reclaim
                      </span>
                    )}
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={() => onInspectToken(acct.mint)}
                    >
                      <Shield size={12} />
                      Check Token
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Safe Local Rent Cleanup Script + Recent Transactions */}
      <div className="grid-2">
        <div className="panel-card" style={{ marginBottom: 0 }}>
          <div className="panel-header">
            <div className="panel-title">
              <Terminal size={18} color="#14f195" />
              Safe Local Rent Recovery Generator
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className={`btn-ghost ${codeTab === 'cli' ? 'active' : ''}`}
                onClick={() => setCodeTab('cli')}
              >
                Solana CLI
              </button>
              <button
                type="button"
                className={`btn-ghost ${codeTab === 'ts' ? 'active' : ''}`}
                onClick={() => setCodeTab('ts')}
              >
                @solana/spl-token SDK
              </button>
              <button
                type="button"
                className="btn-ghost"
                onClick={() =>
                  copyToClipboard(
                    codeTab === 'cli' ? data.cliCleanupScript : data.tsCleanupScript,
                    'script'
                  )
                }
              >
                <Copy size={12} />
                {copiedText === 'script' ? 'Copied!' : 'Copy'}
              </button>
            </div>
          </div>
          <pre className="code-block">
            {codeTab === 'cli' ? data.cliCleanupScript : data.tsCleanupScript}
          </pre>
        </div>

        <div className="panel-card" style={{ marginBottom: 0 }}>
          <div className="panel-header">
            <div className="panel-title">
              <Activity size={18} color="#00d1ff" />
              Recent On-Chain Signatures
            </div>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              Scanned at {data.scannedAt}
            </span>
          </div>
          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Signature</th>
                  <th>Slot</th>
                  <th>Status</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {data.recentTxs.map((tx) => (
                  <tr key={tx.signature}>
                    <td className="mono">
                      <a
                        className="link-ext"
                        href={`https://solscan.io/tx/${tx.signature}${explorerClusterParam}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {shorten(tx.signature, 6)} <ExternalLink size={11} />
                      </a>
                    </td>
                    <td className="mono">{tx.slot.toLocaleString()}</td>
                    <td>
                      <span className={`badge-pill ${tx.status === 'Failed' ? 'danger' : ''}`}>
                        {tx.status}
                      </span>
                    </td>
                    <td style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      {tx.blockTime ? new Date(tx.blockTime * 1000).toLocaleDateString() : 'Recent'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

function TokenAuditView({
  data,
  explorerClusterParam,
  copiedText,
  copyToClipboard,
}: {
  data: TokenAuditResult;
  explorerClusterParam: string;
  copiedText: string | null;
  copyToClipboard: (text: string, label: string) => void;
}) {
  const [tradeSizeUsd, setTradeSizeUsd] = useState<number>(1000);

  const ringClass =
    data.securityScore >= 80 ? '' : data.securityScore >= 50 ? 'warn' : 'danger';

  const cg = data.coingecko;
  const sim = simulatePreSwapExecution(
    tradeSizeUsd,
    data.liquidityUsd,
    cg?.medianSpreadPct ?? null
  );

  return (
    <div>
      {/* Token Plain-English Pre-Swap Verdict Hero */}
      <div
        className="panel-card"
        style={{
          borderColor:
            data.verdict === 'LOW RISK'
              ? 'rgba(20, 241, 149, 0.4)'
              : data.verdict === 'MODERATE CAUTION'
                ? 'rgba(245, 158, 11, 0.4)'
                : 'rgba(239, 68, 68, 0.45)',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 20,
            marginBottom: 16,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            {data.logoUrl ? (
              <img
                src={data.logoUrl}
                alt={data.symbol}
                style={{
                  width: 54,
                  height: 54,
                  borderRadius: '50%',
                  border: '1px solid rgba(255,255,255,0.15)',
                }}
              />
            ) : (
              <div className="brand-logo" style={{ width: 54, height: 54, borderRadius: '50%' }}>
                <ShieldAlert size={26} />
              </div>
            )}

            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <h2 style={{ fontSize: 22, fontWeight: 800 }}>
                  {data.name} ({data.symbol})
                </h2>
                <span className={`badge-pill ${data.program === 'Token-2022' ? 'purple' : ''}`}>
                  {data.program}
                </span>
                <span
                  className={`badge-pill ${
                    data.verdict === 'LOW RISK'
                      ? ''
                      : data.verdict === 'MODERATE CAUTION'
                        ? 'amber'
                        : 'danger'
                  }`}
                >
                  {data.verdict}
                </span>
                {cg?.marketCapRank && (
                  <span className="badge-pill">CoinGecko Rank #{cg.marketCapRank}</span>
                )}
              </div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  marginTop: 6,
                  flexWrap: 'wrap',
                }}
              >
                <span className="mono" style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                  Mint: {data.mint}
                </span>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => copyToClipboard(data.mint, 'mint')}
                >
                  <Copy size={12} />
                  {copiedText === 'mint' ? 'Copied!' : 'Copy'}
                </button>
                <a
                  className="link-ext"
                  style={{ fontSize: 12.5 }}
                  href={`https://solscan.io/token/${data.mint}${explorerClusterParam}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Solscan <ExternalLink size={12} />
                </a>
                {cg && (
                  <a
                    className="link-ext"
                    style={{ fontSize: 12.5 }}
                    href={`https://www.coingecko.com/en/coins/${cg.cgId}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    CoinGecko Page <ExternalLink size={12} />
                  </a>
                )}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 11.5, color: 'var(--text-muted)', fontWeight: 700 }}>
                COMPOSITE SAFETY SCORE
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                Solana Bytecode + CoinGecko Depth
              </div>
            </div>
            <div className={`score-ring mono ${ringClass}`}>{data.securityScore}</div>
          </div>
        </div>

        {/* Plain-English Consumer Answer Box */}
        <div
          style={{
            padding: '13px 16px',
            borderRadius: 12,
            background: 'rgba(255,255,255,0.035)',
            border: '1px solid rgba(255,255,255,0.08)',
            fontSize: 14,
            lineHeight: 1.58,
            color: '#f3f6fc',
          }}
        >
          <strong style={{ color: '#14f195', marginRight: 6 }}>Plain-English Answer:</strong>
          {data.plainEnglishVerdict}
        </div>
      </div>

      {/* 4 Market & Supply KPI Cards */}
      <div className="grid-4">
        <div className="stat-card">
          <div className="stat-label">
            <span>CoinGecko Live Price</span>
            <Coins size={15} color="#14f195" />
          </div>
          <div className="stat-value mono">{formatUsd(data.priceUsd)}</div>
          <div className="stat-sub">
            24h:{' '}
            <span
              style={{
                color: (cg?.change24hPct ?? 0) >= 0 ? '#14f195' : '#f87171',
                fontWeight: 600,
              }}
            >
              {formatPct(cg?.change24hPct)}
            </span>{' '}
            · 7d: {formatPct(cg?.change7dPct)}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-label">
            <span>Market Cap &amp; Unlock Ratio</span>
            <Scale size={15} color="#9945ff" />
          </div>
          <div className="stat-value mono">{formatUsd(cg?.marketCapUsd ?? data.fdvUsd)}</div>
          <div className="stat-sub">
            FDV: {formatUsd(data.fdvUsd)}{' '}
            {cg?.mcapToFdvRatio !== null && cg?.mcapToFdvRatio !== undefined
              ? `(${(cg.mcapToFdvRatio * 100).toFixed(0)}% circ.)`
              : ''}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-label">
            <span>Solana DEX Pool Depth</span>
            <Activity size={15} color="#00d1ff" />
          </div>
          <div className="stat-value mono">{formatUsd(data.liquidityUsd)}</div>
          <div className="stat-sub">
            {data.dexPairCount} DEX pool(s) · Spread: {cg?.medianSpreadPct ?? '0.12'}%
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-label">
            <span>Global 24h Volume</span>
            <Zap size={15} color="#fbbf24" />
          </div>
          <div className="stat-value mono">{formatUsd(data.volume24hUsd)}</div>
          <div className="stat-sub">
            {cg
              ? cg.trustDataAvailable
                ? `${cg.greenTrustVenueCount} green-trust CG venues`
                : `${cg.trackedVenueCount} CoinGecko-tracked venues`
              : `${data.decimals} decimals`}
          </div>
        </div>
      </div>

      {/* NEW v2.0 Row: Interactive 7-Day CoinGecko OHLC/Area Chart + Pre-Swap Slippage Simulator */}
      <div className="grid-2">
        <div className="panel-card" style={{ marginBottom: 0 }}>
          <div className="panel-header">
            <div className="panel-title">
              <BarChart3 size={18} color="#14f195" />
              7-Day OHLC &amp; Volatility History
            </div>
            <CoinGeckoAttribution />
          </div>

          <InteractiveCoinGeckoChart
            symbol={data.symbol}
            sparkline={cg?.sparkline7d || []}
            ohlc={cg?.ohlc7d || []}
            change7dPct={cg?.change7dPct ?? null}
            volatility7dPct={cg?.volatility7dPct ?? null}
            athChangePct={cg?.athChangePct ?? null}
          />
        </div>

        <div className="panel-card" style={{ marginBottom: 0 }}>
          <div className="panel-header">
            <div className="panel-title">
              <Scale size={18} color="#00d1ff" />
              Pre-Swap Slippage &amp; Venue Trust Check
            </div>
            <CoinGeckoAttribution label="Market venues by CoinGecko" />
          </div>

          <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginBottom: 10 }}>
            Simulate how much you lose to pool price impact + bid-ask spread on a market order:
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
            {[100, 1000, 5000, 25000].map((amt) => (
              <button
                key={amt}
                type="button"
                className={`btn-ghost mono ${tradeSizeUsd === amt ? 'active' : ''}`}
                onClick={() => setTradeSizeUsd(amt)}
              >
                ${amt.toLocaleString()}
              </button>
            ))}
          </div>

          <div
            className="check-row"
            style={{
              borderColor:
                sim.riskLevel === 'low'
                  ? 'rgba(20, 241, 149, 0.3)'
                  : sim.riskLevel === 'moderate'
                    ? 'rgba(245, 158, 11, 0.35)'
                    : 'rgba(239, 68, 68, 0.45)',
            }}
          >
            <div>
              <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 4 }}>
                Est. Execution Cost: {sim.totalFrictionPct}% (~${sim.estimatedLossUsd})
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                {sim.plainAdvice}
              </div>
            </div>
            <span
              className={`badge-pill ${
                sim.riskLevel === 'low'
                  ? ''
                  : sim.riskLevel === 'moderate'
                    ? 'amber'
                    : 'danger'
              }`}
            >
              {sim.riskLevel.toUpperCase()} IMPACT
            </span>
          </div>

          {/* Top Verified CoinGecko Venues Mini-Table */}
          {cg && cg.topVenues.length > 0 && (
            <div style={{ marginTop: 12 }}>
              <div
                style={{
                  fontSize: 11.5,
                  fontWeight: 700,
                  color: 'var(--text-muted)',
                  marginBottom: 8,
                }}
              >
                TOP COINGECKO-TRACKED TRADING VENUES
              </div>
              <div className="data-table-wrap">
                <table className="data-table" style={{ fontSize: 12.5 }}>
                  <thead>
                    <tr>
                      <th>Venue</th>
                      <th>Pair</th>
                      <th>24h Volume</th>
                      <th>Spread</th>
                      <th>Trust</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cg.topVenues.slice(0, 4).map((v, i) => (
                      <tr key={`${v.marketName}-${i}`}>
                        <td style={{ fontWeight: 600 }}>{v.marketName}</td>
                        <td className="mono">{v.pairLabel}</td>
                        <td className="mono">{formatUsd(v.volume24hUsd)}</td>
                        <td className="mono">
                          {v.spreadPct !== null ? `${v.spreadPct}%` : '—'}
                        </td>
                        <td>
                          {v.trustScore === 'unknown' ? (
                            <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>n/a</span>
                          ) : (
                            <span
                              className={`badge-pill ${
                                v.trustScore === 'green'
                                  ? ''
                                  : v.trustScore === 'yellow'
                                    ? 'amber'
                                    : 'danger'
                              }`}
                            >
                              {v.trustScore}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* On-Chain Authority & Token-2022 Extensions Breakdown */}
      <div className="grid-2" style={{ marginTop: 20 }}>
        <div className="panel-card" style={{ marginBottom: 0 }}>
          <div className="panel-header">
            <div className="panel-title">
              <ShieldCheck size={18} color="#14f195" />
              Cross-Audit Findings (Solana RPC + CoinGecko)
            </div>
          </div>

          {data.findings.map((f) => (
            <div key={f.id} className="check-row">
              <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                {f.status === 'pass' ? (
                  <CheckCircle2 size={19} color="#14f195" style={{ marginTop: 2, flexShrink: 0 }} />
                ) : f.status === 'fail' ? (
                  <XCircle size={19} color="#ef4444" style={{ marginTop: 2, flexShrink: 0 }} />
                ) : f.status === 'info' ? (
                  <Info size={19} color="#c49bff" style={{ marginTop: 2, flexShrink: 0 }} />
                ) : (
                  <AlertTriangle
                    size={19}
                    color="#f59e0b"
                    style={{ marginTop: 2, flexShrink: 0 }}
                  />
                )}
                <div>
                  <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 3 }}>{f.title}</div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>{f.detail}</div>
                </div>
              </div>
              <span
                className={`badge-pill ${
                  f.status === 'pass'
                    ? ''
                    : f.status === 'fail'
                      ? 'danger'
                      : f.status === 'info'
                        ? 'purple'
                        : 'amber'
                }`}
                style={{ whiteSpace: 'nowrap' }}
              >
                {f.badge}
              </span>
            </div>
          ))}
        </div>

        <div className="panel-card" style={{ marginBottom: 0 }}>
          <div className="panel-header">
            <div className="panel-title">
              <Cpu size={18} color="#9945ff" />
              On-Chain Mint Authorities &amp; Token-2022 Extensions
            </div>
          </div>

          <div className="check-row">
            <div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>MINT AUTHORITY</div>
              <div className="mono" style={{ fontSize: 13, marginTop: 2 }}>
                {data.mintAuthority || 'None (Revoked ✅)'}
              </div>
            </div>
          </div>

          <div className="check-row">
            <div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>FREEZE AUTHORITY</div>
              <div className="mono" style={{ fontSize: 13, marginTop: 2 }}>
                {data.freezeAuthority || 'None (Revoked ✅)'}
              </div>
            </div>
          </div>

          <div className="check-row">
            <div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>ON-CHAIN SUPPLY</div>
              <div className="mono" style={{ fontSize: 13, marginTop: 2 }}>
                {data.uiSupply.toLocaleString(undefined, { maximumFractionDigits: 0 })} {data.symbol}{' '}
                ({data.decimals} decimals)
              </div>
            </div>
          </div>

          <div style={{ marginTop: 14 }}>
            <div
              style={{
                fontSize: 12.5,
                fontWeight: 700,
                color: 'var(--text-secondary)',
                marginBottom: 10,
              }}
            >
              ACTIVE TOKEN-2022 EXTENSIONS ({data.extensions.length})
            </div>
            {data.extensions.length === 0 ? (
              <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                No Token-2022 extensions attached (standard immutable SPL Token layout).
              </div>
            ) : (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {data.extensions.map((ext) => {
                  const highRisk = ext === 'permanentDelegate';
                  const medRisk = ext === 'transferHook' || ext === 'transferFeeConfig';
                  return (
                    <span
                      key={ext}
                      className={`badge-pill mono ${
                        highRisk ? 'danger' : medRisk ? 'amber' : 'purple'
                      }`}
                      style={{ padding: '6px 11px', fontSize: 12 }}
                    >
                      {ext}
                    </span>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
