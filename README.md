# ZANAAH by Sana: premium hijab store

The website for ZANAAH Clothing (Instagram [@zanaah.clothing](https://www.instagram.com/zanaah.clothing/)). Each site is a single self-contained HTML page: every image is built into the file, and no server or build step is needed to open it.

| Folder | What it is |
| --- | --- |
| `index.html` | **v2**: 3D shawl loading screen, real-time 3D silk hero (WebGL), 3D shawls in the arch section, photo-style fabric images, Sana's story photo |
| `v1/index.html` | **v1**: the earlier version, with a silk-layer intro and generated fabric images |
| `source/v2/` | `template.html` (page, styles and scripts), `build.py` (adds products and settings), `render.py` / `render2.py` (fabric image generators) |
| `source/v1/` | The same source files for v1 |

## Features

- Shawl loading animation and a 3D silk hero that reacts to the mouse and to scrolling
- Shop with search, sorting, category filters, a wishlist, a product view with several photos, and a bag
- Checkout by UPI QR code, with the order sent on WhatsApp or Instagram
- Scroll animations: an arch that opens to full screen, a "hanging line" carousel and a silk thread that stitches down the page
- A phone menu bar along the bottom of the screen; colours are Cosmic Latte `#B7A89A`, Mocha Cream `#E8DCC6` and Deep Burgundy `#722F37`

## Owner tools

**Manage store** lets you add and edit items, prices and photos, upload the UPI QR code and change the shop text. It only works when the page is opened as a Claude artifact, because it saves by republishing the page there. As a plain website (for example on GitHub Pages), the shop, bag and checkout all work, but Manage store is hidden.

## Rebuilding

`build.py` combines `template.html` with the product data and images:

```
python build.py <folder with gen/ and ig/ image JSON> <output.html>
```

The image JSON files (`gen/*.json`, `ig/*.json`) are not in this repo because they are large. The finished pages above already contain every image.
