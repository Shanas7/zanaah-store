import { json, telegram, inr } from "../../lib/util.js";

const clip = (v, n) => String(v == null ? "" : v).slice(0, n);

// POST /api/order — a customer finished checkout. Saves the order and alerts the owner on Telegram.
export async function onRequestPost({ request, env }) {
  const kv = env.ORDERS;
  if (!kv) return json({ error: "no_kv" }, 503);
  if (Number(request.headers.get("content-length") || 0) > 20000) return json({ error: "too_large" }, 413);
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  const rlKey = `rl:${ip}`;
  const hits = Number((await kv.get(rlKey)) || 0);
  if (hits >= 20) return json({ error: "slow_down" }, 429);

  let b;
  try { b = await request.json(); } catch (e) { return json({ error: "bad_request" }, 400); }
  const id = clip(b.id, 24).replace(/[^\w-]/g, "");
  const c = b.customer || {};
  const customer = {
    name: clip(c.name, 120), phone: clip(c.phone, 30), addr: clip(c.addr, 400),
    city: clip(c.city, 80), pin: clip(c.pin, 10), note: clip(c.note, 300),
  };
  const items = (Array.isArray(b.items) ? b.items : []).slice(0, 30).map((it) => ({
    name: clip(it.name, 120), color: clip(it.color, 60),
    qty: Math.max(1, Math.min(99, Math.round(Number(it.qty) || 1))),
    price: Math.max(0, Math.round(Number(it.price) || 0)),
  }));
  if (!id || !customer.name || !customer.phone || !items.length) return json({ error: "bad_request" }, 400);

  if (await kv.get(`id:${id}`)) return json({ ok: true, duplicate: true });
  const now = Date.now();
  const sub = items.reduce((s, it) => s + it.price * it.qty, 0);
  const del = Math.max(0, Math.round(Number(b.del) || 0));
  const order = { id, at: now, status: "new", customer, items, sub, del, total: sub + del };
  const key = `o:${String(9e15 - now).padStart(16, "0")}:${id}`;
  await kv.put(key, JSON.stringify(order));
  await kv.put(`id:${id}`, key, { expirationTtl: 60 * 60 * 24 * 30 });
  await kv.put(rlKey, String(hits + 1), { expirationTtl: 3600 });

  const chat = await kv.get("cfg:tgchat");
  if (chat) {
    const lines = [
      `🛍️ New order ${id}`,
      `${customer.name} · ${customer.phone}`,
      "",
      ...items.map((it) => `${it.qty} × ${it.name}${it.color ? ` (${it.color})` : ""} — ${inr(it.price * it.qty)}`),
      "",
      `Total ${inr(order.total)}${del ? ` (incl. ${inr(del)} delivery)` : ""}`,
      `📍 ${[customer.addr, customer.city, customer.pin].filter(Boolean).join(", ")}`,
      customer.note ? `📝 ${customer.note}` : "",
      "",
      "Customer says they have paid by UPI. Check your UPI app before shipping.",
    ];
    await telegram(env, chat, lines.join("\n").replace(/\n{3,}/g, "\n\n"));
  }
  return json({ ok: true });
}
