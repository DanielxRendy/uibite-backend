import { NextFunction, Response } from "express";
import { MODULE_NAME } from "../../../constant/app";
import {
  ALREADY_EXIST,
  ERR_NOT_FOUND,
  SUCCESS_CREATE,
  SUCCESS_DELETE,
  SUCCESS_GET_DETAIL,
  SUCCESS_GET_LIST,
  SUCCESS_UPDATE,
} from "../../../constant/message";
import App from "../../../models/app";
import { sendResponse } from "../../../utils/express";
import { ObjectId } from "../../../utils/mongoose";
import { convertToWebp } from "../../../utils/imageConverter";
import path from "path";
import { generateAppInsights } from "../../../lib/gemini";
import { generateAppComparison } from "../../../lib/geminiAppComparison";
import { autoEnrichNewApp } from "../../../lib/appEnrich";

export const Create = async (
  data: {
    name: string;
    category: string;
    subcategory: string;
    platform: "iOS" | "Android" | "Both";
    iconUrl: string;
    description: string;
    downloads: string;
    rating: number;
    tags: string[];
    color: string;
    company: string;
    countries: string[];
    linkPlayStore: string;
    linkAppStore: string;
    linkWebsite: string;
    packageName?: string | null;
  },
  icon: any,
  screenshot: any,
  userId: string,
  res: Response,
  next: NextFunction
) => {
  try {
    const {
      name,
      category,
      subcategory,
      platform,
      iconUrl,
      description,
      downloads,
      rating,
      tags,
      color,
      company,
      countries,
      linkPlayStore,
      linkAppStore,
      linkWebsite,
      packageName,
    } = data;
    const existingName = await App.findOne({
      name: name,
      deletedAt: { $eq: null },
    });
    if (existingName) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ALREADY_EXIST(MODULE_NAME.APP)
      );
    }

    let imagesSlideUrl: string[] = [];
    for (const image of screenshot) {
      if (image) {
        const originalPath = path.join(process.cwd(), image.path);
        const webpPath = await convertToWebp(originalPath);
        const relativePath = webpPath.replace(process.cwd(), "");
        imagesSlideUrl.push(relativePath);
      }
    }

    let icons: string[] = [];
    for (const image of icon) {
      if (image) {
        const originalPath = path.join(process.cwd(), image.path);
        const webpPath = await convertToWebp(originalPath);
        const relativePath = webpPath.replace(process.cwd(), "");
        icons.push(relativePath);
      }
    }
    const order = await App.countDocuments({ deletedAt: { $eq: null } });

    const existingData = await App.create({
      name,
      category,
      subcategory,
      platform,
      iconUrl,
      description,
      downloads,
      rating,
      tags,
      color,
      company,
      countries,
      linkPlayStore,
      linkAppStore,
      linkWebsite,
      packageName,
      iconFile: icons[0],
      screenshots: imagesSlideUrl,
      order,
      createdAt: new Date(),
      createdBy: userId,
    });

    // Fire-and-forget: generate AI insights in background after response
    const appId = existingData._id.toString();
    const categoryName = category;
    setImmediate(async () => {
      try {
        const insights = await generateAppInsights(name, categoryName);
        if (!insights) return;

        const competitorDocs = await App.find({
          name: { $in: insights.competitors.map((n) => new RegExp(`^${n}$`, "i")) },
          deletedAt: { $eq: null },
          _id: { $ne: appId },
        }).select("_id");

        const competitorIds = competitorDocs.map((d) => d._id);

        await App.findByIdAndUpdate(appId, {
          competitors: competitorIds,
          aiInsights: {
            coreStrength: insights.core_strength,
            coreWeakness: insights.core_weakness,
            positioning: insights.positioning,
            strategicInsight: insights.strategic_insight,
            finalSummary: insights.final_summary,
            keyMarkets: insights.key_markets,
            uxPrinciples: insights.ux_principles,
            monetizationModel: insights.monetization_model,
            strategicTakeaways: insights.strategic_takeaways,
            marketReality: {
              metrics: insights.market_reality.metrics,
              behavioralInsight: insights.market_reality.behavioral_insight,
              insight: insights.market_reality.insight,
            },
            marketingSystem: {
              branding: insights.marketing_system.branding,
              growth: insights.marketing_system.growth,
              monetizationApproach: insights.marketing_system.monetization_approach,
              distribution: insights.marketing_system.distribution,
            },
            uxProblems: insights.ux_problems,
            marketSpecificInsight: insights.market_specific_insight,
            generatedAt: new Date(),
          },
        });

        // Bidirectional sync: add this app to each competitor's list
        if (competitorIds.length > 0) {
          await App.updateMany(
            { _id: { $in: competitorIds } },
            { $addToSet: { competitors: appId } }
          );
        }

        console.log(`[AI] Insights generated for app: ${name} (${competitorIds.length} competitor(s) synced)`);
      } catch (err) {
        console.error(`[AI] Failed to generate insights for app: ${name}`, err);
      }

      // Auto-enrich: dominantColors + launchYear + tags
      try {
        const appDoc = await App.findById(appId).populate("category", "name").lean();
        const catName = (appDoc as any)?.category?.name ?? "";
        await autoEnrichNewApp(appId, {
          name,
          description,
          company,
          platform,
          categoryName: catName,
          tags,
          iconPath: icons[0] ?? "",
          launchYear: undefined,
        });
      } catch (err: any) {
        console.error(`[AppEnrich] Failed for app: ${name}`, err?.message);
      }
    });

    return sendResponse(
      res,
      200,
      true,
      existingData,
      SUCCESS_CREATE(MODULE_NAME.APP)
    );
  } catch (e) {
    next(e);
  }
};

