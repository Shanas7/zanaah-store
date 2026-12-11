import { json, readSession } from "../../lib/util.js";

// GET /api/me → is the owner logged in, and what is set up
export async function onRequestGet({ request, env }) {
  const user = await readSession(request, env);
  if (!user) return json({ owner: false, setup: Boolean(env.ADMIN_USER && env.ADMIN_PASSWORD), emailLogin: Boolean(env.OWNER_EMAIL && env.RESEND_API_KEY && env.ORDERS) }, 200);
  const chat = env.ORDERS ? await env.ORDERS.get("cfg:tgchat") : null;
  return json({
    owner: true,
    tg: Boolean(chat && env.TELEGRAM_BOT_TOKEN),
    bot: Boolean(env.TELEGRAM_BOT_TOKEN),
    kv: Boolean(env.ORDERS),
    github: Boolean(env.GITHUB_TOKEN),
    email: Boolean(env.OWNER_EMAIL && env.RESEND_API_KEY),
  });
}
