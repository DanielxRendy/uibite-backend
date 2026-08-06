import { SearchMode } from "../lib/geminiSearch";

// ── Synonym map — order matters: longer phrases must come first ──────────────

const SYNONYM_MAP: Record<string, string | null> = {
  // Screen types
  "sign up": "signup",
  "sign-up": "signup",
  "sign up page": "signup",
  "create account": "signup",
  "register": "signup",
  "registration": "signup",
  "log in": "login",
  "log-in": "login",
  "sign in": "login",
  "sign-in": "login",
  "signin": "login",
  "authentication": "login",
  "on boarding": "onboarding",
  "on-boarding": "onboarding",
  "walkthrough": "onboarding",
  "tutorial": "onboarding",
  "welcome screen": "onboarding",
  "get started": "onboarding",
  "intro": "onboarding",
  "welcome": "onboarding",
  "home page": "home",
  "homepage": "home",
  "landing": "home",
  "main screen": "home",
  "main page": "home",
  "check out": "checkout",
  "check-out": "checkout",
  "order summary": "checkout",
  "cart": "checkout",
  "basket": "checkout",
  "bag": "checkout",
  "purchase": "checkout",
  "payment method": "payment",
  "transaction": "payment",
  "billing": "payment",
  "pay": "payment",
  "user profile": "profile",
  "my profile": "profile",
  "my account": "profile",
  "account": "profile",
  "search results": "search",
  "discover": "search",
  "browse": "search",
  "explore": "search",
  "empty state": "empty_state",
  "no results": "empty_state",
  "blank state": "empty_state",
  "no data": "empty_state",
  "zero state": "empty_state",
  "error page": "error",
  "something went wrong": "error",
  "404": "error",
  "oops": "error",
  "product detail": "detail",
  "product page": "detail",
  "item detail": "detail",
  "item page": "detail",
  "news feed": "feed",
  "timeline": "feed",
  "activity": "feed",
  "stream": "feed",
  "direct message": "chat",
  "messaging": "chat",
  "conversation": "chat",
  "messages": "chat",
  "action sheet": "modal",
  "bottom sheet": "bottom_sheet",
  "popup": "modal",
  "dialog": "modal",
  "alert": "modal",
  "analytics": "chart",
  "statistics": "chart",
  "stats": "chart",
  "graph": "chart",
  "data viz": "chart",
  "report": "chart",
  "config": "settings",
  "preferences": "settings",
  "setting": "settings",
  "configuration": "settings",

  // App categories
  "finance": "fintech",
  "financial": "fintech",
  "banking": "fintech",
  "bank": "fintech",
  "money": "fintech",
  "investment": "fintech",
  "investing": "fintech",
  "crypto": "fintech",
  "wallet": "fintech",
  "ewallet": "fintech",
  "e-wallet": "fintech",
  "insurance": "fintech",
  "shop": "ecommerce",
  "shopping": "ecommerce",
  "marketplace": "ecommerce",
  "store": "ecommerce",
  "retail": "ecommerce",
  "e-commerce": "ecommerce",
  "medical": "health",
  "healthcare": "health",
  "hospital": "health",
  "doctor": "health",
  "telemedicine": "health",
  "pharmacy": "health",
  "wellness": "health",
  "workout": "fitness",
  "exercise": "fitness",
  "gym": "fitness",
  "training": "fitness",
  "food delivery": "food",
  "delivery": "food",
  "restaurant": "food",
  "recipe": "food",
  "cooking": "food",
  "ride hailing": "transportation",
  "ride": "transportation",
  "taxi": "transportation",
  "transit": "transportation",
  "transport": "transportation",
  "streaming": "entertainment",
  "movies": "entertainment",
  "podcast": "entertainment",
  "property": "real_estate",
  "housing": "real_estate",
  "apartment": "real_estate",
  "learning": "education",
  "course": "education",
  "school": "education",
  "university": "education",
  "study": "education",
  "project management": "productivity",
  "to do": "productivity",
  "todo": "productivity",
  "notes": "productivity",

  // Platforms
  "iphone": "ios",
  "ipad": "ios",
  "apple": "ios",
  "google": "android",
  "pixel": "android",
  "samsung": "android",
  "website": "web",
  "webapp": "web",
  "web app": "web",
  "browser": "web",
  "desktop": "web",
  "mobile": null, // ambiguous

  // Visual styles
  "dark theme": "dark_mode",
  "dark mode": "dark_mode",
  "night mode": "dark_mode",
  "night": "dark_mode",
  "dark": "dark_mode",
  "black": "dark_mode",
  "light theme": "light_mode",
  "light mode": "light_mode",
  "light": "light_mode",
  "white": "light_mode",
  "clean": "minimal",
  "simple": "minimal",
  "minimalist": "minimal",
  "minimalistic": "minimal",
  "bold": "brutalist",
  "frosted glass": "glassmorphism",
  "glass": "glassmorphism",
  "blur effect": "glassmorphism",
  "soft ui": "neumorphism",
  "neu": "neumorphism",
  "magazine": "editorial",
  "fun": "playful",
  "cute": "playful",
  "whimsical": "playful",
  "professional": "corporate",
  "enterprise": "corporate",
  "formal": "corporate",
  "natural": "organic",
  "earthy": "organic",

  // UI elements
  "bottom navigation": "bottom_nav",
  "bottom bar": "bottom_nav",
  "bottom menu": "bottom_nav",
  "navigation bar": "top_nav",
  "app bar": "top_nav",
  "header bar": "top_nav",
  "navbar": "top_nav",
  "floating action button": "fab",
  "floating button": "fab",
  "plus button": "fab",
  "image slider": "carousel",
  "slideshow": "carousel",
  "swiper": "carousel",
  "slider": "carousel",
  "on off": "toggle",
  "switch": "toggle",
  "select menu": "dropdown",
  "picker": "dropdown",
  "select": "dropdown",
  "flash message": "toast",
  "snackbar": "toast",
  "notification bar": "toast",
  "loading skeleton": "skeleton_loading",
  "shimmer": "skeleton_loading",
  "placeholder": "skeleton_loading",
  "hamburger menu": "drawer",
  "side menu": "drawer",
  "sidebar": "drawer",
  "side bar": "drawer",
  "hamburger": "drawer",
  "step indicator": "stepper",
  "progress steps": "stepper",
  "wizard": "stepper",
  "star rating": "rating",
  "review stars": "rating",
  "social auth": "social_login_buttons",
  "google login": "social_login_buttons",
  "facebook login": "social_login_buttons",
  "apple login": "social_login_buttons",
  "social sign in": "social_login_buttons",
  "sso": "social_login_buttons",
  "verification code": "otp_input",
  "otp": "otp_input",
  "passcode": "pin_input",
  "fingerprint": "biometric_prompt",
  "face id": "biometric_prompt",
  "touch id": "biometric_prompt",

  // Flow types
  "onboard": "onboarding",
  "checkout flow": "checkout",
  "auth flow": "auth",
  "payment flow": "payment",

  // ── Indonesian: keranjang / belanja ────────────────────────────────────────
  "keranjang belanja": "checkout",
  "keranjang": "checkout",
  "belanja": "checkout",
  "troli": "checkout",
  "beli": "checkout",
  "pembelian": "checkout",
  "pesanan": "checkout",
  "pembayaran": "payment",
  "bayar": "payment",
  "transfer": "payment",

  // ── Indonesian: screen types ───────────────────────────────────────────────
  "masuk": "login",
  "login akun": "login",
  "daftar": "signup",
  "registrasi": "signup",
  "buat akun": "signup",
  "halaman utama": "home",
  "beranda": "home",
  "pencarian": "search",
  "cari": "search",
  "profil": "profile",
  "akun saya": "profile",
  "pengaturan": "settings",
  "notifikasi": "notification",
  "pemberitahuan": "notification",
  "dasbor": "dashboard",
  "ulasan": "review",
  "penilaian": "review",
  "filter": "filter",
  "kalender": "calendar",
  "peta": "map",
  "kamera": "camera",
  "harga": "pricing",
  "langganan": "pricing",
  "konfirmasi": "confirmation",
  "struk": "receipt",
  "tanda terima": "receipt",

  // ── Indonesian: visual styles ──────────────────────────────────────────────
  "mode gelap": "dark_mode",
  "tema gelap": "dark_mode",
  "gelap": "dark_mode",
  "mode terang": "light_mode",
  "tema terang": "light_mode",
  "terang": "light_mode",
  "bersih": "minimal",
  "sederhana": "minimal",
  "minimalis": "minimal",
  "bergradien": "gradient",
  "gradien": "gradient",
  "datar": "flat",
  "lucu": "playful",
  "profesional": "corporate",
  "perusahaan": "corporate",
  "penuh ilustrasi": "illustration_heavy",
  "ilustrasi": "illustration_heavy",
  "hitam putih": "monochrome",
  "monokrom": "monochrome",
  "warna-warni": "colorful",
  "cerah": "colorful",

  // ── Color names (Indonesian → English) ────────────────────────────────────
  "warna kuning": "yellow",
  "kuning": "yellow",
  "warna merah": "red",
  "merah": "red",
  "warna biru": "blue",
  "biru": "blue",
  "warna hijau": "green",
  "hijau": "green",
  "warna ungu": "purple",
  "ungu": "purple",
  "warna oranye": "orange",
  "oranye": "orange",
  "warna jingga": "orange",
  "jingga": "orange",
  "warna pink": "pink",
  "warna merah muda": "pink",
  "merah muda": "pink",
  "pink": "pink",
  "warna putih": "white",
  "putih": "white",
  "warna hitam": "black",
  "hitam": "black",
  "warna abu": "gray",
  "abu-abu": "gray",
  "abu": "gray",
  "warna coklat": "brown",
  "coklat": "brown",
  "warna tosca": "teal",
  "tosca": "teal",
  "warna teal": "teal",
  "warna cyan": "teal",
  "cyan": "teal",
  "warna nila": "indigo",
  "nila": "indigo",
  "warna indigo": "indigo",

  // ── Country names (Indonesian → English) ──────────────────────────────────
  "jepang": "Japan",
  "korea selatan": "South Korea",
  "korea": "South Korea",
  "korea utara": "North Korea",
  "china": "China",
  "tiongkok": "China",
  "cina": "China",
  "amerika serikat": "United States",
  "Amerika": "United States",
  "as": "United States",
  "usa": "United States",
  "inggris": "United Kingdom",
  "britania": "United Kingdom",
  "uk": "United Kingdom",
  "jerman": "Germany",
  "perancis": "France",
  "prancis": "France",
  "australia": "Australia",
  "india": "India",
  "indonesia": "Indonesia",
  "singapura": "Singapore",
  "malaysia": "Malaysia",
  "thailand": "Thailand",
  "filipina": "Philippines",
  "vietnam": "Vietnam",
  "brazil": "Brazil",
  "brasil": "Brazil",
  "kanada": "Canada",
  "rusia": "Russia",
  "turki": "Turkey",
  "meksiko": "Mexico",
  "belanda": "Netherlands",
  "spanyol": "Spain",
  "italia": "Italy",
  "arab saudi": "Saudi Arabia",
  "uni emirat arab": "United Arab Emirates",
  "uea": "United Arab Emirates",
  "dubai": "United Arab Emirates",

  // ── Ranking intent ─────────────────────────────────────────────────────────
  "terbaik": "best",
  "paling bagus": "best",
  "paling baik": "best",
  "paling keren": "best",
  "top": "best",
  "terpopuler": "best",
  "paling mudah dipahami": "easiest",
  "paling mudah": "easiest",
  "paling simpel": "easiest",
  "paling user friendly": "easiest",
  "user friendly": "easiest",
  "ramah pengguna": "easiest",
  "mudah digunakan": "easiest",
  "tercepat": "fastest",
  "paling cepat": "fastest",
  "paling ringkas": "fastest",
  "paling singkat": "fastest",
  "terjelek": "worst",
  "paling buruk": "worst",
  "paling jelek": "worst",
  "jelek": "worst",
  "buruk": "worst",
  "banyak masalah": "worst",
  "bermasalah": "worst",
};

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function normalizeSynonyms(query: string): string {
  let normalized = query.toLowerCase().trim().replace(/\s+/g, " ");

  // Sort by length DESC so longer phrases match before shorter substrings
  const entries = Object.entries(SYNONYM_MAP).sort(([a], [b]) => b.length - a.length);

  for (const [synonym, canonical] of entries) {
    if (canonical === null) continue;
    const regex = new RegExp(`\\b${escapeRegex(synonym)}\\b`, "gi");
    normalized = normalized.replace(regex, canonical);
  }

  return normalized;
}

