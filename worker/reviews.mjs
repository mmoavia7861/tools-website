/**
 * Real tool feedback + reviews — no fake social proof.
 *
 * Storage: one SQLite Durable Object (free plan, same pattern as invites
 * and card share). A review is stored as "pending" and is NEVER returned
 * by the public endpoint until the owner approves it in the admin panel
 * (OTP-verified Firebase session). Public responses contain only the
 * display name, rating, text, tool and date the reviewer chose to share —
 * never an email or IP. A hashed connection id is counted only to limit
 * spam. Aggregates are computed from approved reviews only; with none
 * approved the honest answer is an empty list and a null average.
 */
import { verifyOwnerOtpIdToken } from "./admin-otp.mjs";

// Keep in sync with src/data/toolCatalog.ts INSTALLED_TOOLS ids.
// tests/reviews.test.mjs fails if the two lists drift apart.
export const REVIEW_TOOL_IDS = [
  "qr-code-generator", "compress-pdf", "merge-pdf", "split-pdf", "rotate-pdf",
  "organize-pdf", "pdf-to-excel", "excel-to-pdf", "pdf-to-powerpoint",
  "powerpoint-to-pdf", "extract-images-from-pdf", "watermark-pdf",
  "add-page-numbers", "crop-pdf", "html-to-pdf", "repair-pdf", "compare-pdf",
  "redact-pdf", "ocr-pdf", "sign-pdf", "pdf-to-jpg", "protect-pdf",
  "unlock-pdf", "image-to-pdf", "scan-to-pdf", "ai-summarizer", "chat-with-pdf", "edit-pdf", "background-remover",
  "fill-pdf-form", "pdf-to-text",
  "image-compressor", "image-resizer", "image-converter", "heic-to-jpg",
  "visiting-card-generator", "ai-card-generator", "wedding-card-maker",
  "birthday-card-maker", "invitation-maker", "compress-video",
  "pdf-to-word", "word-to-pdf",
  "calculators", "percentage-calculator", "gpa-calculator", "cgpa-calculator",
  "age-calculator", "bmi-calculator", "emi-calculator", "discount-calculator",
  "tip-calculator", "date-difference-calculator", "time-calculator",
  "unit-converter", "scientific-calculator", "fraction-calculator",
  "average-calculator", "interest-calculator", "password-generator",
  "word-counter",
  "video-to-mp3", "trim-video", "resize-video", "video-to-gif",
  "passport-photo-maker", "image-to-text", "pdf-to-markdown", "text-to-speech",
  "magic-eraser", "ai-upscaler", "ai-paraphraser", "grammar-checker",
  "audio-to-text", "translate-pdf",
];
const TOOL_ID_SET = new Set(REVIEW_TOOL_IDS);
const MAX_PENDING = 500;
const MAX_PUBLIC_REVIEWS = 20;

const clean = (value, max) =>
  typeof value === "string"
    ? value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max)
    : "";

export function sanitizeReview(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const toolId = clean(raw.toolId, 64);
  const name = clean(raw.name, 40);
  const text = clean(raw.text, 500);
  const rating = Number(raw.rating);
  if (!TOOL_ID_SET.has(toolId)) return null;
  if (name.length < 2 || text.length < 3) return null;
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return null;
  // No links in reviews: the commonest spam shape, and a review never
  // needs one.
  if (/https?:\/\/|www\./i.test(text) || /https?:\/\/|www\./i.test(name)) return null;
  return { toolId, name, text, rating };
}

export function sanitizeFeedback(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const toolId = clean(raw.toolId, 64);
  if (!TOOL_ID_SET.has(toolId) || typeof raw.helpful !== "boolean") return null;
  return { toolId, helpful: raw.helpful };
}

function randomId(length = 12) {
  const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
  return [...crypto.getRandomValues(new Uint8Array(length))]
    .map(b => alphabet[b % alphabet.length]).join("");
}

async function sha256(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
}

/** Public shape of a review: only what the reviewer chose to publish. */
function publicReview(review) {
  return {
    id: review.id,
    toolId: review.toolId,
    name: review.name,
    rating: review.rating,
    text: review.text,
    createdAt: review.createdAt,
  };
}

