import { NextFunction, Request, Response } from "express";
import { Types } from "mongoose";
import App from "../../../models/app";
import Screen from "../../../models/screen";
import Modul from "../../../models/modul";
import { buildScreensAggregation } from "../App";
import { sendResponse } from "../../../utils/express";
import { MODULE_NAME } from "../../../constant/app";
import { SUCCESS_GET_LIST } from "../../../constant/message";
import { classifySearchQuery, SearchMode } from "../../../lib/geminiSearch";
import AiSearchLog from "../../../models/aiSearchLog";
import {
  getSearchVocabulary,
  vocabularyToPromptLines,
  validateClassification,
  ValidatedFilter,
  SearchVocabulary,
} from "../../../utils/searchVocabulary";
import {
  detectAppNameQuery,
  detectResultLimit,
} from "../../../utils/searchPreprocess";

const VALID_MODES: SearchMode[] = ["apps", "screens", "modules"];
const MAX_QUERY_LENGTH = 200;
const RESULT_LIMIT = 30;
const PROGRESSIVE_RELAX_THRESHOLD = 5;

// Semantically related screenTypes — when user searches one, also include siblings.
// Covers cases where apps store the same concept under different type names.
const SCREEN_TYPE_SIBLINGS: Record<string, string[]> = {
  checkout:     ["checkout", "payment", "confirmation", "receipt"],
  payment:      ["payment", "checkout", "confirmation", "receipt"],
  confirmation: ["confirmation", "receipt", "checkout", "payment"],
  receipt:      ["receipt", "confirmation", "payment", "checkout"],
  login:        ["login", "signup"],
  signup:       ["signup", "login"],
  onboarding:   ["onboarding", "splash", "permission"],
  splash:       ["splash", "onboarding"],
  home:         ["home", "feed", "dashboard"],
  feed:         ["feed", "home"],
  dashboard:    ["dashboard", "home", "chart"],
  notification: ["notification", "inbox"],
  inbox:        ["inbox", "notification"],
  filter:       ["filter", "search"],
  search:       ["search", "filter"],
  form:         ["form", "modal"],
};

// Semantically related flowTypes for modules mode.
const FLOW_TYPE_SIBLINGS: Record<string, string[]> = {
  checkout:  ["checkout", "payment"],
  payment:   ["payment", "checkout"],
  auth:      ["auth", "onboarding"],
  onboarding:["onboarding", "auth"],
  search:    ["search", "discovery"],
  discovery: ["discovery", "search"],
};

const GEMINI_PRICE_INPUT_PER_M = parseFloat(process.env.GEMINI_PRICE_INPUT ?? "0.075");
const GEMINI_PRICE_OUTPUT_PER_M = parseFloat(process.env.GEMINI_PRICE_OUTPUT ?? "0.30");

function calcCostUsd(inputTokens: number, outputTokens: number): number {
  return (inputTokens / 1_000_000) * GEMINI_PRICE_INPUT_PER_M +
         (outputTokens / 1_000_000) * GEMINI_PRICE_OUTPUT_PER_M;
}

function saveSearchLog(
  mode: string,
  query: string,
  inputTokens: number,
  outputTokens: number,
  durationMs: number,
  aiUsed: boolean
): void {
  AiSearchLog.create({
    mode,
    query,
    inputTokens,
    outputTokens,
    costUsd: calcCostUsd(inputTokens, outputTokens),
    durationMs,
    aiUsed,
  }).catch((err) => console.error("[AiSearchLog] failed to save:", err?.message));
}

const RESULT_CACHE_TTL_MS = 10 * 60 * 1000;
const resultCache = new Map<string, { expiresAt: number; payload: any }>();
const cacheKey = (mode: string, query: string) =>
  `${mode}:${query.trim().toLowerCase().replace(/\s+/g, " ")}`;

