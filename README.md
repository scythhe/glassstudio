# Glass Studio — website

Static site (HTML/CSS/vanilla JS, no build step). Fonts: Bodoni Moda + DM Sans (Latin), BPG Nino Mtavruli Book + BPG Nateli Mtavruli + Noto Sans Georgian (Georgian). Bilingual: Georgian (default) / English, switch in the top bar.

## Run locally
```bash
cd ~/Desktop/glassstudio && ruby -run -e httpd . -p 8642
```
Open http://localhost:8642

## Pages
| File | Page |
|---|---|
| `index.html` | Home — wordmark hero with the 4 products (მინის საშხაპე, ტიხარი, სარკე, მოაჯირები) |
| `products.html` | Products — shower, partition, mirror, railings (`#shower`, `#partition`, `#mirror`, `#railing`) |
| `builder.html` | 3D builder for every product — `?product=shower|partition|mirror|railing&type=…` (old `shower.html` links redirect here) |
| `catalogue.html` | Catalogue — glass types with interactive samples (`#clear`, `#privacy`, `#tinted`, `#safety`, `#mirror`) |
| `about.html` | About |
| `contact.html` | Contacts |
| `buy.html` | Redirect to `products.html` — the შეძენა / Buy button opens Products |

## Where to edit
- **Prices:** `js/prices.js` is the real glass price list (shower/partition); the builder, Catalogue and the Home glass samples all read it. `HARDWARE` in `js/builder.js` is the real shower hardware price; everything else in its `PRICE` block is a placeholder, including the square handrail (165 GEL per metre). GEL, VAT incl. Samples without a price in the list (extra-clear, mirrors) show "price on request".
- **Products, types and size limits:** `js/catalog.js` (shared by the Products page, the builder and the 3D modules).
- **Questions and answers of the builder:** `Q` and `FLOWS` in `js/builder.js`; the small drawings on the answers are in `js/choice-art.js`.
- **3D model:** see below.
- **Header, footer, phone, email:** `js/main.js`.
- **Colors & type:** tokens at the top of `css/style.css`.

## 3D builder
A visitor downloads only the parts of the chosen product (about 60 KB of our own 3D code, compressed, plus three.js from the CDN). `PARTS` in `js/builder.js` lists the files that are fetched together: keep it in step with the imports.

| File | What it does |
|---|---|
| `js/studio3d.js` | Engine: camera, doors, animation, drawing. Knows no product by name |
| `js/product-*.js` | Panes, fittings, doors, camera views and dimension lines of one product |
| `js/scene-*.js`, `js/room-kit.js`, `js/props-*.js` | The rooms and what they are furnished with |
| `js/hardware3d.js`, `js/glass3d.js`, `js/materials3d.js`, `js/post3d.js` | Fittings; panes and their effects; colours and textures; glow and tone mapping |

- **Type pictures** (`assets/img/types/`) are shown on the Products page and while the 3D model loads. After changing a product, a room or the light, open `tools/type-pictures.html` through the local server, wait for "done" in the title and save the pictures over the old ones.
- Without 3D support the questions and the price still work.

## Keep it fast
The site has to sell, so it has to open quickly. Compressed size at load, measured in December 2026: home 480 KB, Products 390 KB, other pages 230–385 KB, builder about 515 KB (3D and fonts included).
- New photos: WebP, no wider than they are shown (twice that for phones), with `width` and `height`; `loading="lazy"` below the first screen.
- No live 3D outside the builder: use a picture.

## Before launch
- Phone, email, address, project names, stats and every price outside the real price list (see *Where to edit*) are **placeholders**.
- Order and contact forms have **no backend yet** — the order payload is logged in `js/builder.js` (search `NOTE: no backend`); connect it to email/CRM.
- Photos are cropped from the one supplied collage (`assets/img/`); swap in real project photography when available.
