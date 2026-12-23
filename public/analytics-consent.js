// ToolsCresta GA4 Consent Mode v2 defaults, applied before the Google tag
// loads. Kept as an external same-origin script so the Content-Security-Policy
// in public/_headers needs no 'unsafe-inline' or per-build script hash.
window.dataLayer = window.dataLayer || [];
function gtag() { window.dataLayer.push(arguments); }
gtag('consent', 'default', {
  'analytics_storage': 'denied',
  'ad_storage': 'denied',
  'ad_user_data': 'denied',
  'ad_personalization': 'denied'
});
try {
  var savedAnalyticsConsent = JSON.parse(localStorage.getItem('toolscresta_privacy_consent') || 'null');
  if (savedAnalyticsConsent && savedAnalyticsConsent.analytics === true) {
    gtag('consent', 'update', { 'analytics_storage': 'granted' });
  }
} catch (_) { /* Malformed privacy setting stays denied. */ }
gtag('js', new Date());
// GA4 Web stream shown in Analytics > Admin > Data streams.
// Keep a single destination; Enhanced Measurement handles SPA history changes.
gtag('config', 'G-MG3M619V4F');
