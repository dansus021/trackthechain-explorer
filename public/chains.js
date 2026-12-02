export const chains = {
  ethereum: { name: 'Ethereum', unit: 'ETH', decimals: 18, accent: '#6576c7', evm: true },
  bitcoin: { name: 'Bitcoin', unit: 'BTC', decimals: 8, accent: '#cb7517' },
  'bitcoin-cash': { name: 'Bitcoin Cash', unit: 'BCH', decimals: 8, accent: '#31845c', cashPrefix: 'bitcoincash' },
  litecoin: { name: 'Litecoin', unit: 'LTC', decimals: 8, accent: '#4862a4' },
  dogecoin: { name: 'Dogecoin', unit: 'DOGE', decimals: 8, accent: '#a67a26' },
  dash: { name: 'Dash', unit: 'DASH', decimals: 8, accent: '#277fbb' },
  groestlcoin: { name: 'Groestlcoin', unit: 'GRS', decimals: 8, accent: '#3d836e' },
  zcash: { name: 'Zcash', unit: 'ZEC', decimals: 8, accent: '#b47525' },
  ecash: { name: 'eCash', unit: 'XEC', decimals: 2, accent: '#2878a6', cashPrefix: 'ecash' }
};

export function lookupQuery(chain, query) {
  const { evm, cashPrefix } = chains[chain];
  if ((evm ? /^0x[a-f\d]{64}$/i : /^[a-f\d]{64}$/i).test(query)) {
    return { type: 'transaction', id: query.toLowerCase() };
  }
  if (/^\d{1,15}$/.test(query) || evm && /^0x[a-f\d]{1,12}$/i.test(query)) {
    return { type: 'block', id: BigInt(query.toLowerCase()).toString() };
  }
  if (evm) return /^0x[a-f\d]{40}$/i.test(query) ? { type: 'address', id: query.toLowerCase() } : null;

  if (cashPrefix) {
    const cash = query.match(/^(?:([a-z]+):)?([qp][a-z0-9]{41,63})$/i);
    if (cash && (!cash[1] || cash[1].toLowerCase() === cashPrefix)) {
      return { type: 'address', id: `${cashPrefix}:${cash[2].toLowerCase()}` };
    }
  }
  if (/^[1-9A-HJ-NP-Za-km-z]{25,80}$/.test(query) || /^(?:bc1|ltc1|grs1|zs1|u1)[a-z0-9]{22,190}$/i.test(query)) {
    return { type: 'address', id: query };
  }
  return null;
}
