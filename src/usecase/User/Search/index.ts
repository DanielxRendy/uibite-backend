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
import {
  getSearchVocabulary,
  vocabularyToPromptLines,
  validateClassification,
  ValidatedFilter,
  SearchVocabulary,
} from "../../../utils/searchVocabulary";

const VALID_MODES: SearchMode[] = ["apps", "screens", "modules"];
const MAX_QUERY_LENGTH = 200;
const RESULT_LIMIT = 30;

// Cuts repeated Gemini calls for identical (mode, query) pairs — also
// doubles as extra throttling against scripted/repeated abuse.
const RESULT_CACHE_TTL_MS = 10 * 60 * 1000;
const resultCache = new Map<string, { expiresAt: number; payload: any }>();
const cacheKey = (mode: string, query: string) => `${mode}:${query.trim().toLowerCase()}`;

function escapeRegex(input: string): string {
  // Never interpolate user-controlled text into a $regex without escaping —
  // unescaped metacharacters can both mismatch and enable ReDoS.
  return input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildAppsFilter(f: Extract<ValidatedFilter, { mode: "apps" }>, rawQuery: string) {
  const filter: Record<string, any> = { deletedAt: { $eq: null } };
  const hasStructured = f.categoryIds.length > 0 || f.tags.length > 0 || !!f.platform;

  if (f.categoryIds.length) {
    try {
      filter.category = { $in: f.categoryIds.map((id) => new Types.ObjectId(id)) };
    } catch { /* ignore */ }
  }
  if (f.tags.length) filter.tags = { $in: f.tags };
  if (f.platform) filter.platform = f.platform;

  // Only fall back to free-text matching when the AI found no real
  // vocabulary match — keeps confident structured matches from being
  // narrowed by an unrelated text search, and lets unrelated/garbage
  // queries fail closed (no match) instead of returning everything.
  if (!hasStructured) {
    const terms = (f.keywords.length ? f.keywords.join(" ") : rawQuery).trim();
    if (terms) filter.$text = { $search: terms };
  }
  return filter;
}

function buildScreensFilter(f: Extract<ValidatedFilter, { mode: "screens" }>, rawQuery: string) {
  const filter: Record<string, any> = { deletedAt: { $eq: null } };
  const hasStructured =
    f.categoryIds.length > 0 ||
    f.uiPatterns.length > 0 ||
    f.designPatterns.length > 0 ||
    !!f.funnelStage ||
    !!f.conversionRisk;

  if (f.categoryIds.length) {
    try {
      filter.category = { $in: f.categoryIds.map((id) => new Types.ObjectId(id)) };
    } catch { /* ignore */ }
  }
  if (f.uiPatterns.length) filter.uiPatterns = { $in: f.uiPatterns };
  if (f.designPatterns.length) filter["aiAnalysis.designPatterns"] = { $in: f.designPatterns };
  if (f.funnelStage) filter["aiAnalysis.funnelStage"] = f.funnelStage;
  if (f.conversionRisk) filter["aiAnalysis.conversionRisk"] = f.conversionRisk;

  if (!hasStructured) {
    const terms = (f.keywords.length ? f.keywords.join(" ") : rawQuery).trim();
    if (terms) {
      const safe = escapeRegex(terms);
      filter.$or = [
        { name: { $regex: safe, $options: "i" } },
        { description: { $regex: safe, $options: "i" } },
      ];
    }
  }
  return filter;
}

function buildModulesFilter(f: Extract<ValidatedFilter, { mode: "modules" }>, rawQuery: string) {
  const filter: Record<string, any> = { deletedAt: { $eq: null } };

  if (f.flowType) {
    filter.flowType = f.flowType;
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
  } else if (filter.mode === "screens") {
    const cat = categoryNames(filter.categoryIds);
    if (cat) parts.push(`category: ${cat}`);
    if (filter.uiPatterns.length) parts.push(`pattern: ${filter.uiPatterns.join(", ")}`);
    if (filter.designPatterns.length) parts.push(`design: ${filter.designPatterns.join(", ")}`);
    if (filter.funnelStage) parts.push(`funnel stage: ${filter.funnelStage}`);
    if (filter.conversionRisk) parts.push(`conversion risk: ${filter.conversionRisk}`);
  } else {
    if (filter.flowType) parts.push(`flow type: ${filter.flowType}`);
  }

  if (!parts.length && filter.keywords.length) {
    parts.push(`keyword match: ${filter.keywords.join(", ")}`);
  }
  if (filter.limit) parts.push(`showing top ${filter.limit}`);
  return parts;
}

const SmartSearch = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { query, mode } = req.body as { query?: unknown; mode?: unknown };

    if (typeof mode !== "string" || !VALID_MODES.includes(mode as SearchMode)) {
      return sendResponse(res, 400, false, null, "mode must be one of: apps, screens, modules");
    }
    if (typeof query !== "string" || !query.trim()) {
      return sendResponse(res, 400, false, null, "query is required");
    }

    const searchMode = mode as SearchMode;
    const trimmedQuery = query.trim().slice(0, MAX_QUERY_LENGTH);

    const key = cacheKey(searchMode, trimmedQuery);
    const cached = resultCache.get(key);
    if (cached && cached.expiresAt > Date.now()) {
      return sendResponse(res, 200, true, cached.payload, SUCCESS_GET_LIST(MODULE_NAME.SEARCH));
    }

    const vocabulary = await getSearchVocabulary(searchMode);
    const raw = await classifySearchQuery(searchMode, trimmedQuery, vocabularyToPromptLines(vocabulary));
    const validated = validateClassification(vocabulary, raw);

    // Honor an explicit count from the query (e.g. "top 3") but never let it
    // exceed the server-side ceiling — clamp rather than trust the AI-derived value.
    const resultLimit = Math.min(validated.limit ?? RESULT_LIMIT, RESULT_LIMIT);

    let results: any[];

    if (validated.mode === "apps") {
      const filter = buildAppsFilter(validated, trimmedQuery);
      const apps: any[] = await App.find(filter)
        .select("_id name category subcategory platform iconFile iconUrl description downloads rating tags color company screenshots featured trending updatedAt createdAt countries linkPlayStore linkAppStore linkWebsite")
        .populate("category", "_id name")
        .populate("subcategory", "_id name")
        .sort({ createdAt: -1 })
        .limit(resultLimit)
        .lean();

      // Attach a few representative screens per app, same shape App.GetList
      // already produces, so the existing frontend adapter/cards work as-is.
      const appIds = apps.map((a) => a._id);
      const allScreens = appIds.length > 0 ? await Screen.aggregate(buildScreensAggregation(appIds)) : [];
      const screensByAppId = allScreens.reduce((acc: any, screen: any) => {
        const id = screen.app.toString();
        if (!acc[id]) acc[id] = [];
        acc[id].push(screen);
        return acc;
      }, {});

      results = apps.map((a) => ({ ...a, screens: screensByAppId[a._id.toString()] || [] }));
    } else if (validated.mode === "screens") {
      const filter = buildScreensFilter(validated, trimmedQuery);
      results = await Screen.find(filter)
        .populate("modul", "_id name")
        .populate("app", "_id name iconUrl")
        .populate("category", "_id name")
        .sort({ createdAt: -1 })
        .limit(resultLimit)
        .lean();
    } else {
      const filter = buildModulesFilter(validated, trimmedQuery);
      results = await Modul.find(filter)
        .sort({ createdAt: -1 })
        .limit(resultLimit)
        .lean();
    }

    const payload = {
      mode: searchMode,
      results,
      interpreted: buildInterpretedSummary(validated, vocabulary),
      aiUsed: raw !== null,
    };

    resultCache.set(key, { expiresAt: Date.now() + RESULT_CACHE_TTL_MS, payload });

    return sendResponse(res, 200, true, payload, SUCCESS_GET_LIST(MODULE_NAME.SEARCH));
  } catch (e) {
    next(e);
  }
};

const SearchUsecase = { SmartSearch };
export default SearchUsecase;
