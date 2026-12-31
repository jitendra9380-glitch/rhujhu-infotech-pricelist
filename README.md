# RHUJHU Infotech — Daily Dealer Price List Portal

Mobile-first, aesthetic B2B dealer price list website built for **RHUJHU Infotech**.

## Distribution Brands
- **ASUS Laptops** — Live (32 models from Google Sheet)
- **ASUS Desktops** — Ready for Google Sheet link

## Features Built In
- **Full Price Breakdown**: SRP, Billing Price (GST Incl.), Billing Discount, Bag Extra, Activation Support Offer, **Net NLC (GST Incl.)**, and Total Margin vs SRP.
- **Customer Mode ("SRP Only")**: One-tap privacy toggle to hide dealer prices & margins when showing a phone screen to a walk-in customer.
- **Grid & Rate Sheet Views**: Switch between e-commerce product cards and compact daily rate-sheet table.
- **Search & Multi-Facet Filters**: Search model, part number (`90NB...`), processor, RAM, display (`OLED`, `Touch`), office bundle, perks, or sort by best margin / biggest activation offer.
- **Side-by-Side Comparison**: Compare up to 3 laptops with highlighted lowest Net NLC, best activation offer, and top margin.
- **Dealer Quote & Order Bag**: Multi-SKU quantity builder with live totals, WhatsApp PO export (once phone number is added in `data/config.js`), and Copy Quote / CSV download.
- **Light & Dark Theme** + **Print-Ready Rate Sheet PDF**.
- **Live Google Sheet Sync**: Automatically refreshes prices in the browser once the sheet is shared as *Anyone with the link (Viewer)* or *Published to web as CSV*.

## Easy Configuration
Edit `data/config.js` to update:
- `whatsappNumber` — Add your WhatsApp number (e.g. `"919876543210"`)
- `supportPhoneDisplay` & `supportEmail`
- `googleSheetId` / `publishedCsvUrl`

## Deploy on GitHub Pages
1. Create a public GitHub repository (e.g. `rhujhu-infotech-pricelist`).
2. Upload all files from this folder to the `main` branch.
3. Go to **Settings → Pages → Build and deployment → Source: Deploy from a branch → `main` / `/ (root)`**.
4. Your mobile-friendly price list goes live at `https://<username>.github.io/rhujhu-infotech-pricelist/`.