function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// ── App-level filter (country, category, platform, color, launchYear) ─────────
function buildAppLevelFilter(
  f: Extract<ValidatedFilter, { mode: "apps" }>
): { filter: Record<string, any>; hasStructured: boolean } {
  const filter: Record<string, any> = { deletedAt: { $eq: null } };
  const hasStructured =
    f.categoryIds.length > 0 ||
    f.tags.length > 0 ||
    !!f.platform ||
    f.countries.length > 0 ||
    !!f.launchYear ||
    f.dominantColors.length > 0;

  if (f.categoryIds.length) {
    try {
      filter.category = { $in: f.categoryIds.map((id) => new Types.ObjectId(id)) };
    } catch { /* ignore */ }
  }
  // Skip tags when category is already constraining — AI often duplicates
  // category keywords as tags, creating an overly strict AND filter
  if (f.tags.length && f.categoryIds.length === 0) filter.tags = { $in: f.tags };
  if (f.platform) filter.platform = f.platform;
  if (f.countries.length) filter.countries = { $in: f.countries };
  if (f.launchYear) filter.launchYear = f.launchYear;
  if (f.dominantColors.length) filter.dominantColors = { $in: f.dominantColors };

  return { filter, hasStructured };
}

// ── Screens filter ─────────────────────────────────────────────────────────────
function buildScreensFilter(
  f: Extract<ValidatedFilter, { mode: "screens" }>,
  rawQuery: string,
  relaxed = false,
  relaxedPatterns = false
) {
  const filter: Record<string, any> = { deletedAt: { $eq: null } };
  const hasStructured =
    f.categoryIds.length > 0 ||
    (!relaxedPatterns && f.uiPatterns.length > 0) ||
    f.designPatterns.length > 0 ||
    !!f.funnelStage ||
    !!f.conversionRisk ||
    !!f.screenType ||
    f.uiElements.length > 0 ||
    (!relaxed && !!f.visualStyle);

  if (f.categoryIds.length) {
    try {
      filter.category = { $in: f.categoryIds.map((id) => new Types.ObjectId(id)) };
    } catch { /* ignore */ }
  }
  if (!relaxedPatterns && f.uiPatterns.length) filter.uiPatterns = { $in: f.uiPatterns };
  if (f.designPatterns.length) filter["aiAnalysis.designPatterns"] = { $in: f.designPatterns };
  if (f.funnelStage) filter["aiAnalysis.funnelStage"] = f.funnelStage;
  if (f.conversionRisk) filter["aiAnalysis.conversionRisk"] = f.conversionRisk;
  if (f.screenType) {
    const relatedTypes = SCREEN_TYPE_SIBLINGS[f.screenType] ?? [f.screenType];
    filter["aiAnalysis.screenType"] = relatedTypes.length > 1 ? { $in: relatedTypes } : f.screenType;
  }
  if (f.uiElements.length) filter["aiAnalysis.uiElements"] = { $in: f.uiElements };
  if (!relaxed && f.visualStyle) filter["aiAnalysis.visualStyle"] = f.visualStyle;

  if (f.ocrQuery) {
    filter.ocrText = { $regex: escapeRegex(f.ocrQuery), $options: "i" };
  }

  if (!hasStructured && !f.ocrQuery) {
    const terms = (f.keywords.length ? f.keywords.join(" ") : rawQuery).trim();
    if (terms) filter.$text = { $search: terms };
  }
  return filter;
}

// ── Modules filter ─────────────────────────────────────────────────────────────
function buildModulesFilter(f: Extract<ValidatedFilter, { mode: "modules" }>, rawQuery: string) {
  const filter: Record<string, any> = { deletedAt: { $eq: null } };

  if (f.flowType) {
    const relatedFlows = FLOW_TYPE_SIBLINGS[f.flowType] ?? [f.flowType];
    filter.flowType = relatedFlows.length > 1 ? { $in: relatedFlows } : f.flowType;
    return filter;
  }

  const terms = (f.keywords.length ? f.keywords.join(" ") : rawQuery).trim();
  if (terms) {
    const safe = escapeRegex(terms);
    filter.$or = [
      { name: { $regex: safe, $options: "i" } },
      { description: { $regex: safe, $options: "i" } },
    ];
  }
  return filter;
}

// ── Narrow apps by screen type ─────────────────────────────────────────────────
async function narrowByScreenTypes(
  screenTypes: string[],
  eligibleAppIds: Types.ObjectId[] | null
): Promise<Types.ObjectId[]> {
  const query: Record<string, any> = {
    deletedAt: { $eq: null },
    "aiAnalysis.screenType": { $in: screenTypes },
  };
  if (eligibleAppIds !== null) query.app = { $in: eligibleAppIds };
  const rows = await Screen.distinct("app", query);
  return rows.map((id: any) => new Types.ObjectId(id.toString()));
}

