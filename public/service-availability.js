// Only a successful configuration response is reusable. Concurrent callers share the same probe.
export function serviceAvailability(url, fetcher) {
  let configured, pending;
  async function check() {
    if (configured !== undefined) return configured;
    pending ??= (async () => {
      const response = await fetcher(url, { cache: 'no-store', signal: AbortSignal.timeout(5000) });
      if (!response.ok) throw Error('Availability check failed.');
      const result = await response.json();
      if (typeof result.enabled !== 'boolean') throw Error('Invalid availability response.');
      configured = result.enabled;
      return configured;
    })();
    try { return await pending; }
    catch { return null; }
    finally { pending = undefined; }
  }
  return { check, get checked() { return configured !== undefined; } };
}
