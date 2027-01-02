/** Per-tool kill-switches (plan section 2). Set the matching build-time
 * variable to 0/false/off to show a clear "temporarily unavailable"
 * message for that tool only; the rest of the site keeps working.
 * Vite only exposes VITE_-prefixed variables to the browser, so the
 * deployed names are VITE_TOOL_PDF_TO_TEXT_ENABLED and
 * VITE_TOOL_FILL_FORM_ENABLED. */
export function flagEnabled(value: string | undefined): boolean {
  if (value === undefined) return true;
  return !['0', 'false', 'off', 'no'].includes(value.trim().toLowerCase());
}

export const TOOL_PDF_TO_TEXT_ENABLED = flagEnabled(
  import.meta.env?.VITE_TOOL_PDF_TO_TEXT_ENABLED as string | undefined,
);
export const TOOL_FILL_FORM_ENABLED = flagEnabled(
  import.meta.env?.VITE_TOOL_FILL_FORM_ENABLED as string | undefined,
);
