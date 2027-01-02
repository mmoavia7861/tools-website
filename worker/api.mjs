import { AdminOtpState, handleAdminOtp } from "./admin-otp.mjs";
import { handleContact } from "./contact.mjs";
import { InviteState, handleInvite } from "./invite.mjs";
import { ReviewState, handleReviews } from "./reviews.mjs";
import { handleChat, chatEnabled, chatLegacy } from "./chat.mjs";
import { handlePdfAi, pdfAiEnabled, summarizerEnabled, chatPdfEnabled } from "./pdf-ai.mjs";
import {
  handleAiText, handleMagicEraser, handleTranslatePdf,
  magicEraserEnabled, paraphraserEnabled, grammarEnabled, translatePdfEnabled,
} from "./phase4-ai.mjs";
export { AdminOtpState };
export { CardRateLimitState };
export { InviteState };
export { ReviewState };

/**
 * ToolsCresta API gateway: same-origin Cloudflare Worker.
 * Secrets are Worker bindings, never client-side build variables.
 * All protected requests are validated with Cloudflare Turnstile Siteverify.
 */
const MAX_PDF_BYTES = 50 * 1024 * 1024;
const ADOBE_UPLOAD_MULTIPART_OVERHEAD = 128 * 1024;
const MAX_JSON_BYTES = 12 * 1024;
const MAX_ADOBE_WAIT_MS = 90000;
const ADOBE_BASE = "https://pdf-services.adobe.io";
const ADOBE_IMS_TOKEN_URL = "https://ims-na1.adobelogin.com/ims/token/v3";
const DEFAULT_ADOBE_OAUTH_SCOPES = "openid,AdobeID,DCAPI,additional_info.projectedProductContext";
const mimeDocx = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const rate = new Map();

