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

/**
 * Kill-switch flags for Phase 1 tools (plan sections 2, 4.4-4.6).
 * Vite only exposes VITE_-prefixed variables to the browser, so the
 * plan flag TOOL_GPA_CALC_ENABLED is set as VITE_TOOL_GPA_CALC_ENABLED.
 * A flag set to "false" hides that tool from menus, home and search and
 * shows a plain "temporarily unavailable" page; every other tool and
 * the rest of the site keep working. Unset means enabled.
 */
const flag = (value: string | undefined) =>
  value === undefined || !['0', 'false', 'off', 'no'].includes(value.trim().toLowerCase());

export const CALCULATORS_ENABLED = flag(import.meta.env.VITE_TOOL_CALCULATORS_ENABLED);

const TOOL_FLAGS: Record<string, boolean> = {
  '/calculators': CALCULATORS_ENABLED,
  '/percentage-calculator': CALCULATORS_ENABLED && flag(import.meta.env.VITE_TOOL_PERCENTAGE_CALC_ENABLED),
  '/gpa-calculator': CALCULATORS_ENABLED && flag(import.meta.env.VITE_TOOL_GPA_CALC_ENABLED),
  '/cgpa-calculator': CALCULATORS_ENABLED && flag(import.meta.env.VITE_TOOL_CGPA_CALC_ENABLED),
  '/age-calculator': CALCULATORS_ENABLED && flag(import.meta.env.VITE_TOOL_AGE_CALC_ENABLED),
  '/bmi-calculator': CALCULATORS_ENABLED && flag(import.meta.env.VITE_TOOL_BMI_CALC_ENABLED),
  '/emi-calculator': CALCULATORS_ENABLED && flag(import.meta.env.VITE_TOOL_EMI_CALC_ENABLED),
  '/discount-calculator': CALCULATORS_ENABLED && flag(import.meta.env.VITE_TOOL_DISCOUNT_CALC_ENABLED),
  '/tip-calculator': CALCULATORS_ENABLED && flag(import.meta.env.VITE_TOOL_TIP_CALC_ENABLED),
  '/date-difference-calculator': CALCULATORS_ENABLED && flag(import.meta.env.VITE_TOOL_DATE_DIFFERENCE_CALC_ENABLED),
  '/time-calculator': CALCULATORS_ENABLED && flag(import.meta.env.VITE_TOOL_TIME_CALC_ENABLED),
  '/unit-converter': CALCULATORS_ENABLED && flag(import.meta.env.VITE_TOOL_UNIT_CONVERTER_CALC_ENABLED),
  '/scientific-calculator': CALCULATORS_ENABLED && flag(import.meta.env.VITE_TOOL_SCIENTIFIC_CALC_ENABLED),
  '/fraction-calculator': CALCULATORS_ENABLED && flag(import.meta.env.VITE_TOOL_FRACTION_CALC_ENABLED),
  '/average-calculator': CALCULATORS_ENABLED && flag(import.meta.env.VITE_TOOL_AVERAGE_CALC_ENABLED),
  '/interest-calculator': CALCULATORS_ENABLED && flag(import.meta.env.VITE_TOOL_INTEREST_CALC_ENABLED),
  '/password-generator': flag(import.meta.env.VITE_TOOL_PASSWORD_GEN_ENABLED),
  '/word-counter': flag(import.meta.env.VITE_TOOL_WORD_COUNTER_ENABLED),
  // Phase 2 (plan 5.1-5.6): one shared flag for the three FFmpeg video
  // tools exactly as the plan names it, then one flag per other tool.
  '/video-to-mp3': flag(import.meta.env.VITE_TOOL_VIDEO_TOOLS_ENABLED),
  '/trim-video': flag(import.meta.env.VITE_TOOL_VIDEO_TOOLS_ENABLED),
  '/resize-video': flag(import.meta.env.VITE_TOOL_VIDEO_TOOLS_ENABLED),
  '/video-to-gif': flag(import.meta.env.VITE_TOOL_GIF_MAKER_ENABLED),
  '/passport-photo-maker': flag(import.meta.env.VITE_TOOL_PASSPORT_PHOTO_ENABLED),
  '/image-to-text': flag(import.meta.env.VITE_TOOL_IMAGE_TO_TEXT_ENABLED),
  '/pdf-to-markdown': flag(import.meta.env.VITE_TOOL_PDF_TO_MARKDOWN_ENABLED),
  '/text-to-speech': flag(import.meta.env.VITE_TOOL_TTS_ENABLED),
  // Phase 4 (plan 7.3-7.7): one flag per tool; AI routes also have
  // Worker-side flags with the same names.
  '/magic-eraser': flag(import.meta.env.VITE_TOOL_MAGIC_ERASER_ENABLED),
  '/ai-upscaler': flag(import.meta.env.VITE_TOOL_UPSCALER_ENABLED),
  '/ai-paraphraser': flag(import.meta.env.VITE_TOOL_PARAPHRASER_ENABLED),
  '/grammar-checker': flag(import.meta.env.VITE_TOOL_GRAMMAR_CHECKER_ENABLED),
  '/audio-to-text': flag(import.meta.env.VITE_TOOL_TRANSCRIBE_ENABLED),
  '/translate-pdf': flag(import.meta.env.VITE_TOOL_TRANSLATE_PDF_ENABLED),
};

/** True for every path without a Phase 1/2 flag (all older tools). */
export function isToolFlagEnabled(path: string): boolean {
  const clean = path.replace(/\/+$/, '') || '/';
  return TOOL_FLAGS[clean] ?? true;
}

export const PHASE1_PATHS = Object.keys(TOOL_FLAGS);
