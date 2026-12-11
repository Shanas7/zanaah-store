import { json, readCustSession, makeCustSession, custCookie, publicOrder } from "../../lib/util.js";

// GET    /api/customer              → who is signed in, their orders and saved address (or the Google client ID to sign in)
// POST   /api/customer {credential} → sign in with the ID token from Google's "Continue with Google" button
// DELETE /api/customer              → sign out
export async function onRequestGet({ request, env }) {
  const c = await readCustSession(request, env);
  if (!c) return json({ customer: null, googleClientId: env.GOOGLE_CLIENT_ID || null });
  const kv = env.ORDERS;
  let orders = [];
  let saved = null;
  if (kv) {
    const list = await kv.list({ prefix: `cu:${c.sub}:`, limit: 50 });
    const keys = await Promise.all(list.keys.map((k) => kv.get(k.name)));
    const vals = await Promise.all(keys.map((k) => (k ? kv.get(k, "json") : null)));
    orders = vals.filter((o) => o && o.cust === c.sub).map(publicOrder);
    saved = await kv.get(`ca:${c.sub}`, "json");
  }
  return json({ customer: { name: c.name, email: c.email, picture: c.picture }, orders, saved, googleClientId: env.GOOGLE_CLIENT_ID || null });
}

export async function onRequestPost({ request, env }) {
  if (!env.GOOGLE_CLIENT_ID) return json({ error: "not_setup" }, 503);
  let b = {};
  try { b = await request.json(); } catch (e) {}
  const token = String(b.credential || "");
  if (!token || token.length > 4000) return json({ error: "bad_request" }, 400);
  let t;
  try {
    // Google checks the token's signature and expiry for us
    const r = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(token)}`);
    if (!r.ok) return json({ error: "invalid" }, 401);
    t = await r.json();
  } catch (e) {
    return json({ error: "google" }, 502);
  }
  const ok =
    t.aud === env.GOOGLE_CLIENT_ID &&
    (t.iss === "accounts.google.com" || t.iss === "https://accounts.google.com") &&
    String(t.email_verified) === "true" &&
    Number(t.exp) * 1000 > Date.now() &&
    t.sub && t.email;
  if (!ok) return json({ error: "invalid" }, 401);
  const c = { sub: String(t.sub), email: String(t.email).toLowerCase(), name: String(t.name || t.given_name || "").slice(0, 80), picture: String(t.picture || "").slice(0, 300) };
  const v = await makeCustSession(env, c);
  if (!v) return json({ error: "not_setup" }, 503);
  return json({ ok: true, customer: { name: c.name, email: c.email, picture: c.picture } }, 200, { "set-cookie": custCookie(v, 60 * 86400) });
}

export async function onRequestDelete() {
  return json({ ok: true }, 200, { "set-cookie": custCookie("", 0) });
}
