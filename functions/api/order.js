import { json, telegram, inr, emailOwner, customerWhatsApp, escHtml, readCustSession } from "../../lib/util.js";

const clip = (v, n) => String(v == null ? "" : v).slice(0, n);

// POST /api/order — a customer finished checkout. Saves the order and alerts the owner on Telegram and by email.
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
  const signedIn = await readCustSession(request, env);
  if (signedIn) customer.email = clip(signedIn.email, 120);
  const order = { id, at: now, status: "new", customer, items, sub, del, total: sub + del };
  if (signedIn) order.cust = signedIn.sub;
  const stamp = String(9e15 - now).padStart(16, "0");
  const key = `o:${stamp}:${id}`;
  await kv.put(key, JSON.stringify(order));
  await kv.put(`id:${id}`, key, { expirationTtl: 60 * 60 * 24 * 30 });
  await kv.put(`oid:${id}`, key); // lets the customer track this order later
  if (signedIn) {
    await kv.put(`cu:${signedIn.sub}:${stamp}`, key); // the customer's own order list
    const { name, phone, addr, city, pin } = customer;
    await kv.put(`ca:${signedIn.sub}`, JSON.stringify({ name, phone, addr, city, pin })); // fills checkout next time
  }
  await kv.put(rlKey, String(hits + 1), { expirationTtl: 3600 });

  const wa = customerWhatsApp(order);
  const place = [customer.addr, customer.city, customer.pin].filter(Boolean).join(", ");
  const itemLines = items.map((it) => `${it.qty} × ${it.name}${it.color ? ` (${it.color})` : ""} — ${inr(it.price * it.qty)}`);
  const lines = [
    `🛍️ New order ${id}`,
    `${customer.name} · ${customer.phone}${customer.email ? ` · ${customer.email}` : ""}`,
    "",
    ...itemLines,
    "",
    `Total ${inr(order.total)}${del ? ` (incl. ${inr(del)} delivery)` : ""}`,
    `📍 ${place}`,
    customer.note ? `📝 ${customer.note}` : "",
    "",
    "Customer says they have paid by UPI. Check your UPI app before shipping.",
    wa ? `\nConfirm to the customer on WhatsApp (one tap, message is ready):\n${wa}` : "",
  ];
  const text = lines.join("\n").replace(/\n{3,}/g, "\n\n");
  const jobs = [];
  const chat = await kv.get("cfg:tgchat");
  if (chat) jobs.push(telegram(env, chat, text));
  const html =
    `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#2f1c1f;max-width:520px">` +
    `<h2 style="margin:0 0 4px;color:#722F37">New order ${escHtml(id)}</h2>` +
    `<p style="margin:0 0 12px"><b>${escHtml(customer.name)}</b> · ${escHtml(customer.phone)}</p>` +
    `<table style="border-collapse:collapse;width:100%">${items.map((it) => `<tr><td style="padding:6px 0;border-bottom:1px solid #eee">${escHtml(`${it.qty} × ${it.name}${it.color ? ` (${it.color})` : ""}`)}</td><td style="padding:6px 0;border-bottom:1px solid #eee;text-align:right;white-space:nowrap">${escHtml(inr(it.price * it.qty))}</td></tr>`).join("")}` +
    `<tr><td style="padding:8px 0"><b>Total</b>${del ? ` (incl. ${escHtml(inr(del))} delivery)` : ""}</td><td style="padding:8px 0;text-align:right"><b>${escHtml(inr(order.total))}</b></td></tr></table>` +
    `<p style="margin:12px 0">📍 ${escHtml(place)}${customer.note ? `<br>📝 ${escHtml(customer.note)}` : ""}</p>` +
    `<p style="margin:0 0 16px;color:#7a6a5f">The customer says they have paid by UPI. Check your UPI app before shipping.</p>` +
    (wa ? `<a href="${escHtml(wa)}" style="display:inline-block;background:#25D366;color:#fff;padding:12px 18px;border-radius:24px;text-decoration:none;font-weight:bold">Confirm to ${escHtml(customer.name.split(" ")[0])} on WhatsApp</a>` : "") +
    `</div>`;
  jobs.push(emailOwner(env, `New order ${id} · ${inr(order.total)} · ${customer.name}`, text, html));
  await Promise.all(jobs);
  return json({ ok: true });
}
