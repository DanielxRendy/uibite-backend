import Category from "../models/category";
import Subcategory from "../models/Subcategory";
import ScreenCategory from "../models/screenCategory";
import App from "../models/app";
import Screen from "../models/screen";
import { SearchClassification, SearchMode } from "../lib/geminiSearch";
import { SCREEN_TYPE_CANONICAL, UI_ELEMENTS_CANONICAL, VISUAL_STYLE_CANONICAL } from "../lib/geminiScreen";

const DOMINANT_COLORS_CANONICAL = [
  "red", "orange", "yellow", "green", "teal", "blue",
  "indigo", "purple", "pink", "white", "black", "gray", "dark_gray", "brown",
];

const RANK_BY_CANONICAL = ["best", "fastest", "easiest", "worst"];

export interface AppsVocabulary {
  mode: "apps";
  categories: { id: string; name: string }[];
  subcategories: { id: string; name: string }[];
  platforms: string[];
  tags: string[];
  countries: string[];
  dominantColors: string[];
}

export interface ScreensVocabulary {
  mode: "screens";
  categories: { id: string; name: string }[];
  uiPatterns: string[];
  designPatterns: string[];
  funnelStages: string[];
  conversionRisks: string[];
  screenTypes: string[];
  uiElements: string[];
  visualStyles: string[];
}

export interface ModulesVocabulary {
  mode: "modules";
  flowTypes: string[];
}

export type SearchVocabulary = AppsVocabulary | ScreensVocabulary | ModulesVocabulary;

// These two are real Mongoose enums (see models/screen.ts, models/modul.ts) —
// safe to hardcode rather than querying for them.
const FUNNEL_STAGES = ["awareness", "activation", "retention", "referral", "revenue"];
const CONVERSION_RISKS = ["low", "medium", "high"];
const FLOW_TYPES = [
  "onboarding", "auth", "checkout", "home", "profile",
  "settings", "search", "payment", "discovery", "other",
];

// Free-text fields (tags, uiPatterns, designPatterns) have no schema-level
// enum and could have very high cardinality — cap how many distinct values
// we pull and hand to the LLM, ranked by frequency.
const MAX_FREE_TEXT_VALUES = 200;
const CACHE_TTL_MS = 10 * 60 * 1000;

const cache = new Map<SearchMode, { value: SearchVocabulary; expiresAt: number }>();