export class ReviewState {
  constructor(state) { this.state = state; }

  async fetch(request) {
    const url = new URL(request.url);
    const storage = this.state.storage;
    const body = request.method === "POST" ? await request.json().catch(() => null) : null;

    if (url.pathname === "/rate") {
      // body: { key, day, limit } — per-connection daily counter.
      const key = "rate:" + clean(body?.key, 80) + ":" + clean(body?.day, 10);
      const used = (await storage.get(key)) || 0;
      const limit = Math.max(1, parseInt(body?.limit, 10) || 3);
      if (used >= limit) return Response.json({ ok: false, remaining: 0 });
      await storage.put(key, used + 1);
      return Response.json({ ok: true, remaining: limit - used - 1 });
    }

    if (url.pathname === "/feedback") {
      const feedback = sanitizeFeedback(body);
      if (!feedback) return Response.json({ ok: false }, { status: 400 });
      const key = "feedback:" + feedback.toolId;
      const counts = (await storage.get(key)) || { up: 0, down: 0 };
      counts[feedback.helpful ? "up" : "down"] += 1;
      await storage.put(key, counts);
      return Response.json({ ok: true, counts });
    }

    if (url.pathname === "/submit") {
      const review = sanitizeReview(body);
      if (!review) return Response.json({ ok: false }, { status: 400 });
      const pending = await storage.list({ prefix: "review:" });
      const pendingCount = [...pending.values()].filter(r => r.status === "pending").length;
      if (pendingCount >= MAX_PENDING) {
        return Response.json({ ok: false, full: true }, { status: 503 });
      }
      const record = {
        ...review,
        id: randomId(),
        status: "pending",
        createdAt: new Date().toISOString(),
      };
      await storage.put("review:" + record.id, record);
      return Response.json({ ok: true, id: record.id, status: "pending" });
    }

    if (url.pathname === "/public") {
      const toolId = clean(url.searchParams.get("toolId") || "", 64);
      if (!TOOL_ID_SET.has(toolId)) return Response.json({ ok: false }, { status: 400 });
      const all = await storage.list({ prefix: "review:" });
      const approved = [...all.values()]
        .filter(r => r.toolId === toolId && r.status === "approved")
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      const counts = (await storage.get("feedback:" + toolId)) || { up: 0, down: 0 };
      const average = approved.length
        ? Math.round((approved.reduce((sum, r) => sum + r.rating, 0) / approved.length) * 10) / 10
        : null;
      return Response.json({
        ok: true,
        reviews: approved.slice(0, MAX_PUBLIC_REVIEWS).map(publicReview),
        reviewCount: approved.length,
        averageRating: average,
        feedback: counts,
      });
    }

    if (url.pathname === "/admin-list") {
      const all = await storage.list({ prefix: "review:" });
      const reviews = [...all.values()]
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 200);
      return Response.json({ ok: true, reviews });
    }

    if (url.pathname === "/moderate") {
      const id = clean(body?.id, 20);
      const action = clean(body?.action, 10);
      if (!/^[a-z0-9]{12}$/.test(id) || !["approve", "reject", "delete"].includes(action)) {
        return Response.json({ ok: false }, { status: 400 });
      }
      const key = "review:" + id;
      const record = await storage.get(key);
      if (!record) return Response.json({ ok: false }, { status: 404 });
      if (action === "delete") {
        await storage.delete(key);
        return Response.json({ ok: true, id, status: "deleted" });
      }
      record.status = action === "approve" ? "approved" : "rejected";
      record.moderatedAt = new Date().toISOString();
      await storage.put(key, record);
      return Response.json({ ok: true, id, status: record.status });
    }

    return Response.json({ ok: false }, { status: 404 });
  }
}

function stub(env) {
  return env.REVIEWS.get(env.REVIEWS.idFromName("toolscresta-reviews"));
}

async function rateCheck(env, request, kind, limit) {
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const key = kind + ":" + (await sha256(ip)).slice(0, 32);
  const day = new Date().toISOString().slice(0, 10);
  const res = await stub(env).fetch("https://reviews/rate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ key, day, limit }),
  });
  const data = await res.json().catch(() => null);
  return data?.ok === true;
}