function reply(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
function error(message, status = 400) { return reply({ success: false, error: message }, status); }
function available(env) {
  return {
    gemini: Boolean(env.GEMINI_API_KEY),
    adobe: Boolean(env.ADOBE_CLIENT_ID && env.ADOBE_CLIENT_SECRET),
    turnstile: Boolean(env.TURNSTILE_SECRET),
    workersAi: Boolean(env.AI && typeof env.AI.run === "function"),
  };
}
function limitRequests(request, limit, windowMs) {
  // This is a modest per-isolate safeguard, NOT distributed rate limiting.
  // Set Cloudflare's zone-level WAF rate limits before enabling paid APIs.
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const key = ip + ":" + new URL(request.url).pathname;
  const now = Date.now();
  const item = rate.get(key);
  if (!item || now > item.until) { rate.set(key, { count: 1, until: now + windowMs }); return true; }
  if (item.count >= limit) return false;
  item.count++;
  if (rate.size > 5000) rate.clear();
  return true;
}
async function fetchTimed(url, options, timeoutMs = 12000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    // Cloudflare Workers does not implement Request.redirect="error".
    // Use manual redirects and reject 3xx responses without following them.
    const response = await fetch(url, { ...options, signal: controller.signal, redirect: "manual" });
    if (response.status >= 300 && response.status < 400) {
      throw new Error("Unexpected upstream redirect blocked");
    }
    return response;
  } finally { clearTimeout(timeout); }
}
async function verifyTurnstile(request, env, token) {
  // Keep the private secret exclusively on the server. Return actionable
  // sanitized errors instead of treating an invalid secret as an expired token.
  if (!env.TURNSTILE_SECRET) {
    return { ok: false, status: 503, message: "Turnstile server Secret Key is missing. Configure TURNSTILE_SECRET in Worker Runtime Secrets." };
  }
  if (typeof token !== "string" || token.length < 10 || token.length > 2048) {
    return { ok: false, status: 403, message: "Verification token missing or invalid. Complete a fresh challenge." };
  }
  try {
    const params = new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: token });
    const ip = request.headers.get("CF-Connecting-IP");
    if (ip) params.set("remoteip", ip);
    const res = await fetchTimed("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: params,
    });
    if (!res.ok) return { ok: false, status: 502, message: "Turnstile verification service unavailable. Please retry." };
    const result = await res.json();
    if (result.success !== true) {
      const codes = Array.isArray(result["error-codes"]) ? result["error-codes"] : [];
      if (codes.includes("invalid-input-secret") || codes.includes("missing-input-secret")) {
        return { ok: false, status: 503, message: "Cloudflare Turnstile server Secret Key is incorrect. Replace TURNSTILE_SECRET with the private Secret Key from your ToolsCresta Turnstile widget." };
      }
      if (codes.includes("timeout-or-duplicate")) {
        return { ok: false, status: 403, message: "Verification expired or already used. Complete a new verification and try again." };
      }
      if (codes.includes("invalid-input-response") || codes.includes("missing-input-response")) {
        return { ok: false, status: 403, message: "Verification token rejected. Refresh verification and try again." };
      }
      return { ok: false, status: 403, message: "Cloudflare verification failed. Please complete a new challenge." };
    }
    const requestHost = new URL(request.url).hostname;
    if (result.hostname !== requestHost) {
      return { ok: false, status: 403, message: "Verification hostname mismatch. Allow the exact site hostname in your Cloudflare Turnstile widget." };
    }
    return { ok: true };
  } catch {
    return { ok: false, status: 502, message: "Could not reach Turnstile verification. Please retry." };
  }
}
async function jsonInput(request, maxBytes = MAX_JSON_BYTES) {
  if (!(request.headers.get("Content-Type") || "").includes("application/json")) return null;
  const size = Number(request.headers.get("Content-Length") || "0");
  if (size > maxBytes) return null;
  const text = await request.text();
  if (text.length > maxBytes) return null;
  try { const data = JSON.parse(text); return data && typeof data === "object" && !Array.isArray(data) ? data : null; }
  catch { return null; }
}
// Never relay raw Google errors: they may include provider internals.
// Keep actionable HTTP categories and safe error summaries for the UI.
// Classify provider failures without exposing upstream response bodies or API keys.
async function geminiProviderErrorFromResponse(response, image = false) {
  const status = response.status;
  let providerStatus = "";
  let providerMessage = "";
  if (status === 400 || status === 403) {
    try {
      // Google returns machine-readable status and explanation. Both are untrusted.
      const body = await response.json();
      if (typeof body?.error?.status === "string") providerStatus = body.error.status.slice(0, 70);
      if (typeof body?.error?.message === "string") providerMessage = body.error.message.slice(0, 500);
    } catch { /* Generic message below is enough. */ }
  }
  const label = image ? "Gemini image generation" : "Gemini editable card design";
  const billingBlocked = providerStatus === "FAILED_PRECONDITION" ||
    /free.?tier|billing|paid.?tier|not available in your (country|region)/i.test(providerMessage);
  if (status === 400) {
    if (billingBlocked) return { status: 503, message: image
      ? "Gemini image API requires paid billing on the Google AI Studio project. Enable billing for the project tied to this API key."
      : "Gemini API Free Tier access is restricted for this project or region. Check billing eligibility in Google AI Studio." };
    return { status: 502, message: label + " request rejected by Google (HTTP 400). Please check model access and request configuration." };
  }
  if (status === 401) return { status: 503, message: "Gemini API key is invalid or revoked (Google HTTP 401)." };
  if (status === 403) return { status: 503, message: image
    ? "Gemini image generation is unavailable for this API project (Google HTTP 403). Check paid billing and model access in Google AI Studio."
    : "Gemini model access is denied (Google HTTP 403). Check API key restrictions and project access." };
  if (status === 404) return { status: 503, message: label + " model is unavailable for this API key (Google HTTP 404). Check model access." };
  if (status === 429) return { status: 429, message: image
    ? "Gemini image quota or billing limit reached (Google HTTP 429). Check your project's paid tier and quotas."
    : "Gemini text quota reached (Google HTTP 429). Check your project rate limits." };
  if (status === 408 || status === 504) return { status: 504, message: label + " request timed out at Google. Please try later." };
  if (status >= 500) return { status: 502, message: label + " provider is temporarily unavailable (Google HTTP " + status + ")." };
  return { status: 502, message: label + " provider returned HTTP " + status + ". Please review Google AI Studio API access." };
}
async function gemini(env, contents, asJson = false) {
  const response = await fetchTimed(
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
      body: JSON.stringify({
        contents,
        generationConfig: {
          maxOutputTokens: asJson ? 1200 : 600,
          // Card design is a brief structured task; low thinking reduces latency.
          thinkingConfig: { thinkingLevel: "minimal" },
          ...(asJson ? { responseMimeType: "application/json" } : {}),
        },
      }),
    },
    45000,
  );
  if (!response.ok) throw await geminiProviderErrorFromResponse(response, false);
  const data = await response.json();
  const text = (data.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join("").trim();
  if (!text) throw { status: 502, message: "Gemini returned no usable response." };
  return text;
}
function clean(value, length = 130) {
  return typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, length) : "";
}
function validateCard(data, kind) {
  const defaults = kind === "wedding" ? ["#6C284A", "#C78C96", "#FFF5F7", "floral", "serif"]
    : kind === "birthday" ? ["#4A2688", "#FB7B67", "#FFF8EF", "playful", "sans"]
    : ["#123D78", "#3A94EA", "#EFF7FF", "modern", "sans"];
  const hex = (v, d) => /^#[0-9a-f]{6}$/i.test(String(v)) ? v : d;
  const record = { kind };
  for (const [key, max] of Object.entries({
    headline: 90, subheading: 110, organization: 90, message: 180,
    date: 60, time: 60, venue: 120, contact: 90, email: 110, website: 100, rsvp: 110,
  })) record[key] = clean(data[key], max);
  record.primary = hex(data.primary, defaults[0]);
  record.accent = hex(data.accent, defaults[1]);
  record.background = hex(data.background, defaults[2]);
  record.style = ["modern", "classic", "floral", "playful"].includes(data.style) ? data.style : defaults[3];
  record.font = ["sans", "serif"].includes(data.font) ? data.font : defaults[4];
  record.imageData = "";
  return record;
}
async function handleAi(request, env, path) {
  if (!env.GEMINI_API_KEY || !env.TURNSTILE_SECRET) return error("Gemini and security verification are not configured yet.", 503);
  if (!limitRequests(request, 5, 60000)) return error("Please slow down and try again.", 429);
  const body = await jsonInput(request);
  if (!body) return error("Invalid request.");
  const verification = await verifyTurnstile(request, env, body.token);
  if (!verification.ok) return error(verification.message, verification.status);
  try {
    if (path === "/api/assistant/chat") {
      const message = clean(body.message, 900);
      if (!message) return error("Please enter a question.");
      const history = Array.isArray(body.history) ? body.history.slice(-6).map((entry) => ({
        role: entry?.role === "model" ? "model" : "user",
        parts: [{ text: clean(entry?.text, 350) }],
      })).filter((entry) => entry.parts[0].text) : [];
      const prompt = "You are ToolsCresta's helpful assistant. Explain its PDF, QR, image, and card tools accurately and concisely in the user's language. Do not pretend to convert files, perform actions, or have access to private user data. If unsure, say so. User question: " + message;
      const text = await gemini(env, [...history, { role: "user", parts: [{ text: prompt }] }]);
      return reply({ success: true, reply: clean(text, 1300) });
    }
    const kind = body.kind;
    const prompt = clean(body.prompt, 1500);
    if (!["visiting", "wedding", "birthday"].includes(kind) || prompt.length < 8) return error("Invalid card type or prompt.");
    const instruction = "You are a design assistant. Produce a single valid JSON object (no markdown) for a " + kind +
      " card using ONLY details provided by the user. Do not invent names, dates, addresses or contact information. " +
      "Keys: headline, subheading, organization, message, date, time, venue, contact, email, website, rsvp, " +
      "primary, accent, background (valid 6-digit hex colors), style (modern|classic|floral|playful), font (sans|serif). " +
      "Missing details should be empty strings. User prompt: " + prompt;
    const text = await gemini(env, [{ role: "user", parts: [{ text: instruction }] }], true);
    let generated;
    try { generated = JSON.parse(text); } catch { return error("Gemini returned an invalid card design. Please try again.", 502); }
    if (!generated || typeof generated !== "object" || Array.isArray(generated)) return error("Gemini response is not valid.", 502);
    return reply({ success: true, design: validateCard(generated, kind) });
  } catch (e) {
    if (e?.name === "AbortError" || e?.name === "TimeoutError") {
      return error("Gemini took too long to respond. Try again with a shorter prompt.", 504);
    }
    return error(e?.message || "AI provider unavailable.", e?.status || 502);
  }
}

