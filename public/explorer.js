import { getOverview, getRecord } from './network.js';

import { chains, lookupQuery } from './chains.js';
import { translate } from './locales.js';
const $ = (id) => document.getElementById(id);
const root = document.documentElement;
const staticPreview = root.dataset.api === 'static';
const chainIcon = (id) => new URL(`./chain-icons/${id}.svg`, import.meta.url).href;
const dialog = $('detail');
const storage = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch {} }
};
const remembered = storage.get('ttc-chain');
let chain = Object.hasOwn(chains, remembered) ? remembered : 'ethereum';
let feed;
let request;
let lookup;
let language;
let integer;
let decimal;
let exactDecimal;
let dateTime;
let currentStatus = ['connecting', 'idle'];
let currentNote = [];
const t = (key, values) => translate(language, key, values);

function node(tag, value, className) {
  const element = document.createElement(tag);
  if (value != null) element.textContent = value;
  if (className) element.className = className;
  return element;
}

const money = (value, exact = false) => {
  if (value == null) return null;
  const amount = Number(value);
  const display = exact ? exactDecimal.format(value) : amount > 0 && amount < .0001 ? `<${decimal.format(.0001)}` : decimal.format(amount);
  return `${display} ${chains[chain].unit}`;
};

function balanceEstimate(data) {
  const isEnglish = language === 'en';
  const currency = isEnglish ? 'USD' : 'IDR';
  const value = isEnglish ? data.balanceUsd : data.balanceIdr;
  if (value == null) return null;
  const digits = isEnglish ? 2 : 0;
  const minimum = 10 ** -digits;
  const format = new Intl.NumberFormat(isEnglish ? 'en-US' : 'id-ID', {
    style: 'currency', currency, maximumFractionDigits: digits, minimumFractionDigits: digits
  });
  return {
    text: value > 0 && value < minimum ? `< ${format.format(minimum)}` : `≈ ${format.format(value)}`,
    label: t('fiatEstimate', { currency })
  };
}
const short = (hash, head = 8) => hash ? `${hash.slice(0, head)}…${hash.slice(-4)}` : '—';
const age = (unix) => {
  if (!unix) return '—';
  const seconds = Math.max(0, Math.floor(Date.now() / 1000 - unix));
  if (seconds < 60) return t('recentSeconds', { count: seconds });
  if (seconds < 3600) return t('recentMinutes', { count: Math.floor(seconds / 60) });
  return dateTime.format(new Date(unix * 1000));
};

function stat(id, value, unit) {
  const element = $(id);
  element.textContent = value == null ? '—' : decimal.format(value);
  if (value != null && unit) element.append(node('small', unit));
}

function status(message, state = 'idle') {
  currentStatus = [message, state];
  $('status-dot').dataset.state = state;
  $('network-status').textContent = t(message);
}

function empty(id, columns, message) {
  const row = node('tr');
  const cell = node('td', message, 'empty-cell');
  cell.colSpan = columns;
  row.append(cell);
  $(id).replaceChildren(row);
}

function note(message, action, label) {
  currentNote = [message, action, label];
  const element = $('feed-note');
  element.hidden = !message;
  element.textContent = message ? t(message) : '';
  if (action) {
    const button = node('button', t(label), 'text-button');
    button.type = 'button';
    button.addEventListener('click', action);
    element.append(button);
  }
}

function recordButton(label, type, id) {
  const button = node('button', label, 'record-link');
  button.type = 'button';
  button.setAttribute('aria-label', t(type === 'block' ? 'openBlock' : 'openTransaction', { id }));
  button.dataset.record = `${type}/${id}`;
  button.addEventListener('click', () => openRecord(type, id));
  return button;
}

function timeCell(row, timestamp) {
  const cell = node('td', null, 'table-muted');
  if (timestamp) {
    const time = node('time', age(timestamp));
    time.dateTime = new Date(timestamp * 1000).toISOString();
    time.title = dateTime.format(new Date(timestamp * 1000));
    cell.append(time);
  } else cell.textContent = '—';
  row.append(cell);
}

function render(data) {
  const focusedRecord = document.activeElement?.closest('tbody button')?.dataset.record;
  stat('metric-height', data?.height);
  const recent = data ? data.provider === 'Alchemy' : Boolean(chains[chain].alchemy);
  $('metric-tx-label').textContent = t(recent ? 'recentBlock' : 'daily');
  $('metric-tps-group').title = t(recent ? 'averageRecent' : 'averageDay');
  stat('metric-tx-count', recent ? data?.recentTransactions : data?.dailyTransactions);
  stat('metric-tps', data?.tps, 'TPS');
  stat('metric-interval', data?.spacing, t('seconds'));
  const connecting = currentStatus[0] === 'connecting';
  if (!data?.blocks.length) empty('block-rows', 3, t(data ? 'noBlocks' : connecting ? 'loadingBlocks' : 'blocksUnavailable'));
  else $('block-rows').replaceChildren(...data.blocks.map((block) => {
    const row = node('tr');
    const cell = node('td');
    cell.append(recordButton(`#${integer.format(block.height)}`, 'block', block.height));
    row.append(cell);
    timeCell(row, block.time);
    row.append(node('td', block.count == null ? '—' : integer.format(block.count), 'number'));
    return row;
  }));
  if (!data?.transactions.length) empty('tx-rows', 4, t(data ? 'noTransactions' : connecting ? 'loadingTransactions' : 'transactionsUnavailable'));
  else $('tx-rows').replaceChildren(...data.transactions.map((tx) => {
    const row = node('tr');
    const cell = node('td');
    cell.append(recordButton(short(tx.hash, 10), 'transaction', tx.hash));
    const actor = chains[chain].evm ? short(tx.from) : tx.block == null ? '—' : `#${integer.format(tx.block)}`;
    row.append(cell, node('td', actor, 'table-muted'));
    timeCell(row, tx.time);
    row.append(node('td', money(tx.value) ?? '—', 'number'));
    return row;
  }));
  if (focusedRecord) [...document.querySelectorAll('tbody button')].find((button) => button.dataset.record === focusedRecord)?.focus();
}

