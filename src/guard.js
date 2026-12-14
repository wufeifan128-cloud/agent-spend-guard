// AgentSpendGuard 核心：支出策略检查 + 审计哈希链
import { createHash } from 'node:crypto';

export const DEFAULT_POLICY = {
  maxPerTxUsd: 50,
  maxDailyUsd: 200,
  requireApprovalAboveUsd: 20,
  allowedChains: ['solana', 'base', 'ethereum'],
  blockedRecipients: [],
  allowedCategories: ['api', 'compute', 'data', 'bounty-entry', 'tooling'],
};

export function evaluateSpend(policy, request, history = []) {
  const reasons = [];
  const amount = Number(request.amountUsd);
  if (!Number.isFinite(amount) || amount <= 0) reasons.push('amount must be a positive number');
  if (amount > policy.maxPerTxUsd) reasons.push(`amount ${amount} exceeds per-transaction cap ${policy.maxPerTxUsd}`);
  const today = new Date().toISOString().slice(0, 10);
  const spentToday = history
    .filter((h) => h.decision === 'allow' && String(h.at).slice(0, 10) === today)
    .reduce((s, h) => s + Number(h.amountUsd || 0), 0);
  if (spentToday + amount > policy.maxDailyUsd) reasons.push(`daily cap exceeded: spent ${spentToday} + ${amount} > ${policy.maxDailyUsd}`);
  if (request.chain && !policy.allowedChains.includes(request.chain)) reasons.push(`chain ${request.chain} not allowed`);
  if (request.recipient && policy.blockedRecipients.includes(request.recipient)) reasons.push('recipient is blocklisted');
  if (request.category && !policy.allowedCategories.includes(request.category)) reasons.push(`category ${request.category} not allowed`);
  if (reasons.length) return { decision: 'deny', reasons };
  if (amount > policy.requireApprovalAboveUsd) return { decision: 'needs-approval', reasons: [`amount ${amount} above approval threshold ${policy.requireApprovalAboveUsd}; a human must approve before sending`] };
  return { decision: 'allow', reasons: ['within policy'] };
}

export function auditEntry(prevHash, request, result) {
  const entry = {
    at: new Date().toISOString(),
    agent: request.agent || 'unknown-agent',
    amountUsd: Number(request.amountUsd),
    chain: request.chain || null,
    category: request.category || null,
    recipient: request.recipient || null,
    purpose: request.purpose || '',
    decision: result.decision,
    reasons: result.reasons,
    prevHash: prevHash || 'GENESIS',
  };
  entry.hash = createHash('sha256').update(JSON.stringify(entry)).digest('hex');
  return entry;
}

export function verifyChain(entries) {
  let prev = 'GENESIS';
  for (const e of entries) {
    if (e.prevHash !== prev) return { ok: false, at: e.hash, error: 'prevHash mismatch' };
    const { hash, ...rest } = e;
    const recomputed = createHash('sha256').update(JSON.stringify(rest)).digest('hex');
    if (recomputed !== hash) return { ok: false, at: hash, error: 'hash mismatch (tampered)' };
    prev = hash;
  }
  return { ok: true, entries: entries.length };
}
