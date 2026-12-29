// U-CARE 중계 서버 (Cloudflare Worker). 홈페이지 대신 규정 MCP에서 찾아 줍니다.
// 규정 MCP 주소는 이 파일에 적지 않고 비밀 값 MCP_URL로 넣습니다.
// 학교 AI는 교내망 밖(Cloudflare)에서 닿지 않아 중계하지 않습니다.
const MAX = 1 << 16;

export default {
  async fetch(req, env) {
    const from = req.headers.get('Origin');
    if (from !== env.HOMEPAGE) return new Response('forbidden', { status: 403 }); // 다른 웹사이트는 막습니다.
    const cors = { 'Access-Control-Allow-Origin': from, Vary: 'Origin' };
    const fail = (status, text) => new Response(text, { status, headers: cors });
    if (req.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: { ...cors, 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'content-type', 'Access-Control-Max-Age': '86400' } });
    }
    if (new URL(req.url).pathname !== '/api/rules') return fail(404, 'not found');
    if (req.method !== 'POST') return fail(405, 'method not allowed');
    const { success } = await env.LIMIT.limit({ key: req.headers.get('CF-Connecting-IP') || 'local' });
    if (!success) return fail(429, 'too many requests');
    if (Number(req.headers.get('Content-Length')) > MAX) return fail(413, 'too large');
    const body = await req.arrayBuffer();
    if (body.byteLength > MAX) return fail(413, 'too large');
    return findRules(env, body, cors, fail);
  },
};

async function findRules(env, body, cors, fail) {
  let q;
  try { q = JSON.parse(new TextDecoder().decode(body)).q; } catch { /* 아래에서 거절합니다. */ }
  if (typeof q !== 'string' || !q.trim()) return fail(400, 'bad request');
  if (!env.MCP_URL) return fail(500, 'MCP_URL is not set');
  // 규정 찾기 하나만 부를 수 있습니다. MCP의 다른 기능은 열어 두지 않습니다.
  const call = { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'search_rule', arguments: { query: q.trim().slice(0, 500), top_k: 8 } } };
  return forward(env.MCP_URL, JSON.stringify(call), AbortSignal.timeout(15000), cors, fail);
}

async function forward(url, body, signal, cors, fail) {
  let res;
  try {
    res = await fetch(url, { method: 'POST', body, signal, headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' } });
  } catch { return fail(502, 'unreachable'); }
  return new Response(res.body, { status: res.status, headers: { ...cors, 'Content-Type': res.headers.get('Content-Type') || 'application/json', 'Cache-Control': 'no-store' } });
}
