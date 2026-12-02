const marketQuotes = new Map();
const priceSymbols = new Set(['ETH', 'BTC', 'BNB', 'AVAX', 'POL', 'MNT', 'HYPE', 'BERA', 'RON', 'USDC', 'FLOW', 'MON', 'ASTR']);

async function alchemyRpc(key, chain, method, params = []) {
  const endpoint = chains[chain].alchemy;
  let response;
  try {
    response = await fetch(`https://${endpoint}.g.alchemy.com/v2/${encodeURIComponent(key)}`, {
      method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(8_000),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params })
    });
  } catch {
    throw new DataError('Alchemy belum merespons.', 503, 'alchemyUnavailable');
  }
  if (response.status === 401 || response.status === 403) {
    throw new DataError('Alchemy tidak mengizinkan akses ke jaringan ini.', 503, 'alchemyAccess');
  }
  if (response.status === 429) throw new DataError('Batas permintaan Alchemy tercapai.', 503, 'alchemyLimit');
  const body = await response.json().catch(() => null);
  if (!response.ok || !body || !Object.hasOwn(body, 'result') || body.error) {
    throw new DataError('Data Alchemy belum tersedia.', 502, 'alchemyUnavailable');
  }
  return body.result;
}

const rpcNumber = (value) => value == null ? null : Number(BigInt(value));
const rpcHex = (number) => `0x${BigInt(number).toString(16)}`;

function rpcBlock(raw) {
  return {
    height: rpcNumber(raw.number), hash: raw.hash, time: rpcNumber(raw.timestamp),
    count: raw.transactions?.length ?? 0, proposer: raw.miner,
    gasUsed: rpcNumber(raw.gasUsed), size: rpcNumber(raw.size)
  };
}

function rpcTransaction(raw, chain, time, receipt) {
  const { decimals, noNativeBalance } = chains[chain];
  const gasPrice = receipt?.effectiveGasPrice ?? raw.gasPrice;
  const fee = !noNativeBalance && receipt?.gasUsed && gasPrice
    ? amount(BigInt(receipt.gasUsed) * BigInt(gasPrice), decimals) : null;
  return {
    hash: raw.hash, from: raw.from, to: raw.to, time,
    block: rpcNumber(raw.blockNumber), value: raw.value == null || noNativeBalance ? null : amount(BigInt(raw.value), decimals), fee,
    status: raw.blockNumber == null ? 'pending' : receipt?.status === '0x1' ? 'success' :
      receipt?.status === '0x0' ? 'failed' : 'confirmed'
  };
}

async function alchemyOverview(key, chain) {
  const latest = await alchemyRpc(key, chain, 'eth_getBlockByNumber', ['latest', true]);
  if (!latest) throw new DataError('Data Alchemy belum tersedia.', 502, 'alchemyUnavailable');
  const head = rpcBlock(latest);
  const older = await Promise.all(Array.from({ length: Math.min(4, head.height) }, (_, offset) =>
    alchemyRpc(key, chain, 'eth_getBlockByNumber', [rpcHex(head.height - offset - 1), false])
      .catch(() => null)
  ));
  const blocks = [head, ...older.filter(Boolean).map(rpcBlock)];
  const last = blocks.at(-1);
  const span = head.time - last.time;
  const intervals = head.height - last.height;
  const source = head.count ? latest : older.find(block => block?.transactions?.length);
  const sourceBlock = source && source !== latest
    ? await alchemyRpc(key, chain, 'eth_getBlockByNumber', [source.number, true]).catch(() => null) : source;
  const transactions = (sourceBlock?.transactions ?? []).slice(-5).filter(tx => tx?.hash)
    .reverse().map(tx => rpcTransaction(tx, chain, rpcNumber(sourceBlock.timestamp)));
  return {
    provider: 'Alchemy', height: head.height, recentTransactions: head.count,
    tps: span > 0 && intervals === blocks.length - 1 ? blocks.slice(0, -1).reduce((sum, block) => sum + block.count, 0) / span : null,
    spacing: span > 0 && intervals > 0 ? span / intervals : null, blocks, transactions
  };
}

async function alchemyPrice(key, chain) {
  const symbol = chains[chain].priceSymbol ?? chains[chain].unit;
  if (!priceSymbols.has(symbol)) return null;
  const quote = marketQuotes.get(symbol);
  if (quote && quote.expires > Date.now()) return quote.usd;
  const url = new URL(`https://api.g.alchemy.com/prices/v1/${encodeURIComponent(key)}/tokens/by-symbol`);
  url.searchParams.set('symbols', symbol);
  const payload = await publicJson(url);
  const prices = payload?.data?.find(item => item.symbol?.toUpperCase() === symbol)?.prices;
  const usd = Number(prices?.find(price => price.currency === 'usd')?.value);
  if (!Number.isFinite(usd) || usd <= 0) return null;
  marketQuotes.set(symbol, { usd, expires: Date.now() + 120_000 });
  return usd;
}

async function alchemyRecord(key, chain, type, id) {
  if (type === 'block') {
    const block = await alchemyRpc(key, chain, 'eth_getBlockByNumber', [rpcHex(id), false]);
    if (block) return rpcBlock(block);
  } else if (type === 'address') {
    if (chains[chain].noNativeBalance) {
      const nonce = await alchemyRpc(key, chain, 'eth_getTransactionCount', [id, 'latest']);
      return { address: id, nonce: rpcNumber(nonce) };
    }
    const [raw, nonce, price, rate] = await Promise.all([
      alchemyRpc(key, chain, 'eth_getBalance', [id, 'latest']),
      alchemyRpc(key, chain, 'eth_getTransactionCount', [id, 'latest']).catch(() => null),
      alchemyPrice(key, chain), usdToIdr()
    ]);
    const balance = raw == null ? null : amount(BigInt(raw), chains[chain].decimals);
    const balanceUsd = balance != null && price != null ? Number(balance) * price : null;
    if (balance != null) return {
      address: id, balance, nonce: rpcNumber(nonce), balanceUsd,
      balanceIdr: balanceUsd != null && rate != null ? balanceUsd * rate : null
    };
  } else {
    const transaction = await alchemyRpc(key, chain, 'eth_getTransactionByHash', [id]);
    if (transaction) {
      const [receipt, block] = transaction.blockNumber == null ? [null, null] : await Promise.all([
        alchemyRpc(key, chain, 'eth_getTransactionReceipt', [id]).catch(() => null),
        alchemyRpc(key, chain, 'eth_getBlockByNumber', [transaction.blockNumber, false]).catch(() => null)
      ]);
      return rpcTransaction(transaction, chain, rpcNumber(block?.timestamp), receipt);
    }
  }
  throw new DataError('Data tidak ditemukan di jaringan ini.', 404, 'notFound');
}
