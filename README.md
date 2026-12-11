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
| `buy.html` | შეძენა / Buy — 3-step price calculator with live glass preview |

## Where to edit
- **Prices / options:** `js/pricing.js` for the Buy calculator; `js/builder.js` (PRICE block) for the 3D builder. All GEL, VAT incl., placeholders.
- **3D scenes:** `js/studio3d.js` (rooms, glass, hardware and camera per product).
- **Online discount:** `DISCOUNT` in `js/pricing.js` (5%).
- **Header, footer, phone, email:** `js/main.js`.
- **Colors & type:** tokens at the top of `css/style.css`.

## Before launch
- Phone, email, address, project names, stats and prices are **placeholders**.
- Order and contact forms have **no backend yet** — the order payload is logged in `js/calc.js` (search `NOTE: no backend`); connect it to email/CRM.
- Photos are cropped from the one supplied collage (`assets/img/`); swap in real project photography when available.
