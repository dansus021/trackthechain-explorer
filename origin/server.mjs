import { createServer } from 'node:http';
import app from './index.mjs';

const port = Number(process.env.PORT || '8091');
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Invalid port');
const env = {
  ALCHEMY_API_KEY: process.env.ALCHEMY_API_KEY || '',
  BLOCKCHAIR_API_KEY: process.env.BLOCKCHAIR_API_KEY || ''
};
const configured = Boolean(env.ALCHEMY_API_KEY && env.BLOCKCHAIR_API_KEY);
let inFlight = 0;
const send = (res, code, body, extra = {}) => {
  res.writeHead(code, { 'content-type':'application/json; charset=utf-8', 'cache-control':'no-store', 'x-content-type-options':'nosniff', ...extra });
  res.end(JSON.stringify(body));
};
const server = createServer(async (req, res) => {
  const method = req.method ?? 'GET';
  const target = req.url ?? '/';
  if (target === '/__ready' && method === 'GET') return send(res, configured ? 200 : 503, {configured});
  if (!['GET','HEAD'].includes(method)) return send(res, 405, {error:'Method not allowed'}, {allow:'GET, HEAD'});
  if (!target.startsWith('/') || target.startsWith('//') || target.length > 2048) return send(res, 400, {error:'Invalid request'});
  const isApi = target.startsWith('/api/');
  if (isApi && inFlight >= 4) return send(res, 503, {error:'Explorer is busy, retry shortly'}, {'retry-after':'5'});
  if (isApi) inFlight++;
  try {
    const url = new URL('http://127.0.0.1' + target);
    const r = await app.fetch(new Request(url,{method}),env);
    const bytes = method === 'HEAD' ? undefined : Buffer.from(await r.arrayBuffer());
    res.writeHead(r.status, Object.fromEntries(r.headers));
    res.end(bytes);
  } catch {
    if (!res.headersSent) send(res, 502, {error:'Data unavailable'});
    else res.end();
  } finally {
    if (isApi) inFlight--;
  }
});
server.requestTimeout = 15000;
server.headersTimeout = 10000;
server.keepAliveTimeout = 3000;
server.listen(port,'127.0.0.1',()=>console.log('TrackTheChain local origin is listening'));
for (const signal of ['SIGTERM','SIGINT']) process.on(signal,()=>server.close());
