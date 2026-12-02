const alchemyMainnets = [
  ['adi-chain', 'ADI Chain', 'ADI', 'adi-mainnet', '#9463c1'],
  ['alpen', 'Alpen', 'BTC', 'alpen-mainnet'],
  ['arbitrum', 'Arbitrum One', 'ETH', 'arb-mainnet', '#3677bb'],
  ['arc', 'Arc', 'USDC', 'arc-mainnet'],
  ['astar', 'Astar', 'ASTR', 'astar-mainnet'],
  ['avalanche', 'Avalanche C-Chain', 'AVAX', 'avax-mainnet', '#d85054'],
  ['base', 'Base', 'ETH', 'base-mainnet', '#2265e6'],
  ['berachain', 'Berachain', 'BERA', 'berachain-mainnet'],
  ['bnb', 'BNB Smart Chain', 'BNB', 'bnb-mainnet', '#be8a1e'],
  ['bob', 'BOB', 'ETH', 'bob-mainnet'],
  ['boba', 'Boba Network', 'ETH', 'boba-mainnet'],
  ['citrea', 'Citrea', 'cBTC', 'citrea-mainnet'],
  ['story', 'Data Network', 'DATA', 'story-mainnet'],
  ['flow', 'Flow EVM', 'FLOW', 'flow-mainnet', '#20885f'],
  ['frax', 'Fraxtal', 'FRAX', 'frax-mainnet'],
  ['galactica', 'Galactica', 'GNET', 'galactica-mainnet'],
  ['gnosis', 'Gnosis', 'xDAI', 'gnosis-mainnet'],
  ['humanity', 'Humanity Protocol', 'H', 'humanity-mainnet'],
  ['hyperevm', 'HyperEVM', 'HYPE', 'hyperliquid-mainnet', '#348a7f'],
  ['ink', 'Ink', 'ETH', 'ink-mainnet'],
  ['jovay', 'Jovay', 'ETH', 'jovay-mainnet'],
  ['kaia', 'Kaia', 'KAIA', 'kaia-mainnet'],
  ['katana', 'Katana', 'ETH', 'katana-mainnet'],
  ['lens', 'Lens', 'GHO', 'lens-mainnet'],
  ['linea', 'Linea', 'ETH', 'linea-mainnet'],
  ['mantle', 'Mantle', 'MNT', 'mantle-mainnet'],
  ['megaeth', 'MegaETH', 'ETH', 'megaeth-mainnet'],
  ['mode', 'Mode', 'ETH', 'mode-mainnet'],
  ['monad', 'Monad', 'MON', 'monad-mainnet'],
  ['optimism', 'OP Mainnet', 'ETH', 'opt-mainnet', '#d74b59'],
  ['opbnb', 'opBNB', 'BNB', 'opbnb-mainnet'],
  ['plasma', 'Plasma', 'XPL', 'plasma-mainnet'],
  ['polygon', 'Polygon PoS', 'POL', 'polygon-mainnet', '#8751bb'],
  ['rise', 'RISE', 'ETH', 'rise-mainnet'],
  ['robinhood', 'Robinhood Chain', 'ETH', 'robinhood-mainnet'],
  ['ronin', 'Ronin', 'RON', 'ronin-mainnet'],
  ['rootstock', 'Rootstock', 'RBTC', 'rootstock-mainnet'],
  ['scroll', 'Scroll', 'ETH', 'scroll-mainnet'],
  ['settlus', 'Settlus', 'ETH', 'settlus-mainnet'],
  ['shape', 'Shape', 'ETH', 'shape-mainnet'],
  ['sonic', 'Sonic', 'S', 'sonic-mainnet'],
  ['tempo', 'Tempo', 'USD', 'tempo-mainnet'],
  ['unichain', 'Unichain', 'ETH', 'unichain-mainnet'],
  ['worldchain', 'World Chain', 'ETH', 'worldchain-mainnet'],
  ['worldmobilechain', 'WorldMobileChain', 'WMTX', 'worldmobilechain-mainnet'],
  ['xlayer', 'X Layer', 'OKB', 'xlayer-mainnet'],
  ['zksync', 'ZKsync Era', 'ETH', 'zksync-mainnet'],
  ['zora', 'Zora', 'ETH', 'zora-mainnet'],
];

export const chains = {
  ethereum: { name: 'Ethereum', unit: 'ETH', decimals: 18, accent: '#6576c7', evm: true, alchemy: 'eth-mainnet', blockchair: true },
  ...Object.fromEntries(alchemyMainnets.map(([key, name, unit, alchemy, accent = '#6576c7']) => [
    key, { name, unit, decimals: 18, accent, evm: true, alchemy, ...(key === 'tempo' ? { noNativeBalance: true } : {}) }
  ])),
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
