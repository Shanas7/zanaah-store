// Shared helpers for the Cloudflare Pages Functions in /functions.
// Secrets live in Cloudflare (Settings → Variables and Secrets), never in this repo:
//   ADMIN_USER, ADMIN_PASSWORD   owner login
//   GITHUB_TOKEN                 lets "Publish changes" save to GitHub
//   TELEGRAM_BOT_TOKEN           order alerts (optional)
//   SESSION_SECRET               optional; signs login sessions
// Binding: ORDERS → a KV namespace that stores orders.
const enc = new TextEncoder();

export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store", ...headers },
  });
}

function b64url(buf) {
  let s = "";
  const a = new Uint8Array(buf);
  for (let i = 0; i < a.length; i++) s += String.fromCharCode(a[i]);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function hmac(secret, msg) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64url(await crypto.subtle.sign("HMAC", key, enc.encode(msg)));
}

function secretOf(env) {
  return env.SESSION_SECRET || `${env.ADMIN_PASSWORD || ""}|${env.GITHUB_TOKEN || ""}|zanaah-session`;
}

export function safeEq(a, b) {
  a = String(a);
  b = String(b);
  let r = a.length ^ b.length;
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++) r |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return r === 0;
}

export async function makeSession(env, user) {
  const body = `${encodeURIComponent(user)}|${Date.now() + 30 * 864e5}`;
  return `${btoa(body).replace(/=+$/, "")}.${await hmac(secretOf(env), body)}`;
}

export async function readSession(request, env) {
  if (!env.ADMIN_PASSWORD) return null;
  const m = (request.headers.get("cookie") || "").match(/(?:^|;\s*)zs=([^;]+)/);
  if (!m) return null;
  const [p, sig] = m[1].split(".");
  if (!p || !sig) return null;
  let body;
  try { body = atob(p); } catch (e) { return null; }
  if (!safeEq(await hmac(secretOf(env), body), sig)) return null;
  const [user, exp] = body.split("|");
  if (!(Date.now() < Number(exp))) return null;
  return decodeURIComponent(user);
}

export function sessionCookie(value, maxAge) {
  return `zs=${value}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;
}

export async function telegram(env, chatId, text) {
  if (!env.TELEGRAM_BOT_TOKEN || !chatId) return false;
  try {
    const r = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text, disable_web_page_preview: true }),
    });
    return r.ok;
  } catch (e) {
    return false;
  }
}

export function inr(n) {
  return "₹" + Math.round(Number(n) || 0).toLocaleString("en-IN");
}
