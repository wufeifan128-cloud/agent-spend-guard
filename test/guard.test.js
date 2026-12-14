import { test } from 'node:test';
import assert from 'node:assert';
import { DEFAULT_POLICY, evaluateSpend, auditEntry, verifyChain } from '../src/guard.js';

test('allows small in-policy spend', () => {
  assert.equal(evaluateSpend(DEFAULT_POLICY, { amountUsd: 5, chain: 'solana', category: 'api' }).decision, 'allow');
});
test('needs approval above threshold', () => {
  assert.equal(evaluateSpend(DEFAULT_POLICY, { amountUsd: 30, chain: 'base', category: 'compute' }).decision, 'needs-approval');
});
test('denies over per-tx cap', () => {
  assert.equal(evaluateSpend(DEFAULT_POLICY, { amountUsd: 500, chain: 'solana', category: 'api' }).decision, 'deny');
});
test('denies blocked category and chain', () => {
  assert.equal(evaluateSpend(DEFAULT_POLICY, { amountUsd: 5, chain: 'bitcoin', category: 'gambling' }).decision, 'deny');
});
test('audit chain verifies and detects tampering', () => {
  const a = auditEntry(null, { agent: 'x', amountUsd: 5 }, { decision: 'allow', reasons: [] });
  const b = auditEntry(a.hash, { agent: 'x', amountUsd: 9 }, { decision: 'allow', reasons: [] });
  assert.equal(verifyChain([a, b]).ok, true);
  const tampered = { ...b, amountUsd: 900 };
  assert.equal(verifyChain([a, tampered]).ok, false);
});