// Generate decorative artwork only: names and contact data are rendered accurately
// by the client canvas, NOT by an image model that can misspell them.
async function handleCloudflareCardBackground(request, env) {
  if (!env.AI || typeof env.AI.run !== "function") {
    return error("Cloudflare AI is not enabled. Add the AI binding to the production Worker and deploy.", 503);
  }
  if (!env.TURNSTILE_SECRET) {
    return error("Turnstile server verification is not configured.", 503);
  }
  // Per-isolate throttle (in addition, configure Cloudflare zone-level rate limits).
  if (!limitRequests(request, 2, 60000)) return error("AI background request limit reached. Try again shortly.", 429);
  const body = await jsonInput(request);
  if (!body) return error("Invalid request.", 400);
  const kind = body.kind;
  const prompt = clean(body.prompt, 1500);
  if (!["visiting", "wedding", "birthday"].includes(kind) || prompt.length < 8) {
    return error("Choose a card type and describe its design in at least 8 characters.", 400);
  }
  const verified = await verifyTurnstile(request, env, body.token);
  if (!verified.ok) return error(verified.message, verified.status);
  // Intentionally extract only non-personal style words. User names, contact
  // information, dates and arbitrary text are NOT forwarded to the image model.
  const themes = [
    "blue", "red", "green", "gold", "silver", "black", "white", "pink", "purple",
    "orange", "teal", "navy", "pastel", "colorful", "minimal", "modern", "luxury",
    "elegant", "vintage", "rustic", "floral", "flowers", "roses", "botanical",
    "geometric", "abstract", "watercolor", "marble", "sparkle", "confetti",
    "balloons", "stars", "romantic", "traditional", "festive", "corporate",
    "professional", "nature", "leaves", "gradient", "texture"
  ];
  const lower = prompt.toLowerCase();
  const aesthetic = themes.filter(word => new RegExp("\\b" + word + "\\b", "i").test(lower)).slice(0, 9);
  const design = aesthetic.length ? aesthetic.join(", ") : (kind === "visiting" ? "modern elegant blue geometric" :
    kind === "wedding" ? "elegant floral pastel romantic" : "colorful festive balloons confetti");
  const sizeHint = kind === "visiting" ? "horizontal business card" : "portrait invitation card";
  const imagePrompt = "Create a high-quality seamless printable decorative BACKGROUND for a " + sizeHint +
    ". Style: " + design +
    ". Beautiful refined illustration, subtle professional composition, delicate ornamental details at the edges, clean light central area for readable editable text. " +
    "Flat straight-on digital artwork. NO typography, NO letters, NO words, NO numbers, NO handwriting, NO logos, NO borders, NO mockups, NO watermarks.";
  let result;
  try {
    result = await env.AI.run("@cf/black-forest-labs/flux-1-schnell", {
      prompt: imagePrompt, steps: 4
    });
  } catch (e) {
    const details = String(e?.message || "");
    if (/quota|neuron|limit|exceeded|429/i.test(details)) {
      return error("Cloudflare AI daily free allowance or rate limit reached. Try again after quota resets.", 429);
    }
    return error("Cloudflare AI could not generate a background right now. Try the free template.", 502);
  }
  if (!result || typeof result.image !== "string" || result.image.length < 100 ||
      result.image.length > 6 * 1024 * 1024 || !/^[A-Za-z0-9+/]+={0,2}$/.test(result.image)) {
    return error("Cloudflare AI returned an invalid background image.", 502);
  }
  return reply({
    success: true,
    image: "data:image/jpeg;base64," + result.image,
    mimeType: "image/jpeg",
    source: "cloudflare-workers-ai",
  });
}

// ---- AI Card Maker (free-first): Cloudflare Workers AI FLUX only. ----
// Gemini image generation is PAID and stays OFF here: IMAGE_PROVIDER must be
// "flux"; any other value disables this endpoint instead of billing anyone.
const CARD_STYLE_LINES = {
  "luxury-gold": "luxury black and gold design, gold foil accents, elegant, cinematic rim lighting",
  "pastel-dreamy": "soft pastel color palette, dreamy bokeh background, gentle morning light, airy and sweet",
  "3d-render": "cute 3D render, smooth clay-like shapes, soft studio lighting, warm and friendly",
  "neon-party": "neon glow on dark background, vibrant pink and blue, energetic party mood",
  "floral-watercolor": "delicate hand-painted watercolor flowers, soft edges, lots of white space",
  "photo-real": "photorealistic, shot on 85mm lens, shallow depth of field, natural window light",
  minimal: "minimalist composition, one focal element, flat colors, generous negative space",
  "royal-wedding": "ivory and champagne tones, roses and pearls, soft palace bokeh, timeless elegance",
  // V1 style names kept so older cached pages keep working.
  watercolor: "delicate hand-painted watercolor flowers, soft edges, lots of white space",
  "3d": "cute 3D render, smooth clay-like shapes, soft studio lighting, warm and friendly",
  flat: "modern flat vector illustration, clean shapes, minimal shading",
  photo: "photorealistic, shot on 85mm lens, shallow depth of field, natural window light",
};
const CARD_OCCASIONS = {
  "new-year": "Happy New Year 2027 celebration scene, golden fireworks, midnight skyline and sparkling confetti",
  birthday: "joyful birthday celebration scene, cake, balloons and confetti",
  wedding: "romantic wedding scene, flowers, rings and soft golden light",
  anniversary: "romantic anniversary scene, roses, candles, warm intimate light",
  eid: "Eid celebration scene, crescent moon, lanterns, mosque silhouette at dusk, teal and gold",
  general: "beautiful greeting card artwork, uplifting and warm",
};
const CARD_RATIOS = {
  portrait: "vertical portrait 4:5 composition",
  square: "square 1:1 composition",
  story: "vertical 9:16 story composition",
};
// FLUX.1 schnell on Workers AI accepts prompt+steps only and returns a
// square image (width/height are rejected), so the ratio guides the
// composition here and the browser crops the frame/export to the ratio.
function buildCardPrompt(userPrompt, category, style, ratio) {
  return [
    "Premium greeting card artwork, " + CARD_RATIOS[ratio] + ".",
    CARD_OCCASIONS[category] + ".",
    "Scene details: " + userPrompt + ".",
    CARD_STYLE_LINES[style] + ".",
    "Professional composition with clear empty space in the lower third for text,",
    "rich detail, harmonious color palette, soft depth, high quality illustration.",
    "No text, no letters, no words, no watermark, no logo, no blurry areas,",
    "no distorted hands or faces, no extra fingers, no clutter.",
  ].join(" ");
}
const CARD_BLOCKED = ["nude", "naked", "porn", "sex", "kill", "weapon", "bomb", "hate", "racist"];

// Per-IP daily counter in a SQLite Durable Object (free plan). Only a hashed
// IP names the object; prompts are never stored. KV was the guide's option,
// but a Durable Object needs no dashboard-created namespace to deploy.
class CardRateLimitState {
  constructor(state) { this.state = state; }
  async fetch(request) {
    const url = new URL(request.url);
    const body = await request.json().catch(() => ({}));
    const day = typeof body.day === "string" ? body.day : "";
    const limit = Math.max(0, Math.min(100, parseInt(body.limit, 10) || 3));
    const scope = typeof body.scope === "string" ? body.scope.slice(0, 24) : "card";
    const key = "count:" + scope + ":" + day;
    const used = (await this.state.storage.get(key)) || 0;
    if (url.pathname === "/reserve") {
      if (used >= limit) return Response.json({ ok: false, remaining: 0 });
      await this.state.storage.put(key, used + 1);
      return Response.json({ ok: true, remaining: Math.max(0, limit - used - 1) });
    }
    if (url.pathname === "/refund") {
      const next = Math.max(0, used - 1);
      await this.state.storage.put(key, next);
      return Response.json({ ok: true, remaining: Math.max(0, limit - next) });
    }
    return Response.json({ ok: false }, { status: 404 });
  }
}

