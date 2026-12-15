import { readFileSync, writeFileSync, renameSync } from 'node:fs';

// One origin process. Persist upstream attempts before sending, including retries.
export function protect(upstream, file, clock = Date.now) {
  const limits = { alchemy: [24, 3600], blockchair: [10, 600], other: [12, 600] };
  let buckets = { alchemy: [], blockchair: [], other: [] };
  try {
    buckets = JSON.parse(readFileSync(file, 'utf8'));
    for (const k of Object.keys(limits))
      if (!Array.isArray(buckets[k]) || !buckets[k].every(Number.isFinite)) throw Error('Invalid usage state');
  } catch (err) { if (err.code !== 'ENOENT') throw err; }
  const cooldown = {};
  return async function guarded(input, init) {
    const name = new URL(input).hostname;
    const k = name.endsWith('.alchemy.com') ? 'alchemy' : name === 'api.blockchair.com' ? 'blockchair' : 'other';
    const now = clock();
    const [minute, day] = limits[k];
    const times = buckets[k] = buckets[k].filter(t => t > now - 86400000);
    if (now < cooldown[k] || times.length >= day || times.at(-minute) > now - 60000)
      return new Response(null, {status:429});
    times.push(now);
    writeFileSync(file + '.tmp', JSON.stringify(buckets), {mode:0o600});
    renameSync(file + '.tmp', file);
    const r = await upstream(input, init);
    if ([402,429,435].includes(r.status)) {
      const retry = r.headers.get('retry-after');
      const delay = /^\d+$/.test(retry) ? Number(retry)*1000 : (Date.parse(retry) - now || 0);
      cooldown[k] = now + Math.max(60000, delay);
    }
    return r;
  };
}
