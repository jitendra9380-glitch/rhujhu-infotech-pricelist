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
    "rhuju.jitendrapatil@gmail.com",
    "jitendra9380@gmail.com"
  ],

  // Contact & Lead Details
  whatsappNumber: "919016173099",
  supportPhoneDisplay: "+91 90161 73099",
  supportEmail: "Rhuju.jitendrapatil@gmail.com",
  secondaryEmail: "rhujuinfotech@gmail.com",
  locationLabel: "South Gujarat Authorized ASUS Distributor • GST Billing",
  officeAddress: "2, Kalidas Nagar Society, Near Trikam Nagar, L.H. Road, Varachha Road, Surat, Gujarat - 395006",
  googleBusinessProfileUrl: "https://maps.app.goo.gl/8eZLY5auLdYzMZPJA",
  nanpuraAddress: "Ground Floor, 1180-81, Shirin House, Kalapesi Street, Nanpura, Surat, Gujarat - 395001",
  nanpuraMapsUrl: "https://maps.app.goo.gl/LFcahz7fzYg13kAb7",

  contacts: [
    {
      role: "Laptop Orders",
      name: "Jitendra Patil",
      phone: "9016173099",
      display: "+91 90161 73099",
      whatsapp: true
    },
    {
      role: "Varachha Office (Surat)",
      name: "Sales & Dispatch",
      phone: "9016801312",
      display: "+91 90168 01312",
      whatsapp: true
    },
    {
      role: "Nanpura Office (Surat)",
      name: "Sales & Dispatch",
      phone: "9016801311",
      display: "+91 90168 01311",
      whatsapp: true
    },
    {
      role: "Support Call",
      name: "Chirag Vithani",
      phone: "9227227054",
      display: "+91 92272 27054",
      whatsapp: true
    },
    {
      role: "Credit Note & Activation Support",
      name: "CN / Price Drop Desk",
      phone: "9737127054",
      display: "+91 97371 27054",
      whatsapp: true
    }
  ],

  // Distribution Brand Portfolio
  brands: [
    {
      id: "asus-laptops",
      deviceType: "Laptop",
      name: "ASUS Laptops",
      category: "Vivobook • Zenbook • TUF • ROG • ProArt",
      status: "live",
      badge: "LIVE • 1,478 SKUs",
      color: "#D93829",
      description: "Daily updated dealer price list for ASUS Consumer, Gaming (TUF/ROG) & Creator laptops."
    },
    {
      id: "asus-desktops",
      deviceType: "Desktop",
      name: "ASUS Desktops",
      category: "Consumer Tower • Gaming Desktop",
      status: "live",
      badge: "LIVE • Desktop SKUs",
      color: "#D99B26",
      description: "ASUS Consumer Towers (CDT) & Gaming Desktops (GDT)."
    },
    {
      id: "asus-aio",
      deviceType: "AIO",
      name: "ASUS All-in-One",
      category: "AIO PCs • 23.8\" & 27\" FHD",
      status: "live",
      badge: "LIVE • AIO SKUs",
      color: "#0EA5E9",
      description: "ASUS All-in-One (AIO) sleek space-saving desktop PCs."
    },
    {
      id: "asus-accessories",
      deviceType: "Accessories",
      name: "ASUS Accessories & Spares",
      category: "Adapters • Bags • Mouse/KB • Battery • RAM/SSD",
      status: "live",
      badge: "LIVE • 114 SKUs",
      color: "#0C831F",
      description: "Official ASUS Adapters, Backpacks, Mice, Keyboards, Batteries, Internal Keyboards, RAM, SSD & Cables."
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
