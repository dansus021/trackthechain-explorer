import { mkdir, readFile, writeFile } from 'node:fs/promises';

const types = {
  'index.html': 'text/html; charset=utf-8',
  'public/explorer.js': 'text/javascript; charset=utf-8',
  'public/network.js': 'text/javascript; charset=utf-8',
  'public/chains.js': 'text/javascript; charset=utf-8',
  'public/locales.js': 'text/javascript; charset=utf-8',
  'public/styles.css': 'text/css; charset=utf-8',
  'public/track.svg': 'image/svg+xml',
  'public/blockchair.png': 'image/png'
};

const base = new URL('.', import.meta.url);
const assets = Object.fromEntries(await Promise.all(Object.entries(types).map(async ([name, type]) => {
  const binary = type === 'image/png';
  const file = await readFile(new URL(name, base), binary ? 'base64' : 'utf8');
  const body = name === 'index.html' ? file.replace('data-api="static"', 'data-api="worker"') : file;
  return [name, { type, body, binary }];
})));
const worker = await readFile(new URL('worker.mjs', base), 'utf8');
const source = `const ASSETS = ${JSON.stringify(assets)};\n${assets['public/chains.js'].body}\n${worker}`;
await mkdir(new URL('dist/server/', base), { recursive: true });
await writeFile(new URL('dist/server/index.js', base), source);
