import { json, sessionCookie } from "../../lib/util.js";

// POST /api/logout → clears the owner session cookie
export async function onRequestPost() {
  return json({ ok: true }, 200, { "set-cookie": sessionCookie("", 0) });
}
