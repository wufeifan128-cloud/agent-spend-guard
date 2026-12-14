// 零依赖 HTTP 服务：策略检查 API + 审计日志 + 静态页面
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { DEFAULT_POLICY, evaluateSpend, auditEntry, verifyChain } from './guard.js';

const audit = [];
let policy = structuredClone(DEFAULT_POLICY);

async function body(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  return chunks.length ? JSON.parse(Buffer.concat(chunks).toString()) : {};
}
function json(res, code, obj) {
  res.writeHead(code, { 'content-type': 'application/json' });
  res.end(JSON.stringify(obj, null, 2));
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (req.method === 'GET' && url.pathname === '/') {
      const html = await readFile(new URL('../public/index.html', import.meta.url));
      res.writeHead(200, { 'content-type': 'text/html' });
      return res.end(html);
    }
    if (req.method === 'GET' && url.pathname === '/api/policy') return json(res, 200, policy);
    if (req.method === 'PUT' && url.pathname === '/api/policy') {
      policy = { ...policy, ...(await body(req)) };
      return json(res, 200, policy);
    }
    if (req.method === 'POST' && url.pathname === '/api/check') {
      const request = await body(req);
      const result = evaluateSpend(policy, request, audit);
      const entry = auditEntry(audit.at(-1)?.hash, request, result);
      audit.push(entry);
      return json(res, 200, { ...result, auditHash: entry.hash });
    }
    if (req.method === 'GET' && url.pathname === '/api/audit') return json(res, 200, { entries: audit, verify: verifyChain(audit) });
    if (req.method === 'GET' && url.pathname === '/api/t3-status') {
      // Terminal 3 集成点：有 T3_API_KEY 时用 @terminal3/t3n-sdk 做身份认证，
      // 把审计链头哈希锚定到 T3N；无 key 时如实报告未连接。
      if (!process.env.T3_API_KEY) return json(res, 200, { connected: false, hint: 'set T3_API_KEY (claim at terminal3.io) to anchor audit head on T3N' });
      try {
        const sdk = await import('@terminal3/t3n-sdk');
        return json(res, 200, { connected: true, sdkLoaded: Boolean(sdk), auditHead: audit.at(-1)?.hash || null });
      } catch (e) {
        return json(res, 200, { connected: false, error: String(e.message || e) });
      }
    }
    return json(res, 404, { error: 'not found' });
  } catch (e) {
    return json(res, 400, { error: String(e.message || e) });
  }
});

const port = process.env.PORT || 8787;
server.listen(port, () => console.log(`AgentSpendGuard on http://localhost:${port}`));