async function buildAppsVocabulary(): Promise<AppsVocabulary> {
  const [categories, subcategories, platforms, tagRows, countryRows] = await Promise.all([
    Category.find({ deletedAt: { $eq: null } }).select("_id name").lean(),
    Subcategory.find({ deletedAt: { $eq: null } }).select("_id name").lean(),
    App.distinct("platform", { deletedAt: { $eq: null } }),
    App.aggregate([
      { $match: { deletedAt: { $eq: null } } },
      { $unwind: "$tags" },
      { $group: { _id: "$tags", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: MAX_FREE_TEXT_VALUES },
    ]),
    App.aggregate([
      { $match: { deletedAt: { $eq: null }, countries: { $exists: true, $ne: [] } } },
      { $unwind: "$countries" },
      { $group: { _id: "$countries", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 100 },
    ]),
  ]);

  return {
    mode: "apps",
    categories: (categories as any[]).map((c) => ({ id: c._id.toString(), name: c.name })),
    subcategories: (subcategories as any[]).map((s) => ({ id: s._id.toString(), name: s.name })),
    platforms: (platforms as any[]).filter((p) => typeof p === "string" && p.trim()),
    tags: (tagRows as any[]).map((r) => r._id).filter((t) => typeof t === "string" && t.trim()),
    countries: (countryRows as any[]).map((r) => r._id).filter((c) => typeof c === "string" && c.trim()),
    dominantColors: DOMINANT_COLORS_CANONICAL,
  };
}

async function buildScreensVocabulary(): Promise<ScreensVocabulary> {
  const [categories, uiPatternRows, designPatternRows] = await Promise.all([
    ScreenCategory.find({ deletedAt: { $eq: null } }).select("_id name").lean(),
    Screen.aggregate([
      { $match: { deletedAt: { $eq: null } } },
      { $unwind: "$uiPatterns" },
      { $group: { _id: "$uiPatterns", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: MAX_FREE_TEXT_VALUES },
    ]),
    Screen.aggregate([
      { $match: { deletedAt: { $eq: null } } },
      { $unwind: "$aiAnalysis.designPatterns" },
      { $group: { _id: "$aiAnalysis.designPatterns", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: MAX_FREE_TEXT_VALUES },
    ]),
  ]);

  return {
    mode: "screens",
    categories: (categories as any[]).map((c) => ({ id: c._id.toString(), name: c.name })),
    uiPatterns: (uiPatternRows as any[]).map((r) => r._id).filter((v) => typeof v === "string" && v.trim()),
    designPatterns: (designPatternRows as any[]).map((r) => r._id).filter((v) => typeof v === "string" && v.trim()),
    funnelStages: FUNNEL_STAGES,
    conversionRisks: CONVERSION_RISKS,
    screenTypes: SCREEN_TYPE_CANONICAL as string[],
    uiElements: UI_ELEMENTS_CANONICAL,
    visualStyles: VISUAL_STYLE_CANONICAL as string[],
  };
}

function buildModulesVocabulary(): ModulesVocabulary {
  return { mode: "modules", flowTypes: FLOW_TYPES };
}

/** Cached per mode (~10 min) — rebuilt from real data, never hand-maintained. */
export async function getSearchVocabulary(mode: SearchMode): Promise<SearchVocabulary> {
  const cached = cache.get(mode);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  let value: SearchVocabulary;
  if (mode === "apps") value = await buildAppsVocabulary();
  else if (mode === "screens") value = await buildScreensVocabulary();
  else value = buildModulesVocabulary();

  cache.set(mode, { value, expiresAt: Date.now() + CACHE_TTL_MS });
  return value;
}

export function vocabularyToPromptLines(vocab: SearchVocabulary): string[] {
  if (vocab.mode === "apps") {
    return [
      `Valid category names: ${vocab.categories.map((c) => c.name).join(", ") || "(none)"}`,
      `Valid subcategory names: ${vocab.subcategories.map((s) => s.name).join(", ") || "(none)"}`,
      `Valid platform values: ${vocab.platforms.join(", ") || "(none)"}`,
      `Valid tag values: ${vocab.tags.join(", ") || "(none)"}`,
      `Valid country values: ${vocab.countries.join(", ") || "(none)"}`,
      `Valid dominantColor values: ${vocab.dominantColors.join(", ")}`,
      `Valid rankBy values: ${RANK_BY_CANONICAL.join(", ")}`,
      `Valid hasScreenTypes values (same as screenType): ${SCREEN_TYPE_CANONICAL.join(", ")}`,
      `Valid visualStyle values (dominant design style of the app screens): ${VISUAL_STYLE_CANONICAL.join(", ")}`,
    ];
  }
  if (vocab.mode === "screens") {
    return [
      `Valid category names: ${vocab.categories.map((c) => c.name).join(", ") || "(none)"}`,
      `Valid screenType values: ${vocab.screenTypes.join(", ")}`,
      `Valid uiElements values: ${vocab.uiElements.join(", ")}`,
      `Valid visualStyle values: ${vocab.visualStyles.join(", ")}`,
      `Valid uiPatterns values: ${vocab.uiPatterns.join(", ") || "(none)"}`,
      `Valid designPatterns values: ${vocab.designPatterns.join(", ") || "(none)"}`,
      `Valid funnelStage values: ${vocab.funnelStages.join(", ")}`,
      `Valid conversionRisk values: ${vocab.conversionRisks.join(", ")}`,
    ];
  }
  return [`Valid flowType values: ${vocab.flowTypes.join(", ")}`];
}

export interface ValidatedAppsFilter {
  mode: "apps";
  categoryIds: string[];
  tags: string[];
  platform?: string;
  keywords: string[];
  limit?: number;
  countries: string[];
  launchYear?: number;
  dominantColors: string[];
  hasScreenTypes: string[];
  rankBy?: "best" | "fastest" | "easiest" | "worst";
  visualStyle?: string;
}

export interface ValidatedScreensFilter {
  mode: "screens";
  categoryIds: string[];
  uiPatterns: string[];
  designPatterns: string[];
  funnelStage?: string;
  conversionRisk?: string;
  screenType?: string;
  uiElements: string[];
  visualStyle?: string;
  keywords: string[];
  limit?: number;
  ocrQuery?: string;
  rankBy?: "best" | "easiest" | "worst";
}

export interface ValidatedModulesFilter {
  mode: "modules";
  flowType?: string;
  keywords: string[];
  limit?: number;
}

export type ValidatedFilter = ValidatedAppsFilter | ValidatedScreensFilter | ValidatedModulesFilter;

const norm = (s: string) => s.trim().toLowerCase();

// Common country name aliases → canonical English name stored in DB.
// This catches abbreviations and ambiguous short forms that Gemini might emit
// even after the few-shot examples instruct it to use full names.
const COUNTRY_ALIASES: Record<string, string> = {
  "korea": "South Korea",
  "south korea": "South Korea",
  "north korea": "North Korea",
  "uk": "United Kingdom",
  "england": "United Kingdom",
  "britain": "United Kingdom",
  "great britain": "United Kingdom",
  "usa": "United States",
  "us": "United States",
  "america": "United States",
  "united states of america": "United States",
  "uae": "United Arab Emirates",
  "emirates": "United Arab Emirates",
  "russia": "Russia",
  "czech republic": "Czechia",
  "taiwan": "Taiwan",
};

function normalizeCountryCandidate(raw: string): string {
  const alias = COUNTRY_ALIASES[norm(raw)];
  return alias ?? raw;
}

/** Returns only the candidates that case-insensitively match a real allowed value. Anything else is silently dropped. */
function pickValidMany(candidates: string[] | undefined, allowed: string[]): string[] {
  if (!Array.isArray(candidates) || candidates.length === 0) return [];
  const allowedByNorm = new Map(allowed.map((a) => [norm(a), a]));
  const out: string[] = [];
  for (const c of candidates) {
    if (typeof c !== "string") continue;
    const match = allowedByNorm.get(norm(c));
    if (match && !out.includes(match)) out.push(match);
  }
  return out;
}

function pickValidOne(candidate: string | undefined, allowed: string[]): string | undefined {
  if (typeof candidate !== "string" || !candidate.trim()) return undefined;
  return allowed.find((a) => norm(a) === norm(candidate));
}

/**
 * The security/accuracy boundary: never trust Gemini's raw output. Every
 * field is intersected against real DB-derived vocabulary here — anything
 * not found (hallucinated, off-topic, or an injection attempt) is dropped
 * silently rather than erroring, so the caller always gets a safe, typed
 * filter back even from a garbage or adversarial `raw` input.
 */
export function validateClassification(
  vocab: SearchVocabulary,
  raw: SearchClassification | null
): ValidatedFilter {
  const keywords = Array.isArray(raw?.keywords)
    ? raw!.keywords.filter((k): k is string => typeof k === "string" && k.trim().length > 0).slice(0, 10)
    : [];

  // Only trust a whole number the model explicitly extracted from the query
  // (e.g. "top 3", "give me 5") — anything else (missing, fractional,
  // zero/negative, non-finite) is dropped and the caller falls back to its
  // own default cap.
  const limit =
    typeof raw?.resultLimit === "number" &&
    Number.isFinite(raw.resultLimit) &&
    Number.isInteger(raw.resultLimit) &&
    raw.resultLimit > 0
      ? raw.resultLimit
      : undefined;

  if (vocab.mode === "apps") {
    const categoryNames = pickValidMany(raw?.categoryNames, vocab.categories.map((c) => c.name));

    const launchYear =
      typeof raw?.launchYear === "number" &&
      Number.isFinite(raw.launchYear) &&
      Number.isInteger(raw.launchYear) &&
      raw.launchYear >= 1990 &&
      raw.launchYear <= new Date().getFullYear()
        ? raw.launchYear
        : undefined;

    const rankBy =
      raw?.rankBy && RANK_BY_CANONICAL.includes(raw.rankBy)
        ? (raw.rankBy as "best" | "fastest" | "easiest" | "worst")
        : undefined;

    return {
      mode: "apps",
      categoryIds: vocab.categories.filter((c) => categoryNames.includes(c.name)).map((c) => c.id),
      tags: pickValidMany(raw?.tags, vocab.tags),
      platform: pickValidOne(raw?.platform, vocab.platforms),
      keywords,
      limit,
      countries: pickValidMany(
        (raw?.countries ?? []).map(normalizeCountryCandidate),
        vocab.countries,
      ),
      launchYear,
      dominantColors: pickValidMany(raw?.dominantColors, vocab.dominantColors),
      hasScreenTypes: pickValidMany(raw?.hasScreenTypes, SCREEN_TYPE_CANONICAL as string[]),
      rankBy,
      visualStyle: pickValidOne(raw?.visualStyle, VISUAL_STYLE_CANONICAL as string[]),
    };
  }

  if (vocab.mode === "screens") {
    const categoryNames = pickValidMany(raw?.categoryNames, vocab.categories.map((c) => c.name));
    const ocrQuery =
      typeof raw?.ocrQuery === "string" && raw.ocrQuery.trim().length > 0
        ? raw.ocrQuery.trim().slice(0, 100)
        : undefined;
    const screensRankBy =
      raw?.rankBy && ["best", "easiest", "worst"].includes(raw.rankBy)
        ? (raw.rankBy as "best" | "easiest" | "worst")
        : undefined;
    return {
      mode: "screens",
      categoryIds: vocab.categories.filter((c) => categoryNames.includes(c.name)).map((c) => c.id),
      uiPatterns: pickValidMany(raw?.uiPatterns, vocab.uiPatterns),
      designPatterns: pickValidMany(raw?.designPatterns, vocab.designPatterns),
      funnelStage: pickValidOne(raw?.funnelStage, vocab.funnelStages),
      conversionRisk: pickValidOne(raw?.conversionRisk, vocab.conversionRisks),
      screenType: pickValidOne(raw?.screenType, vocab.screenTypes),
      uiElements: pickValidMany(raw?.uiElements, vocab.uiElements),
      visualStyle: pickValidOne(raw?.visualStyle, vocab.visualStyles),
      keywords,
      limit,
      ocrQuery,
      rankBy: screensRankBy,
    };
  }

  return {
    mode: "modules",
    flowType: pickValidOne(raw?.flowType, vocab.flowTypes),
    keywords,
    limit,
  };
}
