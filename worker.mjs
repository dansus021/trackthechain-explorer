const overviewCache = new Map();
const upstreamOrigin = 'https://api.blockchair.com';
const CACHE_TTL_MS = 45_000;
const universalResolver = '0xeEeEEEeE14D718C2B47D9923Deab1335E144EeEe';
let rupiahRate;

class DataError extends Error {
  constructor(message, status, code = 'dataUnavailable') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function json(data, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
}

async function upstream(key, chain, path, parameters = {}) {
  const url = new URL(`/${chain}/${path}`, upstreamOrigin);
  url.search = new URLSearchParams({ ...parameters, key }).toString();
  let response;
  for (let attempt = 0; attempt < 2; attempt++) {
    response = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(7_000) }).catch(() => null);
    if (response && response.status < 500) break;
    if (attempt === 0) await response?.body?.cancel().catch(() => {});
  }
  if (!response) throw new DataError('Blockchair belum merespons. Coba lagi.', 503, 'providerUnreachable');
  if (response.status >= 300 && response.status < 400) {
    throw new DataError('Data Blockchair belum tersedia. Coba lagi.', 502);
  }
  if (response.status === 404 && path.startsWith('dashboards/')) {
    throw new DataError('Data tidak ditemukan di jaringan ini.', 404, 'notFound');
  }
  if (response.status === 400 && path.startsWith('dashboards/')) {
    throw new DataError('Periksa apakah format pencarian sesuai dengan jaringan yang dipilih.', 400, 'wrongFormat');
  }
  if (response.status === 402 || response.status === 429 || response.status === 435) {
    throw new DataError('Akses API Blockchair sementara dibatasi. Coba lagi nanti.', 503, 'rateLimited');
  }
  const body = await response.json().catch(() => null);
  if (!response.ok || body?.context?.code !== 200 || body.data == null) {
    throw new DataError('Data Blockchair belum tersedia. Coba lagi.', 502);
  }
  return body.data;
}

function amount(value, decimals) {
  if (value == null || !/^-?\d+$/.test(String(value))) return null;
  const units = BigInt(value);
  const magnitude = (units < 0n ? -units : units).toString().padStart(decimals + 1, '0');
  const fraction = magnitude.slice(-decimals).replace(/0+$/, '');
  return `${units < 0n ? '-' : ''}${magnitude.slice(0, -decimals)}${fraction ? `.${fraction}` : ''}`;
}

function timestamp(value) {
  if (!value) return null;
  const utc = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value) ? `${value.replace(' ', 'T')}Z` : value;
  const time = Date.parse(utc);
  return Number.isFinite(time) ? Math.floor(time / 1000) : null;
}

function blockRecord(raw) {
  return {
    height: raw.id, hash: raw.hash, time: timestamp(raw.time), count: raw.transaction_count,
    proposer: raw.miner ?? (raw.guessed_miner === 'Unknown' ? null : raw.guessed_miner),
    gasUsed: raw.gas_used, size: raw.size
  };
}

function transactionRecord(raw, chain) {
  const { evm, decimals } = chains[chain];
  const status = raw.block_id == null || raw.block_id < 0 ? 'pending' :
    evm && raw.failed != null ? (Number(raw.failed) ? 'failed' : 'success') : 'confirmed';
  return {
    hash: raw.hash, time: timestamp(raw.time), block: raw.block_id >= 0 ? raw.block_id : null,
    value: amount(evm ? raw.value : raw.output_total, decimals), fee: amount(raw.fee, decimals), status,
    from: raw.sender, to: raw.recipient, inputCount: raw.input_count, outputCount: raw.output_count,
    coinbase: raw.is_coinbase === true || raw.is_coinbase === 1
  };
}

