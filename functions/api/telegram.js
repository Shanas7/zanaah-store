import { json, readSession, telegram } from "../../lib/util.js";

// POST /api/telegram → links the owner's Telegram chat (the last person who pressed Start on the bot)
// and sends a test message. Run it once after creating the bot.
export async function onRequestPost({ request, env }) {
  if (!(await readSession(request, env))) return json({ error: "login" }, 401);
  if (!env.ORDERS) return json({ error: "no_kv" }, 503);
  if (!env.TELEGRAM_BOT_TOKEN) return json({ error: "no_bot" }, 503);
  let chat = null;
  try {
    const r = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/getUpdates`);
    const j = await r.json();
    const updates = (j.result || []).filter((u) => u.message && u.message.chat && u.message.chat.type === "private");
    if (updates.length) chat = String(updates[updates.length - 1].message.chat.id);
  } catch (e) {
    return json({ error: "telegram" }, 502);
  }
  if (!chat) chat = await env.ORDERS.get("cfg:tgchat");
  if (!chat) return json({ error: "no_chat" }, 404);
  await env.ORDERS.put("cfg:tgchat", chat);
  const sent = await telegram(env, chat, "✅ Zanaah order alerts are on. You'll get a message here for every new order.");
  return json({ ok: true, test: sent });
}
