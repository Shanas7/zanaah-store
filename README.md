# ZANAAH by Sana: premium hijab store

The website for ZANAAH Clothing (Instagram [@zanaah.clothing](https://www.instagram.com/zanaah.clothing/)). Each site is a single self-contained HTML page: every image is built into the file, and no server or build step is needed to open it.

| Folder | What it is |
| --- | --- |
| `index.html` | **v2**: a 3D opening where threads are woven into cloth, dyed, folded and packed into a ZANAAH gift box, a real-time 3D silk hero, a live shawl visitors can grab and swing, a scroll-driven 3D story ("the anatomy of a Zanaah hijab"), a rotating 3D boutique rail, a 3D shawl stylist beside the products, photo-style fabric images, Sana's story photo |
| `v1/index.html` | **v1**: the earlier version, with a silk-layer intro and generated fabric images |
| `source/v2/` | `template.html` (page, styles and scripts), `build.py` (adds products and settings), `render.py` / `render2.py` (fabric image generators) |
| `source/v1/` | The same source files for v1 |

## Features

- A 3D opening (thread, weave, dye, fold, gift box) and a 3D silk hero that reacts to the mouse and to scrolling
- "Touch the fabric": a live cloth simulation on a gold rail that visitors can drag and flick, with a swatch for every product that changes its colour and how the fabric moves
- Shop with search, sorting, category filters, a wishlist, a product view with several photos, and a bag
- Checkout by UPI QR code, with the order sent on WhatsApp or Instagram
- Scroll animations: a 3D story where the silk changes fabric and the camera dives in, a rotating 3D boutique rail, and headings that lean like fabric while you scroll
- A 3D shawl "stylist" beside the shop that takes the colour of the product you are looking at
- A phone menu bar along the bottom of the screen; colours are Cosmic Latte `#B7A89A`, Mocha Cream `#E8DCC6` and Deep Burgundy `#722F37`

## Owner tools

**Manage store** lets you add, edit, duplicate, reorder and remove items, change prices and photos, set each item's 3D shawl colour, upload the UPI QR code, and edit the shop text, the 3D story chapters and the ordering steps.

- **On the live site (zanaahbysana.pages.dev):** tap **Owner login** in the footer (or add `#owner` to the address) and log in with the owner username and password. Manage store then shows **Orders** (order history), and **Publish changes** saves through the server, which holds the GitHub token. Every new order can also arrive as a Telegram message. One-time setup: see [SETUP-OWNER.md](SETUP-OWNER.md).


## Rebuilding

`build.py` combines `template.html` with the product data and images:

```
python build.py <folder with gen/ and ig/ image JSON> <output.html>
```

The image JSON files (`gen/*.json`, `ig/*.json`) are not in this repo because they are large. The finished pages above already contain every image.
