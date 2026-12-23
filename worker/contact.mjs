/**
 * ToolsCresta contact form anti-spam endpoint.
 *
 * The browser no longer writes contact_messages directly to Firestore
 * (anyone could script that public create). Submissions go through this
 * Worker: honeypot + Cloudflare Turnstile server verification + per-IP
 * rate limit, then the Worker writes the message with the Firebase
 * service account. Firestore Rules deny public create; only this
 * server-side write (which bypasses rules) and the OTP-verified owner
 * can touch the collection.
 *
 * Secrets (Cloudflare Worker runtime only, shared with admin OTP):
 * TURNSTILE_SECRET, FIREBASE_SERVICE_ACCOUNT_EMAIL,
 * FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY.
 *
 * IAM requirement: unlike admin OTP (which only signs a custom token
 * locally), this endpoint calls the Firestore REST API, so the service
 * account MUST also hold roles/datastore.user (Cloud Datastore User) on
 * the Firebase project. Without it Google returns PERMISSION_DENIED and
 * every submission fails with the 502 below — see
 * docs/admin-email-otp-setup.md.
 */
const PROJECT_ID = "gen-lang-client-0295520231";
const DATABASE_ID = "ai-studio-ranknova-c6bc0a00-49ea-4084-aede-e1345d18a608";
const CATEGORIES = [
  "General question", "Tool issue", "Privacy request",
  "Copyright/DMCA", "Security report",
];
const MAX_BODY_BYTES = 16 * 1024;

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
const fail = (message, status = 400) => reply({ success: false, error: message }, status);

function b64url(bytes) {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let binary = "";
  for (const byte of arr) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
const jwtPart = (obj) => b64url(new TextEncoder().encode(JSON.stringify(obj)));

function serviceAccount(env) {
  const email = typeof env.FIREBASE_SERVICE_ACCOUNT_EMAIL === "string"
    ? env.FIREBASE_SERVICE_ACCOUNT_EMAIL.trim() : "";
  if (!email.endsWith("@" + PROJECT_ID + ".iam.gserviceaccount.com")) return null;
  let source = typeof env.FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY === "string"
    ? env.FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY.trim() : "";
  for (let i = 0; i < 2 && (source.startsWith('"') || source.startsWith("{")); i++) {
    let parsed;
    try { parsed = JSON.parse(source); } catch { return null; }
    if (typeof parsed === "string") { source = parsed.trim(); continue; }
    if (!parsed || parsed.type !== "service_account" ||
        parsed.client_email !== email || parsed.project_id !== PROJECT_ID ||
        typeof parsed.private_key !== "string") return null;
    source = parsed.private_key.trim();
    break;
  }
  source = source.replace(/\\n/g, "\n").replace(/\r\n/g, "\n");
  const pem = /^-----BEGIN PRIVATE KEY-----\s*([A-Za-z0-9+/=\s]+?)\s*-----END PRIVATE KEY-----$/.exec(source);
  if (!pem) return null;
  try {
    return { email, der: Uint8Array.from(atob(pem[1].replace(/\s/g, "")), (c) => c.charCodeAt(0)) };
  } catch { return null; }
}

async function googleAccessToken(env, fetchImpl) {
  const account = serviceAccount(env);
  if (!account) return null;
  const now = Math.floor(Date.now() / 1000);
  const encoded = jwtPart({ alg: "RS256", typ: "JWT" }) + "." + jwtPart({
    iss: account.email, sub: account.email,
    aud: "https://oauth2.googleapis.com/token",
    scope: "https://www.googleapis.com/auth/datastore",
    iat: now, exp: now + 3600,
  });
  const key = await crypto.subtle.importKey("pkcs8", account.der,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key,
    new TextEncoder().encode(encoded));
  const assertion = encoded + "." + b64url(signature);
  const res = await fetchImpl("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
    redirect: "manual",
  });
  if (!res.ok) return null;
  const data = await res.json().catch(() => null);
  return typeof data?.access_token === "string" ? data.access_token : null;
}

