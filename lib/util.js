// Shared helpers for the Cloudflare Pages Functions in /functions.
// Secrets live in Cloudflare (Settings → Variables and Secrets), never in this repo:
//   ADMIN_USER, ADMIN_PASSWORD   owner login
//   GITHUB_TOKEN                 lets "Publish changes" save to GitHub
//   TELEGRAM_BOT_TOKEN           order alerts (optional)
//   SESSION_SECRET               optional; signs login sessions
//   RESEND_API_KEY, OWNER_EMAIL  optional; email login codes and order emails to the owner (resend.com, free plan).
//                                OWNER_EMAIL must be the address the Resend account was made with.
//   GOOGLE_CLIENT_ID             optional; customer "Continue with Google" (a public value, not a secret)
//   EMAIL_FROM                   optional; e.g. "Zanaah <orders@yourdomain.in>" once a domain is verified in Resend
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

export function escHtml(v) {
  return String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

// Sends an email to the owner (OWNER_EMAIL) through Resend. Returns true when Resend accepted it.
export async function emailOwner(env, subject, text, html) {
  if (!env.RESEND_API_KEY || !env.OWNER_EMAIL) return false;
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({
        from: env.EMAIL_FROM || "Zanaah <onboarding@resend.dev>",
        to: [String(env.OWNER_EMAIL).trim()],
        subject,
        text,
        html: html || undefined,
      }),
    });
    return r.ok;
  } catch (e) {
    return false;
  }
}

// A wa.me link that opens WhatsApp to the customer with a ready-written message from the shop.
export function customerWhatsApp(order, kind = "confirm") {
  let d = String((order.customer || {}).phone || "").replace(/\D/g, "");
  if (d.length === 10) d = "91" + d;
  if (d.length < 11) return "";
  const c = order.customer || {};
  const first = String(c.name || "").trim().split(/\s+/)[0] || "there";
  const items = (order.items || []).map((it) => `• ${it.qty} × ${it.name}${it.color ? ` (${it.color})` : ""}`).join("\n");
  const msgs = {
    confirm: `Hi ${first}, thank you for shopping with ZANAAH! 🤍\nYour order ${order.id} is confirmed:\n${items}\nTotal ${inr(order.total)}\nWe'll let you know as soon as it ships.`,
    paid: `Hi ${first}, we've received your payment for ZANAAH order ${order.id} (${inr(order.total)}). Thank you! We're packing it now.`,
    shipped: `Hi ${first}, good news: your ZANAAH order ${order.id} has been shipped! 📦\n${items}`,
    done: `Hi ${first}, we hope you love your ZANAAH hijab${(order.items || []).length > 1 ? "s" : ""}! Thank you for order ${order.id}. 🤍`,
  };
  return `https://wa.me/${d}?text=${encodeURIComponent(msgs[kind] || msgs.confirm)}`;
}

export async function sha256(text) {
  return b64url(await crypto.subtle.digest("SHA-256", enc.encode(text)));
}

// ---------- customers (Continue with Google) ----------
export function last10(phone) {
  return String(phone || "").replace(/\D/g, "").slice(-10);
}

// What a customer may see of an order (no other customer's details, no owner notes)
export function publicOrder(o) {
  return {
    id: o.id, at: o.at, status: o.status, updated: o.updated || null,
    items: (o.items || []).map((it) => ({ name: it.name, color: it.color, qty: it.qty, price: it.price })),
    sub: o.sub, del: o.del, total: o.total, city: (o.customer || {}).city || "",
  };
}

function custSecret(env) {
  if (!env.SESSION_SECRET && !env.ADMIN_PASSWORD) return null;
  return secretOf(env) + "|customer";
}

export async function makeCustSession(env, c) {
  const sec = custSecret(env);
  if (!sec) return null;
  const body = ["c", c.sub, c.email, c.name || "", c.picture || "", Date.now() + 60 * 864e5].map((v) => encodeURIComponent(v)).join("|");
  return `${btoa(body).replace(/=+$/, "")}.${await hmac(sec, body)}`;
}

export async function readCustSession(request, env) {
  const sec = custSecret(env);
  if (!sec) return null;
  const m = (request.headers.get("cookie") || "").match(/(?:^|;\s*)zc=([^;]+)/);
  if (!m) return null;
  const [p, sig] = m[1].split(".");
  if (!p || !sig) return null;
  let body;
  try { body = atob(p); } catch (e) { return null; }
  if (!safeEq(await hmac(sec, body), sig)) return null;
  const [tag, sub, email, name, picture, exp] = body.split("|").map((v) => decodeURIComponent(v));
  if (tag !== "c" || !sub || !(Date.now() < Number(exp))) return null;
  return { sub, email, name, picture };
}

export function custCookie(value, maxAge) {
  return `zc=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}
