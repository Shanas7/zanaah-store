# Owner login, order history and order alerts: one-time setup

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

| `OWNER_EMAIL` | Optional: your email, for email-code login and order emails (step 3b) |
| `RESEND_API_KEY` | Optional: the API key from resend.com (step 3b) |

Optional: `SESSION_SECRET` (any long random text). Changing it, or the password, logs out every device.

## 3. Telegram bot

1. In Telegram, open **@BotFather**, send `/newbot`, choose a name (for example *Zanaah Orders*) and a username ending in `bot`.
2. Copy the token it gives you into `TELEGRAM_BOT_TOKEN` above.
3. Open your new bot and press **Start**.

## 3b. Email (free): login codes and order emails

1. Sign up at **resend.com** (free plan: 3,000 emails a month) **with the same email you put in `OWNER_EMAIL`**. Without your own web address, Resend only delivers to the email your account was made with, which is exactly what owner emails need.
2. In Resend: **API Keys → Create API key** (permission: Sending access). Copy it into the `RESEND_API_KEY` secret. Don't send it to anyone.
3. Email login also needs the `ORDERS` storage from step 1 (it keeps the code for 10 minutes).

Customers aren't emailed: checkout ends with “Send order on WhatsApp”, which gives them a copy in their chat, and each order in **Orders** (and in every Telegram or email alert) has a button that opens WhatsApp to the customer with a ready message: confirmation, payment received, shipped or thank-you, depending on the order's status. To email customers too, buy a web address, verify it in Resend and set `EMAIL_FROM`.

## 3c. Customers: order tracking and “Continue with Google” (free)

**Order tracking** works as soon as the `ORDERS` storage from step 1 exists. Customers tap the person icon at the top (or **My orders & tracking** in the footer), enter their order ID and phone number, and see the status you set in **Orders**: received, payment received, shipped or delivered.

**Continue with Google** lets customers see all their orders in one place and fills in their address next time. To switch it on:

1. Go to **console.cloud.google.com** and sign in. Create a project called `Zanaah`.
2. Open **Google Auth Platform** (or **APIs & Services → OAuth consent screen**) → **Get started**. App name `Zanaah`, your support email, audience **External**, your contact email → **Create**.
3. Under **Audience**, press **Publish app** so every customer can sign in, not only test users. (Only name and email are asked for, so Google doesn't need to review it.)
4. Under **Clients → Create client**: type **Web application**, and under **Authorized JavaScript origins** add `https://zanaahbysana.pages.dev` (and your own web address too, if you get one). **Create**, then copy the **Client ID** (it ends in `.apps.googleusercontent.com`).
5. In Cloudflare, add a variable `GOOGLE_CLIENT_ID` with that Client ID. It isn't secret, so plain text is fine.

Until then, My orders simply shows order tracking without the Google button.

## 4. Apply

**Workers & Pages → zanaahbysana → Deployments** → on the latest deployment, **⋯ → Retry deployment**, so the new settings take effect.

## 5. Use it

1. On the website, tap **Owner login** in the footer (or add `#owner` to the address) and log in with your username and password, or choose **Email me a code**.
2. **Manage store → Orders → Connect Telegram.** You get a test message in Telegram.
3. From then on, each order (saved when the customer taps *I've paid*) appears in **Orders** and arrives on Telegram.
