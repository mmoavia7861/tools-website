/** Simple per-tool usage events (plan section 2). Only the tool id and
 * event name are sent — never a file, file name, or typed text. Consent
 * is handled by the site's existing analytics consent state; without
 * gtag this is a no-op. */
export type ToolEvent =
  | 'file_selected' | 'process_start' | 'success' | 'download' | 'error' | 'limit_hit';

export function trackToolEvent(tool: string, event: ToolEvent): void {
  try {
    const tag = (window as Window & { gtag?: (...args: unknown[]) => void }).gtag;
    tag?.('event', 'tool_' + event, { tool_id: tool });
  } catch { /* analytics must never break a tool */ }
}