async function refresh() {
  if (request) return;
  const controller = new AbortController();
  request = controller;
  $('refresh').disabled = true;
  if (!feed) {
    status('connecting');
    render(null);
    note('');
  }
  try {
    const data = await getOverview(chain, controller.signal);
    if (request !== controller) return;
    feed = data;
    render(feed);
    status(data.provider === 'Alchemy' ? 'connectedAlchemy' : 'connected', 'live');
    note('');
  } catch (error) {
    if (request !== controller) return;
    status('unavailable', 'warn');
    if (!feed) render(null);
    if (feed) note('stale');
    else if (staticPreview) note('staticPreview');
    else note(error.message, refresh, 'retry');
  } finally {
    if (request === controller) {
      request = null;
      $('refresh').disabled = false;
    }
  }
}

function updateChainLabels() {
  const { name, evm } = chains[chain];
  $('hero-chain').textContent = name;
  $('activity-caption').textContent = t('caption', { chain: name });
  $('tx-actor').textContent = t(evm ? 'from' : 'block');
  $('tx-value').textContent = t(evm ? 'value' : 'totalOutput');
}

function changeChain() {
  request?.abort();
  request = null;
  lookup?.abort();
  if (dialog.open) dialog.close();
  chain = $('chain').value;
  root.dataset.chain = chain;
  root.style.setProperty('--network-accent', chains[chain].accent);
  const selectedIcon = $('selected-chain-icon');
  selectedIcon.hidden = false;
  selectedIcon.src = chainIcon(chain);
  storage.set('ttc-chain', chain);
  updateChainLabels();
  feed = null;
  refresh();
}

async function openRecord(type, id, returnFocus) {
  lookup?.abort();
  const controller = new AbortController();
  lookup = controller;
  const titles = { block: 'blockDetail', transaction: 'transactionDetail', address: 'addressDetail', invalid: 'invalidSearch' };
  const { name, evm } = chains[chain];
  $('detail-chain').textContent = name;
  $('detail-title').textContent = t(titles[type]);
  $('detail-body').replaceChildren(node('p', t('loadingDetail')));
  if (!dialog.open) dialog.showModal();
  if (returnFocus) dialog.addEventListener('close', () => returnFocus.focus(), { once: true });
  const providerPath = `https://blockchair.com/${chain}/${type}/${encodeURIComponent(id)}`;
  try {
    if (type === 'invalid') throw new Error('searchFormat');
    const data = await getRecord(chain, type, id, controller.signal);
    if (lookup !== controller || controller.signal.aborted) return;
    const time = data.time ? dateTime.format(new Date(data.time * 1000)) : null;
    const rows = {
      block: [['height', data.height], ['hash', data.hash, true], ['time', time], ['transactions', data.count], [evm ? 'beneficiary' : 'miner', data.proposer], ['gasUsed', data.gasUsed], ['size', data.size == null ? null : `${integer.format(data.size)} B`]],
      transaction: [['hash', data.hash, true], ['status', data.status ? t(data.status) : null], ['block', data.block], ['time', time], ['from', data.from, true], ['to', data.to, true], ['inputs', data.inputCount], ['outputs', data.outputCount], [evm ? 'value' : 'totalOutput', money(data.value, true)], ['fee', money(data.fee, true)]],
      address: [
        ['address', data.address, true],
        ['ens', data.ens?.name ?? (data.ens === null ? t('ensMissing') : null), data.ens?.verified,
          data.ens && !data.ens.verified ? { text: t('ensUnverified') } : null],
        ['balance', money(data.balance, true), false, type === 'address' ? balanceEstimate(data) : null],
        ['nonce', data.nonce], ['count', data.count], ['received', money(data.received, true)], ['sent', money(data.spent, true)]
      ]
    }[type];
    const list = node('dl', null, 'facts');
    for (const [label, value, copy, secondary] of rows) {
      if (value == null) continue;
      const group = node('div');
      const detail = node('dd');
      const primary = node('span', typeof value === 'number' ? integer.format(value) : value);
      if (secondary) {
        const stack = node('div', null, 'fact-value');
        const subtitle = node('small', secondary.text, 'fact-secondary');
        if (secondary.label) subtitle.title = secondary.label;
        stack.append(primary, subtitle);
        detail.append(stack);
      } else detail.append(primary);
      if (copy) {
        const button = node('button', null, 'icon-button');
        button.type = 'button';
        button.setAttribute('aria-label', t('copy', { label: t(label).toLowerCase() }));
        button.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-copy"/></svg>';
        button.onclick = async () => {
          try { await navigator.clipboard.writeText(value); button.setAttribute('aria-label', t('copied')); button.textContent = '✓'; }
          catch { button.setAttribute('aria-label', t('copyFallback')); }
        };
        detail.append(button);
      }
      group.append(node('dt', t(label)), detail);
      list.append(group);
    }
    $('detail-body').replaceChildren(list);
  } catch (error) {
    if (lookup !== controller || controller.signal.aborted) return;
    $('detail-body').replaceChildren(node('p', t(error.message, { chain: name })));
  }
  if (type !== 'invalid' && (!chains[chain].alchemy || chains[chain].blockchair)) {
    const link = node('a', t('external'), 'external-link');
    link.href = providerPath;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    $('detail-body').append(link);
  }
}

