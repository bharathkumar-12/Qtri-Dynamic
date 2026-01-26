// Lightweight resilient fetch helper with caching and optional fallbacks.
// Keeps dependencies minimal and works in vanilla ES modules.

const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

function getCache(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.ts) return null;
    if (Date.now() - parsed.ts > CACHE_TTL_MS) return null;
    return parsed.data;
  } catch (err) {
    return null;
  }
}

function setCache(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify({ ts: Date.now(), data }));
  } catch (err) {
    // Swallow storage errors (e.g., private mode quota)
  }
}

async function fetchWithResilience(
  url,
  { cacheKey, fallback = [], timeoutMs = 5000 } = {},
) {
  const cached = cacheKey ? getCache(cacheKey) : null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (cacheKey) setCache(cacheKey, data);
    return { data, fromCache: false, error: null };
  } catch (error) {
    clearTimeout(timer);
    if (cached) {
      return {
        data: cached,
        fromCache: true,
        error: error.message || 'offline',
      };
    }
    return {
      data: fallback,
      fromCache: false,
      error: error.message || 'offline',
    };
  }
}

export { fetchWithResilience, getCache, setCache, CACHE_TTL_MS };