// ── Rule-based extraction ─────────────────────────────────────────────────────

// Canonical vocabulary per dimension — used to score query coverage
const SCREEN_TYPES = [
  "login", "signup", "onboarding", "home", "search",
  "profile", "settings", "checkout", "payment", "dashboard",
  "detail", "list", "chat", "feed", "notification",
  "empty_state", "error", "loading", "splash", "modal",
  "form", "map", "camera", "media_player", "pricing",
  "referral", "permission", "confirmation", "receipt",
  "review", "filter", "calendar", "chart", "inbox",
  "contact", "faq", "about", "terms",
];

const APP_CATEGORIES = [
  "fintech", "health", "social", "ecommerce", "productivity",
  "education", "travel", "food", "entertainment", "fitness",
  "news", "music", "gaming", "weather", "utilities",
  "communication", "photography", "business", "lifestyle",
  "transportation", "real_estate", "dating", "kids",
  "sports", "government", "religion", "hr",
];

const PLATFORMS = ["ios", "android", "web"];

const VISUAL_STYLES = [
  "dark_mode", "light_mode", "minimal", "brutalist",
  "gradient", "flat", "neumorphism", "glassmorphism",
  "editorial", "playful", "corporate", "organic",
  "monochrome", "colorful", "illustration_heavy",
];

