# Owner login, order history and Telegram alerts: one-time setup

The website (Cloudflare Pages project **zanaahbysana**) has a small server part in `functions/`. It keeps the owner password, the GitHub token and the orders on Cloudflare, never in the page.

## 1. Order storage (KV)

1. Cloudflare dashboard → **Storage & databases → KV** → **Create** a namespace called `zanaah-orders`.
2. **Workers & Pages → zanaahbysana → Settings → Bindings → Add → KV namespace**.
3. Variable name: `ORDERS`. Namespace: `zanaah-orders`. Save.

## 2. Secrets

**Workers & Pages → zanaahbysana → Settings → Variables and Secrets → Add**. Choose type **Secret** for each one.

| Name | What to put |
| --- | --- |
| `ADMIN_USER` | The username you want for Owner login |
| `ADMIN_PASSWORD` | A strong password (12+ characters) |
| `GITHUB_TOKEN` | Your fine-grained GitHub token (Contents: Read and write on this repository) |
| `TELEGRAM_BOT_TOKEN` | The token @BotFather gives you (step 3) |

Optional: `SESSION_SECRET` (any long random text). Changing it, or the password, logs out every device.

## 3. Telegram bot

1. In Telegram, open **@BotFather**, send `/newbot`, choose a name (for example *Zanaah Orders*) and a username ending in `bot`.
2. Copy the token it gives you into `TELEGRAM_BOT_TOKEN` above.
3. Open your new bot and press **Start**.

## 4. Apply

**Workers & Pages → zanaahbysana → Deployments** → on the latest deployment, **⋯ → Retry deployment**, so the new settings take effect.

## 5. Use it

1. On the website, tap **Owner login** in the footer (or add `#owner` to the address) and log in.
2. **Manage store → Orders → Connect Telegram.** You get a test message in Telegram.
3. From then on, each order (saved when the customer taps *I've paid*) appears in **Orders** and arrives on Telegram.
