import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const here = new URL('./', import.meta.url);
const out = new URL('dist/', here);
const read = (path, encoding = 'utf8') => readFile(new URL(path, here), encoding);
// The deployed bundle contains CRLF in the embedded sources and LF between modules.
const source = async path => (await read(path)).replace(/\r?\n/g, '\r\n');
const js = 'text/javascript; charset=utf-8';
const svg = 'image/svg+xml';
const types = {
  'index.html': 'text/html; charset=utf-8',
  'explorer.js': js, 'network.js': js, 'chains.js': js, 'locales.js': js,
  'styles.css': 'text/css; charset=utf-8', 'track.svg': svg, 'blockchair.png': 'image/png'
};
const icons = await readdir(new URL('../public/chain-icons/', here));
for (const icon of icons.sort()) {
  if (/^[a-z-]+\.svg$/.test(icon)) types['chain-icons/' + icon] = svg;
}
const assets = {};
for (const [name, type] of Object.entries(types)) {
  const shared = type === svg || name === 'chains.js' || name === 'blockchair.png';
  const path = (shared ? '../public/' : 'public/') + name;
  const binary = type === 'image/png';
  const body = binary ? await read(path, 'base64') : await source(path);
  assets[name] = { type, body, binary };
}
const bundle = [
  'const ASSETS = ' + JSON.stringify(assets) + ';',
  assets['chains.js'].body, await source('../alchemy.mjs'), await source('../worker.mjs')
].join('\n');
await mkdir(out, { recursive: true });
const files = { 'index.mjs': bundle };
for (const name of ['server.mjs','guard.mjs','start.mjs']) {
  files[name] = (await read(name)).replace(/\r\n/g, '\n');
}
for (const [name, body] of Object.entries(files)) {
  await writeFile(new URL(name, out), body);
  console.log(createHash('sha256').update(body).digest('hex'), name);
}
