import { json, safeEq, makeSession, sessionCookie, emailOwner, sha256 } from "../../lib/util.js";

// Owner login by email code.
// POST /api/login-code {email}        → emails a 6-digit code to OWNER_EMAIL (if the address matches)
// POST /api/login-code {email, code}  → checks the code and sets the owner session cookie
export async function onRequestPost({ request, env }) {
  const kv = env.ORDERS;
  if (!env.ADMIN_USER || !env.ADMIN_PASSWORD || !env.OWNER_EMAIL || !env.RESEND_API_KEY || !kv) return json({ error: "not_setup" }, 503);
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  let b = {};
  try { b = await request.json(); } catch (e) {}
  const email = String(b.email || "").trim().toLowerCase();
  const matches = safeEq(email, String(env.OWNER_EMAIL).trim().toLowerCase());

  if (!b.code) {
    const sendKey = `codesend:${ip}`;
    const sent = Number((await kv.get(sendKey)) || 0);
    if (sent >= 5) return json({ error: "slow_down" }, 429);
    await kv.put(sendKey, String(sent + 1), { expirationTtl: 3600 });
    if (matches) {
      const n = new Uint32Array(1);
      crypto.getRandomValues(n);
      const code = String(n[0] % 1000000).padStart(6, "0");
      await kv.put("code:owner", JSON.stringify({ h: await sha256(code), tries: 0 }), { expirationTtl: 600 });
      const ok = await emailOwner(
        env,
        `${code} is your Zanaah login code`,
        `Your Zanaah owner login code is ${code}\n\nIt works for 10 minutes. If you didn't ask for it, ignore this email: nobody can log in without the code.`,
        `<div style="font-family:Arial,sans-serif;color:#2f1c1f"><p>Your Zanaah owner login code is</p><p style="font-size:32px;letter-spacing:6px;font-weight:bold;color:#722F37;margin:8px 0">${code}</p><p style="color:#7a6a5f">It works for 10 minutes. If you didn't ask for it, ignore this email: nobody can log in without the code.</p></div>`
      );
      if (!ok) return json({ error: "email" }, 502);
    } else {
      await new Promise((r) => setTimeout(r, 400));
    }
    // same answer either way, so the owner's address can't be guessed from here
    return json({ ok: true });
  }

  const failKey = `fail:${ip}`;
  const fails = Number((await kv.get(failKey)) || 0);
  if (fails >= 10) return json({ error: "locked" }, 429);
  const rec = await kv.get("code:owner", "json");
  const code = String(b.code).replace(/\D/g, "");
  const ok = matches && rec && rec.tries < 5 && code.length === 6 && safeEq(await sha256(code), rec.h);
  if (!ok) {
    await kv.put(failKey, String(fails + 1), { expirationTtl: 900 });
    if (rec) {
      rec.tries++;
      if (rec.tries >= 5) await kv.delete("code:owner");
      else await kv.put("code:owner", JSON.stringify(rec), { expirationTtl: 600 });
    }
    await new Promise((r) => setTimeout(r, 700));
    return json({ error: rec ? "wrong" : "expired" }, 401);
  }
  await kv.delete("code:owner");
  const token = await makeSession(env, env.ADMIN_USER);
  return json({ ok: true }, 200, { "set-cookie": sessionCookie(token, 2592000) });
}
