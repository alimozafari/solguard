import React, { useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Cpu,
  Loader2,
  Play,
  ShieldAlert,
  Terminal,
  XCircle,
} from 'lucide-react';
import type { RpcEndpointBenchmark } from '../services/forensicLab';
import { runRpcChaosBenchmark, ZERO_RPC_FALLBACK_KIT_SNIPPET } from '../services/forensicLab';

interface RpcChaosPanelProps {
  benchmarks: RpcEndpointBenchmark[];
  onBenchmarksChange: (results: RpcEndpointBenchmark[]) => void;
}

export const RpcChaosPanel: React.FC<RpcChaosPanelProps> = ({
  benchmarks,
  onBenchmarksChange,
}) => {
  const [customRpc, setCustomRpc] = useState('');
  const [running, setRunning] = useState(false);
  const [copiedKit, setCopiedKit] = useState(false);

  const handleRun = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setRunning(true);
    try {
      const results = await runRpcChaosBenchmark(customRpc);
      onBenchmarksChange(results);
    } finally {
      setRunning(false);
    }
  };

  const handleCopyKit = async () => {
    try {
      await navigator.clipboard.writeText(ZERO_RPC_FALLBACK_KIT_SNIPPET);
      setCopiedKit(true);
      setTimeout(() => setCopiedKit(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="panel-stack">
      <div className="workbench-card">
        <div className="card-kicker">03 · OPEN-SOURCE BUILDER LESSON · LIVE BROWSER BENCHMARK</div>
        <h2 className="panel-heading">Solana Browser RPC Chaos Lab</h2>
        <p className="muted-copy">
          While building SolGuard in the Winter Challenge, our browser app silently broke on public
          Solana RPCs: <code>api.mainnet-beta.solana.com</code> returned <strong>HTTP 403</strong>{' '}
          and <code>publicnode</code> rejected <code>getTokenAccountsByOwner</code> (
          <code>-32602</code>) and capped <code>getMultipleAccounts</code> to{' '}
          <strong>5 keys</strong>. Run this live torture test right from your browser—and copy our
          zero-key TypeScript fallback kit below.
        </p>

        <form className="search-row" onSubmit={handleRun}>
          <div className="input-shell">
            <Cpu size={16} className="input-icon" />
            <input
              type="text"
              value={customRpc}
              onChange={(e) => setCustomRpc(e.target.value)}
              placeholder="Optional: paste your own Helius / FluxRPC / QuickNode URL to benchmark alongside public RPCs..."
              className="text-input"
            />
          </div>
          <button type="submit" className="btn-amber" disabled={running}>
            {running ? <Loader2 size={16} className="spin" /> : <Play size={16} />}
            {running ? 'Running 5 Live Probes...' : 'Run Live Browser RPC Torture Test'}
          </button>
        </form>
      </div>

      {benchmarks.length > 0 && (
        <div className="chaos-grid">
          {benchmarks.map((ep) => (
            <div key={ep.endpoint} className="workbench-card">
              <div className="card-header-row">
                <div>
                  <div className="card-kicker">{ep.endpoint}</div>
                  <h3>{ep.name}</h3>
                </div>
                <span
                  className={`pill-badge ${
                    ep.overallStatus === 'BROWSER-SAFE'
                      ? 'pill-emerald'
                      : ep.overallStatus === 'BLOCKED IN BROWSER'
                        ? 'pill-red'
                        : 'pill-amber'
                  }`}
                >
                  {ep.overallStatus} ({ep.passedCount}/{ep.totalCount})
                </span>
              </div>

              <div className="probe-list">
                {ep.probes.map((probe) => (
                  <div key={probe.method} className="probe-row">
                    <div className="probe-left">
                      {probe.status === 'PASS' ? (
                        <CheckCircle2 size={15} className="text-emerald" />
                      ) : probe.status === 'CAPPED' ? (
                        <ShieldAlert size={15} className="text-amber" />
                      ) : (
                        <XCircle size={15} className="text-red" />
                      )}
                      <div>
                        <div className="probe-method">
                          <code>{probe.method}</code>
                          <span className="probe-label">{probe.label}</span>
                        </div>
                        <div className="probe-detail">{probe.detail}</div>
                      </div>
                    </div>
                    <div className="probe-right">
                      <span
                        className={`probe-tag ${
                          probe.status === 'PASS'
                            ? 'tag-pass'
                            : probe.status === 'CAPPED'
                              ? 'tag-cap'
                              : 'tag-fail'
                        }`}
                      >
                        {probe.status}
                      </span>
                      <span className="probe-ms">{probe.latencyMs}ms</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Copy-paste builder takeaway */}
      <div className="workbench-card">
        <div className="card-header-row">
          <div>
            <div className="card-kicker">REUSABLE TAKEAWAY FOR OTHER SOLANA BUILDERS</div>
            <h3>
              <Terminal size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              solana-zero-rpc-kit.ts (Hybrid ATA PDA + 5-Key Chunker)
            </h3>
          </div>
          <button type="button" className="btn-amber" onClick={handleCopyKit}>
            <Copy size={15} />
            {copiedKit ? 'Copied to Clipboard!' : 'Copy Drop-In Kit'}
          </button>
        </div>
        <pre className="code-pre">{ZERO_RPC_FALLBACK_KIT_SNIPPET}</pre>
      </div>
    </div>
  );
};
