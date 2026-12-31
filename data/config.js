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

  // Public site URL (GitHub Pages / Custom Domain)
  siteBaseUrl: "https://jitendra9380-glitch.github.io/rhujhu-infotech-pricelist",
  // Set to true once your custom domain is connected to include product URLs in WhatsApp share/copy
  includeProductLinkInShare: false,

  // Admin Stock Page PIN (fallback) & Google Sign-In Config
  adminPin: "9380",
  // Paste your Google OAuth 2.0 Web Client ID from Google Cloud Console here:
  // Example: "1234567890-abcxyz.apps.googleusercontent.com"
  googleClientId: "",
  // Add all Admin Google Email IDs (lowercase) — only these emails see Admin Stock access
  adminEmails: [
    "jitendra9380@gmail.com"
  ],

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
      deviceType: "Laptop",
      name: "ASUS Laptops",
      category: "Vivobook • Zenbook • TUF • ROG • ProArt",
      status: "live",
      badge: "LIVE • 263 SKUs",
      color: "#D93829",
      description: "Daily updated dealer price list for ASUS Consumer, Gaming (TUF/ROG) & Creator laptops."
    },
    {
      id: "asus-desktops",
      deviceType: "Desktop",
      name: "ASUS Desktops & AIO",
      category: "Consumer • Gaming • All-in-One",
      status: "live",
      badge: "LIVE • 180 SKUs",
      color: "#D99B26",
      description: "ASUS Consumer Towers (CDT), Gaming Desktops (GDT) & All-in-One (AIO) systems."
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
