import { json, readSession } from "../../lib/util.js";

// POST /api/publish  body: the new index.html as base64 text → commits it to GitHub.
// The GitHub token stays on the server (Cloudflare secret GITHUB_TOKEN).
export async function onRequestPost({ request, env }) {
  if (!(await readSession(request, env))) return json({ error: "login" }, 401);
  if (!env.GITHUB_TOKEN) return json({ error: "no_github" }, 503);
  const repo = env.GITHUB_REPO || "Shanas7/zanaah-store";
  const branch = env.GITHUB_BRANCH || "main";
  const b64 = (await request.text()).trim();
  if (!b64 || b64.length > 40 * 1024 * 1024 || !/^[A-Za-z0-9+/=\s]+$/.test(b64.slice(0, 2000))) return json({ error: "bad_request" }, 400);

  const gh = async (method, path, body) => {
    const r = await fetch(`https://api.github.com/repos/${repo}${path}`, {
      method,
      headers: {
        authorization: `Bearer ${env.GITHUB_TOKEN}`,
        accept: "application/vnd.github+json",
        "x-github-api-version": "2022-11-28",
        "user-agent": "zanaah-store",
        "content-type": "application/json",
      },
      body,
    });
    if (!r.ok) {
      const e = new Error(`github ${r.status}`);
      e.status = r.status;
      throw e;
    }
    return r.json();
  };
  try {
    const ref = await gh("GET", `/git/ref/heads/${branch}`);
    const base = ref.object.sha;
    const commit = await gh("GET", `/git/commits/${base}`);
    const blob = await gh("POST", "/git/blobs", `{"content":"${b64.replace(/\s+/g, "")}","encoding":"base64"}`);
    const tree = await gh("POST", "/git/trees", JSON.stringify({ base_tree: commit.tree.sha, tree: [{ path: "index.html", mode: "100644", type: "blob", sha: blob.sha }] }));
    const next = await gh("POST", "/git/commits", JSON.stringify({ message: "Update store from Manage store", tree: tree.sha, parents: [base] }));
    await gh("PATCH", `/git/refs/heads/${branch}`, JSON.stringify({ sha: next.sha }));
    return json({ ok: true });
  } catch (e) {
    return json({ error: "github", status: e.status || 0 }, 502);
  }
}