async function cardRateLimit(env, request, action, limit, scope = "card") {
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const day = new Date().toISOString().slice(0, 10);
  if (env.CARD_RATE_LIMIT && typeof env.CARD_RATE_LIMIT.idFromName === "function") {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip));
    const name = [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, "0")).join("").slice(0, 32);
    const stub = env.CARD_RATE_LIMIT.get(env.CARD_RATE_LIMIT.idFromName(name));
    const res = await stub.fetch("https://card-rate-limit/" + action, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ day, limit, scope }),
    });
    return res.json();
  }
  // Fallback before the binding exists: per-isolate safeguard only.
  if (action === "refund") return { ok: true, remaining: null };
  return limitRequests(request, Math.max(1, limit), 24 * 60 * 60 * 1000)
    ? { ok: true, remaining: null } : { ok: false, remaining: 0 };
}

// Site-wide daily counter (one shared Durable Object) so Magic Eraser can
// never eat the whole shared Neurons quota and starve the AI Card Maker.
async function globalDailyLimit(env, action, limit, scope) {
  const day = new Date().toISOString().slice(0, 10);
  if (env.CARD_RATE_LIMIT && typeof env.CARD_RATE_LIMIT.idFromName === "function") {
    const stub = env.CARD_RATE_LIMIT.get(env.CARD_RATE_LIMIT.idFromName("global:" + scope));
    const res = await stub.fetch("https://card-rate-limit/" + action, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ day, limit, scope }),
    });
    return res.json();
  }
  return { ok: true, remaining: null };
}

async function handleAiCardMaker(request, env) {
  const provider = String(env.IMAGE_PROVIDER || "flux").toLowerCase();
  if (provider !== "flux") return error("AI Card Maker image provider is disabled. Only the free FLUX provider is enabled.", 503);
  if (!env.AI || typeof env.AI.run !== "function") return error("Card maker is busy right now. Please try again in a little while.", 503);
  if (!env.TURNSTILE_SECRET) return error("Card maker verification is not configured yet.", 503);
  const body = await jsonInput(request);
  if (!body) return error("Invalid request.", 400);
  const userPrompt = clean(body.prompt, 300);
  const category = String(body.category || "general").toLowerCase();
  const style = String(body.style || "pastel-dreamy").toLowerCase();
  const ratio = String(body.ratio || "portrait").toLowerCase();
  if (userPrompt.length < 3) return error("Please describe your card first.", 400);
  if (!CARD_OCCASIONS[category]) return error("Choose a valid occasion.", 400);
  if (!CARD_RATIOS[ratio]) return error("Choose a valid card size.", 400);
  if (!CARD_STYLE_LINES[style]) return error("Choose a valid style.", 400);
  const lower = userPrompt.toLowerCase();
  if (CARD_BLOCKED.some(w => new RegExp("\\b" + w + "\\b", "i").test(lower))) {
    return error("This prompt is not allowed. Please try a different idea.", 400);
  }
  const verified = await verifyTurnstile(request, env, body.token);
  if (!verified.ok) return error(verified.message, verified.status);
  const limit = Math.max(0, Math.min(20, parseInt(env.DAILY_LIMIT || "3", 10) || 3));
  const reserved = await cardRateLimit(env, request, "reserve", limit);
  if (!reserved.ok) return reply({ success: false, error: "You have used today's free cards. Please come back tomorrow!", remaining: 0 }, 429);
  const finalPrompt = buildCardPrompt(userPrompt, category, style, ratio);
  let result;
  try {
    result = await env.AI.run("@cf/black-forest-labs/flux-1-schnell", { prompt: finalPrompt, steps: 4 });
  } catch (e) {
    await cardRateLimit(env, request, "refund", limit).catch(() => {});
    const details = String(e?.message || "");
    if (/quota|neuron|limit|exceeded|429/i.test(details)) {
      return error("Card maker is busy right now. Please try again in a little while.", 429);
    }
    return error("Card maker is busy right now. Please try again in a little while.", 503);
  }
  if (!result || typeof result.image !== "string" || result.image.length < 100 ||
      result.image.length > 6 * 1024 * 1024 || !/^[A-Za-z0-9+/]+={0,2}$/.test(result.image)) {
    await cardRateLimit(env, request, "refund", limit).catch(() => {});
    return error("Card maker is busy right now. Please try again in a little while.", 503);
  }
  return reply({
    success: true,
    image: "data:image/jpeg;base64," + result.image,
    mimeType: "image/jpeg",
    source: "cloudflare-workers-ai-flux",
    remaining: reserved.remaining,
  });
}


// ---- Shareable card links (free Durable Object storage, 30-day expiry). ----
// Stores only what the user chooses to share: card image + their headline /
// message + display choices. Random id, lazy expiry delete on read.
const CARD_SHARE_TTL_MS = 30 * 24 * 60 * 60 * 1000;
class CardShareState {
  constructor(state) { this.state = state; }
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === "/put") {
      const body = await request.json().catch(() => null);
      if (!body || typeof body.image !== "string") return Response.json({ ok: false }, { status: 400 });
      const chunks = [];
      for (let i = 0; i < body.image.length; i += 100000) chunks.push(body.image.slice(i, i + 100000));
      const meta = { ...body, image: undefined, chunks: chunks.length, expires: Date.now() + CARD_SHARE_TTL_MS };
      await this.state.storage.put("meta", meta);
      for (let i = 0; i < chunks.length; i++) await this.state.storage.put("chunk:" + i, chunks[i]);
      return Response.json({ ok: true, expires: meta.expires });
    }
    if (url.pathname === "/get") {
      const meta = await this.state.storage.get("meta");
      if (!meta) return Response.json({ ok: false }, { status: 404 });
      if (Date.now() > meta.expires) {
        await this.state.storage.deleteAll();
        return Response.json({ ok: false, expired: true }, { status: 410 });
      }
      let image = "";
      for (let i = 0; i < meta.chunks; i++) image += (await this.state.storage.get("chunk:" + i)) || "";
      return Response.json({ ok: true, card: { ...meta, image } });
    }
    return Response.json({ ok: false }, { status: 404 });
  }
}
export { CardShareState };