const UI_ELEMENTS = [
  "bottom_nav", "top_nav", "tab_bar", "fab",
  "card", "carousel", "toggle", "dropdown", "modal",
  "toast", "badge", "avatar", "chip", "skeleton_loading",
  "drawer", "stepper", "search_bar", "pull_refresh",
  "segmented_control", "date_picker", "progress_bar",
  "tooltip", "accordion", "rating", "map_view",
  "image_gallery", "video_player", "social_login_buttons",
  "otp_input", "pin_input", "biometric_prompt",
  "bottom_sheet", "floating_label", "swipe_actions",
  "stories_bar", "banner", "empty_illustration",
];

const FLOW_TYPES = [
  "onboarding", "auth", "checkout", "home", "profile",
  "settings", "search", "payment", "discovery", "other",
];

export interface RuleExtractionResult {
  screenTypes: string[];
  appCategories: string[];
  platforms: string[];
  visualStyles: string[];
  uiElements: string[];
  flowTypes: string[];
  matchedWordCount: number;
  totalWordCount: number;
  coverageScore: number;
  needsAI: boolean;
}

function extractMatches(normalizedQuery: string, terms: string[]): { matched: string[]; count: number } {
  const matched: string[] = [];
  let count = 0;

  // Sort by length DESC so multi-word terms matched first
  const sorted = [...terms].sort((a, b) => b.length - a.length);

  for (const term of sorted) {
    const variant = term.replace(/_/g, " ");
    if (normalizedQuery.includes(variant) || normalizedQuery.includes(term)) {
      matched.push(term);
      count += variant.split(" ").length;
    }
  }

  return { matched, count };
}

