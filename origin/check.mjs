import assert from 'node:assert/strict';
import { mkdtempSync, unlinkSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import app from './dist/index.mjs';
import { protect } from './dist/guard.mjs';
const dir = mkdtempSync(join(tmpdir(), 'ttc-'));
const usage = join(dir,'counter');
let status = 200, calls = 0, now = Date.now();
const stub = async () => { calls++; return new Response(null,{status}); };
let guard = protect(stub,usage,()=>now);
const url = 'https://api.blockchair.com/';
for(let i=0;i<10;i++) assert.equal((await guard(url)).status,200);
guard = protect(stub,usage,()=>now);
assert.equal((await guard(url)).status,429);
now += 61000;
status = 429;
await guard(url);
status = 200;
assert.equal((await guard(url)).status,429);
assert.equal(calls,11);
for(let i=11;i<600;i++){
  now+=61000;
  assert.equal((await guard(url)).status,200);
}
now+=61000;
assert.equal((await guard(url)).status,429);
unlinkSync(usage);
rmdirSync(dir);
console.log('PASS minute, restart, cooldown, daily');
globalThis.fetch = async () => new Response(null,{status:429});
const fake = {ALCHEMY_API_KEY:'fixture',BLOCKCHAIR_API_KEY:'fixture'};
async function check(path,code,env=fake,method='GET') {
  const r=await app.fetch(new Request('http://127.0.0.1/api/'+path,{method}),env);
  assert.equal(r.status,code);
  const body = await r.text();
  assert.ok(!body.includes('fixture'));
  return JSON.parse(body);
}
for(const key of ['bitcoin','ethereum','base']) {
  await check(key+'/overview',503,{});
  await check(key+'/block/invalid',400);
  await check(key+'/overview',405,fake,'POST');
  await check(key+'/overview',503);
}
await check('no-such-chain/overview',404);
globalThis.fetch=async()=>Response.json({context:{code:200},data:{123:{block:{id:123}}}});
assert.equal((await check('bitcoin/block/123',200)).height,123);
globalThis.fetch=async()=>Response.json({result:{number:'0x7b',transactions:[]}});
for(const k of ['ethereum','base'])assert.equal((await check(k+'/block/123',200)).height,123);
globalThis.fetch=async()=>new Response('invalid');
await check('base/overview',502);
console.log('PASS mock search x3, missing credentials, invalid input, 404, 405, 429, malformed upstream');
