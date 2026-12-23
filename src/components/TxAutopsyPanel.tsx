import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Copy,
  Flame,
  Loader2,
  Search,
  Sparkles,
  Terminal,
  Wrench,
} from 'lucide-react';
import type { NetworkCluster } from '../types/solana';
import type { TxAutopsyResult } from '../services/forensicLab';
import { fetchLiveFailedMainnetSignature, runTxAutopsy } from '../services/forensicLab';

interface TxAutopsyPanelProps {
  endpoint: string;
  cluster: NetworkCluster;
  solUsdPrice: number;
  initialSignature: string;
  autopsyResult: TxAutopsyResult | null;
  onResultChange: (res: TxAutopsyResult | null) => void;
  onSignatureChange: (sig: string) => void;
}

export const TxAutopsyPanel: React.FC<TxAutopsyPanelProps> = ({
  endpoint,
  cluster,
  solUsdPrice,
  initialSignature,
  autopsyResult,
  onResultChange,
  onSignatureChange,
}) => {
  const [loading, setLoading] = useState(false);
  const [fetchingLive, setFetchingLive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sourceBadge, setSourceBadge] = useState<string | null>(null);
  const [copiedFix, setCopiedFix] = useState(false);
  const [showLogs, setShowLogs] = useState(false);

  const handleRunAutopsy = async (sigOverride?: string) => {
    const targetSig = (sigOverride ?? initialSignature).trim();
    if (!targetSig) {
      setError('Paste any Solana transaction signature, or click "Fetch Live Failed Mainnet Tx".');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await runTxAutopsy(targetSig, endpoint, cluster, solUsdPrice);
      onResultChange(res);
    } catch (err: any) {
      setError(err?.message || 'Failed to inspect transaction.');
    } finally {
      setLoading(false);
    }
  };

  const handleFetchLiveFailed = async () => {
    setFetchingLive(true);
    setError(null);
    setSourceBadge(null);
    try {
      const { signature, sourceLabel } = await fetchLiveFailedMainnetSignature(endpoint);
      onSignatureChange(signature);
      setSourceBadge(sourceLabel);
      await handleRunAutopsy(signature);
    } catch (err: any) {
      setError(err?.message || 'Could not fetch a live failed transaction.');
    } finally {
      setFetchingLive(false);
    }
  };

  const handleCopyFix = async () => {
    if (!autopsyResult) return;
    try {
      await navigator.clipboard.writeText(autopsyResult.typescriptFixSnippet);
      setCopiedFix(true);
      setTimeout(() => setCopiedFix(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="panel-stack">
      <div className="workbench-card">
        <div className="card-kicker">02 · FAILED TRANSACTION POST-MORTEM DECODER</div>
        <h2 className="panel-heading">Why Did My Solana Transaction Fail?</h2>
        <p className="muted-copy">
          Paste any cryptic Solana transaction signature (or pull a real failed mainnet swap live)
          to decode hex errors like <code>0x1771</code>, <code>0xbc4</code>, or{' '}
          <code>ExceededCUs</code> into plain English + a ready-to-paste TypeScript fix calibrated
          with live priority fees.
        </p>

        <form
          className="search-row"
          onSubmit={(e) => {
            e.preventDefault();
            handleRunAutopsy();
          }}
        >
          <div className="input-shell">
            <Search size={16} className="input-icon" />
            <input
              type="text"
              value={initialSignature}
              onChange={(e) => onSignatureChange(e.target.value)}
              placeholder="Paste Solana Base58 transaction signature..."
              className="text-input"
            />
          </div>
          <button type="submit" className="btn-amber" disabled={loading || fetchingLive}>
            {loading ? <Loader2 size={16} className="spin" /> : <Wrench size={16} />}
            Run Autopsy
          </button>
          <button
            type="button"
            className="btn-outline"
            disabled={loading || fetchingLive}
            onClick={handleFetchLiveFailed}
          >
            {fetchingLive ? <Loader2 size={16} className="spin" /> : <Sparkles size={16} />}
            Fetch Live Failed Mainnet Tx
          </button>
        </form>

        {sourceBadge && (
          <div className="info-banner">
            <Activity size={15} />
            <span>
              Pulled live from Solana Mainnet: <strong>{sourceBadge}</strong>
            </span>
          </div>
        )}

        {error && (
          <div className="error-banner">
            <AlertTriangle size={16} />
            <span>{error}</span>
          </div>
        )}
      </div>

      {autopsyResult && (
        <div className="autopsy-grid">
          <div className="workbench-card">
            <div className="card-header-row">
              <div>
                <div className="card-kicker">DOCTOR&apos;S VERDICT</div>
                <h3 className="autopsy-title">{autopsyResult.errorCategory}</h3>
              </div>
              <span
                className={`pill-badge ${
                  autopsyResult.status === 'Failed' ? 'pill-red' : 'pill-emerald'
                }`}
              >
                {autopsyResult.status === 'Failed' ? (
                  <>
                    <Flame size={13} /> FAILED · {autopsyResult.errorCode}
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={13} /> CONFIRMED
                  </>
                )}
              </span>
            </div>

            <div className="autopsy-verdict-box">
              <p>{autopsyResult.plainEnglishDiagnosis}</p>
            </div>

            <div className="telemetry-stats-row">
              <div className="mini-stat">
                <span>Fee Burned</span>
                <strong className="text-red">
                  {autopsyResult.feeSol.toFixed(6)} SOL (${autopsyResult.feeUsd.toFixed(4)})
                </strong>
              </div>
              <div className="mini-stat">
                <span>Compute Units Used</span>
                <strong>
                  {autopsyResult.computeUnitsConsumed !== null
                    ? autopsyResult.computeUnitsConsumed.toLocaleString()
                    : 'N/A'}{' '}
                  CU
                </strong>
              </div>
              <div className="mini-stat">
                <span>Slot / Network p75 Fee</span>
                <strong className="text-amber">
                  {autopsyResult.recommendedPriorityMicroLamports.toLocaleString()} µL/CU
                </strong>
              </div>
            </div>

            <div className="fix-callout">
              <div className="card-kicker">EXACT RECOMMENDED FIX</div>
              <p>{autopsyResult.recommendedFix}</p>
            </div>

            {autopsyResult.failingProgram && (
              <div className="meta-line">
                <span>Failing Program ID:</span>
                <code>{autopsyResult.failingProgram}</code>
              </div>
            )}
          </div>

          <div className="workbench-card">
            <div className="card-header-row">
              <div>
                <div className="card-kicker">FOR SOLANA BUILDERS</div>
                <h3>Copy-Paste TypeScript Fix</h3>
              </div>
              <button type="button" className="btn-outline-sm" onClick={handleCopyFix}>
                <Copy size={14} />
                {copiedFix ? 'Copied!' : 'Copy Snippet'}
              </button>
            </div>

            <pre className="code-pre">{autopsyResult.typescriptFixSnippet}</pre>

            <div className="logs-section">
              <button
                type="button"
                className="btn-ghost-sm"
                onClick={() => setShowLogs((prev) => !prev)}
              >
                <Terminal size={14} />
                {showLogs
                  ? `Hide Raw On-Chain Logs (${autopsyResult.rawLogs.length})`
                  : `Inspect Raw On-Chain Program Logs (${autopsyResult.rawLogs.length})`}
              </button>
              {showLogs && (
                <pre className="code-pre logs-pre">
                  {autopsyResult.rawLogs.length > 0
                    ? autopsyResult.rawLogs.join('\n')
                    : 'No program logs returned by RPC.'}
                </pre>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