// ── Narrow apps by visual style (via their screens) ───────────────────────────
async function narrowByVisualStyle(
  visualStyle: string,
  eligibleAppIds: Types.ObjectId[] | null
): Promise<Types.ObjectId[]> {
  const query: Record<string, any> = {
    deletedAt: { $eq: null },
    "aiAnalysis.visualStyle": visualStyle,
  };
  if (eligibleAppIds !== null) query.app = { $in: eligibleAppIds };
  const rows = await Screen.distinct("app", query);
  return rows.map((id: any) => new Types.ObjectId(id.toString()));
}

// ── Rank apps by quality score ─────────────────────────────────────────────────
async function buildRankedAppIds(
  eligibleAppIds: Types.ObjectId[] | null,
  screenTypes: string[],
  rankBy: "best" | "fastest" | "easiest" | "worst",
  limit: number
): Promise<Types.ObjectId[]> {
  const targetScreenTypes = screenTypes.length
    ? screenTypes
    : ["checkout", "payment", "onboarding", "home"];

  const baseMatch: Record<string, any> = {
    deletedAt: { $eq: null },
    "aiAnalysis.screenType": { $in: targetScreenTypes },
  };
  if (eligibleAppIds !== null && eligibleAppIds.length > 0) {
    baseMatch.app = { $in: eligibleAppIds };
  }

  if (rankBy === "fastest") {
    const rows = await Screen.aggregate([
      { $match: baseMatch },
      { $group: { _id: "$app", screenCount: { $sum: 1 } } },
      { $sort: { screenCount: 1 } },
      { $limit: limit },
    ]);
    return rows.map((r: any) => new Types.ObjectId(r._id.toString()));
  }

  const sortDir = rankBy === "worst" ? 1 : -1;
  const qualityMatch = { ...baseMatch, "aiAnalysis.generatedAt": { $ne: null as any } };

  const rows = await Screen.aggregate([
    { $match: qualityMatch },
    {
      $addFields: {
        riskScore: {
          $switch: {
            branches: [
              { case: { $eq: ["$aiAnalysis.conversionRisk", "low"] }, then: 5 },
              { case: { $eq: ["$aiAnalysis.conversionRisk", "medium"] }, then: 2 },
              { case: { $eq: ["$aiAnalysis.conversionRisk", "high"] }, then: 0 },
            ],
            default: 2,
          },
        },
        weaknessPenalty: { $size: { $ifNull: ["$aiAnalysis.weaknesses", []] } },
        accessibilityPenalty: { $size: { $ifNull: ["$aiAnalysis.accessibilityIssues", []] } },
      },
    },
    {
      $addFields: {
        qualityScore: {
          $subtract: ["$riskScore", { $add: ["$weaknessPenalty", "$accessibilityPenalty"] }],
        },
      },
    },
    { $group: { _id: "$app", avgQuality: { $avg: "$qualityScore" }, screenCount: { $sum: 1 } } },
    { $sort: { avgQuality: sortDir } },
    { $limit: limit },
  ]);

  return rows.map((r: any) => new Types.ObjectId(r._id.toString()));
}

