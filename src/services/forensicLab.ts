import { LAMPORTS_PER_SOL, PublicKey } from '@solana/web3.js';
import type { NetworkCluster, WalletAuditResult } from '../types/solana';
import { DEFAULT_RPCS, inspectSolanaAddress } from './solanaInspector';

export interface FailedTxSample {
  signature: string;
  slot: number;
  blockTime: number | null;
  feeLamports: number;
  feeSol: number;
  computeUnits: number | null;
  shortCause: string;
  errCode: string;
}

export interface WalletReceiptData {
  receiptId: string;
  audit: WalletAuditResult;
  scannedSlot: number;
  failedTxCountRecent: number;
  confirmedTxCountRecent: number;
  sampledFailedTxs: FailedTxSample[];
  totalRecentFeesSol: number;
  failedFeesBurnedSol: number;
  failedFeesBurnedUsd: number;
  totalWastedSol: number;
  totalWastedUsd: number;
  medianPriorityMicroLamports: number;
  p75PriorityMicroLamports: number;
  sha256Hash: string;
  canonicalPayload: string;
  generatedAt: string;
}

export interface TxAutopsyResult {
  signature: string;
  cluster: NetworkCluster;
  endpoint: string;
  slot: number;
  blockTime: number | null;
  status: 'Failed' | 'Confirmed';
  feeLamports: number;
  feeSol: number;
  feeUsd: number;
  computeUnitsConsumed: number | null;
  computeUnitLimitHint: number;
  errorCategory: string;
  errorCode: string;
  failingProgram: string | null;
  plainEnglishDiagnosis: string;
  recommendedFix: string;
  recommendedPriorityMicroLamports: number;
  typescriptFixSnippet: string;
  rawLogs: string[];
  rawErrJson: string | null;
}

export interface RpcMethodProbe {
  method: string;
  label: string;
  status: 'PASS' | 'BLOCKED' | 'CAPPED' | 'ERROR';
  httpStatus: number | null;
  rpcErrorCode: number | null;
  latencyMs: number;
  detail: string;
}

export interface RpcEndpointBenchmark {
  name: string;
  endpoint: string;
  overallStatus: 'BROWSER-SAFE' | 'PARTIAL (NEEDS FALLBACK)' | 'BLOCKED IN BROWSER';
  passedCount: number;
  totalCount: number;
  avgLatencyMs: number;
  probes: RpcMethodProbe[];
}

export const CHAOS_BENCHMARK_ENDPOINTS = [
  {
    name: 'Solana Foundation Public RPC',
    endpoint: 'https://api.mainnet-beta.solana.com',
  },
  {
    name: 'PublicNode Keyless RPC',
    endpoint: 'https://solana-rpc.publicnode.com',
  },
];

export const RECEIPT_DEMO_PRESETS = [
  {
    id: 'trader',
    label: 'Active DeFi Trader',
    tag: 'Real Mainnet',
    address: '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM',
    description: 'High-activity mainnet wallet with live rent accounts & tx history',
  },
  {
    id: 'jup-active',
    label: 'High-Traffic Routing Wallet',
    tag: 'Failed Txs + Fees',
    address: 'JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4',
    description: 'Busy aggregator address showcasing live failed swaps & fee burn',
  },
  {
    id: 'builder',
    label: 'Solana Ecosystem Wallet',
    tag: 'Token-2022 + SPL',
    address: 'mvines9iiHiQTysrwkJjGf2gb9Ex9jXJX8ns3qwf2kN',
    description: 'Real Solana builder address with multi-token SPL accounts',
  },
];

