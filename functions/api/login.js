import { json, safeEq, makeSession, sessionCookie } from "../../lib/util.js";

// POST /api/login  {username, password}  → sets the owner session cookie
export async function onRequestPost({ request, env }) {
  if (!env.ADMIN_USER || !env.ADMIN_PASSWORD) return json({ error: "not_setup" }, 503);
  const kv = env.ORDERS;
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  const failKey = `fail:${ip}`;
  if (kv) {
    const n = Number((await kv.get(failKey)) || 0);
    if (n >= 10) return json({ error: "locked" }, 429);
  }
  let b = {};
  try { b = await request.json(); } catch (e) {}
  const userOk = safeEq(String(b.username || "").trim().toLowerCase(), String(env.ADMIN_USER).trim().toLowerCase());
  const passOk = safeEq(String(b.password || ""), String(env.ADMIN_PASSWORD));
  if (!(userOk && passOk)) {
    if (kv) {
      const n = Number((await kv.get(failKey)) || 0);
      await kv.put(failKey, String(n + 1), { expirationTtl: 900 });
    }
    await new Promise((r) => setTimeout(r, 700));
    return json({ error: "wrong" }, 401);
  }
  const token = await makeSession(env, env.ADMIN_USER);
  return json({ ok: true }, 200, { "set-cookie": sessionCookie(token, 2592000) });
}
