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
import {
  normalizeSynonyms,
  ruleBasedExtract,
  detectAppNameQuery,
  detectResultLimit,
} from "../../../utils/searchPreprocess";

const VALID_MODES: SearchMode[] = ["apps", "screens", "modules"];
const MAX_QUERY_LENGTH = 200;
const RESULT_LIMIT = 30;
const PROGRESSIVE_RELAX_THRESHOLD = 5;

const RESULT_CACHE_TTL_MS = 10 * 60 * 1000;
const resultCache = new Map<string, { expiresAt: number; payload: any }>();
const cacheKey = (mode: string, query: string) => `${mode}:${query.trim().toLowerCase()}`;

function escapeRegex(input: string): string {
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

  if (!hasStructured) {
    const terms = (f.keywords.length ? f.keywords.join(" ") : rawQuery).trim();
    if (terms) filter.$text = { $search: terms };
  }
  return filter;
}

function buildScreensFilter(
  f: Extract<ValidatedFilter, { mode: "screens" }>,
  rawQuery: string,
  relaxed = false
) {
  const filter: Record<string, any> = { deletedAt: { $eq: null } };
  const hasStructured =
    f.categoryIds.length > 0 ||
    f.uiPatterns.length > 0 ||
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
  if (f.uiPatterns.length) filter.uiPatterns = { $in: f.uiPatterns };
  if (f.designPatterns.length) filter["aiAnalysis.designPatterns"] = { $in: f.designPatterns };
  if (f.funnelStage) filter["aiAnalysis.funnelStage"] = f.funnelStage;
  if (f.conversionRisk) filter["aiAnalysis.conversionRisk"] = f.conversionRisk;
  if (f.screenType) filter["aiAnalysis.screenType"] = f.screenType;
  if (f.uiElements.length) filter["aiAnalysis.uiElements"] = { $in: f.uiElements };
  if (!relaxed && f.visualStyle) filter["aiAnalysis.visualStyle"] = f.visualStyle;

  // OCR targeted search — regex on extracted screenshot text
  if (f.ocrQuery) {
    filter.ocrText = { $regex: escapeRegex(f.ocrQuery), $options: "i" };
  }

  if (!hasStructured && !f.ocrQuery) {
    const terms = (f.keywords.length ? f.keywords.join(" ") : rawQuery).trim();
    if (terms) {
      filter.$text = { $search: terms };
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
    if (filter.screenType) parts.push(`screen type: ${filter.screenType}`);
    if (filter.uiElements.length) parts.push(`ui elements: ${filter.uiElements.join(", ")}`);
    if (filter.visualStyle) parts.push(`visual style: ${filter.visualStyle}`);
    if (filter.uiPatterns.length) parts.push(`pattern: ${filter.uiPatterns.join(", ")}`);
    if (filter.designPatterns.length) parts.push(`design: ${filter.designPatterns.join(", ")}`);
    if (filter.funnelStage) parts.push(`funnel stage: ${filter.funnelStage}`);
    if (filter.conversionRisk) parts.push(`conversion risk: ${filter.conversionRisk}`);
    if (filter.ocrQuery) parts.push(`on-screen text: "${filter.ocrQuery}"`);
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

    // ── STEP 1: Pre-process — normalize synonyms ──────────────────────────
    const normalizedQuery = normalizeSynonyms(rawQuery);
    const detectedLimit = detectResultLimit(rawQuery);
    const detectedAppName = detectAppNameQuery(rawQuery);

    // ── App name shortcut — bypass full pipeline ──────────────────────────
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
        classifierUsed: "rule",
      };
      if (debugMode) {
        payload._debug = { originalQuery: rawQuery, normalizedQuery, classifierUsed: "rule", coverageScore: 1, processingTimeMs: Date.now() - startTime };
      }
      resultCache.set(key, { expiresAt: Date.now() + RESULT_CACHE_TTL_MS, payload });
      return sendResponse(res, 200, true, payload, SUCCESS_GET_LIST(MODULE_NAME.SEARCH));
    }

    // ── STEP 2: Rule-based extraction ─────────────────────────────────────
    const ruleResult = ruleBasedExtract(normalizedQuery, searchMode);
    let classifierUsed: "rule" | "ai" | "hybrid" = "rule";

    // ── STEP 3: Vocabulary + AI (conditional on coverage score) ───────────
    const vocabulary = await getSearchVocabulary(searchMode);
    let raw = null;

    if (ruleResult.needsAI) {
      raw = await classifySearchQuery(searchMode, normalizedQuery, vocabularyToPromptLines(vocabulary));
      classifierUsed = raw !== null ? "hybrid" : "rule";
    }

    // Merge rule-based into AI result for screens mode
    if (searchMode === "screens" && raw !== null) {
      if (!raw.screenType && ruleResult.screenTypes.length) raw.screenType = ruleResult.screenTypes[0];
      if (!raw.visualStyle && ruleResult.visualStyles.length) raw.visualStyle = ruleResult.visualStyles[0] as any;
      if (!raw.uiElements?.length && ruleResult.uiElements.length) raw.uiElements = ruleResult.uiElements;
    } else if (searchMode === "screens" && raw === null && ruleResult.coverageScore >= 0.8) {
      // High coverage from rules — build synthetic classification
      raw = {
        screenType: ruleResult.screenTypes[0],
        visualStyle: ruleResult.visualStyles[0] as any,
        uiElements: ruleResult.uiElements,
        keywords: [],
      };
      classifierUsed = "rule";
    }

    const validated = validateClassification(vocabulary, raw);

    const resultLimit = Math.min(
      detectedLimit ?? validated.limit ?? RESULT_LIMIT,
      RESULT_LIMIT
    );

    let results: any[];

    if (validated.mode === "apps") {
      const filter = buildAppsFilter(validated, normalizedQuery);
      const apps: any[] = await App.find(filter)
        .select("_id name category subcategory platform iconFile iconUrl description downloads rating tags color company screenshots featured trending updatedAt createdAt countries linkPlayStore linkAppStore linkWebsite")
        .populate("category", "_id name")
        .populate("subcategory", "_id name")
        .sort({ createdAt: -1 })
        .limit(resultLimit)
        .lean();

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
      let filter = buildScreensFilter(validated, normalizedQuery);
      results = await Screen.find(filter)
        .populate("modul", "_id name")
        .populate("app", "_id name iconUrl")
        .populate("category", "_id name")
        .sort({ createdAt: -1 })
        .limit(resultLimit)
        .lean();

      // Progressive relaxation — if too few results, drop visualStyle filter
      if (results.length < PROGRESSIVE_RELAX_THRESHOLD && validated.visualStyle) {
        filter = buildScreensFilter(validated, normalizedQuery, true);
        results = await Screen.find(filter)
          .populate("modul", "_id name")
          .populate("app", "_id name iconUrl")
          .populate("category", "_id name")
          .sort({ createdAt: -1 })
          .limit(resultLimit)
          .lean();
      }

    } else {
      const filter = buildModulesFilter(validated, normalizedQuery);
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
        normalizedQuery,
        classifierUsed,
        coverageScore: ruleResult.coverageScore,
        ruleExtraction: {
          screenTypes: ruleResult.screenTypes,
          appCategories: ruleResult.appCategories,
          platforms: ruleResult.platforms,
          visualStyles: ruleResult.visualStyles,
          uiElements: ruleResult.uiElements,
          flowTypes: ruleResult.flowTypes,
        },
        aiRaw: raw,
        validatedFilter: validated,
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