const Update = async (
  appId: string,
  data: {
    name: string;
    category: string;
    subcategory: string;
    platform: "iOS" | "Android" | "Both";
    iconUrl: string;
    description: string;
    downloads: string;
    rating: number;
    tags: string[];
    color: string;
    company: string;
    oldScreenshot: string[];
    oldIcon: string;
    countries: string[];
    linkPlayStore: string;
    linkAppStore: string;
    linkWebsite: string;
    packageName?: string | null;
  },
  icon: any,
  screenshot: any,
  userId: string,
  res: Response,
  next: NextFunction
) => {
  try {
    const {
      name,
      category,
      subcategory,
      platform,
      iconUrl,
      oldScreenshot,
      description,
      downloads,
      rating,
      tags,
      color,
      company,
      oldIcon,
      countries,
      linkPlayStore,
      linkAppStore,
      linkWebsite,
      packageName,
    } = data;
    const existingData = await App.findById(appId);
    if (!existingData) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.APP)
      );
    }

    const existingName = await App.findOne({
      _id: { $ne: appId },
      name: name,
      deletedAt: { $eq: null },
    });

    if (existingName) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ALREADY_EXIST(MODULE_NAME.APP)
      );
    }

    const imagesUrl: string[] = [];
    if (screenshot) {
      for (const image of screenshot) {
        if (image.path) {
          const originalPath = path.join(process.cwd(), image.path);
          const webpPath = await convertToWebp(originalPath);
          const relativePath = webpPath.replace(process.cwd(), "");
          imagesUrl.push(relativePath);
        }
      }
    }

    const iconsUrl: string[] = [];
    if (icon) {
      for (const image of icon) {
        if (image.path) {
          const originalPath = path.join(process.cwd(), image.path);
          const webpPath = await convertToWebp(originalPath);
          const relativePath = webpPath.replace(process.cwd(), "");
          iconsUrl.push(relativePath);
        }
      }
    }

    let fixScreenshot: string[] = [];
    if (oldScreenshot) {
      fixScreenshot = oldScreenshot;
    } else {
      fixScreenshot = [...existingData.screenshots];
    }
    fixScreenshot = [...fixScreenshot, ...imagesUrl];

    let fixIcon: string[] = [];
    if (oldIcon) {
      fixIcon = [oldIcon];
    } else {
      fixIcon = [...iconsUrl];
    }
    fixIcon = [...fixIcon];

    existingData.name = name;
    existingData.category = category as any;
    existingData.subcategory = subcategory as any;
    existingData.platform = platform;
    existingData.iconUrl = iconUrl;
    existingData.description = description;
    existingData.downloads = downloads;
    existingData.rating = rating;
    existingData.tags = tags;
    existingData.color = color;
    existingData.linkPlayStore = linkPlayStore;
    existingData.linkAppStore = linkAppStore;
    existingData.linkWebsite = linkWebsite;
    existingData.company = company;
    existingData.countries = countries;
    if (packageName !== undefined) {
      existingData.packageName = packageName;
    }
    existingData.screenshots = fixScreenshot;
    existingData.iconFile = fixIcon[0];
    existingData.updatedAt = new Date();
    existingData.updatedBy = ObjectId(userId);

    await existingData.save();

    return sendResponse(
      res,
      200,
      true,
      existingData,
      SUCCESS_UPDATE(MODULE_NAME.APP)
    );
  } catch (e) {
    next(e);
  }
};

const Delete = async (
  appId: string,
  userId: string,
  res: Response,
  next: NextFunction
) => {
  try {
    const existingData = await App.findOne({
      _id: appId,
      deletedAt: { $eq: null },
    });
    if (!existingData) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.APP)
      );
    }

    existingData.deletedAt = new Date();
    existingData.deletedBy = ObjectId(userId);
    await existingData.save();
    return sendResponse(res, 200, true, null, SUCCESS_DELETE(MODULE_NAME.APP));
  } catch (e) {
    next(e);
  }
};

