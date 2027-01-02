/**
 * Kill-switch flags for the plan-audit tools (PDF sections 2, 4.1, 6.1, 7.1, 7.2).
 * Build-time flags: set VITE_TOOL_SCAN_TO_PDF_ENABLED=0 (etc.) and rebuild to
 * show a clear "temporarily unavailable" message on that tool only; the rest
 * of the site keeps working. The AI tools also have Worker-side flags with
 * the same names (TOOL_SUMMARIZER_ENABLED / TOOL_CHAT_PDF_ENABLED) so they
 * can be stopped without a rebuild. Default: enabled.
 */
const off = (value: string | undefined) => value === '0' || value === 'false';
export const TOOL_SCAN_TO_PDF_ENABLED = !off(import.meta.env.VITE_TOOL_SCAN_TO_PDF_ENABLED);
export const TOOL_HEIC_ENABLED = !off(import.meta.env.VITE_TOOL_HEIC_ENABLED);
export const TOOL_SUMMARIZER_ENABLED = !off(import.meta.env.VITE_TOOL_SUMMARIZER_ENABLED);
export const TOOL_CHAT_PDF_ENABLED = !off(import.meta.env.VITE_TOOL_CHAT_PDF_ENABLED);