// ── Rank screens by quality score ──────────────────────────────────────────────
async function buildRankedScreens(
  filter: Record<string, any>,
  rankBy: "best" | "easiest" | "worst",
  limit: number
): Promise<any[]> {
  const qualityMatch = { ...filter, "aiAnalysis.generatedAt": { $ne: null as any } };
  const sortDir = rankBy === "worst" ? 1 : -1;

  const ranked = await Screen.aggregate([
    { $match: qualityMatch },
    {
      $addFields: {
        riskScore: {
          $switch: {
            branches: [
              { case: { $eq: ["$aiAnalysis.conversionRisk", "low"] }, then: 5 },
              { case: { $eq: ["$aiAnalysis.conversionRisk", "medium"] }, then: 2 },
              { case: { $eq: ["$aiAnalysis.conversionRisk", "high"] }, then: 0 },
            ],
            default: 2,
          },
        },
        weaknessPenalty: { $size: { $ifNull: ["$aiAnalysis.weaknesses", []] } },
        accessibilityPenalty: { $size: { $ifNull: ["$aiAnalysis.accessibilityIssues", []] } },
      },
    },
    {
      $addFields: {
        qualityScore: {
          $subtract: ["$riskScore", { $add: ["$weaknessPenalty", "$accessibilityPenalty"] }],
        },
      },
    },
    { $sort: { qualityScore: sortDir } },
    { $limit: limit },
    { $project: { _id: 1 } },
  ]);

  const rankedIds = ranked.map((r: any) => r._id);
  if (!rankedIds.length) return [];

  const screenMap = new Map<string, any>();
  const fetched = await Screen.find({ _id: { $in: rankedIds } })
    .populate("modul", "_id name")
    .populate("app", "_id name iconUrl")
    .populate("category", "_id name")
    .lean();

  for (const s of fetched) screenMap.set((s._id as any).toString(), s);
  return rankedIds.map((id: any) => screenMap.get(id.toString())).filter(Boolean);
}

// ── Interpreted summary for frontend display ──────────────────────────────────
function buildInterpretedSummary(filter: ValidatedFilter, vocab: SearchVocabulary): string[] {
  const parts: string[] = [];

  const categoryNames = (ids: string[]) => {
    if (!ids.length || !("categories" in vocab)) return null;
    const names = vocab.categories.filter((c) => ids.includes(c.id)).map((c) => c.name);
    return names.length ? names.join(", ") : null;
  };

  if (filter.mode === "apps") {
    const cat = categoryNames(filter.categoryIds);
    if (cat) parts.push(`category: ${cat}`);
    if (filter.tags.length) parts.push(`tags: ${filter.tags.join(", ")}`);
    if (filter.platform) parts.push(`platform: ${filter.platform}`);
    if (filter.countries.length) parts.push(`country: ${filter.countries.join(", ")}`);
    if (filter.launchYear) parts.push(`launch year: ${filter.launchYear}`);
    if (filter.dominantColors.length) parts.push(`color: ${filter.dominantColors.join(", ")}`);
    if (filter.hasScreenTypes.length) parts.push(`has screen: ${filter.hasScreenTypes.join(", ")}`);
    if (filter.visualStyle) parts.push(`visual style: ${filter.visualStyle}`);
    if (filter.rankBy) parts.push(`ranked by: ${filter.rankBy}`);
  } else if (filter.mode === "screens") {
    const cat = categoryNames(filter.categoryIds);
    if (cat) parts.push(`category: ${cat}`);
    if (filter.screenType) parts.push(`screen type: ${filter.screenType}`);
    if (filter.uiElements.length) parts.push(`ui elements: ${filter.uiElements.join(", ")}`);
    if (filter.visualStyle) parts.push(`visual style: ${filter.visualStyle}`);
    if (filter.uiPatterns.length) parts.push(`pattern: ${filter.uiPatterns.join(", ")}`);
    if (filter.designPatterns.length) parts.push(`design: ${filter.designPatterns.join(", ")}`);
    if (filter.funnelStage) parts.push(`funnel stage: ${filter.funnelStage}`);
    if (filter.conversionRisk) parts.push(`conversion risk: ${filter.conversionRisk}`);
    if (filter.ocrQuery) parts.push(`on-screen text: "${filter.ocrQuery}"`);
    if (filter.rankBy) parts.push(`ranked by: ${filter.rankBy}`);
  } else {
    if (filter.flowType) parts.push(`flow type: ${filter.flowType}`);
  }

  if (!parts.length && filter.keywords.length) {
    parts.push(`keyword match: ${filter.keywords.join(", ")}`);
  }
  if (filter.limit) parts.push(`showing top ${filter.limit}`);
  return parts;
}