const GetById = async (id: string, res: Response, next: NextFunction) => {
  try {
    const existingData = await App.findOne({
      _id: id,
      deletedAt: { $eq: null },
    })
      .populate("category", "_id name")
      .populate("subcategory", "_id name");
    if (!existingData) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.APP)
      );
    }

    return sendResponse(
      res,
      200,
      true,
      existingData,
      SUCCESS_GET_DETAIL(MODULE_NAME.APP)
    );
  } catch (e) {
    next(e);
  }
};

const GetList = async (res: Response, next: NextFunction) => {
  try {
    const detailData = await App.find({
      deletedAt: { $eq: null },
    })
      .sort({ order: 1, createdAt: -1 })
      .populate("category", "_id name")
      .populate("subcategory", "_id name");

    return sendResponse(
      res,
      200,
      true,
      detailData,
      SUCCESS_GET_LIST(MODULE_NAME.APP)
    );
  } catch (e) {
    next(e);
  }
};

// Lightweight list for the App Management table — only fields the table
// actually renders, skipping heavy AI-generated fields (aiInsights,
// aiComparison, competitors). Kept separate from GetList so existing
// consumers (Top10/Component/FlowDiagram/Screenshot pickers) are untouched.
const GetListTable = async (res: Response, next: NextFunction) => {
  try {
    const detailData = await App.find({
      deletedAt: { $eq: null },
    })
      .select(
        "name category subcategory platform iconUrl iconFile screenshots description downloads rating tags color company countries linkPlayStore linkAppStore linkWebsite packageName updatedAt order"
      )
      .sort({ order: 1, createdAt: -1 })
      .populate("category", "_id name")
      .populate("subcategory", "_id name")
      .lean();

    return sendResponse(
      res,
      200,
      true,
      detailData,
      SUCCESS_GET_LIST(MODULE_NAME.APP)
    );
  } catch (e) {
    next(e);
  }
};

const CompareApp = async (
  appId: string,
  res: Response,
  next: NextFunction
) => {
  try {
    const app = await App.findOne({ _id: appId, deletedAt: { $eq: null } })
      .populate("competitors", "_id name aiInsights");

    if (!app) {
      return sendResponse(res, 400, false, null, ERR_NOT_FOUND(MODULE_NAME.APP));
    }

    const competitors = (app.competitors as any[]).map((c: any) => ({
      name: c.name,
      positioning: c.aiInsights?.positioning ?? undefined,
      coreStrength: c.aiInsights?.coreStrength ?? undefined,
    }));

    const comparison = await generateAppComparison(
      app.name,
      (app as any).aiInsights?.finalSummary ?? "",
      (app as any).aiInsights?.positioning ?? "",
      competitors
    );

    if (!comparison) {
      return sendResponse(res, 500, false, null, "AI comparison generation failed");
    }

    const aiComparison = {
      verdict: comparison.verdict,
      marketPosition: comparison.market_position,
      uniqueDifferentiators: comparison.unique_differentiators,
      competitiveAdvantages: comparison.competitive_advantages,
      competitiveWeaknesses: comparison.competitive_weaknesses,
      opportunities: comparison.opportunities,
      threats: comparison.threats,
      competitorInsights: comparison.competitor_insights,
      generatedAt: new Date(),
    };

    await App.findByIdAndUpdate(appId, { aiComparison });

    return sendResponse(res, 200, true, aiComparison, "Competitor comparison generated");
  } catch (e) {
    next(e);
  }
};

const UpdateOrder = async (
  data: {
    apps: {
      id: string;
      order: number;
    }[];
  },
  userId: string,
  res: Response,
  next: NextFunction
) => {
  try {
    const { apps } = data;
    if (!apps || apps.length === 0) {
      return sendResponse(res, 400, false, null, "No apps to update");
    }

    const orders = apps.map((a) => a.order);
    if (orders.some((o) => o < 0)) {
      return sendResponse(
        res,
        400,
        false,
        null,
        "Order number cannot be negative"
      );
    }

    const appIds = apps.map((a) => a.id);

    const existingApps = await App.find({
      _id: { $in: appIds },
      deletedAt: { $eq: null },
    });

    if (existingApps.length !== appIds.length) {
      const foundIds = existingApps.map((a) => a._id.toString());
      const notFoundIds = appIds.filter((id) => !foundIds.includes(id));
      return sendResponse(
        res,
        400,
        false,
        { notFoundIds },
        `Apps not found: ${notFoundIds.join(", ")}`
      );
    }

    for (const app of apps) {
      const existing = await App.findById(app.id);
      if (existing) {
        existing.order = app.order;
        existing.updatedAt = new Date();
        existing.updatedBy = ObjectId(userId);
        await existing.save();
      }
    }

    return sendResponse(
      res,
      200,
      true,
      { updatedCount: existingApps.length },
      SUCCESS_UPDATE(MODULE_NAME.APP)
    );
  } catch (e) {
    next(e);
  }
};

const AppUsecase = {
  Create,
  Delete,
  GetById,
  GetList,
  GetListTable,
  Update,
  CompareApp,
  UpdateOrder,
};
export default AppUsecase;