export async function handleContact(request, env, deps) {
  if (request.method !== "POST") return fail("Unsupported method.", 405);
  const origin = request.headers.get("Origin");
  if (origin && origin !== new URL(request.url).origin)
    return fail("Same-origin requests only.", 403);
  // Modest per-isolate limit; Turnstile is the real bot gate.
  if (!deps.limitRequests(request, 5, 10 * 60 * 1000))
    return fail("Too many messages. Please wait a few minutes and try again.", 429);
  if (!(request.headers.get("Content-Type") || "").includes("application/json"))
    return fail("Expected JSON.", 415);
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) return fail("Message is too large.", 413);
  let body;
  try { body = JSON.parse(text); } catch { return fail("Invalid request."); }
  if (!body || typeof body !== "object" || Array.isArray(body))
    return fail("Invalid request.");

  // Honeypot: bots that fill the hidden field get a silent success and
  // nothing is stored.
  if (typeof body.website === "string" && body.website.trim() !== "")
    return reply({ success: true });

  const name = typeof body.name === "string" ? body.name.trim().slice(0, 120) : "";
  const email = typeof body.email === "string" ? body.email.trim().slice(0, 256) : "";
  const message = typeof body.message === "string" ? body.message.trim().slice(0, 5000) : "";
  const category = CATEGORIES.includes(body.category) ? body.category : null;
  if (!name || !message || !category ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return fail("Please fill in all required fields with a valid email address.");

  const verification = await deps.verifyTurnstile(request, env, body.token);
  if (!verification.ok) return fail(verification.message, verification.status);

  const fetchImpl = deps.fetchImpl || fetch;
  let token;
  try { token = await googleAccessToken(env, fetchImpl); } catch { token = null; }
  if (!token)
    return fail("Message service is not configured. Please email support@toolscresta.com instead.", 503);

  const messageId = "msg-" + Date.now() + "-" +
    b64url(crypto.getRandomValues(new Uint8Array(6))).replace(/[^A-Za-z0-9_-]/g, "");
  const fields = {
    name: { stringValue: name },
    email: { stringValue: email },
    category: { stringValue: category },
    message: { stringValue: message },
    status: { stringValue: "new" },
    createdAt: { stringValue: new Date().toISOString() },
  };
  const url = "https://firestore.googleapis.com/v1/projects/" + PROJECT_ID +
    "/databases/" + DATABASE_ID + "/documents/contact_messages" +
    "?documentId=" + encodeURIComponent(messageId);
  const res = await fetchImpl(url, {
    method: "POST",
    headers: {
      "Authorization": "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ fields }),
    redirect: "manual",
  }).catch(() => null);
  if (!res || !res.ok) {
    // Log only the upstream status + Google error code (never the message
    // content, sender details, or any token) so a PERMISSION_DENIED from a
    // missing roles/datastore.user grant is diagnosable in Workers Logs.
    let googleStatus = "network";
    let googleMessage = "";
    if (res) {
      const data = await res.json().catch(() => null);
      if (typeof data?.error?.status === "string") googleStatus = data.error.status;
      // Google's message names the missing permission / principal; it never
      // contains the submitted message. Truncate defensively.
      if (typeof data?.error?.message === "string")
        googleMessage = data.error.message.slice(0, 300);
    }
    // The service-account email is an identifier, not a secret: logging it
    // shows exactly which principal needs roles/datastore.user (granting
    // the role to a different Firebase service account does not help).
    const saEmail = typeof env.FIREBASE_SERVICE_ACCOUNT_EMAIL === "string"
      ? env.FIREBASE_SERVICE_ACCOUNT_EMAIL.trim() : "";
    console.error(JSON.stringify({
      event: "contact_firestore_write_failed",
      httpStatus: res ? res.status : 0,
      googleStatus,
      googleMessage,
      serviceAccount: saEmail.endsWith("@" + PROJECT_ID + ".iam.gserviceaccount.com")
        ? saEmail : "unknown",
    }));
    return fail("We could not save your message. Please try again shortly, or email support@toolscresta.com instead.", 502);
  }
  return reply({ success: true });
}
