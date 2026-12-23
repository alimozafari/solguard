import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Wrench,
} from 'lucide-react';
import type { WalletReceiptData } from '../services/forensicLab';
import { renderReceiptToPngDataUrl, sha256Hex } from '../services/forensicLab';

interface ThermalReceiptCardProps {
  receipt: WalletReceiptData;
  onAutopsySignature: (signature: string) => void;
  onInspectToken: (mint: string) => void;
}

export const ThermalReceiptCard: React.FC<ThermalReceiptCardProps> = ({
  receipt,
  onAutopsySignature,
  onInspectToken,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [verifyStatus, setVerifyStatus] = useState<'idle' | 'verified' | 'mismatch'>('idle');
  const [showCli, setShowCli] = useState(false);

  const { audit } = receipt;

  const barcodeBars = useMemo(() => {
    const bars: { w: number; gap: number; filled: boolean }[] = [];
    for (let i = 0; i < receipt.sha256Hash.length; i++) {
      const val = parseInt(receipt.sha256Hash[i], 16);
      bars.push({
        w: (val % 3) + 1.5,
        gap: (val % 2) + 1,
        filled: i % 2 === 0 || val > 7,
      });
    }
    return bars;
  }, [receipt.sha256Hash]);

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore
    }
  };

  const handleDownloadPng = () => {
    const dataUrl = renderReceiptToPngDataUrl(receipt);
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${receipt.receiptId.toLowerCase()}-solana-receipt.png`;
    a.click();
  };

  const handleVerifyHash = async () => {
    const recomputed = await sha256Hex(receipt.canonicalPayload);
    setVerifyStatus(recomputed === receipt.sha256Hash ? 'verified' : 'mismatch');
  };

  const stampText =
    receipt.totalWastedSol >= 0.004
      ? 'LEAK DETECTED'
      : receipt.failedTxCountRecent > 0
        ? 'FEE BURN FOUND'
        : 'CLEAN WALLET';

  const stampClass =
    receipt.totalWastedSol >= 0.004
      ? 'receipt-stamp-warn'
      : receipt.failedTxCountRecent > 0
        ? 'receipt-stamp-danger'
        : 'receipt-stamp-clean';

  return (
    <div className="receipt-layout">
      {/* LEFT: Authentic Tactile Thermal Paper Receipt */}
      <div className="thermal-paper-wrap">
        <div className="thermal-paper">
          <div className="receipt-header">
            <div className="receipt-brand">SOLRECEIPT // SOLGUARD v3</div>
            <div className="receipt-sub">SOLANA ON-CHAIN WASTE &amp; FORENSIC AUDIT</div>
            <div className={`receipt-stamp ${stampClass}`}>{stampText}</div>
          </div>

          <div className="receipt-rule" />

          <div className="receipt-meta-grid">
            <div className="receipt-row">
              <span>RECEIPT NO.</span>
              <strong>{receipt.receiptId}</strong>
            </div>
            <div className="receipt-row">
              <span>WALLET</span>
              <strong>
                {audit.address.slice(0, 6)}...{audit.address.slice(-6)}
              </strong>
            </div>
            <div className="receipt-row">
              <span>CLUSTER / SLOT</span>
              <span>
                {audit.cluster.toUpperCase()} #{receipt.scannedSlot.toLocaleString()}
              </span>
            </div>
            <div className="receipt-row">
              <span>SCAN ENGINE</span>
              <span>
                {audit.discoveryMode.startsWith('Full') ? 'FULL RPC INDEX' : 'HYBRID ATA + 5-KEY'}
              </span>
            </div>
            <div className="receipt-row">
              <span>DATE (UTC)</span>
              <span>{receipt.generatedAt.replace('T', ' ').slice(0, 19)}Z</span>
            </div>
          </div>

          <div className="receipt-rule" />

          <div className="receipt-section-label">ITEMIZED LEAKAGE &amp; EXPOSURE</div>

          <div className="receipt-items">
            <div className="receipt-line">
              <div>
                <div className="receipt-item-name">
                  EMPTY RENT ACCOUNTS ({audit.emptyCloseableCount})
                </div>
                <div className="receipt-item-sub">Reclaimable ~0.002039 SOL per empty ATA</div>
              </div>
              <div className="receipt-item-val receipt-val-amber">
                {audit.reclaimableSol.toFixed(5)} SOL
              </div>
            </div>

            <div className="receipt-line">
              <div>
                <div className="receipt-item-name">
                  FAILED TX FEE BURN ({receipt.failedTxCountRecent} of{' '}
                  {receipt.failedTxCountRecent + receipt.confirmedTxCountRecent})
                </div>
                <div className="receipt-item-sub">Lamports burned on reverted on-chain txs</div>
              </div>
              <div className="receipt-item-val receipt-val-red">
                {receipt.failedFeesBurnedSol.toFixed(6)} SOL
              </div>
            </div>

            <div className="receipt-line">
              <div>
                <div className="receipt-item-name">
                  FROZEN / LOCKED EMPTY ATAs ({audit.frozenEmptyCount})
                </div>
                <div className="receipt-item-sub">Cannot be closed until thaw authority lifts</div>
              </div>
              <div className="receipt-item-val">{audit.frozenEmptyCount} ACCTS</div>
            </div>

            <div className="receipt-line">
              <div>
                <div className="receipt-item-name">
                  TOKEN-2022 EXPOSURE ({audit.token2022Count})
                </div>
                <div className="receipt-item-sub">Check Permanent Delegate / Transfer Hook</div>
              </div>
              <div className="receipt-item-val">{audit.token2022Count} MINTS</div>
            </div>

            <div className="receipt-line">
              <div>
                <div className="receipt-item-name">LIQUID SOL BALANCE</div>
                <div className="receipt-item-sub">
                  ≈ ${audit.solUsdValue.toLocaleString(undefined, { maximumFractionDigits: 2 })} USD
                </div>
              </div>
              <div className="receipt-item-val">{audit.solBalance.toFixed(4)} SOL</div>
            </div>
          </div>

          <div className="receipt-rule-solid" />

          <div className="receipt-total-block">
            <div className="receipt-total-row">
              <span>TOTAL WASTED + TRAPPED</span>
              <strong className="receipt-total-sol">{receipt.totalWastedSol.toFixed(5)} SOL</strong>
            </div>
            <div className="receipt-total-usd">
              ≈ ${receipt.totalWastedUsd.toFixed(2)} USD (@ ${audit.solUsdPrice.toFixed(2)}/SOL)
            </div>
            <div className="receipt-hygiene-row">
              <span>WALLET HYGIENE SCORE</span>
              <strong>{audit.hygieneScore} / 100</strong>
            </div>
          </div>

          <div className="receipt-rule" />

          <div className="receipt-proof">
            <div className="receipt-proof-label">CRYPTOGRAPHIC SHA-256 AUDIT PROOF</div>
            <div className="receipt-hash">{receipt.sha256Hash}</div>
            <div className="receipt-barcode" aria-label="Receipt SHA-256 barcode">
              {barcodeBars.map((bar, idx) => (
                <span
                  key={idx}
                  style={{
                    width: `${bar.w}px`,
                    marginRight: `${bar.gap}px`,
                    opacity: bar.filled ? 1 : 0,
                  }}
                />
              ))}
            </div>
            <div className="receipt-footer-note">
              ZERO WALLET CONNECT • 100% LIVE MAINNET READ-ONLY
              <br />
              alimozafari.github.io/solguard
            </div>
          </div>
        </div>

        {/* Receipt Action Bar */}
        <div className="receipt-actions">
          <button type="button" className="btn-amber" onClick={handleDownloadPng}>
            <Download size={16} />
            Download Receipt PNG
          </button>
          <button type="button" className="btn-outline" onClick={handleVerifyHash}>
            {verifyStatus === 'verified' ? (
              <>
                <CheckCircle2 size={16} className="text-emerald" />
                SHA-256 Verified!
              </>
            ) : (
              <>
                <ShieldCheck size={16} />
                Verify Receipt Hash
              </>
            )}
          </button>
          <button
            type="button"
            className="btn-outline"
            onClick={() => handleCopy('hash', receipt.sha256Hash)}
          >
            <Copy size={16} />
            {copiedId === 'hash' ? 'Hash Copied' : 'Copy Proof'}
          </button>
        </div>
      </div>

      {/* RIGHT: Interactive Forensic Breakdown & One-Click Failed-Tx Autopsy */}
      <div className="forensic-sidebar">
        {/* Live Network Fee Context */}
        <div className="workbench-card">
          <div className="card-kicker">LIVE SOLANA CONGESTION TELEMETRY</div>
          <div className="telemetry-stats-row">
            <div className="mini-stat">
              <span>Median Priority Fee</span>
              <strong>{receipt.medianPriorityMicroLamports.toLocaleString()} µL/CU</strong>
            </div>
            <div className="mini-stat">
              <span>p75 Fast-Landing Fee</span>
              <strong className="text-amber">
                {receipt.p75PriorityMicroLamports.toLocaleString()} µL/CU
              </strong>
            </div>
            <div className="mini-stat">
              <span>Recent Fail Rate</span>
              <strong className={receipt.failedTxCountRecent > 0 ? 'text-red' : 'text-emerald'}>
                {receipt.failedTxCountRecent + receipt.confirmedTxCountRecent > 0
                  ? `${Math.round(
                      (receipt.failedTxCountRecent /
                        (receipt.failedTxCountRecent + receipt.confirmedTxCountRecent)) *
                        100
                    )}%`
                  : '0%'}
              </strong>
            </div>
          </div>
          <p className="muted-copy">{audit.digest.plainEnglishSummary}</p>
        </div>

        {/* Failed Transactions Found -> 1-Click Autopsy! */}
        <div className="workbench-card">
          <div className="card-header-row">
            <div>
              <div className="card-kicker">FAILED TRANSACTIONS ON THIS RECEIPT</div>
              <h3>Click Any Failed Tx for Instant Autopsy</h3>
            </div>
            <span className="pill-badge pill-red">{receipt.failedTxCountRecent} Failed</span>
          </div>

          {receipt.sampledFailedTxs.length === 0 ? (
            <div className="empty-clean-box">
              <ShieldCheck size={18} className="text-emerald" />
              <span>
                Zero failed transactions in the most recent {receipt.confirmedTxCountRecent} wallet
                signatures. Try the <strong>High-Traffic Routing Wallet</strong> preset or open the{' '}
                <strong>Tx Autopsy</strong> tab to dissect a live failed mainnet swap!
              </span>
            </div>
          ) : (
            <div className="failed-tx-list">
              {receipt.sampledFailedTxs.map((ftx) => (
                <div key={ftx.signature} className="failed-tx-row">
                  <div className="failed-tx-info">
                    <div className="failed-tx-cause">
                      <ShieldAlert size={14} className="text-red" />
                      <strong>{ftx.shortCause}</strong>
                      <code className="code-chip">{ftx.errCode}</code>
                    </div>
                    <div className="failed-tx-meta">
                      <span>
                        Sig: {ftx.signature.slice(0, 10)}...{ftx.signature.slice(-8)}
                      </span>
                      <span>Burned: {ftx.feeSol.toFixed(6)} SOL</span>
                      {ftx.computeUnits !== null && (
                        <span>{ftx.computeUnits.toLocaleString()} CUs</span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn-autopsy-sm"
                    onClick={() => onAutopsySignature(ftx.signature)}
                  >
                    <Wrench size={14} />
                    Autopsy →
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Discovered Token Accounts + Rent Recovery CLI */}
        <div className="workbench-card">
          <div className="card-header-row">
            <div>
              <div className="card-kicker">RENT RECOVERY &amp; TOKEN ACCOUNTS</div>
              <h3>
                {audit.tokenAccounts.length} Discovered Accounts ({audit.emptyCloseableCount}{' '}
                Closeable)
              </h3>
            </div>
            <button
              type="button"
              className="btn-outline-sm"
              onClick={() => setShowCli((prev) => !prev)}
            >
              <Terminal size={14} />
              {showCli ? 'Hide Recovery CLI' : 'Recovery CLI'}
            </button>
          </div>

          {showCli && (
            <div className="code-block-wrap">
              <div className="code-block-bar">
                <span>Solana CLI Rent Recovery Commands (Zero-Connect Safe)</span>
                <button
                  type="button"
                  className="btn-copy-inline"
                  onClick={() => handleCopy('cli', audit.cliCleanupScript)}
                >
                  <Copy size={13} />
                  {copiedId === 'cli' ? 'Copied!' : 'Copy CLI'}
                </button>
              </div>
              <pre className="code-pre">{audit.cliCleanupScript}</pre>
            </div>
          )}

          {audit.tokenAccounts.length === 0 ? (
            <p className="muted-copy">
              No known SPL or Token-2022 accounts discovered on this address.
            </p>
          ) : (
            <div className="token-mini-table">
              {audit.tokenAccounts.slice(0, 8).map((acct) => (
                <div key={acct.pubkey} className="token-mini-row">
                  <div>
                    <div className="token-mini-title">
                      <strong>{acct.symbol}</strong>
                      <span className="pill-subtle">{acct.program}</span>
                      {acct.isCloseableEmpty && (
                        <span className="pill-amber">Empty · +{acct.rentSol.toFixed(4)} SOL</span>
                      )}
                    </div>
                    <div className="token-mini-sub">
                      Bal: {acct.uiAmount.toLocaleString(undefined, { maximumFractionDigits: 4 })}
                      {acct.usdValue !== null ? ` ($${acct.usdValue.toFixed(2)})` : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn-ghost-sm"
                    onClick={() => onInspectToken(acct.mint)}
                  >
                    Audit Mint <ExternalLink size={12} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
