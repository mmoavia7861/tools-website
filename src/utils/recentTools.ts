/**
 * Recently used tools, kept only in this browser's localStorage — the
 * local, no-account version of a history page. Paths only, never file
 * names or contents.
 */

export const RECENT_TOOLS_KEY = 'toolscresta-recent-tools';
export const RECENT_TOOLS_MAX = 6;

export function parseRecentTools(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is string => typeof item === 'string' && item.startsWith('/'))
      .slice(0, RECENT_TOOLS_MAX);
  } catch {
    return [];
  }
}

export function pushRecentTool(current: string[], path: string): string[] {
  const normalized = path.replace(/\/+$/, '') || '/';
  if (normalized === '/') return current;
  return [normalized, ...current.filter(item => item !== normalized)].slice(0, RECENT_TOOLS_MAX);
}

export function recordRecentTool(path: string): void {
  try {
    const next = pushRecentTool(parseRecentTools(window.localStorage.getItem(RECENT_TOOLS_KEY)), path);
    window.localStorage.setItem(RECENT_TOOLS_KEY, JSON.stringify(next));
  } catch {
    // Storage blocked (private mode etc.) — recent tools are optional.
  }
}

export function readRecentTools(): string[] {
  try {
    return parseRecentTools(window.localStorage.getItem(RECENT_TOOLS_KEY));
  } catch {
    return [];
  }
}