// ── Main handler ───────────────────────────────────────────────────────────────
const SmartSearch = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { query, mode, debug: debugParam } = req.body as {
      query?: unknown;
      mode?: unknown;
      debug?: unknown;
    };
    const debugMode = debugParam === true || debugParam === "true";
    const startTime = Date.now();

    if (typeof mode !== "string" || !VALID_MODES.includes(mode as SearchMode)) {
      return sendResponse(res, 400, false, null, "mode must be one of: apps, screens, modules");
    }
    if (typeof query !== "string" || !query.trim()) {
      return sendResponse(res, 400, false, null, "query is required");
    }

    const searchMode = mode as SearchMode;
    const rawQuery = query.trim().slice(0, MAX_QUERY_LENGTH);

    const key = cacheKey(searchMode, rawQuery);
    const cached = resultCache.get(key);
    if (cached && cached.expiresAt > Date.now()) {
      return sendResponse(res, 200, true, cached.payload, SUCCESS_GET_LIST(MODULE_NAME.SEARCH));
    }

    // ── Quick pre-checks (no AI needed) ───────────────────────────────────────
    const detectedLimit = detectResultLimit(rawQuery);
    const detectedAppName = detectAppNameQuery(rawQuery);

    // App name shortcut — bypass AI entirely
    if (detectedAppName && searchMode === "apps") {
      const appResults = await App.find({
        deletedAt: { $eq: null },
        name: { $regex: escapeRegex(detectedAppName), $options: "i" },
      })
        .select("_id name category subcategory platform iconFile iconUrl description downloads rating tags color company screenshots featured trending updatedAt createdAt")
        .populate("category", "_id name")
        .populate("subcategory", "_id name")
        .limit(RESULT_LIMIT)
        .lean();

      const appIds = appResults.map((a: any) => a._id);
      const allScreens = appIds.length > 0 ? await Screen.aggregate(buildScreensAggregation(appIds)) : [];
      const screensByAppId = allScreens.reduce((acc: any, screen: any) => {
        const id = screen.app.toString();
        if (!acc[id]) acc[id] = [];
        acc[id].push(screen);
        return acc;
      }, {});
      const results = appResults.map((a: any) => ({ ...a, screens: screensByAppId[a._id.toString()] || [] }));

      const payload: any = {
        mode: searchMode,
        results,
        interpreted: [`app name: ${detectedAppName}`],
        aiUsed: false,
        classifierUsed: "shortcut",
      };
      if (debugMode) {
        payload._debug = { originalQuery: rawQuery, classifierUsed: "shortcut", processingTimeMs: Date.now() - startTime };
      }
      resultCache.set(key, { expiresAt: Date.now() + RESULT_CACHE_TTL_MS, payload });
      return sendResponse(res, 200, true, payload, SUCCESS_GET_LIST(MODULE_NAME.SEARCH));
    }

    // ── AI Classification (always run for all queries) ─────────────────────────
    const vocabulary = await getSearchVocabulary(searchMode);
    const aiStart = Date.now();
    const { classification: raw, inputTokens, outputTokens } = await classifySearchQuery(
      searchMode,
      rawQuery,
      vocabularyToPromptLines(vocabulary)
    );
    const aiDurationMs = Date.now() - aiStart;
    const classifierUsed = raw !== null ? "ai" : "none";
    console.log('raw, inputTokens, outputTokens ',raw, inputTokens, outputTokens)

    // Fire-and-forget — do not await, never block the search response
    saveSearchLog(searchMode, rawQuery, inputTokens, outputTokens, aiDurationMs, raw !== null);

    const validated = validateClassification(vocabulary, raw);

    const resultLimit = Math.min(
      detectedLimit ?? validated.limit ?? RESULT_LIMIT,
      RESULT_LIMIT
    );

    let results: any[];

    // ── APPS mode ──────────────────────────────────────────────────────────────
    if (validated.mode === "apps") {
      const APP_SELECT = "_id name category subcategory platform iconFile iconUrl description downloads rating tags color company screenshots featured trending updatedAt createdAt countries launchYear dominantColors linkPlayStore linkAppStore linkWebsite";
      let shortCircuit = false;
      let apps: any[] = [];

      // Step 1: App-level structural filters → eligibleAppIds
      const { filter: appLevelFilter, hasStructured } = buildAppLevelFilter(validated);
      let eligibleAppIds: Types.ObjectId[] | null = null;

      if (hasStructured) {
        const matched = await App.find(appLevelFilter).select("_id").lean();
        eligibleAppIds = (matched as any[]).map((a) => new Types.ObjectId(a._id.toString()));
        if (eligibleAppIds.length === 0) shortCircuit = true;
      }

      // Step 2: Screen-type filter → narrow eligibleAppIds
      if (!shortCircuit && validated.hasScreenTypes.length > 0) {
        eligibleAppIds = await narrowByScreenTypes(validated.hasScreenTypes, eligibleAppIds);
        if (eligibleAppIds.length === 0) shortCircuit = true;
      }

      // Step 3: Visual style filter → narrow eligibleAppIds (via screen aiAnalysis)
      // Skip when rankBy is set — ranking already picks the best, adding a style
      // filter on top would over-constrain and the AI often hallucinates style for
      // ranking queries ("best apps" → visualStyle:"corporate")
      if (!shortCircuit && validated.visualStyle && !validated.rankBy) {
        eligibleAppIds = await narrowByVisualStyle(validated.visualStyle, eligibleAppIds);
        if (eligibleAppIds.length === 0) shortCircuit = true;
      }

      // Step 4: Rank or fetch
      if (!shortCircuit) {
        if (validated.rankBy) {
          const rankedIds = await buildRankedAppIds(
            eligibleAppIds,
            validated.hasScreenTypes,
            validated.rankBy,
            resultLimit
          );

          if (rankedIds.length > 0) {
            const appMap = new Map<string, any>();
            const fetched: any[] = await App.find({ _id: { $in: rankedIds } })
              .select(APP_SELECT)
              .populate("category", "_id name")
              .populate("subcategory", "_id name")
              .lean();
            for (const a of fetched) appMap.set(a._id.toString(), a);
            apps = rankedIds.map((id) => appMap.get(id.toString())).filter(Boolean);
          }
        } else if (eligibleAppIds !== null) {
          apps = await App.find({ deletedAt: { $eq: null }, _id: { $in: eligibleAppIds } })
            .select(APP_SELECT)
            .populate("category", "_id name")
            .populate("subcategory", "_id name")
            .sort({ createdAt: -1 })
            .limit(resultLimit)
            .lean();
        } else {
          // No structural filters — text search fallback
          const terms = (validated.keywords.length ? validated.keywords.join(" ") : rawQuery).trim();
          const textFilter: Record<string, any> = { deletedAt: { $eq: null } };
          if (terms) textFilter.$text = { $search: terms };
          apps = await App.find(textFilter)
            .select(APP_SELECT)
            .populate("category", "_id name")
            .populate("subcategory", "_id name")
            .sort({ createdAt: -1 })
            .limit(resultLimit)
            .lean();
        }
      }

      // ── Text search supplement ────────────────────────────────────────────────
      // When structured filter (category/country/etc.) returned fewer than a full
      // page, augment with text search on AI-extracted English keywords — keeping
      // non-category constraints (country, platform, etc.) so they still apply.
      // Skipped for ranked queries (ranking order would be lost by mixing in text results).
      if (!validated.rankBy && hasStructured && apps.length < resultLimit && validated.keywords.length > 0) {
        // Strip keywords already covered by structural filters (country, platform) so
        // MongoDB $text (which uses OR) doesn't pull in off-topic apps that merely
        // mention e.g. "china" or "android" in their description.
        const structuralWords = new Set([
          ...validated.countries.map((c) => c.toLowerCase()),
          ...(validated.platform ? [validated.platform.toLowerCase()] : []),
          "android", "ios", "iphone", "ipad", "web", "mobile",
        ]);
        const intentKeywords = validated.keywords.filter(
          (k) => !structuralWords.has(k.toLowerCase())
        );
        if (intentKeywords.length === 0) {
          // All keywords were structural — text search would return noise, skip it
        } else {
        const terms = intentKeywords.join(" ").trim();
        const textFilter: Record<string, any> = {
          deletedAt: { $eq: null },
          $text: { $search: terms },
        };

        if (validated.platform) textFilter.platform = validated.platform;
        if (validated.countries.length) textFilter.countries = { $in: validated.countries };
        if (validated.launchYear) textFilter.launchYear = validated.launchYear;
        if (validated.dominantColors.length) textFilter.dominantColors = { $in: validated.dominantColors };

        const existingIds = apps.map((a) => new Types.ObjectId(a._id.toString()));
        if (existingIds.length > 0) textFilter._id = { $nin: existingIds };

        const textApps: any[] = await App.find(textFilter)
          .select(APP_SELECT)
          .populate("category", "_id name")
          .populate("subcategory", "_id name")
          .sort({ score: { $meta: "textScore" } })
          .limit(resultLimit - apps.length)
          .lean();

        apps = [...apps, ...textApps];
        } // end intentKeywords check
      }

      const appIds = apps.map((a) => a._id);
      const allScreens = appIds.length > 0 ? await Screen.aggregate(buildScreensAggregation(appIds)) : [];
      const screensByAppId = allScreens.reduce((acc: any, screen: any) => {
        const id = screen.app.toString();
        if (!acc[id]) acc[id] = [];
        acc[id].push(screen);
        return acc;
      }, {});

      results = apps.map((a) => ({ ...a, screens: screensByAppId[a._id.toString()] || [] }));

    // ── SCREENS mode ───────────────────────────────────────────────────────────
    } else if (validated.mode === "screens") {
      if (validated.rankBy) {
        let filter = buildScreensFilter(validated, rawQuery);
        results = await buildRankedScreens(filter, validated.rankBy, resultLimit);

        if (results.length < PROGRESSIVE_RELAX_THRESHOLD && validated.visualStyle) {
          filter = buildScreensFilter(validated, rawQuery, true);
          results = await buildRankedScreens(filter, validated.rankBy, resultLimit);
        }

        if (results.length < PROGRESSIVE_RELAX_THRESHOLD && validated.uiPatterns.length > 0) {
          filter = buildScreensFilter(validated, rawQuery, true, true);
          results = await buildRankedScreens(filter, validated.rankBy, resultLimit);
        }
      } else {
        let filter = buildScreensFilter(validated, rawQuery);
        results = await Screen.find(filter)
          .populate("modul", "_id name")
          .populate("app", "_id name iconUrl")
          .populate("category", "_id name")
          .sort({ createdAt: -1 })
          .limit(resultLimit)
          .lean();

        if (results.length < PROGRESSIVE_RELAX_THRESHOLD && validated.visualStyle) {
          filter = buildScreensFilter(validated, rawQuery, true);
          results = await Screen.find(filter)
            .populate("modul", "_id name")
            .populate("app", "_id name iconUrl")
            .populate("category", "_id name")
            .sort({ createdAt: -1 })
            .limit(resultLimit)
            .lean();
        }

        if (results.length < PROGRESSIVE_RELAX_THRESHOLD && validated.uiPatterns.length > 0) {
          filter = buildScreensFilter(validated, rawQuery, true, true);
          results = await Screen.find(filter)
            .populate("modul", "_id name")
            .populate("app", "_id name iconUrl")
            .populate("category", "_id name")
            .sort({ createdAt: -1 })
            .limit(resultLimit)
            .lean();
        }
      }

    // ── MODULES mode ───────────────────────────────────────────────────────────
    } else {
      const filter = buildModulesFilter(validated, rawQuery);
      results = await Modul.find(filter)
        .sort({ createdAt: -1 })
        .limit(resultLimit)
        .lean();
    }

    const payload: any = {
      mode: searchMode,
      results,
      interpreted: buildInterpretedSummary(validated, vocabulary),
      aiUsed: raw !== null,
      classifierUsed,
    };

    if (debugMode) {
      payload._debug = {
        originalQuery: rawQuery,
        classifierUsed,
        aiRaw: raw,
        validatedFilter: validated,
        tokenUsage: { inputTokens, outputTokens, costUsd: calcCostUsd(inputTokens, outputTokens) },
        processingTimeMs: Date.now() - startTime,
      };
    }

    resultCache.set(key, { expiresAt: Date.now() + RESULT_CACHE_TTL_MS, payload });

    return sendResponse(res, 200, true, payload, SUCCESS_GET_LIST(MODULE_NAME.SEARCH));
  } catch (e) {
    next(e);
  }
};

const SearchUsecase = { SmartSearch };
export default SearchUsecase;
