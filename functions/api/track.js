import { json, last10, publicOrder } from "../../lib/util.js";

// POST /api/track {id, phone} → the status of one order, for anyone who knows its order ID and phone number
export async function onRequestPost({ request, env }) {
  const kv = env.ORDERS;
  if (!kv) return json({ error: "not_setup" }, 503);
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  const rl = `trk:${ip}`;
  const n = Number((await kv.get(rl)) || 0);
  if (n >= 30) return json({ error: "slow_down" }, 429);
  await kv.put(rl, String(n + 1), { expirationTtl: 3600 });
  let b = {};
  try { b = await request.json(); } catch (e) {}
  const id = String(b.id || "").trim().toUpperCase().replace(/[^\w-]/g, "").slice(0, 24);
  const phone = last10(b.phone);
  if (!id || phone.length !== 10) return json({ error: "bad_request" }, 400);
  const key = (await kv.get(`oid:${id}`)) || (await kv.get(`id:${id}`));
  const order = key ? await kv.get(key, "json") : null;
  // the same answer for "no such order" and "wrong phone", so order IDs can't be probed
  if (!order || last10((order.customer || {}).phone) !== phone) {
    await new Promise((r) => setTimeout(r, 400));
    return json({ error: "not_found" }, 404);
  }
  return json({ order: publicOrder(order) });
}
