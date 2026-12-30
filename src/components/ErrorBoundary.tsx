import { Component, type ReactNode } from 'react';
import { isStaleChunkError } from '../utils/staleChunkGuard';

/** Never leave the user on a blank page: show a recoverable message instead. */
export default class ErrorBoundary extends Component<
  { children: ReactNode; fallback?: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error('ToolsCresta render error', error);
    // Optional widgets (fallback given) just disappear. A top-level
    // stale-chunk failure means old HTML pointing at deleted chunks:
    // recover once with a cache-busting reload instead of stranding
    // the visitor on this error screen. URL marker prevents loops.
    if (this.props.fallback !== undefined || !isStaleChunkError(error)) return;
    try {
      const url = new URL(window.location.href);
      const marked = Number(url.searchParams.get('tc-reload'));
      const now = Date.now();
      if (Number.isFinite(marked) && marked > 0 && now - marked < 60000) return;
      url.searchParams.set('tc-reload', String(now));
      window.location.replace(url.toString());
    } catch { /* keep recoverable message */ }
  }

  render() {
    if (!this.state.failed) return this.props.children;
    if (this.props.fallback !== undefined) return this.props.fallback;
    return (
      <main style={{ maxWidth: 560, margin: '12vh auto', padding: 24, fontFamily: 'system-ui, sans-serif', textAlign: 'center' }}>
        <h1 style={{ fontSize: 26, marginBottom: 12 }}>Something went wrong</h1>
        <p style={{ color: '#475569', lineHeight: 1.6 }}>
          This page hit an error. Your files were not uploaded anywhere. Reload the page to
          continue — if it keeps happening, email support@toolscresta.com with the tool name
          and your browser.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          style={{ marginTop: 18, padding: '12px 22px', borderRadius: 10, border: 0, background: '#1d4ed8', color: '#fff', fontWeight: 600, cursor: 'pointer' }}
        >
          Reload page
        </button>
      </main>
    );
  }
}