async function handleCardShareCreate(request, env) {
  if (!env.CARD_SHARE || typeof env.CARD_SHARE.idFromName !== "function") {
    return error("Share links are not available right now. Download the card instead.", 503);
  }
  if (!limitRequests(request, 20, 60 * 60 * 1000)) return error("Too many share links. Try again later.", 429);
  const body = await jsonInput(request);
  if (!body) return error("Invalid request.", 400);
  const image = typeof body.image === "string" ? body.image : "";
  if (!/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(image) || image.length > 2 * 1024 * 1024) {
    return error("Card image is missing or too large to share.", 400);
  }
  const pick = (v, allowed, fallback) => allowed.includes(v) ? v : fallback;
  const card = {
    image,
    headline: clean(body.headline, 40),
    message: clean(body.message, 80),
    category: pick(String(body.category || ""), Object.keys(CARD_OCCASIONS), "general"),
    ratio: pick(String(body.ratio || ""), Object.keys(CARD_RATIOS), "portrait"),
    font: pick(String(body.font || ""), ["script", "elegant", "modern", "cute"], "script"),
    color: /^#[0-9a-fA-F]{6}$/.test(body.color || "") ? body.color : "#ffffff",
    position: pick(String(body.position || ""), ["top", "middle", "bottom"], "bottom"),
    effect: pick(String(body.effect || ""), ["none", "gradient", "shadow", "outline"], "shadow"),
    size: Math.max(24, Math.min(64, parseInt(body.size, 10) || 44)),
  };
  const id = [...crypto.getRandomValues(new Uint8Array(9))]
    .map(b => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join("");
  const stub = env.CARD_SHARE.get(env.CARD_SHARE.idFromName(id));
  const res = await stub.fetch("https://card-share/put", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(card),
  });
  const data = await res.json().catch(() => null);
  if (!data?.ok) return error("Share link could not be created. Download the card instead.", 503);
  return reply({ success: true, id, expires: data.expires });
}

async function handleCardShareGet(env, id) {
  if (!/^[a-z0-9]{9}$/.test(id)) return error("Share link not found.", 404);
  if (!env.CARD_SHARE || typeof env.CARD_SHARE.idFromName !== "function") {
    return error("Share links are not available right now.", 503);
  }
  const stub = env.CARD_SHARE.get(env.CARD_SHARE.idFromName(id));
  const res = await stub.fetch("https://card-share/get");
  const data = await res.json().catch(() => null);
  if (!data?.ok) return error(data?.expired ? "This card link has expired." : "Share link not found.", res.status === 410 ? 410 : 404);
  return reply({ success: true, card: data.card });
}

async function handleImageCard(request, env) {
  if (!env.GEMINI_API_KEY || !env.TURNSTILE_SECRET) return error("Gemini image generation is not configured yet.", 503);
  // Image calls consume paid provider quota. Use an aggressive per-isolate limit,
  // plus a Cloudflare zone-level rate limit before enabling public use.
  if (!limitRequests(request, 2, 60000)) return error("Too many image requests. Try again later.", 429);
  const body = await jsonInput(request);
  if (!body) return error("Invalid request.", 400);
  const verification = await verifyTurnstile(request, env, body.token);
  if (!verification.ok) return error(verification.message, verification.status);
  const kind = body.kind;
  const prompt = clean(body.prompt, 1500);
  if (!["visiting", "wedding", "birthday"].includes(kind) || prompt.length < 8)
    return error("Choose a card type and describe the design in at least 8 characters.", 400);
  const aspectRatio = kind === "visiting" ? "16:9" : "3:4";
  const cardType = kind === "visiting" ? "professional visiting or business card" :
    kind === "wedding" ? "wedding invitation card" : "birthday invitation card";
  const detailedPrompt = "Create ONE professionally designed, printable " + cardType +
    " as a flat, straight-on 2D graphic. Full card visible, no mockup, no hand, no desk, no shadows outside the card. " +
    "The card itself should have an aspect ratio near " + aspectRatio + ". " +
    "Make composition visually attractive with harmonious typography, spacing, decorative artwork and clear hierarchy. " +
    "Use the user's exact names, dates, venue and contact information when provided; DO NOT invent any missing details. " +
    "Make all text legible and correctly spelled; avoid watermarks and brand logos. User request: " + prompt;
  let response;
  try {
    response = await fetchTimed(
      "https://generativelanguage.googleapis.com/v1/models/gemini-3.1-flash-image:generateContent",
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: detailedPrompt }] }],
          // Minimal documented GenerateContent payload: the model selects size.
          // Keeping optional format fields out avoids schema/version mismatches.
          generationConfig: { responseModalities: ["IMAGE"] }
        })
      }, 55000
    );
  } catch {
    return error("Gemini image generation timed out. Please try again.", 504);
  }
  if (!response.ok) {
    const failure = await geminiProviderErrorFromResponse(response, true);
    return error(failure.message, failure.status);
  }
  let data;
  try { data = await response.json(); } catch { return error("Gemini image response was invalid.", 502); }
  const output = (data.candidates?.[0]?.content?.parts || []).find(part =>
    part.inlineData && (part.inlineData.mimeType === "image/png" || part.inlineData.mimeType === "image/jpeg")
  )?.inlineData;
  if (!output || typeof output.data !== "string" || output.data.length > 8 * 1024 * 1024 ||
      !/^[A-Za-z0-9+/]+={0,2}$/.test(output.data))
    return error("Gemini did not return a usable card image.", 502);
  return reply({
    success: true,
    image: "data:" + output.mimeType + ";base64," + output.data,
    mimeType: output.mimeType,
  });
}

/**
 * Resolve Adobe's asynchronous job-polling Location header.
 * Accepts documented HTTPS URLs and same-origin relative /operation/... paths.
 * Never use an arbitrary upstream URL with our Adobe bearer token (SSRF guard).
 * Returns a safe classification only; never echoes the original URL publicly.
 */
// Adobe documents three official PDF Services REST hosts. Jobs created via
// pdf-services.adobe.io may be returned for polling on a regional host.
const ADOBE_JOB_HOSTS = new Set([
  "pdf-services.adobe.io",
  "pdf-services-ue1.adobe.io",
  "pdf-services-ew1.adobe.io",
]);

