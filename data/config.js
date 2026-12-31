/**
 * RHUJHU Infotech — Dealer Price List Configuration
 * Update your WhatsApp number, contact email, and Google Sheet links here anytime.
 */
window.PORTAL_CONFIG = {
  companyName: "RHUJHU Infotech",
  companyTagline: "Authorized ASUS Channel Partner • Laptops & Desktops",
  brandBadge: "DEALER PORTAL",
  currencySymbol: "₹",

  // Public site URL (auto-filled when deployed to GitHub Pages, e.g. "https://username.github.io/rhujhu-infotech-pricelist")
  // Used inside WhatsApp share links and Open Graph preview cards.
  siteBaseUrl: "https://jitendra9380-glitch.github.io/rhujhu-infotech-pricelist",

  // Admin Stock Page PIN (used on admin.html — change anytime)
  adminPin: "9380",

  // Add your WhatsApp business number later (country code + number, e.g. "919876543210")
  // Leave empty ("") until ready — buttons will gracefully copy quote text instead.
  whatsappNumber: "",
  supportPhoneDisplay: "Contact number coming soon",
  supportEmail: "",
  locationLabel: "IT Hardware Distribution • GST Billing",

  // Distribution Brand Portfolio
  brands: [
    {
      id: "asus-laptops",
      name: "ASUS Laptops",
      category: "Vivobook & Zenbook Series",
      status: "live",
      badge: "LIVE • 32 SKUs",
      color: "#0057FF",
      description: "Daily updated dealer price list with SRP, GST Billing, Bag Extra, Activation Support & Net NLC."
    },
    {
      id: "asus-desktops",
      name: "ASUS Desktops",
      category: "AIO & Tower PCs",
      status: "soon",
      badge: "Sheet Soon",
      color: "#2563EB",
      description: "Commercial & consumer ASUS desktops and All-in-One systems. Link your Google Sheet tab to go live instantly."
    }
  ],

  // Live Google Sheet Source (ASUS Laptops)
  // To enable automatic live browser sync, set Google Sheet sharing to:
  // Share -> General access -> Anyone with the link (Viewer)
  // OR File -> Share -> Publish to web -> Sheet1 -> CSV
  googleSheetId: "1XPeRm8XmYhAsTZY780Ig-7KQ4EkqX3ElwlG8cVBsXzw",
  googleSheetGid: "0",
  googleSheetEditUrl:
    "https://docs.google.com/spreadsheets/d/1XPeRm8XmYhAsTZY780Ig-7KQ4EkqX3ElwlG8cVBsXzw/edit?gid=0#gid=0",

  // Optional: paste "Publish to web" CSV URL here to override default export URL
  publishedCsvUrl: "",

  // Auto-check Google Sheet on page load (gracefully keeps snapshot if sheet is private)
  autoSyncOnLoad: true,
  syncCacheMinutes: 15,

  // Disclaimer shown in footer and quotes
  priceNote:
    "All Billing & Net NLC prices listed by RHUJHU Infotech include GST. Bag Extra (₹750 / ₹1,100) is included in Net NLC. Activation Support is subject to valid serial activation within scheme dates and brand guidelines."
};
