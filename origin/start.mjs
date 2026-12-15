import { protect } from './guard.mjs';
globalThis.fetch = protect(globalThis.fetch, '/var/lib/trackthechain/usage.json');
await import('./server.mjs');