async function overview(key, chain) {
  const limit = { limit: '5' };
  const [stats, rawBlocks, rawTransactions] = await Promise.all([
    upstream(key, chain, 'stats'),
    upstream(key, chain, 'blocks', limit),
    upstream(key, chain, 'transactions', { limit: chains[chain].evm ? '12' : '5' })
  ]);
  const blocks = rawBlocks.map(blockRecord).sort((a, b) => b.height - a.height);
  const transactions = rawTransactions.filter((raw) => typeof raw.hash === 'string' && lookupQuery(chain, raw.hash)?.type === 'transaction')
    .map((raw) => transactionRecord(raw, chain))
    .sort((a, b) => (b.time ?? 0) - (a.time ?? 0)).slice(0, 5);
  const dailyBlocks = Number(stats.blocks_24h);
  const dailyTransactions = stats.transactions_24h == null ? null : Number(stats.transactions_24h);
  const span = blocks[0]?.time - blocks.at(-1)?.time;
  const intervals = blocks[0]?.height - blocks.at(-1)?.height;
  return {
    provider: 'Blockchair', height: blocks[0]?.height ?? stats.best_block_height,
    dailyTransactions,
    tps: dailyTransactions == null ? null : dailyTransactions / 86_400,
    spacing: dailyBlocks > 0 ? 86_400 / dailyBlocks : span > 0 && intervals > 0 ? span / intervals : null,
    blocks, transactions
  };
}

async function cachedOverview(env, chain) {
  const item = overviewCache.get(chain);
  if (item && item.expires > Date.now()) return item.data;
  const settings = chains[chain];
  let data;
  if (settings.alchemy && env.ALCHEMY_API_KEY) {
    try {
      data = await alchemyOverview(env.ALCHEMY_API_KEY, chain);
    } catch (error) {
      if (!settings.blockchair || !env.BLOCKCHAIR_API_KEY) throw error;
    }
  }
  if (!data) data = await overview(env.BLOCKCHAIR_API_KEY, chain);
  overviewCache.set(chain, { data, expires: Date.now() + CACHE_TTL_MS });
  return data;
}

async function publicJson(url, options) {
  try {
    const response = await fetch(url, { ...options, redirect: 'manual', signal: AbortSignal.timeout(4_500) });
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}

async function usdToIdr() {
  if (rupiahRate && rupiahRate.expires > Date.now()) return rupiahRate.value;
  const quote = await publicJson('https://api.frankfurter.dev/v1/latest?base=USD&symbols=IDR');
  const value = quote?.rates?.IDR;
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return null;
  rupiahRate = { value, expires: Date.now() + 21_600_000 };
  return value;
}

function firstAbiBytes(body) {
  if (!/^[a-f\d]+$/i.test(body) || body.length < 128) return null;
  const start = Number.parseInt(body.slice(0, 64), 16) * 2;
  if (!Number.isSafeInteger(start) || start < 64 || start % 64 || start > body.length - 64) return null;
  const length = Number.parseInt(body.slice(start, start + 64), 16);
  if (!Number.isSafeInteger(length) || length > 255 || start + 64 + length * 2 > body.length) return null;
  const bytes = body.slice(start + 64, start + 64 + length * 2).match(/../g) ?? [];
  return Uint8Array.from(bytes, (byte) => Number.parseInt(byte, 16));
}

function readableEnsName(bytes, dnsEncoded = false) {
  if (!bytes?.length) return null;
  const decoder = new TextDecoder('utf-8', { fatal: true });
  try {
    if (!dnsEncoded) return decoder.decode(bytes);
    const labels = [];
    for (let index = 0; index < bytes.length;) {
      const size = bytes[index++];
      if (size === 0) return index === bytes.length ? labels.join('.') : null;
      if (index + size > bytes.length) return null;
      const label = decoder.decode(bytes.subarray(index, index + size));
      if (label.includes('.')) return null;
      labels.push(label);
      index += size;
    }
  } catch {
    return null;
  }
  return null;
}

async function ethereumEns(address) {
  const word = (number) => number.toString(16).padStart(64, '0');
  // reverse(bytes,uint256), with Ethereum's coin type 60. The resolver checks the forward record.
  const data = `0x5d78a217${word(64)}${word(60)}${word(20)}${address.slice(2).padEnd(64, '0')}`;
  const result = await publicJson('https://ethereum-rpc.publicnode.com', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_call', params: [{ to: universalResolver, data }, 'latest'] })
  });
  if (typeof result?.result === 'string') {
    const name = readableEnsName(firstAbiBytes(result.result.slice(2)));
    return name ? { name, verified: true } : null;
  }
  const error = typeof result?.error?.data === 'string' ? result.error.data : '';
  const selector = error.slice(0, 10);
  // ResolverNotFound(bytes) can expose the DNS-encoded reverse candidate. A mismatch exposes it as a string.
  if (selector === '0x77209fe8' || selector === '0xef9c03ce') {
    const name = readableEnsName(firstAbiBytes(error.slice(10)), selector === '0x77209fe8');
    return name?.toLowerCase().endsWith('.eth') ? { name, verified: false } : null;
  }
  if (selector === '0xfb786154' || selector === '0x4dfe8a59') return null;
  return undefined;
}