function resolveAdobeJobLocation(input, operation) {
  if (typeof input !== "string" || !input.trim()) return { reason: "missing" };
  const value = input.trim();
  if (value.length > 2048 || /[\u0000-\u001f\u007f\\]/.test(value))
    return { reason: "invalid_format" };
  if (!["exportpdf", "createpdf"].includes(operation))
    return { reason: "invalid_operation" };

  let url;
  try {
    if (value.startsWith("/operation/")) url = new URL(value, ADOBE_BASE);
    else if (value.startsWith("operation/")) url = new URL("/" + value, ADOBE_BASE);
    else url = new URL(value);
  } catch { return { reason: "invalid_format" }; }

  // Never send the user's Adobe bearer token to a hostname outside Adobe's
  // published regional PDF Services hosts. HTTPS and job-path checks are mandatory.
  if (url.protocol !== "https:" || !ADOBE_JOB_HOSTS.has(url.hostname) ||
      url.port || url.username || url.password || url.hash)
    return { reason: "untrusted_origin" };

  const expected = new RegExp("^/operation/" + operation + "/[A-Za-z0-9._~%-]{1,256}/status/?$");
  if (!expected.test(url.pathname)) return { reason: "unexpected_path" };

  // A harmless query string returned by Adobe is valid on Adobe's own host.
  // Keep it for polling, but reject oversized control data.
  if (url.search.length > 1024) return { reason: "invalid_query" };
  return { url: url.href };
}

// Export pure validator for security-focused regression tests.
export { resolveAdobeJobLocation };

function safeAdobeStorageUrl(input) {
  try {
    const u = new URL(input);
    return u.protocol === "https:" && /^dcplatformstorageservice-prod-[a-z0-9-]+\.s3(?:-accelerate)?\.amazonaws\.com$/i.test(u.hostname) &&
      !u.username && !u.password;
  } catch { return false; }
}
async function adobeJSON(url, options, clientId, accessToken, timeout = 12000) {
  const response = await fetchTimed(url, {
    ...options,
    headers: { "x-api-key": clientId, Authorization: "Bearer " + accessToken,
      ...(options.headers || {}) },
  }, timeout);
  if (response.status === 429) throw { status: 429, message: "Adobe PDF Services quota or rate limit reached. Please try again later." };
  if (response.status === 401 || response.status === 403) {
    throw { status: 503, message: "Adobe PDF Services rejected these API credentials or access permissions. Check the Adobe PDF Services project." };
  }
  if (response.status >= 500) throw { status: 502, message: "Adobe PDF Services is temporarily unavailable. Please try again later." };
  if (!response.ok) throw { status: 502, message: "Adobe PDF Services could not process the conversion request. Check the file and operation." };
  return response;
}

/**
 * Adobe IMS OAuth errors are JSON objects such as {"error":"invalid_scope"}.
 * Return only allowlisted OAuth error codes and advice; NEVER expose provider
 * descriptions, upstream bodies, credentials, tokens, or request payloads.
 */
async function adobeOAuthFailure(response) {
  let code = "";
  try {
    const body = await response.json();
    const candidate = typeof body?.error === "string" ? body.error
      : typeof body?.error?.code === "string" ? body.error.code
      : typeof body?.error_code === "string" ? body.error_code : "";
    const allowed = ["invalid_client", "invalid_scope", "invalid_request",
      "unauthorized_client", "invalid_grant"];
    if (allowed.includes(candidate)) code = candidate;
  } catch { /* Generic safe response if Adobe did not return JSON */ }
  if (response.status === 429) return { status: 429, message: "Adobe OAuth rate limit reached (HTTP 429). Try again later." };
  if (response.status >= 500) return { status: 502, message: "Adobe OAuth service temporarily unavailable (HTTP " + response.status + ")." };
  if (code === "invalid_client") return { status: 503, message: "Adobe OAuth invalid_client (HTTP " + response.status + "): Client ID/Secret mismatch, revoked or wrong credential. If Generate Access Token works in Adobe Console, update both Cloudflare secrets from that SAME credential." };
  if (code === "invalid_scope") return { status: 503, message: "Adobe OAuth invalid_scope (HTTP " + response.status + "): Requested scopes differ from this credential. Check the scopes in Adobe Console and update ADOBE_OAUTH_SCOPES on the Cloudflare Worker." };
  if (code === "invalid_request") return { status: 503, message: "Adobe OAuth invalid_request (HTTP " + response.status + "): IMS rejected a required request parameter. Review Server-to-Server credential settings." };
  if (code === "unauthorized_client") return { status: 503, message: "Adobe OAuth unauthorized_client (HTTP " + response.status + "): This Adobe credential cannot use the client_credentials grant. Check its Server-to-Server configuration." };
  if (code === "invalid_grant") return { status: 503, message: "Adobe OAuth invalid_grant (HTTP " + response.status + "): Adobe rejected this grant. Verify the credential and its allowed permissions." };
  if (response.status === 401) return { status: 503, message: "Adobe IMS OAuth HTTP 401: Client ID or Client Secret is not authorized." };
  if (response.status === 403) return { status: 503, message: "Adobe IMS OAuth HTTP 403: Check PDF Services product-profile access." };
  if (response.status === 400) return { status: 503, message: "Adobe IMS OAuth HTTP 400: Adobe did not return a recognized OAuth code. In Adobe Developer Console test Generate Access Token, then verify Cloudflare Client ID, Secret and scopes." };
  return { status: 502, message: "Adobe IMS OAuth failed (HTTP " + response.status + ")." };
}

