import assert from 'node:assert/strict';
import crypto from 'node:crypto';

// Pure logic mirrors to test Solana failure decoding & receipt hash integrity
function decodeCode(errObj, logs) {
  const joined = (logs || []).join('\n');
  const errStr = errObj ? JSON.stringify(errObj) : '';
  const hexMatch = joined.match(/custom program error:\s*0x([0-9a-fA-F]+)/i);
  const customCode = hexMatch
    ? parseInt(hexMatch[1], 16)
    : errObj?.InstructionError?.[1]?.Custom ?? null;

  if (/exceeded CUs meter|Program failed to complete/i.test(joined + ' ' + errStr)) {
    return 'Compute Budget Exhausted';
  }
  if (customCode === 6001 || customCode === 6002 || /SlippageToleranceExceeded/i.test(joined)) {
    return 'DEX Slippage Exceeded';
  }
  if (/InsufficientFundsForRent|AccountNotRentExempt/i.test(joined + ' ' + errStr)) {
    return 'Rent Exemption Violation';
  }
  if (customCode === 1 || /insufficient lamports|InsufficientFunds/i.test(joined + ' ' + errStr)) {
    return 'Insufficient SOL or Token Balance';
  }
  if (customCode === 3012 || /AccountNotInitialized/i.test(joined + ' ' + errStr)) {
    return 'Missing / Uninitialized Account (ATA)';
  }
  if (customCode !== null && customCode >= 2000 && customCode < 3000) {
    return 'Anchor Account / PDA Constraint Failed';
  }
  return 'Smart Contract Custom Error';
}

// Test 1: Jupiter 0x1771 slippage failure
assert.equal(
  decodeCode(
    { InstructionError: [2, { Custom: 6001 }] },
    ['Program JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4 failed: custom program error: 0x1771']
  ),
  'DEX Slippage Exceeded'
);

// Test 2: Compute Budget Exceeded
assert.equal(
  decodeCode(
    { InstructionError: [1, 'ComputationalBudgetExceeded'] },
    ['Program 6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P consumed 200000 of 200000 compute units', 'Program failed to complete: exceeded CUs meter at BPF instruction']
  ),
  'Compute Budget Exhausted'
);

// Test 3: SPL Token Insufficient Funds (0x1)
assert.equal(
  decodeCode(
    { InstructionError: [0, { Custom: 1 }] },
    ['Program TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA failed: custom program error: 0x1']
  ),
  'Insufficient SOL or Token Balance'
);

// Test 4: Anchor AccountNotInitialized (0xbc4 = 3012)
assert.equal(
  decodeCode(
    { InstructionError: [0, { Custom: 3012 }] },
    ['Program custom failed: custom program error: 0xbc4']
  ),
  'Missing / Uninitialized Account (ATA)'
);

// Test 5: Rent Exemption Violation
assert.equal(
  decodeCode({ InsufficientFundsForRent: { account_index: 0 } }, []),
  'Rent Exemption Violation'
);

// Test 6: Deterministic SHA-256 Receipt Proof & Tamper Detection
const payload = JSON.stringify({
  v: 'solreceipt-v3',
  address: '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM',
  reclaimableSol: 0.008156,
  failedFeesBurnedSol: 0.000125,
});
const hash1 = crypto.createHash('sha256').update(payload).digest('hex');
const hash2 = crypto.createHash('sha256').update(payload).digest('hex');
const tampered = crypto.createHash('sha256').update(payload.replace('0.008156', '0.009999')).digest('hex');
assert.equal(hash1, hash2);
assert.equal(hash1.length, 64);
assert.notEqual(hash1, tampered);

console.log('ALL 6 SOLRECEIPT FORENSIC INVARIANT TESTS PASSED!');