export function ruleBasedExtract(normalizedQuery: string, mode: SearchMode): RuleExtractionResult {
  const words = normalizedQuery.trim().split(/\s+/).filter((w) => w.length > 1);
  const totalWordCount = words.length;
  let matchedWordCount = 0;

  const screenTypes = extractMatches(normalizedQuery, SCREEN_TYPES);
  const appCategories = extractMatches(normalizedQuery, APP_CATEGORIES);
  const platforms = extractMatches(normalizedQuery, PLATFORMS);
  const visualStyles = extractMatches(normalizedQuery, VISUAL_STYLES);
  const uiElements = extractMatches(normalizedQuery, UI_ELEMENTS);
  const flowTypes = extractMatches(normalizedQuery, FLOW_TYPES);

  matchedWordCount = Math.min(
    totalWordCount,
    screenTypes.count + appCategories.count + platforms.count +
    visualStyles.count + uiElements.count + flowTypes.count
  );

  const coverageScore = totalWordCount > 0 ? matchedWordCount / totalWordCount : 0;

  return {
    screenTypes: screenTypes.matched,
    appCategories: appCategories.matched,
    platforms: platforms.matched,
    visualStyles: visualStyles.matched,
    uiElements: uiElements.matched,
    flowTypes: flowTypes.matched,
    matchedWordCount,
    totalWordCount,
    coverageScore,
    needsAI: coverageScore < 0.8 || totalWordCount === 0,
  };
}

// ── App name detection ────────────────────────────────────────────────────────

// Detect if query is primarily an app name search (e.g. "Gojek", "apps like Tokopedia")
const APP_NAME_INDICATORS = /\b(like|similar to|from|by|apps?\s+like|screens?\s+from)\b/i;

export function detectAppNameQuery(rawQuery: string): string | null {
  const lower = rawQuery.toLowerCase();

  // "apps like X" or "similar to X" or "screens from X"
  const match = rawQuery.match(/(?:like|similar to|from|by)\s+([A-Z][a-zA-Z0-9]+)/);
  if (match) return match[1];

  // Single capitalized word that's not a known filter term — likely an app name
  const words = rawQuery.trim().split(/\s+/);
  if (words.length <= 2) {
    const capitalized = words.find((w) => /^[A-Z][a-zA-Z0-9]+$/.test(w));
    if (capitalized && !SCREEN_TYPES.includes(capitalized.toLowerCase())) {
      return capitalized;
    }
  }

  return null;
}

// ── Result limit detection ────────────────────────────────────────────────────

export function detectResultLimit(query: string): number | undefined {
  const match = query.match(/\b(?:top|show|give me|get|find)\s+(\d+)\b|\b(\d+)\s+(?:results?|screens?|apps?)\b/i);
  if (match) {
    const num = parseInt(match[1] ?? match[2], 10);
    if (Number.isFinite(num) && num > 0 && num <= 50) return num;
  }
  return undefined;
}