async function handleAdobe(request, env, mode) {
  if (!env.ADOBE_CLIENT_ID || !env.ADOBE_CLIENT_SECRET || !env.TURNSTILE_SECRET) return error("Adobe PDF Services is not configured yet.", 503);
  if (!limitRequests(request, 2, 60000)) return error("Conversion limit reached. Try again shortly.", 429);
  const len = Number(request.headers.get("Content-Length") || "0");
  if (len > MAX_PDF_BYTES + ADOBE_UPLOAD_MULTIPART_OVERHEAD) return error("File exceeds the 50 MB limit.", 413);
  if (!(request.headers.get("Content-Type") || "").startsWith("multipart/form-data")) return error("Expected a file upload.");
  try {
    const form = await request.formData();
    const file = form.get("file");
    const token = form.get("turnstileToken");
    if (!(file instanceof File) || !file.size || file.size > MAX_PDF_BYTES) return error("Upload a document up to 50 MB.", 413);
    const ext = mode === "pdf-to-word" ? ".pdf" : ".docx";
    if (!file.name.toLowerCase().endsWith(ext)) return error("Incorrect document extension.");
    const verification = await verifyTurnstile(request, env, token);
    if (!verification.ok) return error(verification.message, verification.status);
    // Only inspect the first 5 bytes. Reading the entire 50 MB file into an
    // ArrayBuffer would unnecessarily double memory use in the 128 MB Worker.
    const signature = new Uint8Array(await file.slice(0, 5).arrayBuffer());
    const isValid = mode === "pdf-to-word"
      ? String.fromCharCode(...signature) === "%PDF-"
      : signature[0] === 0x50 && signature[1] === 0x4b;
    if (!isValid) return error("Invalid file signature. Please upload a real " + ext + " file.");
    const mediaType = mode === "pdf-to-word" ? "application/pdf" : mimeDocx;
    // Whitespace can be introduced when pasting values from Adobe credentials JSON.
    // Preserve both credentials server-side, never return provider body to browsers.
    const client = String(env.ADOBE_CLIENT_ID).trim();
    const clientSecret = String(env.ADOBE_CLIENT_SECRET).trim();
    if (!client || !clientSecret) return error("Adobe PDF Services Client ID or Client Secret is empty. Check Cloudflare runtime secrets.", 503);
    // Adobe Developer Console's OAuth Server-to-Server credential uses IMS OAuth
    // client_credentials, NOT the legacy PDF Services /token form with two fields.
    // Adobe requires grant_type and comma-separated scopes for every token request.
    const scope = typeof env.ADOBE_OAUTH_SCOPES === "string" && env.ADOBE_OAUTH_SCOPES.trim()
      ? env.ADOBE_OAUTH_SCOPES.trim() : DEFAULT_ADOBE_OAUTH_SCOPES;
    const credentials = new URLSearchParams({
      grant_type: "client_credentials", client_id: client,
      client_secret: clientSecret, scope,
    });
    const tokenResp = await fetchTimed(ADOBE_IMS_TOKEN_URL, {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: credentials,
    });
    if (!tokenResp.ok) {
      const failure = await adobeOAuthFailure(tokenResp);
      return error(failure.message, failure.status);
    }
    const oauth = await tokenResp.json();
    if (!oauth.access_token) return error("Adobe did not issue an access token. Check the PDF Services API credential.", 502);
    const auth = oauth.access_token;
    const createAsset = await adobeJSON(ADOBE_BASE + "/assets", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mediaType }),
    }, client, auth);
    const asset = await createAsset.json();
    if (!asset.assetID || !safeAdobeStorageUrl(asset.uploadUri)) return error("Adobe provided an unexpected upload location.", 502);
    const uploaded = await fetchTimed(asset.uploadUri, {
      // Upload the validated File/Blob directly: fetch can stream its contents
      // without another full ArrayBuffer allocation and knows the Blob length
      // for Adobe's presigned S3 upload (unlike an unknown-length stream).
      method: "PUT", headers: { "Content-Type": mediaType }, body: file,
    }, 90000);
    if (!uploaded.ok) return error("Adobe file upload failed.", 502);
    const op = mode === "pdf-to-word" ? "exportpdf" : "createpdf";
    const job = await adobeJSON(ADOBE_BASE + "/operation/" + op, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(mode === "pdf-to-word"
        ? { assetID: asset.assetID, targetFormat: "docx" }
        : { assetID: asset.assetID }),
    }, client, auth);
    const location = resolveAdobeJobLocation(job.headers.get("location"), op);
    if (!location.url) {
      // Only a non-sensitive category and the job HTTP status are surfaced.
      // NEVER echo Adobe's raw Location header, which may contain tokens.
      const detail = location.reason === "missing"
        ? "Adobe did not send a Location header for this conversion job."
        : location.reason === "unexpected_path"
          ? "Adobe returned an unexpected job-status path."
          : location.reason === "untrusted_origin"
            ? "Adobe returned a job URL from a host outside its documented regional API hosts."
            : "Adobe returned a malformed job-status URL.";
      return error(detail + " (Job HTTP " + job.status + "; " + location.reason + "). Please retry, or check Cloudflare Worker logs.", 502);
    }
    const deadline = Date.now() + MAX_ADOBE_WAIT_MS;
    // Workers Free permits 50 external subrequests per invocation. Poll at most
    // 22 times, preserving room for Siteverify, token, upload and download.
    let polls = 0;
    while (Date.now() < deadline && polls++ < 22) {
      const response = await adobeJSON(location.url, { method: "GET" }, client, auth);
      const status = await response.json();
      if (status.status === "failed") return error("Adobe could not convert this document.", 422);
      if (status.status === "done") {
        const uri = status.asset?.downloadUri || status.result?.asset?.downloadUri ||
          status.downloadUri || status.result?.downloadUri;
        if (!safeAdobeStorageUrl(uri)) return error("Adobe returned an unexpected download location.", 502);
        const downloaded = await fetchTimed(uri, { method: "GET" }, 25000);
        if (!downloaded.ok || !downloaded.body) return error("Adobe converted the document but download failed.", 502);
        const type = mode === "pdf-to-word" ? mimeDocx : "application/pdf";
        const name = mode === "pdf-to-word" ? "converted.docx" : "converted.pdf";
        return new Response(downloaded.body, {
          status: 200,
          headers: {
            "Content-Type": type, "Content-Disposition": "attachment; filename=\"" + name + "\"",
            "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff",
          },
        });
      }
      // Adobe jobs are asynchronous; fast polling wastes free subrequests.
      await new Promise((resolve) => setTimeout(resolve, 4000));
    }
    return error("Adobe conversion is still processing. Please try again later.", 504);
  } catch (e) { return error(e?.message || "Adobe service unavailable.", e?.status || 502); }
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    // Animated invitation guest links: serve the SPA shell with per-invite
    // Open Graph tags (WhatsApp preview) and noindex. The invitation data
    // itself is fetched by the page from /api/invite/:id.
    const invitePage = path.match(/^\/invite\/([a-z0-9]{10})\/?$/);
    if (invitePage && request.method === "GET") {
      const shell = await env.ASSETS.fetch(new Request(url.origin + "/invite/", request));
      let html = await shell.text();
      let title = "Invitation | ToolsCresta";
      let description = "You are invited — open your animated invitation.";
      try {
        const dataRes = await handleInvite(
          new Request(url.origin + "/api/invite/" + invitePage[1]), env,
          "/api/invite/" + invitePage[1], { reply, error, verifyTurnstile, jsonInput });
        const data = await dataRes.json().catch(() => null);
        if (data?.success && data.invitation) {
          title = clean(data.invitation.eventTitle, 80) + " — " + clean(data.invitation.names, 90);
          description = "Open your animated invitation: music, scratch reveal, countdown and RSVP.";
        }
      } catch { /* generic OG is fine */ }
      const esc = (v) => v.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
      html = html
        .replace(/<title>[\s\S]*?<\/title>/i, "<title>" + esc(title) + "</title>")
        .replace("</head>",
          '<meta name="robots" content="noindex, nofollow" />'
          + '<meta property="og:title" content="' + esc(title) + '" />'
          + '<meta property="og:description" content="' + esc(description) + '" />'
          + '<meta property="og:type" content="website" />'
          + '<meta property="og:url" content="' + esc(url.origin + "/invite/" + invitePage[1] + "/") + '" />'
          + "</head>");
      return new Response(html, {
        status: shell.status,
        headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
      });
    }
    if (!path.startsWith("/api/")) {
      return env.ASSETS.fetch(request);
    }
    if (path === "/api/reviews" || path === "/api/feedback" || path.startsWith("/api/admin/reviews")) {
      if (request.method === "POST") {
        const origin = request.headers.get("Origin");
        if (origin && origin !== url.origin) return error("This API accepts same-origin requests only.", 403);
      }
      return handleReviews(request, env, path, { reply, error, verifyTurnstile, jsonInput });
    }
    if (path === "/api/invite" || path.startsWith("/api/invite/")) {
      if (request.method === "POST") {
        const origin = request.headers.get("Origin");
        if (origin && origin !== url.origin) return error("This API accepts same-origin requests only.", 403);
      }
      return handleInvite(request, env, path, { reply, error, verifyTurnstile, jsonInput });
    }
    if (request.method === "GET" && path === "/api/integrations/status") {
      const configured = available(env);
      // Turnstile Site Key is explicitly PUBLIC; never expose TURNSTILE_SECRET,
      // Adobe credentials, or provider access tokens in status responses.
      const turnstileSiteKey = typeof env.TURNSTILE_SITE_KEY === "string"
        ? env.TURNSTILE_SITE_KEY.trim() : "";
      return reply({ success: true, ...configured, turnstileSiteKey, pdfServerCompression: false, chatEnabled: chatEnabled(env), chatLegacyGuide: chatLegacy(env), pdfAiEnabled: pdfAiEnabled(env), summarizerEnabled: summarizerEnabled(env), chatPdfEnabled: chatPdfEnabled(env), magicEraserEnabled: magicEraserEnabled(env), paraphraserEnabled: paraphraserEnabled(env), grammarEnabled: grammarEnabled(env), translatePdfEnabled: translatePdfEnabled(env) });
    }
    if (request.method === "GET" && path === "/api/health") {
      return reply({ success: true, status: "ok", service: "toolscresta-api" });
    }
    // OTP endpoints are available only through the same-origin API gateway.
    // The server verifies a freshly signed-in Firebase password ID token.
    if (path.startsWith("/api/admin/otp/")) return handleAdminOtp(request, env, path);
    if (request.method === "GET" && path === "/api/admin/status") {
      const providers = available(env);
      return reply({ success: true, aiProvider: { name: providers.gemini ? "Gemini" : providers.workersAi ? "Cloudflare Workers AI" : "Not configured", isConfigured: providers.gemini || providers.workersAi }, providers, pdfServerCompression: false });
    }
    if (request.method === "GET" && path.startsWith("/api/card/share/")) {
      return handleCardShareGet(env, path.slice("/api/card/share/".length));
    }
    if (request.method !== "POST") return error("Unsupported method.", 405);
    const origin = request.headers.get("Origin");
    if (origin && origin !== url.origin) return error("This API accepts same-origin requests only.", 403);
    if (path === "/api/contact") return handleContact(request, env, { verifyTurnstile, limitRequests });
    if (path === "/api/card") return handleAiCardMaker(request, env);
    if (path === "/api/card/share") return handleCardShareCreate(request, env);
    if (path === "/api/cards/generate-background") return handleCloudflareCardBackground(request, env);
    if (path === "/api/cards/generate-image") return handleImageCard(request, env);
    if (path === "/api/chat" || path === "/api/assistant/chat") return handleChat(request, env, {
      reply, error, verifyTurnstile, jsonInput, limitRequests, clean, fetchTimed,
      reserveDaily: (req, e, scope, limit) => cardRateLimit(e, req, "reserve", limit, scope),
      refundDaily: (req, e, scope, limit) => cardRateLimit(e, req, "refund", limit, scope),
    });
    if (path === "/api/pdf-ai" || path === "/api/ai/summarize" || path === "/api/ai/chat-pdf") {
      // Identical-input AI cache in the edge Cache API, keyed only by a
      // SHA-256 hash (no user text in the key); 7-day TTL set by pdf-ai.
      const aiCache = typeof caches !== "undefined" ? caches.default : null;
      const cacheUrl = (key) => "https://toolscresta.com/__ai-cache/" + key;
      return handlePdfAi(request, env, {
        reply, error, verifyTurnstile, jsonInput, limitRequests, clean, fetchTimed,
        reserveDaily: (req, e, scope, limit) => cardRateLimit(e, req, "reserve", limit, scope),
        refundDaily: (req, e, scope, limit) => cardRateLimit(e, req, "refund", limit, scope),
        cacheGet: aiCache ? async (key) => {
          const hit = await aiCache.match(cacheUrl(key));
          return hit ? await hit.text() : null;
        } : null,
        cachePut: aiCache ? async (key, value, ttl) => {
          await aiCache.put(cacheUrl(key), new Response(value, {
            headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=" + ttl },
          }));
        } : null,
      }, path === "/api/ai/summarize" ? "summarize" : path === "/api/ai/chat-pdf" ? "chat" : undefined);
    }
    if (path === "/api/ai/paraphrase" || path === "/api/ai/grammar" ||
        path === "/api/ai/translate-pdf" || path === "/api/ai/magic-eraser") {
      const aiCache = typeof caches !== "undefined" ? caches.default : null;
      const cacheUrl = (key) => "https://toolscresta.com/__ai-cache/" + key;
      const deps = {
        reply, error, verifyTurnstile, jsonInput, limitRequests, clean, fetchTimed,
        reserveDaily: (req, e, scope, limit) => cardRateLimit(e, req, "reserve", limit, scope),
        refundDaily: (req, e, scope, limit) => cardRateLimit(e, req, "refund", limit, scope),
        reserveGlobalDaily: (e, scope, limit) => globalDailyLimit(e, "reserve", limit, scope),
        refundGlobalDaily: (e, scope, limit) => globalDailyLimit(e, "refund", limit, scope),
        cacheGet: aiCache ? async (key) => {
          const hit = await aiCache.match(cacheUrl(key));
          return hit ? await hit.text() : null;
        } : null,
        cachePut: aiCache ? async (key, value, ttl) => {
          await aiCache.put(cacheUrl(key), new Response(value, {
            headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=" + ttl },
          }));
        } : null,
      };
      if (path === "/api/ai/paraphrase") return handleAiText(request, env, deps, "paraphrase");
      if (path === "/api/ai/grammar") return handleAiText(request, env, deps, "grammar");
      if (path === "/api/ai/translate-pdf") return handleTranslatePdf(request, env, deps);
      return handleMagicEraser(request, env, deps);
    }
    if (path === "/api/cards/generate") return handleAi(request, env, path);
    if (path === "/api/convert/pdf-to-word" || path === "/api/convert/word-to-pdf")
      return handleAdobe(request, env, path.endsWith("pdf-to-word") ? "pdf-to-word" : "word-to-pdf");
    return error("API endpoint not found.", 404);
  },
};