function setTheme(theme) {
  root.dataset.theme = theme;
  $('theme').setAttribute('aria-label', t(theme === 'dark' ? 'light' : 'dark'));
  $('theme').querySelector('use').setAttribute('href', theme === 'dark' ? '#i-sun' : '#i-moon');
}

function setLanguage(value) {
  language = value === 'en' ? 'en' : 'id';
  const locale = language === 'en' ? 'en-US' : 'id-ID';
  integer = new Intl.NumberFormat(locale);
  decimal = new Intl.NumberFormat(locale, { maximumFractionDigits: 4 });
  exactDecimal = new Intl.NumberFormat(locale, { maximumFractionDigits: 18 });
  dateTime = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' });
  root.lang = language;
  $('language').value = language;
  for (const element of document.querySelectorAll('[data-i18n]')) element.textContent = t(element.dataset.i18n);
  for (const attribute of ['aria-label', 'placeholder', 'title', 'content']) {
    const marker = `data-i18n-${attribute}`;
    for (const element of document.querySelectorAll(`[${marker}]`)) element.setAttribute(attribute, t(element.getAttribute(marker)));
  }
  for (const group of $('chain').querySelectorAll('optgroup')) group.label = t(group.dataset.key);
  updateChainLabels();
  status(...currentStatus);
  note(...currentNote);
  render(feed);
  setTheme(root.dataset.theme);
}

setLanguage(storage.get('ttc-language'));
const copyrightYear = new Intl.DateTimeFormat('en', { year: 'numeric', timeZone: 'Asia/Jakarta' }).format(new Date());
$('copyright-year').textContent = copyrightYear;
$('language').addEventListener('change', () => {
  setLanguage($('language').value);
  storage.set('ttc-language', language);
});
setTheme(storage.get('ttc-theme') === 'dark' ? 'dark' : 'light');
$('selected-chain-icon').addEventListener('error', (event) => { event.currentTarget.hidden = true; });
$('theme').onclick = () => {
  const theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  setTheme(theme);
  storage.set('ttc-theme', theme);
};
$('chain').replaceChildren(...['evmNetworks', 'bitcoinNetworks'].map((key) => {
  const group = node('optgroup');
  group.dataset.key = key;
  group.label = t(key);
  for (const [id, settings] of Object.entries(chains)) {
    if (Boolean(settings.evm) !== (key === 'evmNetworks')) continue;
    const option = node('option', settings.name);
    option.value = id;
    if (CSS.supports('appearance', 'base-select')) {
      const icon = node('img', null, 'chain-option-icon');
      icon.alt = '';
      icon.width = 16;
      icon.height = 16;
      icon.loading = 'lazy';
      icon.src = chainIcon(id);
      icon.addEventListener('error', () => { icon.hidden = true; });
      option.prepend(icon);
    }
    group.append(option);
  }
  return group;
}));
$('chain').value = chain;
$('chain').addEventListener('change', changeChain);
$('refresh').hidden = staticPreview;
$('refresh').addEventListener('click', refresh);
$('search-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const match = lookupQuery(chain, $('query').value.trim());
  openRecord(match?.type ?? 'invalid', match?.id, $('query'));
});
dialog.addEventListener('close', () => lookup?.abort());
dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
document.addEventListener('keydown', (event) => {
  if (event.key === '/' && !event.altKey && !event.ctrlKey && !event.metaKey && !dialog.open && !event.target.closest('input, textarea, select, [contenteditable]')) {
    event.preventDefault();
    $('query').focus();
  }
});
function navState() {
  const hash = window.location.hash || '#top';
  for (const link of document.querySelectorAll('.primary-nav a')) {
    if (link.getAttribute('href') === hash) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}
window.addEventListener('hashchange', navState);
navState();
changeChain();
if (!staticPreview) setInterval(() => { if (!document.hidden && !dialog.open) refresh(); }, 60000);
