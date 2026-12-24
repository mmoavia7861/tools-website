/**
 * Stale-deploy guard.
 *
 * After a new deployment, a browser that still holds the previous HTML can
 * either run the previous hashed chunks (old code, silently) or fail to load
 * a chunk that no longer exists ("Failed to fetch dynamically imported
 * module"). HTML is served no-store so this should not happen, but if it
 * ever does — an old cached page, a proxy, a restored tab — recover by
 * reloading once to pick up the current HTML and chunks.
 *
 * Loop safety: at most one automatic reload per RELOAD_WINDOW_MS, tracked in
 * sessionStorage. If the fresh page still fails, the error surfaces normally
 * instead of reloading forever.
 */

export const STALE_RELOAD_KEY = 'toolscresta:stale-chunk-reload-at';
export const VERSION_CHECK_KEY = 'toolscresta:version-checked';
export const RELOAD_WINDOW_MS = 5 * 60 * 1000;

const STALE_CHUNK_PATTERN =
  /failed to fetch dynamically imported module|error loading dynamically imported module|importing a module script failed|chunkloaderror|loading chunk [\w-]+ failed|failed to load module script/i;

export function isStaleChunkError(value: unknown): boolean {
  const message =
    value instanceof Error
      ? value.message
      : typeof value === 'string'
        ? value
        : typeof value === 'object' && value !== null && 'message' in value
          ? String((value as { message: unknown }).message)
          : '';
  return STALE_CHUNK_PATTERN.test(message);
}

export function shouldReloadForStaleChunk(
  now: number,
  lastReloadAt: number | null,
  windowMs: number = RELOAD_WINDOW_MS,
): boolean {
  if (lastReloadAt === null || !Number.isFinite(lastReloadAt)) return true;
  return now - lastReloadAt >= windowMs;
}

/** Entry bundle file name (index-<hash>.js) referenced by an HTML document. */
export function extractEntryAsset(html: string): string | null {
  const match = html.match(/assets\/(index-[A-Za-z0-9_-]+\.js)/);
  return match ? match[1] : null;
}

function storageGet(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function storageSet(key: string, value: string): boolean {
  try {
    window.sessionStorage.setItem(key, value);
    return window.sessionStorage.getItem(key) === value;
  } catch {
    return false;
  }
}

let userInteracted = false;

/** Reload at most once per window. Returns true when a reload was started. */
function reloadOnce(): boolean {
  const now = Date.now();
  const last = Number(storageGet(STALE_RELOAD_KEY));
  if (!shouldReloadForStaleChunk(now, Number.isFinite(last) && last > 0 ? last : null)) {
    return false;
  }
  if (storageSet(STALE_RELOAD_KEY, String(now))) {
    window.location.reload();
    return true;
  }
  // Storage blocked: a plain reload could loop forever, so mark the URL.
  // A second stale failure inside the window then surfaces instead.
  const url = new URL(window.location.href);
  const marked = Number(url.searchParams.get('tc-reload'));
  if (Number.isFinite(marked) && marked > 0 && now - marked < RELOAD_WINDOW_MS) return false;
  url.searchParams.set('tc-reload', String(now));
  window.location.replace(url.toString());
  return true;
}

/**
 * Compare the entry bundle this page loaded with the one the server now
 * serves (fetched no-store). A mismatch means this tab is running an older
 * deployment even though its chunks still load — reload once to update.
 * Runs at most once per browser session.
 */
async function checkForNewerDeployment(): Promise<void> {
  // Never yank the page away mid-work: if the visitor has already typed,
  // clicked or chosen a file, keep running this version for the session.
  if (userInteracted) return;
  if (storageGet(VERSION_CHECK_KEY)) return;
  if (!storageSet(VERSION_CHECK_KEY, '1')) return;
  const currentScript = document.querySelector<HTMLScriptElement>(
    'script[type="module"][src*="/assets/index-"]',
  );
  const current = currentScript ? extractEntryAsset(currentScript.src) : null;
  if (!current) return;
  try {
    const response = await fetch(window.location.pathname, {
      cache: 'no-store',
      credentials: 'same-origin',
      headers: { Accept: 'text/html' },
    });
    if (!response.ok) return;
    const served = extractEntryAsset(await response.text());
    if (served && served !== current) reloadOnce();
  } catch {
    /* offline or blocked: keep running the loaded version */
  }
}

export function installStaleChunkGuard(): void {
  if (typeof window === 'undefined') return;
  for (const type of ['pointerdown', 'keydown', 'input', 'change'] as const) {
    window.addEventListener(type, () => { userInteracted = true; }, { once: true, capture: true });
  }

  // Vite emits this when a lazy route / dynamic import chunk fails to load,
  // which is exactly what a stale HTML page pointing at deleted chunks does.
  window.addEventListener('vite:preloadError', (event) => {
    if (reloadOnce()) event.preventDefault();
  });

  window.addEventListener('unhandledrejection', (event) => {
    if (isStaleChunkError(event.reason) && reloadOnce()) event.preventDefault();
  });

  if (import.meta.env.PROD) {
    const schedule = () => window.setTimeout(() => void checkForNewerDeployment(), 1500);
    if (document.readyState === 'complete') schedule();
    else window.addEventListener('load', schedule, { once: true });
  }
}
