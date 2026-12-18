/**
 * Public Firestore CMS overrides (tool catalog, homepage settings, managed
 * blog posts) are OFF by default.
 *
 * Why: the configured named Firestore database ("ai-studio-ranknova-...")
 * times out for public visitors, which produced console errors on every
 * page, downloaded the ~587KB Firebase chunk everywhere, and blocked tool
 * pages behind a "Loading tool availability…" gate. Every public surface
 * has a built-in default, so with the flag off the site renders exactly
 * those defaults with no Firestore calls at all.
 *
 * Admin sign-in, the admin managers and the contact form do NOT use this
 * flag and keep working as before. Once the Firestore database/rules are
 * verified healthy (Admin → Firestore diagnostics), set
 * VITE_PUBLIC_CMS=true in the build environment to re-enable overrides.
 */
export const PUBLIC_CMS_ENABLED = import.meta.env.VITE_PUBLIC_CMS === 'true';
