import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, Loader2, Search, Shield, XCircle } from 'lucide-react';
import type { NetworkCluster, TokenAuditResult } from '../types/solana';
import { inspectSolanaAddress } from '../services/solanaInspector';
import { InteractiveCoinGeckoChart } from './MarketChart';

interface TokenAuditPanelProps {
  endpoint: string;
  cluster: NetworkCluster;
  initialMint: string;
  tokenResult: TokenAuditResult | null;
  onResultChange: (res: TokenAuditResult | null) => void;
  onMintChange: (mint: string) => void;
}

const TOKEN_PRESETS = [
  { label: 'PYUSD (Token-2022)', mint: '2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo' },
  { label: 'BONK (SPL + Notice)', mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263' },
  { label: 'JUP (SPL)', mint: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN' },
];

export const TokenAuditPanel: React.FC<TokenAuditPanelProps> = ({
  endpoint,
  cluster,
  initialMint,
  tokenResult,
  onResultChange,
  onMintChange,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAudit = async (mintOverride?: string) => {
    const target = (mintOverride ?? initialMint).trim();
    if (!target) {
      setError('Paste a Solana SPL or Token-2022 mint address.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await inspectSolanaAddress(target, endpoint, cluster);
      if (res.kind !== 'token') {
        setError('That address is a Wallet—switch to the Wallet Receipt tab to scan wallets.');
        return;
      }
      onResultChange(res);
    } catch (err: any) {
      setError(err?.message || 'Failed to inspect token mint.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="panel-stack">
      <div className="workbench-card">
        <div className="card-kicker">04 · SPL &amp; TOKEN-2022 BYTECODE SECURITY AUDIT</div>
        <h2 className="panel-heading">Inspect Token Mint Authorities, Extensions &amp; Market Data</h2>
        <p className="muted-copy">
          Check live Mint/Freeze authorities, Token-2022 extensions (Permanent Delegate, Transfer
          Hook, Confidential Transfer), CoinGecko public notices, and 7D OHLC action before swapping.
        </p>

        <form
          className="search-row"
          onSubmit={(e) => {
            e.preventDefault();
            handleAudit();
          }}
        >
          <div className="input-shell">
            <Search size={16} className="input-icon" />
            <input
              type="text"
              value={initialMint}
              onChange={(e) => onMintChange(e.target.value)}
              placeholder="Paste SPL or Token-2022 mint address..."
              className="text-input"
            />
          </div>
          <button type="submit" className="btn-amber" disabled={loading}>
            {loading ? <Loader2 size={16} className="spin" /> : <Shield size={16} />}
            Audit Token Mint
          </button>
        </form>

        <div className="preset-row">
          {TOKEN_PRESETS.map((p) => (
            <button
              key={p.mint}
              type="button"
              className="preset-chip"
              onClick={() => {
                onMintChange(p.mint);
                handleAudit(p.mint);
              }}
            >
              {p.label}
            </button>
          ))}
        </div>

        {error && (
          <div className="error-banner">
            <AlertTriangle size={16} />
            <span>{error}</span>
          </div>
        )}
      </div>

      {tokenResult && (
        <div className="autopsy-grid">
          <div className="workbench-card">
            <div className="card-header-row">
              <div>
                <div className="card-kicker">
                  {tokenResult.program} · {tokenResult.mint.slice(0, 8)}...
                  {tokenResult.mint.slice(-6)}
                </div>
                <h3 className="autopsy-title">
                  {tokenResult.name} ({tokenResult.symbol})
                </h3>
              </div>
              <span
                className={`pill-badge ${
                  tokenResult.verdict === 'LOW RISK'
                    ? 'pill-emerald'
                    : tokenResult.verdict === 'MODERATE CAUTION'
                      ? 'pill-amber'
                      : 'pill-red'
                }`}
              >
                {tokenResult.verdict} · {tokenResult.securityScore}/100
              </span>
            </div>

            <div className="autopsy-verdict-box">
              <p>{tokenResult.plainEnglishVerdict}</p>
            </div>

            {tokenResult.coingecko?.publicNotice && (
              <div className="fix-callout">
                <div className="card-kicker">COINGECKO PUBLIC NOTICE</div>
                <p>{tokenResult.coingecko.publicNotice}</p>
              </div>
            )}

            <div className="probe-list">
              {tokenResult.findings.map((f) => (
                <div key={f.id} className="probe-row">
                  <div className="probe-left">
                    {f.status === 'pass' ? (
                      <CheckCircle2 size={15} className="text-emerald" />
                    ) : f.status === 'warn' ? (
                      <AlertTriangle size={15} className="text-amber" />
                    ) : f.status === 'fail' ? (
                      <XCircle size={15} className="text-red" />
                    ) : (
                      <Info size={15} className="text-amber" />
                    )}
                    <div>
                      <div className="probe-method">
                        <strong>{f.title}</strong>
                      </div>
                      <div className="probe-detail">{f.detail}</div>
                    </div>
                  </div>
                  <span className="probe-tag tag-cap">{f.badge}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="workbench-card">
            <div className="card-kicker">7D MARKET STRUCTURE &amp; PRICE ACTION</div>
            <div className="telemetry-stats-row">
              <div className="mini-stat">
                <span>Live Price</span>
                <strong>
                  {tokenResult.priceUsd !== null
                    ? `$${tokenResult.priceUsd < 0.01 ? tokenResult.priceUsd.toFixed(7) : tokenResult.priceUsd.toFixed(4)}`
                    : 'N/A'}
                </strong>
              </div>
              <div className="mini-stat">
                <span>DEX Liquidity</span>
                <strong>
                  {tokenResult.liquidityUsd !== null
                    ? `$${(tokenResult.liquidityUsd / 1e6).toFixed(2)}M`
                    : 'N/A'}
                </strong>
              </div>
              <div className="mini-stat">
                <span>24h Volume</span>
                <strong>
                  {tokenResult.volume24hUsd !== null
                    ? `$${(tokenResult.volume24hUsd / 1e6).toFixed(2)}M`
                    : 'N/A'}
                </strong>
              </div>
            </div>

            {tokenResult.coingecko &&
            (tokenResult.coingecko.ohlc7d.length > 0 ||
              tokenResult.coingecko.sparkline7d.length > 0) ? (
              <div style={{ marginTop: 14 }}>
                <InteractiveCoinGeckoChart
                  symbol={tokenResult.symbol}
                  ohlc={tokenResult.coingecko.ohlc7d}
                  sparkline={tokenResult.coingecko.sparkline7d}
                  change7dPct={tokenResult.coingecko.change7dPct}
                  volatility7dPct={tokenResult.coingecko.volatility7dPct}
                  athChangePct={tokenResult.coingecko.athChangePct}
                />
              </div>
            ) : (
              <p className="muted-copy" style={{ marginTop: 14 }}>
                On-chain authority and Token-2022 bytecode checks completed directly from Solana
                Mainnet.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
