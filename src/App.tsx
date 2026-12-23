import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Cpu,
  Github,
  Loader2,
  Receipt,
  Search,
  Shield,
  Wrench,
} from 'lucide-react';
import type { NetworkCluster, RpcTelemetry, TokenAuditResult } from './types/solana';
import { DEFAULT_RPCS, fetchRpcTelemetry } from './services/solanaInspector';
import {
  buildWalletReceipt,
  RECEIPT_DEMO_PRESETS,
  runTxAutopsy,
  type RpcEndpointBenchmark,
  type TxAutopsyResult,
  type WalletReceiptData,
} from './services/forensicLab';
import { ThermalReceiptCard } from './components/ThermalReceiptCard';
import { TxAutopsyPanel } from './components/TxAutopsyPanel';
import { RpcChaosPanel } from './components/RpcChaosPanel';
import { TokenAuditPanel } from './components/TokenAuditPanel';

type ActiveTab = 'receipt' | 'autopsy' | 'chaos' | 'token';

export function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('receipt');
  const [cluster, setCluster] = useState<NetworkCluster>('mainnet-beta');
  const [customRpc, setCustomRpc] = useState('');
  const [telemetry, setTelemetry] = useState<RpcTelemetry | null>(null);

  // Tab 1: Wallet Receipt state
  const [walletInput, setWalletInput] = useState(RECEIPT_DEMO_PRESETS[0].address);
  const [receiptLoading, setReceiptLoading] = useState(false);
  const [receiptError, setReceiptError] = useState<string | null>(null);
  const [receiptData, setReceiptData] = useState<WalletReceiptData | null>(null);

  // Tab 2: Tx Autopsy state
  const [txSignature, setTxSignature] = useState('');
  const [autopsyResult, setAutopsyResult] = useState<TxAutopsyResult | null>(null);

  // Tab 3: RPC Chaos Lab state
  const [chaosBenchmarks, setChaosBenchmarks] = useState<RpcEndpointBenchmark[]>([]);

  // Tab 4: Token Audit state
  const [tokenMintInput, setTokenMintInput] = useState(
    '2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo'
  );
  const [tokenResult, setTokenResult] = useState<TokenAuditResult | null>(null);

  const activeEndpoint = customRpc.trim() || DEFAULT_RPCS[cluster];

  useEffect(() => {
    let alive = true;
    fetchRpcTelemetry(activeEndpoint, cluster).then((t) => {
      if (alive) setTelemetry(t);
    });
    return () => {
      alive = false;
    };
  }, [activeEndpoint, cluster]);

  // Auto-load a live Mainnet wallet receipt on first open so judges immediately see real data
  useEffect(() => {
    handlePrintReceipt(RECEIPT_DEMO_PRESETS[0].address);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handlePrintReceipt = async (addressOverride?: string) => {
    const target = (addressOverride ?? walletInput).trim();
    if (!target) {
      setReceiptError('Paste a Solana wallet address or click one of the live Mainnet presets.');
      return;
    }
    setReceiptLoading(true);
    setReceiptError(null);
    try {
      const data = await buildWalletReceipt(target, activeEndpoint, cluster);
      setReceiptData(data);
    } catch (err: any) {
      setReceiptError(err?.message || 'Failed to print wallet receipt.');
    } finally {
      setReceiptLoading(false);
    }
  };

  const handleJumpToAutopsy = async (signature: string) => {
    setTxSignature(signature);
    setActiveTab('autopsy');
    try {
      const res = await runTxAutopsy(
        signature,
        activeEndpoint,
        cluster,
        receiptData?.audit.solUsdPrice || 150
      );
      setAutopsyResult(res);
    } catch {
      // User can also retry directly inside TxAutopsyPanel
    }
  };

  const handleJumpToTokenAudit = (mint: string) => {
    setTokenMintInput(mint);
    setActiveTab('token');
  };

  return (
    <div className="app-shell">
      {/* Top Diagnostic Bar */}
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand-block">
            <div className="brand-mark">SR</div>
            <div>
              <div className="brand-title">
                SolReceipt <span className="version-tag">SolGuard v3</span>
              </div>
              <div className="brand-subtitle">
                Solana Waste Receipt · Failed-Tx Autopsy · Browser RPC Chaos Lab
              </div>
            </div>
          </div>

          <div className="topbar-right">
            <div className="telemetry-pill">
              <span className={`status-dot ${telemetry?.healthy ? 'dot-ok' : 'dot-warn'}`} />
              <Activity size={13} />
              <span>
                {cluster === 'mainnet-beta' ? 'MAINNET' : 'DEVNET'}
                {telemetry?.slot ? ` · #${telemetry.slot.toLocaleString()}` : ''}
                {telemetry?.tps ? ` · ${telemetry.tps.toLocaleString()} TPS` : ''}
                {telemetry?.latencyMs ? ` · ${telemetry.latencyMs}ms` : ''}
              </span>
            </div>

            <select
              className="cluster-select"
              value={cluster}
              onChange={(e) => setCluster(e.target.value as NetworkCluster)}
              aria-label="Solana cluster"
            >
              <option value="mainnet-beta">Mainnet-Beta</option>
              <option value="devnet">Devnet</option>
            </select>

            <a
              href="https://github.com/alimozafari/solguard"
              target="_blank"
              rel="noreferrer"
              className="icon-link"
              title="Open-source repository"
            >
              <Github size={16} />
            </a>
          </div>
        </div>
      </header>

      <main className="main-container">
        {/* Focused Value Prop + 4-Module Switcher */}
        <section className="hero-strip">
          <div className="hero-copy">
            <div className="hero-eyebrow">
              ZERO WALLET CONNECT · LIVE MAINNET FORENSICS · #WINTERCHALLENGE
            </div>
            <h1>Print the Hidden Cost of Any Solana Wallet.</h1>
            <p>
              Every Solana wallet leaks SOL through forgotten empty token accounts and reverted
              transaction fees. Print a cryptographically verifiable thermal receipt, dissect any
              failed transaction into a copy-paste TypeScript fix, or torture-test public RPC limits
              right in your browser.
            </p>
          </div>

          <div className="rpc-bar">
            <label htmlFor="custom-rpc-input">Active RPC:</label>
            <input
              id="custom-rpc-input"
              type="text"
              value={customRpc}
              onChange={(e) => setCustomRpc(e.target.value)}
              placeholder={`Default keyless: ${DEFAULT_RPCS[cluster]}`}
              className="rpc-mini-input"
            />
          </div>
        </section>

        {/* Primary 4-Mode Navigation */}
        <nav className="mode-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'receipt'}
            className={`mode-tab ${activeTab === 'receipt' ? 'mode-tab-active' : ''}`}
            onClick={() => setActiveTab('receipt')}
          >
            <Receipt size={16} />
            <span>01 · Wallet Receipt</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'autopsy'}
            className={`mode-tab ${activeTab === 'autopsy' ? 'mode-tab-active' : ''}`}
            onClick={() => setActiveTab('autopsy')}
          >
            <Wrench size={16} />
            <span>02 · Tx Autopsy</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'chaos'}
            className={`mode-tab ${activeTab === 'chaos' ? 'mode-tab-active' : ''}`}
            onClick={() => setActiveTab('chaos')}
          >
            <Cpu size={16} />
            <span>03 · RPC Chaos Lab</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'token'}
            className={`mode-tab ${activeTab === 'token' ? 'mode-tab-active' : ''}`}
            onClick={() => setActiveTab('token')}
          >
            <Shield size={16} />
            <span>04 · Token-2022 Audit</span>
          </button>
        </nav>

        {/* TAB 1: WALLET RECEIPT */}
        {activeTab === 'receipt' && (
          <div className="panel-stack">
            <div className="workbench-card">
              <div className="card-kicker">01 · LIVE THERMAL WASTE RECEIPT PRINTER</div>
              <form
                className="search-row"
                onSubmit={(e) => {
                  e.preventDefault();
                  handlePrintReceipt();
                }}
              >
                <div className="input-shell">
                  <Search size={16} className="input-icon" />
                  <input
                    type="text"
                    value={walletInput}
                    onChange={(e) => setWalletInput(e.target.value)}
                    placeholder="Paste any Solana wallet address (read-only, zero wallet connect)..."
                    className="text-input"
                  />
                </div>
                <button type="submit" className="btn-amber" disabled={receiptLoading}>
                  {receiptLoading ? <Loader2 size={16} className="spin" /> : <Receipt size={16} />}
                  {receiptLoading ? 'Printing Receipt...' : 'Print Waste Receipt'}
                </button>
              </form>

              <div className="preset-row">
                <span className="preset-caption">1-Click Live Mainnet Demos:</span>
                {RECEIPT_DEMO_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className="preset-chip"
                    onClick={() => {
                      setWalletInput(preset.address);
                      handlePrintReceipt(preset.address);
                    }}
                    title={preset.description}
                  >
                    <strong>{preset.label}</strong>
                    <span className="preset-tag">{preset.tag}</span>
                  </button>
                ))}
              </div>

              {receiptError && (
                <div className="error-banner">
                  <AlertTriangle size={16} />
                  <span>{receiptError}</span>
                </div>
              )}
            </div>

            {receiptLoading && !receiptData && (
              <div className="workbench-card loading-box">
                <Loader2 size={24} className="spin text-amber" />
                <span>Scanning Solana Mainnet accounts, rent, and recent failed tx fees...</span>
              </div>
            )}

            {receiptData && (
              <ThermalReceiptCard
                receipt={receiptData}
                onAutopsySignature={handleJumpToAutopsy}
                onInspectToken={handleJumpToTokenAudit}
              />
            )}
          </div>
        )}

        {/* TAB 2: TX AUTOPSY */}
        {activeTab === 'autopsy' && (
          <TxAutopsyPanel
            endpoint={activeEndpoint}
            cluster={cluster}
            solUsdPrice={receiptData?.audit.solUsdPrice || 150}
            initialSignature={txSignature}
            autopsyResult={autopsyResult}
            onResultChange={setAutopsyResult}
            onSignatureChange={setTxSignature}
          />
        )}

        {/* TAB 3: RPC CHAOS LAB */}
        {activeTab === 'chaos' && (
          <RpcChaosPanel
            benchmarks={chaosBenchmarks}
            onBenchmarksChange={setChaosBenchmarks}
          />
        )}

        {/* TAB 4: TOKEN-2022 AUDIT */}
        {activeTab === 'token' && (
          <TokenAuditPanel
            endpoint={activeEndpoint}
            cluster={cluster}
            initialMint={tokenMintInput}
            tokenResult={tokenResult}
            onResultChange={setTokenResult}
            onMintChange={setTokenMintInput}
          />
        )}
      </main>

      <footer className="app-footer">
        <span>
          SolReceipt // SolGuard v3 · Open-Source Build-in-Public Project for Superteam Vietnam
          Winter Challenge
        </span>
        <span>Zero Wallet Connect · No Private Keys · 100% Live Solana Mainnet</span>
      </footer>
    </div>
  );
}

export default App;