async function record(key, chain, type, id) {
  const details = upstream(key, chain, `dashboards/${type}/${encodeURIComponent(id)}`, { limit: type === 'address' ? '1' : '0' });
  const [data, exchangeRate, ens] = await Promise.all([
    details,
    type === 'address' ? usdToIdr() : null,
    type === 'address' && chains[chain].evm ? ethereumEns(id) : undefined
  ]);
  const entry = data[id] ?? Object.values(data)[0];
  if (!entry) throw new DataError('Data tidak ditemukan di jaringan ini.', 404, 'notFound');
  const { evm, decimals } = chains[chain];
  if (type === 'block' && entry.block) return blockRecord(entry.block);
  if (type === 'address' && entry.address) {
    const address = entry.address;
    const usd = address.balance_usd == null ? null : Number(address.balance_usd);
    const balanceUsd = Number.isFinite(usd) && usd >= 0 ? usd : null;
    return {
      address: id, balance: amount(address.balance, decimals), nonce: evm ? address.nonce : null,
      balanceUsd, balanceIdr: balanceUsd != null && exchangeRate != null ? balanceUsd * exchangeRate : null, ens,
      count: address.transaction_count, received: amount(address.received, decimals), spent: amount(address.spent, decimals)
    };
  }
  if (type === 'transaction' && (entry.transaction || entry.call)) {
    const raw = entry.transaction ?? entry.call;
    const tx = transactionRecord(raw, chain);
    if (evm) {
      tx.hash ??= id;
      tx.from ??= entry.call?.sender;
      tx.to ??= entry.call?.recipient;
      tx.value ??= amount(entry.call?.value, decimals);
    }
    return tx;
  }
  throw new DataError('Detail ini belum tersedia di Blockchair.', 502, 'detailUnavailable');
}

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    const assetPath = path === '/' ? 'index.html' : path.slice(1);
    if (Object.hasOwn(ASSETS, assetPath) && (request.method === 'GET' || request.method === 'HEAD')) {
      const asset = ASSETS[assetPath];
      const body = request.method === 'HEAD' ? null :
        asset.binary ? Uint8Array.from(atob(asset.body), (character) => character.charCodeAt(0)) : asset.body;
      return new Response(body, {
        headers: { 'Content-Type': asset.type, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-cache' }
      });
    }

    const route = path.match(/^\/api\/([a-z-]+)\/(overview|block|transaction|address)(?:\/([^/]{1,600}))?$/);
    if (!route || !Object.hasOwn(chains, route[1])) return json({ error: 'Rute tidak ditemukan.' }, 404);
    if (request.method !== 'GET') return json({ error: 'Metode tidak didukung.' }, 405);
    const [, chain, type, encoded] = route;
    const settings = chains[chain];
    const hasAlchemy = !!(settings.alchemy && env.ALCHEMY_API_KEY);
    const hasBlockchair = !!((!settings.alchemy || settings.blockchair) && env.BLOCKCHAIR_API_KEY);
    if (!hasAlchemy && !hasBlockchair) return json({
      error: 'Penyedia data belum dikonfigurasi.', code: settings.alchemy ? 'alchemyNotConfigured' : 'notConfigured'
    }, 503);

    try {
      if (type === 'overview' && !encoded) return json(await cachedOverview(env, chain));
      const query = lookupQuery(chain, decodeURIComponent(encoded ?? ''));
      if (!query || type !== query.type) return json({ error: 'Format pencarian tidak cocok dengan jaringan ini.', code: 'wrongFormat' }, 400);
      if (hasAlchemy && (type !== 'address' || !hasBlockchair)) {
        try {
          return json(await alchemyRecord(env.ALCHEMY_API_KEY, chain, type, query.id));
        } catch (error) {
          if (!hasBlockchair) throw error;
        }
      }
      return json(await record(env.BLOCKCHAIR_API_KEY, chain, type, query.id));
    } catch (error) {
      if (error instanceof URIError) return json({ error: 'Format pencarian tidak valid.', code: 'wrongFormat' }, 400);
      if (error instanceof DataError) return json({ error: error.message, code: error.code }, error.status);
      return json({ error: 'Data jaringan belum tersedia. Coba lagi.', code: 'dataUnavailable' }, 502);
    }
  }
};
