
export const DEFAULT_RESTAURANT = {
  name: "Koottu Curry Restaurant",
  tagline: "Authentic Kerala, Malabar & Arabic Cuisine",
  address: "Mabelah Sanayya / Musannah",
  city: "Oman",
  phone: "+968 9111 0588",
  hours: "Daily 06:00 AM – 12:00 AM",
  currency: "OMR ",
  wifi_ssid: "KoottuCurry-Guest",
};

export const DEFAULT_FALLBACK_TOKEN = "main-menu"; // Single unified Restaurant Digital Menu QR Token

export const NAV_LINKS = [
  { id: "home", label: "Home", href: "" },
  { id: "menu", label: "Menu", href: "menu" },
  { id: "reviews", label: "Reviews", href: "reviews" },
  { id: "more", label: "More", href: "more" },
];

/** SaaS product branding & admin app (owners/staff log in there) */
export const PRODUCT_NAME = process.env.NEXT_PUBLIC_PRODUCT_NAME || "QR4 Food";
export const ADMIN_APP_URL = (process.env.NEXT_PUBLIC_ADMIN_URL || "http://localhost:3001").replace(/\/$/, "");

/** How restaurants reach the platform team to get an account (no public signup) */
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL || "contact@qr4.food";
export const CONTACT_WHATSAPP = (process.env.NEXT_PUBLIC_CONTACT_WHATSAPP || "").replace(/[^\d]/g, "");