async function rawRpcCall(
  endpoint: string,
  method: string,
  params: unknown[] = [],
  timeoutMs = 9000
): Promise<{ ok: boolean; httpStatus: number | null; rpcErrorCode: number | null; result: any; errorMessage: string | null; latencyMs: number }> {
  const start = performance.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: Math.floor(Math.random() * 1000000),
        method,
        params,
      }),
      signal: controller.signal,
    });
    const latencyMs = Math.round(performance.now() - start);

    if (!res.ok) {
      let msg = `HTTP ${res.status}`;
      try {
        const txt = await res.text();
        if (txt) msg = `HTTP ${res.status}: ${txt.slice(0, 120)}`;
      } catch {
        // ignore
      }
      return {
        ok: false,
        httpStatus: res.status,
        rpcErrorCode: null,
        result: null,
        errorMessage: msg,
        latencyMs,
      };
    }

    const json = await res.json();
    if (json?.error) {
      return {
        ok: false,
        httpStatus: res.status,
        rpcErrorCode: typeof json.error.code === 'number' ? json.error.code : null,
        result: null,
        errorMessage: json.error.message || `RPC error ${json.error.code}`,
        latencyMs,
      };
    }

    return {
      ok: true,
      httpStatus: res.status,
      rpcErrorCode: null,
      result: json?.result,
      errorMessage: null,
      latencyMs,
    };
  } catch (err: any) {
    return {
      ok: false,
      httpStatus: null,
      rpcErrorCode: null,
      result: null,
      errorMessage: err?.name === 'AbortError' ? 'Timeout (>9s)' : err?.message || 'CORS / Network blocked',
      latencyMs: Math.round(performance.now() - start),
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const hashBuf = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hashBuf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback deterministic FNV-1a hex if subtle unavailable in insecure context
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < data.length; i++) {
    h1 ^= data[i];
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= data[i];
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return (
    (h1 >>> 0).toString(16).padStart(8, '0') +
    (h2 >>> 0).toString(16).padStart(8, '0')
  ).repeat(4);
}

export interface DecodedSolanaFailure {
  category: string;
  code: string;
  failingProgram: string | null;
  diagnosis: string;
  fix: string;
  tsSnippet: string;
}

export function decodeSolanaError(
  errObj: any,
  logs: string[],
  recommendedMicroLamports = 25000
): DecodedSolanaFailure {
  const joinedLogs = (logs || []).join('\n');
  const errStr = errObj ? JSON.stringify(errObj) : '';

  // Extract last invoked program before failure
  let failingProgram: string | null = null;
  for (const line of logs || []) {
    const m = line.match(/Program ([1-9A-HJ-NP-Za-km-z]{32,44}) failed:/);
    if (m) failingProgram = m[1];
  }
  if (!failingProgram) {
    for (const line of logs || []) {
      const m = line.match(/Program ([1-9A-HJ-NP-Za-km-z]{32,44}) invoke/);
      if (m) failingProgram = m[1];
    }
  }

  // Extract custom hex or decimal error code
  const hexMatch = joinedLogs.match(/custom program error:\s*0x([0-9a-fA-F]+)/i);
  const anchorCodeMatch = joinedLogs.match(/Error Number:\s*(\d+)/i);
  const anchorNameMatch = joinedLogs.match(/Error Code:\s*([A-Za-z0-9_]+)/i);
  let customCodeNum: number | null = null;
  if (hexMatch) customCodeNum = parseInt(hexMatch[1], 16);
  else if (anchorCodeMatch) customCodeNum = parseInt(anchorCodeMatch[1], 10);
  else if (errObj?.InstructionError?.[1]?.Custom !== undefined) {
    customCodeNum = Number(errObj.InstructionError[1].Custom);
  }

  // 1. Compute Budget Exceeded
  if (
    /exceeded CUs meter|Program failed to complete|ComputationalBudgetExceeded/i.test(
      joinedLogs + ' ' + errStr
    )
  ) {
    return {
      category: 'Compute Budget Exhausted',
      code: 'ExceededCUs',
      failingProgram,
      diagnosis:
        'The transaction ran out of Compute Units (default 200,000 CU) mid-execution, burning the full fee while reverting all state changes.',
      fix: `Simulate the transaction first, add a 20% Compute Unit headroom (e.g. 350,000–450,000 CU), and pair it with ~${recommendedMicroLamports.toLocaleString()} microLamports/CU priority fee.`,
      tsSnippet: `import { ComputeBudgetProgram } from '@solana/web3.js';

// Prepend before your swap/program instructions:
tx.add(
  ComputeBudgetProgram.setComputeUnitLimit({ units: 400_000 }),
  ComputeBudgetProgram.setComputeUnitPrice({ microLamports: ${recommendedMicroLamports} })
);`,
    };
  }

  // 2. Slippage Tolerance Exceeded (Jupiter 6001 / 0x1771, Raydium 30, Pump.fun 6002)
  if (
    customCodeNum === 6001 ||
    customCodeNum === 6002 ||
    customCodeNum === 6017 ||
    /SlippageToleranceExceeded|exceeds desired slippage|TooLittleSolReceived|TooMuchSolRequired/i.test(
      joinedLogs
    )
  ) {
    const codeLabel = customCodeNum ? `0x${customCodeNum.toString(16)} (${customCodeNum})` : 'Slippage';
    return {
      category: 'DEX Slippage Exceeded',
      code: codeLabel,
      failingProgram,
      diagnosis:
        'Price moved past your slippage limit before the transaction landed in a block—usually caused by tight slippage bps or slow block inclusion during volatility.',
      fix: `Re-fetch a fresh quote immediately before signing, raise dynamic slippage (e.g. 50–150 bps for volatile pairs), and attach at least ${recommendedMicroLamports.toLocaleString()} microLamports/CU so validators include your tx in the next slot.`,
      tsSnippet: `// Re-quote with tighter landing latency + dynamic slippage:
const quote = await fetch(
  \`https://quote-api.jup.ag/v6/quote?inputMint=\${inMint}&outputMint=\${outMint}&amount=\${amt}&slippageBps=100\`
).then(r => r.json());

// Pair with live priority fee (${recommendedMicroLamports} microLamports/CU):
const priorityFee = ComputeBudgetProgram.setComputeUnitPrice({
  microLamports: ${recommendedMicroLamports},
});`,
    };
  }

  // 3. Rent Exemption Error (MUST check before generic InsufficientFunds!)
  if (/InsufficientFundsForRent|AccountNotRentExempt/i.test(joinedLogs + ' ' + errStr)) {
    return {
      category: 'Rent Exemption Violation',
      code: 'InsufficientFundsForRent',
      failingProgram,
      diagnosis:
        'An account ended the transaction with fewer lamports than Solana requires for rent exemption (e.g. draining a wallet to 0.0001 SOL instead of 0 SOL).',
      fix: 'Either keep >= 0.00089088 SOL in the account or drain the exact full balance minus the transaction fee so the account closes cleanly.',
      tsSnippet: `const rentMin = await connection.getMinimumBalanceForRentExemption(0);
// Leave either >= rentMin or 0 lamports after fee`,
    };
  }

  // 4. Insufficient Funds (0x1 or InsufficientFunds)
  if (
    customCodeNum === 1 ||
    /insufficient lamports|insufficient funds|InsufficientFunds/i.test(joinedLogs + ' ' + errStr)
  ) {
    return {
      category: 'Insufficient SOL or Token Balance',
      code: customCodeNum === 1 ? '0x1 (InsufficientFunds)' : 'InsufficientFunds',
      failingProgram,
      diagnosis:
        'The signer or source token account lacked enough SOL (for transfer + rent-exemption + priority fee) or SPL tokens to satisfy the instruction.',
      fix: 'Reserve at least 0.005 SOL above transfer amounts for ATA rent (~0.002039 SOL per new token account) and priority fees, and check exact raw token balance before building the tx.',
      tsSnippet: `const MIN_SOL_BUFFER = 0.005 * LAMPORTS_PER_SOL;
const balance = await connection.getBalance(walletPubkey);
if (balance < transferLamports + MIN_SOL_BUFFER) {
  throw new Error('Keep >= 0.005 SOL buffer for ATA rent & priority fee.');
}`,
    };
  }

  // 5. Account Not Initialized (Anchor 3012 / 0xbc4 or UninitializedAccount)
  if (
    customCodeNum === 3012 ||
    /AccountNotInitialized|UninitializedAccount/i.test(joinedLogs + ' ' + errStr)
  ) {
    return {
      category: 'Missing / Uninitialized Account (ATA)',
      code: customCodeNum === 3012 ? '0xbc4 (3012)' : 'AccountNotInitialized',
      failingProgram,
      diagnosis:
        'An expected token account (ATA) or program PDA did not exist on-chain yet when the instruction tried to read or write it.',
      fix: 'Prepend an idempotent createAssociatedTokenAccountIdempotentInstruction before the transfer/swap so missing ATAs are created safely in the same transaction.',
      tsSnippet: `import { createAssociatedTokenAccountIdempotentInstruction } from '@solana/spl-token';

tx.add(
  createAssociatedTokenAccountIdempotentInstruction(
    payerPubkey,
    destinationAta,
    ownerPubkey,
    mintPubkey
  )
);`,
    };
  }

  // 6. Anchor Constraint / Seed Mismatch (2000-2999)
  if (
    (customCodeNum !== null && customCodeNum >= 2000 && customCodeNum < 3000) ||
    /ConstraintSeeds|ConstraintHasOne|ConstraintSigner/i.test(joinedLogs)
  ) {
    const codeStr = anchorNameMatch?.[1] || `Anchor #${customCodeNum}`;
    return {
      category: 'Anchor Account / PDA Constraint Failed',
      code: customCodeNum ? `0x${customCodeNum.toString(16)} (${codeStr})` : codeStr,
      failingProgram,
      diagnosis: `The Anchor smart contract rejected an input account (${codeStr})—typically caused by wrong PDA seeds, stale state, or a mismatched signer.`,
      fix: 'Re-derive the PDA on the client using the exact program seeds and verify the wallet signer matches the account authority before sending.',
      tsSnippet: `const [pda] = PublicKey.findProgramAddressSync(
  [Buffer.from('state'), owner.toBuffer()],
  PROGRAM_ID
);`,
    };
  }

  // 7. Generic Custom Program Error
  if (customCodeNum !== null) {
    const nameHint = anchorNameMatch ? ` (${anchorNameMatch[1]})` : '';
    return {
      category: 'Smart Contract Custom Error',
      code: `0x${customCodeNum.toString(16)} (${customCodeNum})${nameHint}`,
      failingProgram,
      diagnosis: `Program ${failingProgram ? failingProgram.slice(0, 8) + '...' : 'on-chain'} reverted with custom error ${customCodeNum}${nameHint}. This commonly happens when on-chain pool state changes between simulation and confirmation.`,
      fix: `Always run simulateTransaction() right before sendRawTransaction(), inspect the program IDL for error code ${customCodeNum}, and boost landing speed with ~${recommendedMicroLamports.toLocaleString()} microLamports/CU.`,
      tsSnippet: `const sim = await connection.simulateTransaction(versionedTx);
if (sim.value.err) {
  console.error('Aborted before burning fee:', sim.value.logs);
  return;
}`,
    };
  }

  // 8. Fallback
  return {
    category: 'On-Chain Execution Revert',
    code: errStr ? errStr.slice(0, 42) : 'ExecutionFailed',
    failingProgram,
    diagnosis:
      'The transaction was accepted by a validator (charging the base + priority fee) but reverted during instruction execution.',
    fix: `Run simulateTransaction() before broadcasting to avoid burning fees on guaranteed reverts, and check the failing log line below.`,
    tsSnippet: `const sim = await connection.simulateTransaction(tx);
if (sim.value.err) throw new Error(JSON.stringify(sim.value.err));`,
  };
}

export async function fetchPriorityFeePercentiles(
  endpoint: string
): Promise<{ median: number; p75: number }> {
  const resp = await rawRpcCall(endpoint, 'getRecentPrioritizationFees', []);
  if (!resp.ok || !Array.isArray(resp.result) || resp.result.length === 0) {
    return { median: 15000, p75: 35000 };
  }
  const fees = resp.result
    .map((item: any) => Number(item?.prioritizationFee ?? 0))
    .filter((v: number) => Number.isFinite(v) && v >= 0)
    .sort((a: number, b: number) => a - b);

  if (fees.length === 0) return { median: 15000, p75: 35000 };
  const median = fees[Math.floor(fees.length * 0.5)] || 5000;
  const p75 = Math.max(fees[Math.floor(fees.length * 0.75)] || 25000, 10000);
  return { median, p75 };
}

export async function buildWalletReceipt(
  rawAddress: string,
  endpoint: string,
  cluster: NetworkCluster
): Promise<WalletReceiptData> {
  const auditRes = await inspectSolanaAddress(rawAddress, endpoint, cluster);
  if (auditRes.kind !== 'wallet') {
    throw new Error(
      'That address is a Token Mint. Switch to the Token Audit tab or paste a Solana Wallet address for a Waste Receipt.'
    );
  }

  const [slotResp, feePercentiles] = await Promise.all([
    rawRpcCall(endpoint, 'getSlot', []),
    fetchPriorityFeePercentiles(endpoint),
  ]);

  const scannedSlot = typeof slotResp.result === 'number' ? slotResp.result : 0;

  const failedTxs = auditRes.recentTxs.filter((tx) => tx.status === 'Failed');
  const confirmedTxs = auditRes.recentTxs.filter((tx) => tx.status === 'Confirmed');

  // Sample up to 4 failed transactions + 2 confirmed transactions to measure REAL on-chain fees burned
  const toSampleFailed = failedTxs.slice(0, 4);
  const toSampleConfirmed = confirmedTxs.slice(0, 2);

  const sampledFailedTxs: FailedTxSample[] = [];
  let sampledFailedLamports = 0;
  let sampledConfirmedLamports = 0;

  for (const ftx of toSampleFailed) {
    const txResp = await rawRpcCall(endpoint, 'getTransaction', [
      ftx.signature,
      { encoding: 'jsonParsed', maxSupportedTransactionVersion: 1 },
    ]);
    if (txResp.ok && txResp.result?.meta) {
      const feeLamports = Number(txResp.result.meta.fee ?? 5000);
      const computeUnits =
        typeof txResp.result.meta.computeUnitsConsumed === 'number'
          ? txResp.result.meta.computeUnitsConsumed
          : null;
      const decoded = decodeSolanaError(
        txResp.result.meta.err,
        txResp.result.meta.logMessages || [],
        feePercentiles.p75
      );
      sampledFailedLamports += feeLamports;
      sampledFailedTxs.push({
        signature: ftx.signature,
        slot: ftx.slot,
        blockTime: ftx.blockTime,
        feeLamports,
        feeSol: feeLamports / LAMPORTS_PER_SOL,
        computeUnits,
        shortCause: decoded.category,
        errCode: decoded.code,
      });
    } else {
      // Fallback base fee if RPC pruned tx body
      sampledFailedLamports += 5000;
      sampledFailedTxs.push({
        signature: ftx.signature,
        slot: ftx.slot,
        blockTime: ftx.blockTime,
        feeLamports: 5000,
        feeSol: 5000 / LAMPORTS_PER_SOL,
        computeUnits: null,
        shortCause: 'Execution Reverted',
        errCode: ftx.errText ? ftx.errText.slice(0, 20) : 'Failed',
      });
    }
  }

  for (const ctx of toSampleConfirmed) {
    const txResp = await rawRpcCall(endpoint, 'getTransaction', [
      ctx.signature,
      { encoding: 'jsonParsed', maxSupportedTransactionVersion: 1 },
    ]);
    if (txResp.ok && txResp.result?.meta) {
      sampledConfirmedLamports += Number(txResp.result.meta.fee ?? 5000);
    } else {
      sampledConfirmedLamports += 5000;
    }
  }

  const avgFailedFee =
    toSampleFailed.length > 0 ? sampledFailedLamports / toSampleFailed.length : 5000;
  const avgConfirmedFee =
    toSampleConfirmed.length > 0 ? sampledConfirmedLamports / toSampleConfirmed.length : 5000;

  const estimatedFailedLamports =
    failedTxs.length > toSampleFailed.length
      ? sampledFailedLamports + (failedTxs.length - toSampleFailed.length) * avgFailedFee
      : sampledFailedLamports;

  const estimatedTotalRecentLamports =
    estimatedFailedLamports + confirmedTxs.length * avgConfirmedFee;

  const failedFeesBurnedSol = estimatedFailedLamports / LAMPORTS_PER_SOL;
  const failedFeesBurnedUsd = failedFeesBurnedSol * auditRes.solUsdPrice;
  const totalRecentFeesSol = estimatedTotalRecentLamports / LAMPORTS_PER_SOL;

  const totalWastedSol = auditRes.reclaimableSol + failedFeesBurnedSol;
  const totalWastedUsd = totalWastedSol * auditRes.solUsdPrice;
  const generatedAt = new Date().toISOString();

  const canonicalPayload = JSON.stringify({
    v: 'solreceipt-v3',
    address: auditRes.address,
    cluster,
    slot: scannedSlot,
    solBalance: Number(auditRes.solBalance.toFixed(6)),
    emptyCloseableCount: auditRes.emptyCloseableCount,
    reclaimableSol: Number(auditRes.reclaimableSol.toFixed(6)),
    failedTxCountRecent: failedTxs.length,
    failedFeesBurnedSol: Number(failedFeesBurnedSol.toFixed(6)),
    token2022Count: auditRes.token2022Count,
    generatedAt,
  });

  const sha256Hash = await sha256Hex(canonicalPayload);
  const receiptId = `SR-${sha256Hash.slice(0, 8).toUpperCase()}`;

  return {
    receiptId,
    audit: auditRes,
    scannedSlot,
    failedTxCountRecent: failedTxs.length,
    confirmedTxCountRecent: confirmedTxs.length,
    sampledFailedTxs,
    totalRecentFeesSol,
    failedFeesBurnedSol,
    failedFeesBurnedUsd,
    totalWastedSol,
    totalWastedUsd,
    medianPriorityMicroLamports: feePercentiles.median,
    p75PriorityMicroLamports: feePercentiles.p75,
    sha256Hash,
    canonicalPayload,
    generatedAt,
  };
}

export async function runTxAutopsy(
  rawSignature: string,
  endpoint: string,
  cluster: NetworkCluster,
  solUsdPrice = 150
): Promise<TxAutopsyResult> {
  const sig = rawSignature.trim();
  if (sig.length < 40 || sig.length > 100) {
    throw new Error('Please paste a valid Solana Base58 transaction signature (87–88 characters).');
  }

  const [txResp, feePercentiles] = await Promise.all([
    rawRpcCall(endpoint, 'getTransaction', [
      sig,
      { encoding: 'jsonParsed', maxSupportedTransactionVersion: 1 },
    ]),
    fetchPriorityFeePercentiles(endpoint),
  ]);

  if (!txResp.ok || !txResp.result) {
    throw new Error(
      txResp.errorMessage ||
        'Transaction not found on this RPC endpoint (or pruned on keyless node). Try a recent mainnet signature.'
    );
  }

  const tx = txResp.result;
  const meta = tx.meta || {};
  const feeLamports = Number(meta.fee ?? 5000);
  const feeSol = feeLamports / LAMPORTS_PER_SOL;
  const feeUsd = feeSol * solUsdPrice;
  const computeUnitsConsumed =
    typeof meta.computeUnitsConsumed === 'number' ? meta.computeUnitsConsumed : null;
  const rawLogs: string[] = Array.isArray(meta.logMessages) ? meta.logMessages : [];
  const isFailed = Boolean(meta.err);

  if (!isFailed) {
    return {
      signature: sig,
      cluster,
      endpoint,
      slot: Number(tx.slot ?? 0),
      blockTime: tx.blockTime ?? null,
      status: 'Confirmed',
      feeLamports,
      feeSol,
      feeUsd,
      computeUnitsConsumed,
      computeUnitLimitHint: computeUnitsConsumed ? Math.ceil(computeUnitsConsumed * 1.2) : 200000,
      errorCategory: 'Healthy Confirmed Transaction',
      errorCode: 'OK (0 errors)',
      failingProgram: null,
      plainEnglishDiagnosis:
        'This transaction succeeded cleanly on-chain with zero instruction errors.',
      recommendedFix: computeUnitsConsumed
        ? `It consumed ${computeUnitsConsumed.toLocaleString()} CUs. Setting setComputeUnitLimit({ units: ${Math.ceil(computeUnitsConsumed * 1.15).toLocaleString()} }) optimizes priority fee efficiency.`
        : 'No fix needed—execution confirmed smoothly.',
      recommendedPriorityMicroLamports: feePercentiles.p75,
      typescriptFixSnippet: `// Optimize fee landing using exact measured CU + 15% buffer:\ntx.add(\n  ComputeBudgetProgram.setComputeUnitLimit({ units: ${computeUnitsConsumed ? Math.ceil(computeUnitsConsumed * 1.15) : 200000} }),\n  ComputeBudgetProgram.setComputeUnitPrice({ microLamports: ${feePercentiles.median} })\n);`,
      rawLogs,
      rawErrJson: null,
    };
  }

  const decoded = decodeSolanaError(meta.err, rawLogs, feePercentiles.p75);

  return {
    signature: sig,
    cluster,
    endpoint,
    slot: Number(tx.slot ?? 0),
    blockTime: tx.blockTime ?? null,
    status: 'Failed',
    feeLamports,
    feeSol,
    feeUsd,
    computeUnitsConsumed,
    computeUnitLimitHint: computeUnitsConsumed
      ? Math.max(Math.ceil(computeUnitsConsumed * 1.3), 300000)
      : 400000,
    errorCategory: decoded.category,
    errorCode: decoded.code,
    failingProgram: decoded.failingProgram,
    plainEnglishDiagnosis: decoded.diagnosis,
    recommendedFix: decoded.fix,
    recommendedPriorityMicroLamports: feePercentiles.p75,
    typescriptFixSnippet: decoded.tsSnippet,
    rawLogs,
    rawErrJson: JSON.stringify(meta.err),
  };
}

export async function fetchLiveFailedMainnetSignature(
  endpoint: string
): Promise<{ signature: string; sourceLabel: string }> {
  // Query busy high-throughput mainnet aggregator addresses for a genuine live failed tx right now
  const candidates = [
    {
      address: 'JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4',
      label: 'Live Jupiter v6 Failed Swap',
    },
    {
      address: '6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P',
      label: 'Live Pump.fun Failed Trade',
    },
    {
      address: '675kPX9MHTjS2zt1qfr1NYHuzeLXfQM9H24wFSUt1Mp8',
      label: 'Live Raydium AMM Failed Tx',
    },
  ];

  for (const c of candidates) {
    const resp = await rawRpcCall(endpoint, 'getSignaturesForAddress', [c.address, { limit: 25 }]);
    if (resp.ok && Array.isArray(resp.result)) {
      const failed = resp.result.find((row: any) => row?.err !== null && row?.signature);
      if (failed?.signature) {
        return { signature: failed.signature, sourceLabel: c.label };
      }
    }
  }

  throw new Error('Could not find a live failed signature right now—paste any Solana tx signature directly.');
}

const TEST_WALLET = '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM';
const TEST_SPL_PROGRAM = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';
const TEST_PUBKEYS_12 = [
  'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
  'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB',
  'So11111111111111111111111111111111111111112',
  'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
  'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
  '2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo',
  'mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So',
  'J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn',
  'bSo13r4TkiE4KumL71LsHTPpL2euBYLFx6h9HP3piy1',
  'rndrizKT3MK1iimdxRdWabcF7Zg7AR5T4nud4EkHBof',
  'HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3',
  'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm',
];

export async function runRpcChaosBenchmark(
  customEndpoint?: string
): Promise<RpcEndpointBenchmark[]> {
  const targets = [...CHAOS_BENCHMARK_ENDPOINTS];
  const trimmedCustom = customEndpoint?.trim();
  if (
    trimmedCustom &&
    /^https?:\/\//i.test(trimmedCustom) &&
    !targets.some((t) => t.endpoint === trimmedCustom)
  ) {
    targets.push({ name: 'Custom Builder RPC', endpoint: trimmedCustom });
  }

  const results: RpcEndpointBenchmark[] = [];

  for (const target of targets) {
    const probes: RpcMethodProbe[] = [];

    // Probe 1: getSlot
    const pSlot = await rawRpcCall(target.endpoint, 'getSlot', []);
    probes.push({
      method: 'getSlot',
      label: 'Basic Liveness & Browser CORS',
      status: pSlot.ok ? 'PASS' : pSlot.httpStatus === 403 ? 'BLOCKED' : 'ERROR',
      httpStatus: pSlot.httpStatus,
      rpcErrorCode: pSlot.rpcErrorCode,
      latencyMs: pSlot.latencyMs,
      detail: pSlot.ok
        ? `Slot #${Number(pSlot.result).toLocaleString()} reachable`
        : pSlot.errorMessage || 'Blocked',
    });

    // Probe 2: getTokenAccountsByOwner (The #1 silent killer on keyless RPCs!)
    const pOwner = await rawRpcCall(target.endpoint, 'getTokenAccountsByOwner', [
      TEST_WALLET,
      { programId: TEST_SPL_PROGRAM },
      { encoding: 'jsonParsed' },
    ]);
    probes.push({
      method: 'getTokenAccountsByOwner',
      label: 'Wallet Token Index Scan',
      status: pOwner.ok
        ? 'PASS'
        : pOwner.httpStatus === 403 || pOwner.rpcErrorCode === -32602 || pOwner.rpcErrorCode === -32601
          ? 'BLOCKED'
          : 'ERROR',
      httpStatus: pOwner.httpStatus,
      rpcErrorCode: pOwner.rpcErrorCode,
      latencyMs: pOwner.latencyMs,
      detail: pOwner.ok
        ? `Returned ${pOwner.result?.value?.length ?? 0} accounts`
        : pOwner.errorMessage || 'Method blocked',
    });

    // Probe 3: getMultipleAccounts (5 keys — safe chunk size)
    const pMulti5 = await rawRpcCall(target.endpoint, 'getMultipleAccounts', [
      TEST_PUBKEYS_12.slice(0, 5),
      { encoding: 'jsonParsed' },
    ]);
    probes.push({
      method: 'getMultipleAccounts (5)',
      label: '5-Key Chunked Batch Read',
      status: pMulti5.ok ? 'PASS' : pMulti5.httpStatus === 403 ? 'BLOCKED' : 'ERROR',
      httpStatus: pMulti5.httpStatus,
      rpcErrorCode: pMulti5.rpcErrorCode,
      latencyMs: pMulti5.latencyMs,
      detail: pMulti5.ok
        ? `5/5 accounts fetched cleanly`
        : pMulti5.errorMessage || 'Failed',
    });

    // Probe 4: getMultipleAccounts (12 keys — exposes hidden 5-key cap!)
    const pMulti12 = await rawRpcCall(target.endpoint, 'getMultipleAccounts', [
      TEST_PUBKEYS_12,
      { encoding: 'jsonParsed' },
    ]);
    probes.push({
      method: 'getMultipleAccounts (12)',
      label: '12-Key Batch Limit Trap',
      status: pMulti12.ok
        ? 'PASS'
        : pMulti5.ok && !pMulti12.ok
          ? 'CAPPED'
          : pMulti12.httpStatus === 403
            ? 'BLOCKED'
            : 'ERROR',
      httpStatus: pMulti12.httpStatus,
      rpcErrorCode: pMulti12.rpcErrorCode,
      latencyMs: pMulti12.latencyMs,
      detail: pMulti12.ok
        ? `12/12 batch allowed`
        : pMulti5.ok
          ? `Capped! 5 keys work, 12 keys fail (${pMulti12.errorMessage})`
          : pMulti12.errorMessage || 'Blocked',
    });

    // Probe 5: getRecentPrioritizationFees
    const pFees = await rawRpcCall(target.endpoint, 'getRecentPrioritizationFees', []);
    probes.push({
      method: 'getRecentPrioritizationFees',
      label: 'Live Fee Market Telemetry',
      status: pFees.ok ? 'PASS' : pFees.httpStatus === 403 ? 'BLOCKED' : 'ERROR',
      httpStatus: pFees.httpStatus,
      rpcErrorCode: pFees.rpcErrorCode,
      latencyMs: pFees.latencyMs,
      detail: pFees.ok
        ? `${Array.isArray(pFees.result) ? pFees.result.length : 0} live slot samples`
        : pFees.errorMessage || 'Blocked',
    });

    const passedCount = probes.filter((p) => p.status === 'PASS').length;
    const avgLatencyMs = Math.round(
      probes.reduce((acc, p) => acc + p.latencyMs, 0) / probes.length
    );

    results.push({
      name: target.name,
      endpoint: target.endpoint,
      overallStatus:
        passedCount === probes.length
          ? 'BROWSER-SAFE'
          : passedCount >= 2
            ? 'PARTIAL (NEEDS FALLBACK)'
            : 'BLOCKED IN BROWSER',
      passedCount,
      totalCount: probes.length,
      avgLatencyMs,
      probes,
    });
  }

  return results;
}

export const ZERO_RPC_FALLBACK_KIT_SNIPPET = `// solana-zero-rpc-kit.ts — Browser-Safe Solana Discovery without Paid RPC Keys
// Learned during Superteam Winter Challenge after hitting 403 & -32602 on public RPCs.
import { PublicKey } from '@solana/web3.js';

const ATA_PROGRAM = new PublicKey('ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL');

export function deriveAta(owner: PublicKey, mint: PublicKey, tokenProgram: PublicKey): PublicKey {
  return PublicKey.findProgramAddressSync(
    [owner.toBuffer(), tokenProgram.toBuffer(), mint.toBuffer()],
    ATA_PROGRAM
  )[0];
}

// Many keyless RPCs cap getMultipleAccounts to 5 pubkeys per call (returning -32602 above 5).
export async function fetchAccountsChunked(
  rpcUrl: string,
  pubkeys: string[],
  chunkSize = 5
): Promise<any[]> {
  const results: any[] = [];
  for (let i = 0; i < pubkeys.length; i += chunkSize) {
    const chunk = pubkeys.slice(i, i + chunkSize);
    const res = await fetch(rpcUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: i + 1,
        method: 'getMultipleAccounts',
        params: [chunk, { encoding: 'jsonParsed' }],
      }),
    });
    const json = await res.json();
    if (json.error) throw new Error(json.error.message);
    results.push(...(json.result?.value || []));
  }
  return results;
}`;

export function renderReceiptToPngDataUrl(receipt: WalletReceiptData): string {
  const width = 760;
  const height = 1140;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Dark workbench frame
  ctx.fillStyle = '#0d1117';
  ctx.fillRect(0, 0, width, height);

  // Paper body with serrated zig-zag top/bottom
  const padX = 56;
  const paperW = width - padX * 2;
  const topY = 48;
  const botY = height - 48;
  const tooth = 14;

  ctx.fillStyle = '#f8f4ea';
  ctx.beginPath();
  ctx.moveTo(padX, topY + tooth);
  for (let x = padX; x < padX + paperW; x += tooth * 2) {
    ctx.lineTo(x + tooth, topY);
    ctx.lineTo(Math.min(x + tooth * 2, padX + paperW), topY + tooth);
  }
  ctx.lineTo(padX + paperW, botY - tooth);
  for (let x = padX + paperW; x > padX; x -= tooth * 2) {
    ctx.lineTo(x - tooth, botY);
    ctx.lineTo(Math.max(x - tooth * 2, padX), botY - tooth);
  }
  ctx.closePath();
  ctx.fill();

  const left = padX + 42;
  const right = padX + paperW - 42;
  let y = topY + 62;

  const drawRule = (dashed = true) => {
    ctx.save();
    ctx.strokeStyle = '#9b9588';
    ctx.lineWidth = 1.5;
    if (dashed) ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(right, y);
    ctx.stroke();
    ctx.restore();
    y += 28;
  };

  const drawRow = (label: string, value: string, bold = false, color = '#14171c') => {
    ctx.font = `${bold ? '700' : '500'} 20px "Courier New", monospace`;
    ctx.fillStyle = '#383d46';
    ctx.textAlign = 'left';
    ctx.fillText(label, left, y);
    ctx.fillStyle = color;
    ctx.textAlign = 'right';
    ctx.fillText(value, right, y);
    y += 34;
  };

  // Header
  ctx.fillStyle = '#14171c';
  ctx.textAlign = 'center';
  ctx.font = '700 34px "Courier New", monospace';
  ctx.fillText('SOLRECEIPT // SOLGUARD v3', width / 2, y);
  y += 28;
  ctx.font = '500 16px "Courier New", monospace';
  ctx.fillStyle = '#5c626d';
  ctx.fillText('ON-CHAIN SOLANA WASTE & FORENSIC AUDIT RECEIPT', width / 2, y);
  y += 30;
  drawRule(true);

  const shortAddr = `${receipt.audit.address.slice(0, 8)}...${receipt.audit.address.slice(-8)}`;
  drawRow('RECEIPT ID', receipt.receiptId, true);
  drawRow('WALLET', shortAddr);
  drawRow('CLUSTER / SLOT', `${receipt.audit.cluster.toUpperCase()} #${receipt.scannedSlot}`);
  drawRow('TIMESTAMP', receipt.generatedAt.replace('T', ' ').slice(0, 19) + 'Z');
  drawRule(true);

  // Itemized Waste Lines
  ctx.textAlign = 'left';
  ctx.font = '700 17px "Courier New", monospace';
  ctx.fillStyle = '#6c727d';
  ctx.fillText('ITEMIZED ON-CHAIN LEAKAGE & RISK', left, y);
  y += 34;

  drawRow(
    `EMPTY RENT ACCOUNTS (${receipt.audit.emptyCloseableCount})`,
    `${receipt.audit.reclaimableSol.toFixed(5)} SOL`,
    true,
    receipt.audit.reclaimableSol > 0 ? '#b45309' : '#15803d'
  );
  drawRow(
    `FAILED TX FEE BURN (${receipt.failedTxCountRecent} recent)`,
    `${receipt.failedFeesBurnedSol.toFixed(6)} SOL`,
    true,
    receipt.failedTxCountRecent > 0 ? '#b91c1c' : '#15803d'
  );
  drawRow(
    'ACTIVE SPL / TOKEN-2022',
    `${receipt.audit.activeHoldingsCount} active (${receipt.audit.token2022Count} T22)`
  );
  drawRow('LIQUID SOL BALANCE', `${receipt.audit.solBalance.toFixed(4)} SOL`);
  drawRow('WALLET HYGIENE SCORE', `${receipt.audit.hygieneScore} / 100`, true);
  drawRule(false);

  // Total
  ctx.font = '700 24px "Courier New", monospace';
  ctx.fillStyle = '#14171c';
  ctx.textAlign = 'left';
  ctx.fillText('TOTAL RECLAIMABLE + BURNED', left, y);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#b91c1c';
  ctx.fillText(`${receipt.totalWastedSol.toFixed(5)} SOL`, right, y);
  y += 30;
  ctx.font = '700 19px "Courier New", monospace';
  ctx.fillStyle = '#525864';
  ctx.fillText(`(~$${receipt.totalWastedUsd.toFixed(2)} USD @ $${receipt.audit.solUsdPrice.toFixed(2)}/SOL)`, right, y);
  y += 34;
  drawRule(true);

  // SHA-256 Proof
  ctx.textAlign = 'left';
  ctx.font = '700 15px "Courier New", monospace';
  ctx.fillStyle = '#474d58';
  ctx.fillText('VERIFIABLE SHA-256 AUDIT PROOF:', left, y);
  y += 24;
  ctx.font = '500 14px "Courier New", monospace';
  ctx.fillStyle = '#14171c';
  ctx.fillText(receipt.sha256Hash.slice(0, 32), left, y);
  y += 20;
  ctx.fillText(receipt.sha256Hash.slice(32), left, y);
  y += 34;

  // Deterministic Barcode from SHA-256 hash
  const barX = left + 20;
  const barW = right - left - 40;
  const barH = 64;
  ctx.fillStyle = '#14171c';
  let cx = barX;
  for (let i = 0; i < receipt.sha256Hash.length && cx < barX + barW - 4; i++) {
    const val = parseInt(receipt.sha256Hash[i], 16);
    const w = (val % 3) + 1.5;
    if (i % 2 === 0 || val > 7) {
      ctx.fillRect(cx, y, w, barH);
    }
    cx += w + ((val % 2) + 1.5);
  }
  y += barH + 34;

  ctx.textAlign = 'center';
  ctx.font = '700 16px "Courier New", monospace';
  ctx.fillStyle = '#14171c';
  ctx.fillText('ZERO WALLET CONNECT • 100% READ-ONLY MAINNET', width / 2, y);
  y += 24;
  ctx.font = '500 14px "Courier New", monospace';
  ctx.fillStyle = '#646a76';
  ctx.fillText('alimozafari.github.io/solguard  •  #WinterChallenge', width / 2, y);

  return canvas.toDataURL('image/png');
}

export { DEFAULT_RPCS };
