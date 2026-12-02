async function request(chain, path, signal) {
  if (document.documentElement.dataset.api !== 'worker') throw new Error('staticPreview');
  let response;
  try {
    response = await fetch(`./api/${chain}/${path}`, { signal });
  } catch (error) {
    if (signal.aborted) throw error;
    throw new Error('connectionLost');
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.code ?? 'dataUnavailable');
  return data;
}

export function getOverview(chain, signal) {
  return request(chain, 'overview', signal);
}

export function getRecord(chain, type, id, signal) {
  return request(chain, `${type}/${encodeURIComponent(id)}`, signal);
}
