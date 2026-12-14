# 🛡️ AgentSpendGuard

**Policy guardrails + tamper-evident audit log for AI agents that spend money.**

Built for the **Terminal 3 Build+Scale Agent Micro Grant** (DoraHacks, deadline 24 Dec 2026).

AI agents now pay for APIs, compute, data and bounty entries on their own. One bad
prompt or one compromised skill can drain a wallet. AgentSpendGuard sits between
the agent and the wallet: every spend is checked against a human-set policy
*before* it is sent, and every decision is written to a SHA-256 hash-chained
audit log that anyone can verify — tampering with history breaks the chain.

## Decisions

- `allow` — within policy, send it
- `needs-approval` — above the human-approval threshold, ask first
- `deny` — over caps, wrong chain/category, or blocklisted recipient

Default policy: $50/tx cap, $200/day cap, approval above $20,
chains solana/base/ethereum, categories api/compute/data/bounty-entry/tooling.
All configurable via `PUT /api/policy`.

## Run it (zero dependencies)

```bash
npm start          # http://localhost:8787
npm test           # 5 tests
```

```bash
curl -X POST localhost:8787/api/check -H 'content-type: application/json' \
  -d '{"agent":"my-agent","amountUsd":12.5,"chain":"solana","category":"api","purpose":"API credits"}'
# {"decision":"allow","reasons":["within policy"],"auditHash":"…"}

curl localhost:8787/api/audit   # full hash-chained log + verification
```

## Terminal 3 integration

`GET /api/t3-status` loads `@terminal3/t3n-sdk` (optional dependency) when
`T3_API_KEY` is set, so the audit-chain head can be anchored to a T3N identity
(`did:t3n`) and the policy can move into a TEE contract where the agent itself
cannot rewrite the rules. Claim a free key + test credits at terminal3.io.
Without a key the endpoint honestly reports `connected:false` — the guard
still works fully offline.

## Why this, why now

The builder runs real agents that spend real money (bounty entries, API
credits) and hit exactly this problem: no standard pre-send check, no
verifiable record of *why* an agent was allowed to pay. AgentSpendGuard is
the missing seatbelt.

MIT license.
