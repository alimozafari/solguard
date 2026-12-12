import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Coins,
  Copy,
  Cpu,
  ExternalLink,
  Layers,
  Loader2,
  Lock,
  RefreshCw,
  Search,
  Server,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Terminal,
  Wallet,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_RPCS,
  fetchRpcTelemetry,
  inspectSolanaAddress,
} from './services/solanaInspector';
import type {
  AuditResult,
  NetworkCluster,
  RpcTelemetry,
  TokenAuditResult,
  WalletAuditResult,
} from './types/solana';

const PRESETS = [
  {
    label: 'Toly.sol Wallet',
    tag: 'Wallet Rent Scan',
    address: '86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY',
  },
  {
    label: 'PYUSD (PayPal)',
    tag: 'Token-2022 Extensions',
    address: '2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo',
  },
  {
    label: 'BONK',
    tag: 'Immutable SPL Mint',
    address: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
  },
  {
    label: 'USDC (Circle)',
    tag: 'Regulated Authorities',
    address: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
  },
  {
    label: 'JUP (Jupiter)',
    tag: 'SPL Governance Mint',
    address: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
  },
];

function formatUsd(val: number | null | undefined): string {
  if (val === null || val === undefined || Number.isNaN(val)) return '—';
  if (val >= 1_000_000_000) return `$${(val / 1_000_000_000).toFixed(2)}B`;
  if (val >= 1_000_000) return `$${(val / 1_000_000).toFixed(2)}M`;
  if (val >= 1) return `$${val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  if (val === 0) return '$0.00';
  return `$${val.toPrecision(4)}`;
}

function shorten(addr: string, chars = 6): string {
  if (!addr || addr.length <= chars * 2 + 2) return addr;
  return `${addr.slice(0, chars)}…${addr.slice(-chars)}`;
}

export default function App() {
  const [cluster, setCluster] = useState<NetworkCluster>('mainnet-beta');
  const [customRpc, setCustomRpc] = useState<string>('');
  const [showRpcInput, setShowRpcInput] = useState<boolean>(false);
  const [telemetry, setTelemetry] = useState<RpcTelemetry | null>(null);

  const [query, setQuery] = useState<string>(PRESETS[0].address);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AuditResult | null>(null);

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

  useEffect(() => {
    runScan(PRESETS[0].address, DEFAULT_RPCS['mainnet-beta'], 'mainnet-beta');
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

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedText(label);
    setTimeout(() => setCopiedText(null), 1800);
  };

  const explorerClusterParam = cluster === 'devnet' ? '?cluster=devnet' : '';

  return (
    <div className="app-shell">
      {/* Live Network & RPC Telemetry Bar */}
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
              <span className="mono">{telemetry.latencyMs} ms RPC</span>
            </>
          )}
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
            className="btn-ghost"
            onClick={() => setShowRpcInput((v) => !v)}
          >
            <Server size={13} />
            {customRpc ? 'Custom RPC Active' : 'Custom RPC'}
          </button>
        </div>
      </div>

      {showRpcInput && (
        <div className="panel-card" style={{ padding: 16, marginBottom: 20 }}>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <input
              className="search-input"
              style={{ padding: '10px 14px', fontSize: 13 }}
              placeholder="Paste optional custom Helius / QuickNode / Triton RPC URL for full owner-indexed Mainnet scans..."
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
              SolGuard
              <span className="badge-pill">Zero-Connect Read-Only</span>
              <span className="badge-pill purple">SPL + Token-2022</span>
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
              Solana Wallet Rent Recovery &amp; On-Chain Token-2022 Security Inspector
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <button
            id="engine-code-btn"
            type="button"
            className={`btn-ghost ${showEngineModal ? 'active' : ''}`}
            onClick={() => setShowEngineModal((v) => !v)}
          >
            <Cpu size={14} />
            {showEngineModal ? 'Hide Engine Code' : 'Hybrid Engine Code'}
          </button>
          <a
            className="btn-ghost"
            href="https://github.com/alimozafari/solguard"
            target="_blank"
            rel="noreferrer"
            style={{ textDecoration: 'none' }}
          >
            <Terminal size={14} />
            Open-Source Repo
          </a>
        </div>
      </header>

      {showEngineModal && (
        <section id="engine-code-panel" className="panel-card" style={{ borderColor: 'rgba(153, 69, 255, 0.45)' }}>
          <div className="panel-header">
            <div className="panel-title">
              <Cpu size={18} color="#9945ff" />
              src/services/solanaInspector.ts — Keyless Hybrid ATA PDA + 5-Batch Fallback
            </div>
            <span className="badge-pill purple">Solves Mainnet HTTP 403 on getTokenAccountsByOwner</span>
          </div>
          <pre className="code-block" style={{ fontSize: 12.2 }}>{`// 1. Primary path: Full owner-indexed scan across BOTH SPL Token & Token-2022 programs
try {
  const [spl, t22] = await Promise.all([
    rpcCall(endpoint, 'getTokenAccountsByOwner', [ownerStr, { programId: SPL_TOKEN_PROGRAM_ID }, { encoding: 'jsonParsed' }]),
    rpcCall(endpoint, 'getTokenAccountsByOwner', [ownerStr, { programId: TOKEN_2022_PROGRAM_ID }, { encoding: 'jsonParsed' }]),
  ]);
  return { accounts: [...spl.value, ...t22.value], discoveryMode: 'Full Owner Index Scan' };
} catch {
  // 2. Keyless Mainnet Fallback (bypasses HTTP 403 secondary-index block):
  // Extract touched mints from recent getTransaction postTokenBalances + derive deterministic SPL & Token-2022 ATA PDAs
  const [pda] = PublicKey.findProgramAddressSync(
    [owner.toBuffer(), tokenProgram.toBuffer(), mint.toBuffer()],
    ASSOCIATED_TOKEN_PROGRAM_ID
  );
  // Query O(1) primary-key getMultipleAccounts in parallel 5-pubkey chunks (respects public node batch cap)
  const chunks = chunkArray(candidateAtas, 5);
  await Promise.all(chunks.map((c) => rpcCall(endpoint, 'getMultipleAccounts', [c.map(x => x.ata), { encoding: 'jsonParsed' }])));
}`}</pre>
        </section>
      )}

      {/* Hero Search & 1-Click Live Mainnet Presets */}
      <section className="hero-card">
        <h1 className="hero-headline">
          Inspect Any Solana Wallet or Token — Zero Wallet Connection Risk
        </h1>
        <p className="hero-subtitle">
          Detect locked SOL rent in empty SPL &amp; Token-2022 accounts, generate safe local CLI/SDK
          cleanup commands, and audit token mint authorities &amp; hidden Token-2022 extensions live on
          Solana.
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
            {loading ? 'Scanning On-Chain…' : 'Inspect On-Chain'}
          </button>
        </form>

        <div className="presets-section">
          <span className="preset-label">Live Mainnet Presets:</span>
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
          <strong>RPC Inspection Notice:</strong> {error}
        </div>
      )}

      {/* Render Wallet Audit OR Token Mint Security Audit */}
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

      {/* Architecture Highlight Footer Card */}
      <section className="panel-card" style={{ marginTop: 28 }}>
        <div className="panel-header" style={{ marginBottom: 10 }}>
          <div className="panel-title">
            <Cpu size={18} color="#14f195" />
            Under the Hood: Keyless Hybrid PDA + Token-2022 Engine
          </div>
          <span className="badge-pill purple">Built for Superteam Winter Challenge</span>
        </div>
        <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.65 }}>
          Public Solana Mainnet RPC nodes block secondary-index{' '}
          <code className="mono" style={{ color: '#14f195' }}>
            getTokenAccountsByOwner
          </code>{' '}
          calls (HTTP 403) and throttle{' '}
          <code className="mono" style={{ color: '#14f195' }}>
            getMultipleAccounts
          </code>{' '}
          batches. SolGuard solves this client-side with a{' '}
          <strong style={{ color: '#f3f6fc' }}>Hybrid Discovery Engine</strong>: it attempts full
          owner-indexed scanning across both <strong style={{ color: '#f3f6fc' }}>SPL Token</strong>{' '}
          and <strong style={{ color: '#f3f6fc' }}>Token-2022</strong> programs first, and seamlessly
          falls back to deterministic Associated Token Account (ATA) PDA derivation + recent
          transaction mint extraction in 5-account O(1) batches—working instantly with zero API keys.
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

  return (
    <div>
      {/* Wallet Banner */}
      <div
        className="panel-card"
        style={{
          padding: '16px 22px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <Wallet size={20} color="#14f195" />
          <span className="mono" style={{ fontSize: 14, fontWeight: 600 }}>
            {data.address}
          </span>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => copyToClipboard(data.address, 'addr')}
          >
            <Copy size={12} />
            {copiedText === 'addr' ? 'Copied!' : 'Copy'}
          </button>
          <a
            className="link-ext"
            style={{ fontSize: 12.5 }}
            href={`https://solscan.io/account/${data.address}${explorerClusterParam}`}
            target="_blank"
            rel="noreferrer"
          >
            Solscan <ExternalLink size={12} />
          </a>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="badge-pill">{data.discoveryMode}</span>
        </div>
      </div>

      {/* Top 4 KPI Stat Cards */}
      <div className="grid-4">
        <div className="stat-card">
          <div className="stat-label">
            <span>Native SOL Balance</span>
            <Coins size={15} color="#00d1ff" />
          </div>
          <div className="stat-value mono">{data.solBalance.toFixed(4)} SOL</div>
          <div className="stat-sub">
            {formatUsd(data.solUsdValue)} · Est. Total {formatUsd(data.totalPortfolioUsd)}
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
            {formatUsd(data.reclaimableUsd)} across {data.emptyCloseableCount} empty closeable ATA
            {data.emptyCloseableCount === 1 ? '' : 's'}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-label">
            <span>Token Accounts Audited</span>
            <Layers size={15} color="#9945ff" />
          </div>
          <div className="stat-value mono">{data.tokenAccounts.length}</div>
          <div className="stat-sub">
            {data.activeHoldingsCount} active · {data.token2022Count} Token-2022 ·{' '}
            {data.frozenEmptyCount} frozen
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-label">
            <span>Wallet Hygiene Score</span>
            <ShieldCheck size={15} color="#14f195" />
          </div>
          <div
            className="stat-value mono"
            style={{
              color:
                data.hygieneScore >= 85
                  ? '#14f195'
                  : data.hygieneScore >= 65
                    ? '#fbbf24'
                    : '#f87171',
            }}
          >
            {data.hygieneScore} / 100
          </div>
          <div className="stat-sub">
            {data.emptyCloseableCount === 0
              ? 'Optimal — zero rent bloat!'
              : `${data.emptyCloseableCount} unused account(s) locking rent`}
          </div>
        </div>
      </div>

      {/* Token Accounts Table */}
      <div className="panel-card">
        <div className="panel-header">
          <div className="panel-title">
            <Layers size={18} color="#9945ff" />
            Discovered SPL &amp; Token-2022 Accounts
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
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

        {filteredAccounts.length === 0 ? (
          <div style={{ padding: '20px 4px', color: 'var(--text-muted)', fontSize: 13.5 }}>
            No matching token accounts in this filter view.
          </div>
        ) : (
          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Token / Mint</th>
                  <th>Program</th>
                  <th>Balance</th>
                  <th>Est. Value</th>
                  <th>Locked Rent</th>
                  <th>Status</th>
                  <th>Security Audit</th>
                </tr>
              </thead>
              <tbody>
                {filteredAccounts.map((acct) => (
                  <tr key={acct.pubkey}>
                    <td>
                      <div style={{ fontWeight: 700 }}>{acct.symbol}</div>
                      <div className="mono" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                        ATA: {shorten(acct.pubkey, 5)}
                      </div>
                    </td>
                    <td>
                      <span
                        className={`badge-pill ${acct.program === 'Token-2022' ? 'purple' : ''}`}
                      >
                        {acct.program}
                      </span>
                    </td>
                    <td className="mono">
                      {acct.uiAmount === 0
                        ? '0'
                        : acct.uiAmount.toLocaleString(undefined, { maximumFractionDigits: 4 })}
                    </td>
                    <td className="mono">{formatUsd(acct.usdValue)}</td>
                    <td className="mono" style={{ color: acct.isCloseableEmpty ? '#14f195' : '' }}>
                      {acct.rentSol.toFixed(5)} SOL
                    </td>
                    <td>
                      {acct.isCloseableEmpty ? (
                        <span className="badge-pill">Reclaimable Rent</span>
                      ) : acct.state === 'frozen' ? (
                        <span className="badge-pill danger">Frozen</span>
                      ) : (
                        <span className="badge-pill amber">Active Holding</span>
                      )}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn-ghost"
                        onClick={() => onInspectToken(acct.mint)}
                      >
                        <Shield size={12} />
                        Audit Mint
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Two-column: Safe Local Rent Cleanup Script + Recent Transactions */}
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

          {data.recentTxs.length === 0 ? (
            <div style={{ color: 'var(--text-muted)', fontSize: 13.5 }}>
              No recent transactions found for this address on current cluster.
            </div>
          ) : (
            <div className="data-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Signature</th>
                    <th>Slot</th>
                    <th>Status</th>
                    <th>Time</th>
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
                        <span
                          className={`badge-pill ${tx.status === 'Failed' ? 'danger' : ''}`}
                        >
                          {tx.status}
                        </span>
                      </td>
                      <td style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                        {tx.blockTime
                          ? new Date(tx.blockTime * 1000).toLocaleDateString()
                          : 'Recent'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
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
  const ringClass =
    data.securityScore >= 80 ? '' : data.securityScore >= 50 ? 'warn' : 'danger';

  return (
    <div>
      {/* Token Header Summary Card */}
      <div
        className="panel-card"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 20,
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
              <span className="mono" style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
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
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>
              ON-CHAIN SECURITY SCORE
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              Authorities + Extensions + Liquidity
            </div>
          </div>
          <div className={`score-ring mono ${ringClass}`}>{data.securityScore}</div>
        </div>
      </div>

      {/* 4 Market & Supply Cards */}
      <div className="grid-4">
        <div className="stat-card">
          <div className="stat-label">
            <span>Live Token Price</span>
            <Coins size={15} color="#14f195" />
          </div>
          <div className="stat-value mono">{formatUsd(data.priceUsd)}</div>
          <div className="stat-sub">FDV: {formatUsd(data.fdvUsd)}</div>
        </div>

        <div className="stat-card">
          <div className="stat-label">
            <span>Verified DEX Liquidity</span>
            <Activity size={15} color="#00d1ff" />
          </div>
          <div className="stat-value mono">{formatUsd(data.liquidityUsd)}</div>
          <div className="stat-sub">
            {data.dexPairCount} active Solana pool(s){' '}
            {data.topDexName ? `· ${data.topDexName}` : ''}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-label">
            <span>24h DEX Volume</span>
            <Zap size={15} color="#9945ff" />
          </div>
          <div className="stat-value mono">{formatUsd(data.volume24hUsd)}</div>
          <div className="stat-sub">Live Solana DEX aggregator feed</div>
        </div>

        <div className="stat-card">
          <div className="stat-label">
            <span>On-Chain Supply</span>
            <Lock size={15} color="#fbbf24" />
          </div>
          <div className="stat-value mono">
            {data.uiSupply >= 1_000_000_000
              ? `${(data.uiSupply / 1_000_000_000).toFixed(2)}B`
              : data.uiSupply >= 1_000_000
                ? `${(data.uiSupply / 1_000_000).toFixed(2)}M`
                : data.uiSupply.toLocaleString(undefined, { maximumFractionDigits: 2 })}
          </div>
          <div className="stat-sub">{data.decimals} decimals on-chain</div>
        </div>
      </div>

      {/* Security Findings & Token-2022 Extensions Breakdown */}
      <div className="grid-2">
        <div className="panel-card" style={{ marginBottom: 0 }}>
          <div className="panel-header">
            <div className="panel-title">
              <ShieldCheck size={18} color="#14f195" />
              On-Chain Authority &amp; Risk Checks
            </div>
          </div>

          {data.findings.map((f) => (
            <div key={f.id} className="check-row">
              <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                {f.status === 'pass' ? (
                  <CheckCircle2 size={19} color="#14f195" style={{ marginTop: 2, flexShrink: 0 }} />
                ) : f.status === 'fail' ? (
                  <XCircle size={19} color="#ef4444" style={{ marginTop: 2, flexShrink: 0 }} />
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
                  f.status === 'pass' ? '' : f.status === 'fail' ? 'danger' : 'amber'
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
              Mint Authorities &amp; Token-2022 Extensions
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

          <div style={{ marginTop: 16 }}>
            <div
              style={{
                fontSize: 12.5,
                fontWeight: 700,
                color: 'var(--text-secondary)',
                marginBottom: 10,
              }}
            >
              ACTIVE ON-CHAIN EXTENSIONS ({data.extensions.length})
            </div>
            {data.extensions.length === 0 ? (
              <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                No Token-2022 extensions attached (standard immutable token layout).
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
