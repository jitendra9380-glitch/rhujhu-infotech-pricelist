/**
 * RHUJU Infotech — Dealer Price List Configuration
 * Update your contact email, mobile/WhatsApp number, and Google Business Profile link here.
 */
window.PORTAL_CONFIG = {
  companyName: "RHUJU Infotech",
  companyTagline: "South Gujarat Authorized Distributor • ASUS Laptops & Desktops",
  brandBadge: "SOUTH GUJARAT",
  currencySymbol: "₹",
  logoPath: "images/rhuju-logo.jpg?v=2",

  // Public site URL (GitHub Pages)
  siteBaseUrl: "https://jitendra9380-glitch.github.io/rhujhu-infotech-pricelist",

  // Admin Stock Page PIN (used on admin.html)
  adminPin: "9380",

  // Contact & Lead Details (update with your exact details anytime)
  whatsappNumber: "",
  supportPhoneDisplay: "Coming Soon — Contact Admin",
  supportEmail: "jitendra9380@gmail.com",
  locationLabel: "South Gujarat Authorized ASUS Distributor • GST Billing",
  officeAddress: "2, Kalidas Nagar Society, Near Trikam Nagar, L.H. Road, Varachha Road, Surat, Gujarat - 395006",
  googleBusinessProfileUrl: "https://maps.app.goo.gl/8eZLY5auLdYzMZPJA",

  // Distribution Brand Portfolio
  brands: [
    {
      id: "asus-laptops",
      name: "ASUS Laptops",
      category: "Vivobook & Zenbook Series",
      status: "live",
      badge: "LIVE • 32 SKUs",
      color: "#D93829",
      description: "Daily updated dealer price list with SRP, GST Billing, Bag Extra, Activation Support & Net NLC."
    },
    {
      id: "asus-desktops",
      name: "ASUS Desktops",
      category: "AIO & Tower PCs",
      status: "soon",
      badge: "Sheet Soon",
      color: "#D99B26",
      description: "Commercial & consumer ASUS desktops and All-in-One systems. Link your Google Sheet tab to go live instantly."
    }
  ],

  // Live Google Sheet Source (ASUS Laptops)
  googleSheetId: "1XPeRm8XmYhAsTZY780Ig-7KQ4EkqX3ElwlG8cVBsXzw",
  googleSheetGid: "0",
  googleSheetEditUrl:
    "https://docs.google.com/spreadsheets/d/1XPeRm8XmYhAsTZY780Ig-7KQ4EkqX3ElwlG8cVBsXzw/edit?gid=0#gid=0",
  publishedCsvUrl: "",
  autoSyncOnLoad: true,
  syncCacheMinutes: 15,

  priceNote:
    "All Billing & Net NLC prices listed by RHUJU Infotech include GST. Bag Extra (₹750 / ₹1,100 / ₹1,300) is included as applicable. Activation Support is subject to valid serial activation within scheme dates and ASUS guidelines."
};
