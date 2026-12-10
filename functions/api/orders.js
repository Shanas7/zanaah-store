import { json, readSession } from "../../lib/util.js";

const STATUSES = ["new", "paid", "shipped", "done", "cancelled"];

// GET /api/orders → order history for the logged-in owner, newest first
export async function onRequestGet({ request, env }) {
  if (!(await readSession(request, env))) return json({ error: "login" }, 401);
  if (!env.ORDERS) return json({ error: "no_kv" }, 503);
  const list = await env.ORDERS.list({ prefix: "o:", limit: 300 });
  const values = await Promise.all(list.keys.map((k) => env.ORDERS.get(k.name, "json")));
  const orders = values.map((v, i) => (v ? { ...v, key: list.keys[i].name } : null)).filter(Boolean);
  return json({ orders });
}

// PATCH /api/orders {key, status} → change an order's status
export async function onRequestPatch({ request, env }) {
  if (!(await readSession(request, env))) return json({ error: "login" }, 401);
  if (!env.ORDERS) return json({ error: "no_kv" }, 503);
  let b = {};
  try { b = await request.json(); } catch (e) {}
  const key = String(b.key || "");
  if (!key.startsWith("o:") || !STATUSES.includes(b.status)) return json({ error: "bad_request" }, 400);
  const order = await env.ORDERS.get(key, "json");
  if (!order) return json({ error: "not_found" }, 404);
  order.status = b.status;
  order.updated = Date.now();
  await env.ORDERS.put(key, JSON.stringify(order));
  return json({ ok: true });
}