/**
 * Routes:
 *   GET  /api/reviews?toolId=...        approved reviews + real counts
 *   POST /api/reviews                   submit (pending until approved)
 *   POST /api/feedback                  helpful yes/no
 *   GET  /api/admin/reviews             owner moderation list
 *   POST /api/admin/reviews/moderate    approve / reject / delete
 * `helpers` carries reply/error/Turnstile/JSON from worker/api.mjs.
 */
export async function handleReviews(request, env, path, helpers) {
  const { reply, error, verifyTurnstile, jsonInput } = helpers;
  if (!env.REVIEWS || typeof env.REVIEWS.idFromName !== "function") {
    return error("Feedback is not available right now.", 503);
  }
  const url = new URL(request.url);

  if (path === "/api/reviews" && request.method === "GET") {
    const toolId = url.searchParams.get("toolId") || "";
    if (!TOOL_ID_SET.has(toolId)) return error("Unknown tool.", 400);
    const res = await stub(env).fetch("https://reviews/public?toolId=" + encodeURIComponent(toolId));
    const data = await res.json().catch(() => null);
    if (!data?.ok) return error("Reviews could not be loaded.", 502);
    return reply({
      success: true,
      reviews: data.reviews,
      reviewCount: data.reviewCount,
      averageRating: data.averageRating,
      feedback: data.feedback,
    });
  }

  if (path.startsWith("/api/admin/reviews")) {
    const authorization = request.headers.get("Authorization") || "";
    if (!authorization.startsWith("Bearer ")) return error("Admin sign-in required.", 401);
    const principal = await verifyOwnerOtpIdToken(authorization.slice(7));
    if (!principal) return error("OTP-verified owner session required.", 403);
    if (path === "/api/admin/reviews" && request.method === "GET") {
      const res = await stub(env).fetch("https://reviews/admin-list");
      const data = await res.json().catch(() => null);
      if (!data?.ok) return error("Reviews could not be loaded.", 502);
      return reply({ success: true, reviews: data.reviews });
    }
    if (path === "/api/admin/reviews/moderate" && request.method === "POST") {
      const body = await jsonInput(request);
      if (!body) return error("Invalid request.", 400);
      const res = await stub(env).fetch("https://reviews/moderate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: body.id, action: body.action }),
      });
      const data = await res.json().catch(() => null);
      if (!data?.ok) return error("That review could not be updated.", res.status === 404 ? 404 : 400);
      return reply({ success: true, id: data.id, status: data.status });
    }
    return error("Not found.", 404);
  }

  if (request.method !== "POST") return error("Unsupported method.", 405);
  const body = await jsonInput(request);
  if (!body) return error("Invalid request.", 400);
  const verified = await verifyTurnstile(request, env, body.token);
  if (!verified.ok) return error(verified.message, verified.status);

  if (path === "/api/feedback") {
    const feedback = sanitizeFeedback(body);
    if (!feedback) return error("Choose a tool and a yes/no answer.", 400);
    if (!(await rateCheck(env, request, "feedback", 20))) {
      return error("Thanks — you have sent a lot of feedback today. Please try again tomorrow.", 429);
    }
    const res = await stub(env).fetch("https://reviews/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(feedback),
    });
    const data = await res.json().catch(() => null);
    if (!data?.ok) return error("Feedback could not be saved.", 502);
    return reply({ success: true, feedback: data.counts });
  }

  if (path === "/api/reviews") {
    const review = sanitizeReview(body);
    if (!review) {
      return error("Add your name, a 1–5 star rating and a short review without links.", 400);
    }
    if (!(await rateCheck(env, request, "review", 3))) {
      return error("You have sent several reviews today. Please try again tomorrow.", 429);
    }
    const res = await stub(env).fetch("https://reviews/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(review),
    });
    const data = await res.json().catch(() => null);
    if (!data?.ok) {
      return error(data?.full
        ? "The review queue is full right now. Please try again later."
        : "Your review could not be saved.", 502);
    }
    // Honest state: saved, waiting for approval, not yet public.
    return reply({ success: true, status: "pending", message: "Thanks! Your review was received and will appear after a quick check." });
  }

  return error("Not found.", 404);
}
