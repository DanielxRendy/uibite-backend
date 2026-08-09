import { NextFunction, Request, Response } from "express";
import User from "../../../models/user";
import { MODULE_NAME } from "../../../constant/app";
import {
  ERR_NOT_FOUND,
  SUCCESS_GET_DETAIL,
  SUCCESS_GET_LIST,
} from "../../../constant/message";
import App from "../../../models/app";
import Screen from "../../../models/screen";
import AppLike from "../../../models/appLike";
import AppView from "../../../models/appView";
import Top10Config, {
  TOP10_CONFIG_SINGLETON_KEY,
} from "../../../models/top10Config";
import { sendResponse } from "../../../utils/express";
import { PipelineStage, SortOrder, Types } from "mongoose";
import { isUserPro } from "../../../utils/subscriptionHelper";
import { checkFreeAppAccess, FREE_APPS_PER_MONTH } from "../../../utils/freeAppAccess";
import {
  getCurrentMonthRange,
  getViewRankedAppIds,
  getViewCountsForApps,
  getScreenCountPaddedAppIds,
  fetchAppsWithScreensOrdered,
} from "../../shared/top10Ranking";

const GetById = async (
  req: Request | any,
  id: string,
  res: Response,
  next: NextFunction
) => {
  try {
    let userId: any = null;
    const token = req.headers["screenboard-token"] || req.headers.authorization;
    const user = token ? await User.findOne({ token }) : null;
    if (user) {
      userId = user._id;
    }

    // Requests coming through the Figma plugin route already passed
    // isPluginAuth (active subscription required) — never quota-limit those.
    // Admins browsing the public site shouldn't be capped either.
    const isPluginRequest = Boolean(req.user?.id);
    const isAdmin = user?.userType === "administrator";

    if (!isPluginRequest && !isAdmin) {
      // Unauthenticated users can only access apps within the top 12 featured OR top 10 curated
      if (!userId) {
        const [top12, top10Config] = await Promise.all([
          App.find({ deletedAt: { $eq: null } })
            .sort({ order: 1, createdAt: -1 })
            .limit(12)
            .select("_id")
            .lean(),
          Top10Config.findOne({ key: TOP10_CONFIG_SINGLETON_KEY })
            .select("mode manualApps")
            .lean(),
        ]);

        const allowedIds = new Set(top12.map((a) => a._id.toString()));

        if (top10Config) {
          if (top10Config.mode === "manual" && top10Config.manualApps?.length) {
            top10Config.manualApps.forEach((a: any) => {
              if (a.app) allowedIds.add(a.app.toString());
            });
          } else {
            const { startOfMonth, endOfMonth } = getCurrentMonthRange();
            const { ids } = await getViewRankedAppIds(startOfMonth, endOfMonth, 10);
            ids.forEach((appId) => allowedIds.add(appId.toString()));
          }
        }

        if (!allowedIds.has(id)) {
          return sendResponse(res, 403, false, null, "NOT_IN_PREVIEW");
        }
      }

      const isPro = await isUserPro(userId);

      if (!isPro) {
        const anonId = req.headers["x-anon-id"];
        const identityKey = userId
          ? `user:${userId}`
          : typeof anonId === "string" && anonId
          ? `anon:${anonId}`
          : null;

        // No stable identity to track (e.g. direct API call without our
        // frontend's anon-id header) — fail open rather than collapse
        // every untracked caller into one shared bucket.
        if (identityKey) {
          const allowed = await checkFreeAppAccess(identityKey, id);
          if (!allowed) {
            const blockedApp: any = await App.findOne({ _id: id, deletedAt: { $eq: null } })
              .select("name iconFile iconUrl");

            return sendResponse(
              res,
              403,
              false,
              {
                blocked: true,
                limit: FREE_APPS_PER_MONTH,
                app: blockedApp
                  ? { name: blockedApp.name, iconFile: blockedApp.iconFile, iconUrl: blockedApp.iconUrl }
                  : null,
              },
              "APP_LIMIT_REACHED"
            );
          }
        }
      }
    }

    const existingData: any = await App.findOne({
      _id: id,
      deletedAt: { $eq: null },
    })
      .populate("category", "_id name")
      .populate("subcategory", "_id name")
      .populate("competitors", "_id name iconFile iconUrl");
    if (!existingData) {
      return sendResponse(
        res,
        400,
        false,
        null,
        ERR_NOT_FOUND(MODULE_NAME.APP)
      );
    }

    const listScreensByApp = await Screen.find({
      app: existingData._id,
      deletedAt: { $eq: null },
    })
      .populate("modul", "_id name")
      .populate("app", "_id name")
      .populate("category", "_id name");

    // Check if user has liked this app
    let isLiked = false;
    if (userId) {
      const appLike = await AppLike.findOne({
        user: userId,
        app: existingData._id,
        deletedAt: { $eq: null },
      });
      isLiked = !!appLike;
    }

    const result = {
      ...(existingData.toObject?.() ?? existingData),
      screens: listScreensByApp,
      isLiked,
    };

    return sendResponse(
      res,
      200,
      true,
      result,
      SUCCESS_GET_DETAIL(MODULE_NAME.APP)
    );
  } catch (e) {
    next(e);
  }
};

const SORT_MAP: Record<string, Record<string, SortOrder>> = {
  featured: { order: 1, createdAt: -1 },
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  "a-z": { name: 1 },
  "z-a": { name: -1 },
};

export const buildScreensAggregation = (appIds: any[]): PipelineStage[] => [
  { $match: { app: { $in: appIds }, deletedAt: { $eq: null } } },
  { $sort: { order: 1 } },
  {
    $project: {
      app: 1, name: 1, originalName: 1, image: 1,
      description: 1, order: 1, category: 1, modul: 1,
    },
  },
  { $group: { _id: "$app", screens: { $push: "$$ROOT" } } },
  { $project: { screens: { $slice: ["$screens", 7] } } },
  { $unwind: "$screens" },
  { $replaceRoot: { newRoot: "$screens" } },
  { $lookup: { from: "moduls", localField: "modul", foreignField: "_id", as: "modul" } },
  { $lookup: { from: "screencategories", localField: "category", foreignField: "_id", as: "category" } },
  { $unwind: { path: "$modul", preserveNullAndEmptyArrays: true } },
  { $unwind: { path: "$category", preserveNullAndEmptyArrays: true } },
  {
    $project: {
      "modul._id": 1, "modul.name": 1,
      "category._id": 1, "category.name": 1,
      app: 1, name: 1, order: 1, image: 1, description: 1, originalName: 1,
    },
  },
];

const GetList = async (
  req: Request,
  res: Response,
  next: NextFunction,
  isFigmaPlugin?: boolean
) => {
  try {
    const token = req.headers["screenboard-token"] || req.headers.authorization;
    let isUserAuthenticated = isFigmaPlugin ?? false;
    let userId: any = null;

    if (!isUserAuthenticated && token) {
      const user = await User.findOne({ token }).select("_id").lean();
      if (user) {
        isUserAuthenticated = true;
        userId = user._id;
      }
    }

    // Unauthenticated: return top 12 featured apps only; search is constrained within those 12
    if (!isUserAuthenticated) {
      const { q: unauthQ } = req.query as Record<string, string>;
      const APP_SELECT = "_id name category subcategory platform iconFile iconUrl description downloads rating tags color company screenshots featured trending updatedAt createdAt countries linkPlayStore linkAppStore linkWebsite order";

      let listData: any[];

      if (unauthQ && unauthQ.trim()) {
        // Two-step: get top 12 IDs first, then search within them
        const top12 = await App.find({ deletedAt: { $eq: null } })
          .sort({ order: 1, createdAt: -1 })
          .limit(12)
          .select("_id")
          .lean();

        const top12Ids = top12.map((a) => a._id);
        const escaped = unauthQ.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const regex = new RegExp(escaped, "i");

        listData = await App.find({
          deletedAt: { $eq: null },
          _id: { $in: top12Ids },
          $or: [{ name: regex }, { company: regex }, { tags: regex }],
        })
          .sort({ order: 1, createdAt: -1 })
          .select(APP_SELECT)
          .populate("category", "_id name")
          .populate("subcategory", "_id name")
          .lean();
      } else {
        listData = await App.find({ deletedAt: { $eq: null } })
          .sort({ order: 1, createdAt: -1 })
          .limit(12)
          .select(APP_SELECT)
          .populate("category", "_id name")
          .populate("subcategory", "_id name")
          .lean();
      }

      const appIds = listData.map((d) => d._id);
      const allScreens = await Screen.aggregate(buildScreensAggregation(appIds));
      const screensByAppId = allScreens.reduce((acc: any, screen: any) => {
        const id = screen.app.toString();
        if (!acc[id]) acc[id] = [];
        acc[id].push(screen);
        return acc;
      }, {});

      const result = listData.map((d) => ({
        ...d,
        screens: screensByAppId[d._id.toString()] || [],
        isLiked: false,
      }));

      return sendResponse(res, 200, true, {
        apps: result,
        pagination: { total: result.length, page: 1, limit: 12, totalPages: 1, hasMore: false },
      }, SUCCESS_GET_LIST(MODULE_NAME.APP));
    }

    // Authenticated: full search + pagination
    const {
      q,
      page = "1",
      limit: limitStr = "20",
      category,
      subcategory,
      countries,
      sort,
    } = req.query as Record<string, string>;

    const pageNum = Math.max(1, parseInt(page) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limitStr) || 20));
    const skip = (pageNum - 1) * limitNum;

    // Build MongoDB filter
    const filter: Record<string, any> = { deletedAt: { $eq: null } };

    if (q && q.trim()) {
      // Substring match (case-insensitive) instead of $text — $text only
      // matches whole indexed words/stems, so a partial query like "Sp"
      // would never match "Spotify".
      const escaped = q.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(escaped, "i");
      filter.$or = [{ name: regex }, { company: regex }, { tags: regex }];
    }

    if (category) {
      const ids = category.split(",").filter(Boolean);
      if (ids.length > 0) {
        try {
          filter.category = { $in: ids.map((id) => new Types.ObjectId(id)) };
        } catch { /* invalid ObjectId — ignore */ }
      }
    }

    if (subcategory) {
      const ids = subcategory.split(",").filter(Boolean);
      if (ids.length > 0) {
        try {
          filter.subcategory = { $in: ids.map((id) => new Types.ObjectId(id)) };
        } catch { /* invalid ObjectId — ignore */ }
      }
    }

    if (countries) {
      const list = countries.split(",").filter(Boolean);
      if (list.length > 0) filter.countries = { $in: list };
    }

    const sortQuery = SORT_MAP[sort] ?? SORT_MAP.featured;

    const [listData, total] = await Promise.all([
      App.find(filter)
        .sort(sortQuery)
        .skip(skip)
        .limit(limitNum)
        .select("_id name category subcategory platform iconFile iconUrl description downloads rating tags color company screenshots featured trending updatedAt createdAt countries linkPlayStore linkAppStore linkWebsite order")
        .populate("category", "_id name")
        .populate("subcategory", "_id name")
        .lean(),
      App.countDocuments(filter),
    ]);

    const appIds = listData.map((d) => d._id);

    const [allScreens, appLikes] = await Promise.all([
      appIds.length > 0 ? Screen.aggregate(buildScreensAggregation(appIds)) : Promise.resolve([]),
      userId
        ? AppLike.find({ user: userId, app: { $in: appIds }, deletedAt: { $eq: null } }).select("app").lean()
        : Promise.resolve([]),
    ]);

    const screensByAppId = allScreens.reduce((acc: any, screen: any) => {
      const id = screen.app.toString();
      if (!acc[id]) acc[id] = [];
      acc[id].push(screen);
      return acc;
    }, {});

    const likedAppIds = new Set<string>((appLikes as any[]).map((l) => l.app.toString()));

    const result = listData.map((d) => ({
      ...d,
      screens: screensByAppId[d._id.toString()] || [],
      isLiked: likedAppIds.has(d._id.toString()),
    }));

    return sendResponse(res, 200, true, {
      apps: result,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum),
        hasMore: pageNum * limitNum < total,
      },
    }, SUCCESS_GET_LIST(MODULE_NAME.APP));
  } catch (e) {
    next(e);
  }
};

const GetCountries = async (res: Response, next: NextFunction) => {
  try {
    const result = await App.aggregate([
      { $match: { deletedAt: { $eq: null } } },
      { $unwind: "$countries" },
      { $group: { _id: "$countries" } },
      { $sort: { _id: 1 } },
      { $project: { _id: 0, name: "$_id" } },
    ]);
    const countries = result.map((r) => r.name).filter(Boolean);
    return sendResponse(res, 200, true, countries, SUCCESS_GET_LIST("Countries"));
  } catch (e) {
    next(e);
  }
};

const GetListFavorite = async (
  userId: string,
  res: Response,
  next: NextFunction
) => {
  try {
    // Get all apps that user has liked
    const likedApps = await AppLike.find({
      user: userId,
      deletedAt: { $eq: null },
    }).select("app");

    // Extract app IDs
    const appIds = likedApps.map((like: any) => like.app);

    // If user has no favorites, return empty array
    if (appIds.length === 0) {
      return sendResponse(
        res,
        200,
        true,
        [],
        SUCCESS_GET_LIST(MODULE_NAME.APP)
      );
    }

    // Get the apps details
    let listData: any = await App.find({
      _id: { $in: appIds },
      deletedAt: { $eq: null },
    })
      .populate("category", "_id name")
      .populate("subcategory", "_id name");

    // Batch query: Get all screens for all apps in one query
    // Get 5 screens per app
    const allScreens = await Screen.aggregate([
      {
        $match: {
          app: { $in: appIds },
          deletedAt: { $eq: null },
        },
      },
      {
        $sort: { createdAt: -1 }, // Urutkan sesuai kebutuhan (misal: yang terbaru dulu)
      },
      {
        $group: {
          _id: "$app",
          screens: { $push: "$$ROOT" },
        },
      },
      {
        $project: {
          screens: { $slice: ["$screens", 7] }, // Ambil 5 screen pertama per app
        },
      },
      {
        $unwind: "$screens", // Kembalikan ke format flat
      },
      {
        $replaceRoot: { newRoot: "$screens" }, // Jadikan screens sebagai root document
      },
      {
        $lookup: {
          from: "moduls", // Nama collection untuk modul
          localField: "modul",
          foreignField: "_id",
          as: "modul",
        },
      },
      {
        $lookup: {
          from: "screencategories",
          localField: "category",
          foreignField: "_id",
          as: "category",
        },
      },
      {
        $unwind: { path: "$modul", preserveNullAndEmptyArrays: true },
      },
      {
        $unwind: { path: "$category", preserveNullAndEmptyArrays: true },
      },
      {
        $project: {
          // Project hanya field yang dibutuhkan
          "modul._id": 1,
          "modul.name": 1,
          "category._id": 1,
          "category.name": 1,
          // Tambahkan field lain dari Screen yang Anda butuhkan
          app: 1,
          name: 1,
          order: 1,
          image: 1,
          description: 1,
          originalName: 1,
        },
      },
    ]);

    // Group screens by app ID for O(1) lookup
    const screensByAppId = allScreens.reduce((acc: any, screen: any) => {
      const appId = screen.app.toString();
      if (!acc[appId]) {
        acc[appId] = [];
      }
      acc[appId].push(screen);
      return acc;
    }, {});

    // Map the results without additional queries
    const result = listData.map((d: any) => {
      const appId = d._id.toString();
      return {
        ...(d.toObject?.() ?? d),
        screens: screensByAppId[appId] || [],
        isLiked: true, // All apps in this list are liked by the user
      };
    });

    return sendResponse(
      res,
      200,
      true,
      result,
      SUCCESS_GET_LIST(MODULE_NAME.APP)
    );
  } catch (e) {
    next(e);
  }
};

const TrackView = async (appId: string, res: Response, next: NextFunction) => {
  try {
    await AppView.create({ app: appId });
    return sendResponse(res, 200, true, null, "View tracked");
  } catch (e) {
    next(e);
  }
};

const GetTop10Month = async (res: Response, next: NextFunction) => {
  try {
    const TOP = 10;
    const { startOfMonth, endOfMonth } = getCurrentMonthRange();

    const config = await Top10Config.findOne({
      key: TOP10_CONFIG_SINGLETON_KEY,
    });

    if (!config || config.mode === "auto") {
      // Step 1: top viewed apps this month
      const { ids: viewedIds, viewCountMap } = await getViewRankedAppIds(
        startOfMonth,
        endOfMonth,
        TOP
      );

      // Step 2: if < TOP, pad with apps that have the most screens (exclude already included)
      const padIds = await getScreenCountPaddedAppIds(
        viewedIds,
        TOP - viewedIds.length
      );

      const allIds = [...viewedIds, ...padIds];
      if (allIds.length === 0) {
        return sendResponse(
          res,
          200,
          true,
          [],
          SUCCESS_GET_LIST(MODULE_NAME.APP)
        );
      }

      // Step 3: fetch full app data + screens, in ranked order
      const apps = await fetchAppsWithScreensOrdered(allIds);
      const appsMap = new Map(apps.map((a: any) => [a._id.toString(), a]));

      const result = allIds
        .map((id) => {
          const app: any = appsMap.get(id.toString());
          if (!app) return null;
          return {
            ...app,
            viewCount: viewCountMap.get(id.toString()) ?? 0,
          };
        })
        .filter(Boolean);

      return sendResponse(
        res,
        200,
        true,
        result,
        SUCCESS_GET_LIST(MODULE_NAME.APP)
      );
    }

    // Manual mode: admin-curated apps first (in rank order), padded with traffic ranking.
    const rankedManualIds = [...config.manualApps]
      .sort((a, b) => a.rank - b.rank)
      .map((entry) => entry.app);

    // Drop any deleted/missing apps, preserving the config's rank order, before computing padding.
    const existingApps = await App.find({
      _id: { $in: rankedManualIds },
      deletedAt: { $eq: null },
    }).select("_id");
    const existingIdSet = new Set(existingApps.map((a) => a._id.toString()));
    const manualIds = rankedManualIds
      .filter((id: any) => existingIdSet.has(id.toString()))
      .slice(0, TOP);

    const needed = TOP - manualIds.length;
    let viewPadIds: any[] = [];
    let screenPadIds: any[] = [];
    if (needed > 0) {
      const { ids } = await getViewRankedAppIds(
        startOfMonth,
        endOfMonth,
        needed,
        manualIds
      );
      viewPadIds = ids;

      if (viewPadIds.length < needed) {
        screenPadIds = await getScreenCountPaddedAppIds(
          [...manualIds, ...viewPadIds],
          needed - viewPadIds.length
        );
      }
    }

    const allIds = [...manualIds, ...viewPadIds, ...screenPadIds];
    if (allIds.length === 0) {
      return sendResponse(
        res,
        200,
        true,
        [],
        SUCCESS_GET_LIST(MODULE_NAME.APP)
      );
    }

    const manualViewCountMap = await getViewCountsForApps(
      manualIds,
      startOfMonth,
      endOfMonth
    );

    const apps = await fetchAppsWithScreensOrdered(allIds);
    const appsMap = new Map(apps.map((a: any) => [a._id.toString(), a]));

    const result = allIds
      .map((id) => {
        const app: any = appsMap.get(id.toString());
        if (!app) return null;
        const viewCount = manualViewCountMap.get(id.toString()) ?? 0;
        return { ...app, viewCount };
      })
      .filter(Boolean);

    return sendResponse(
      res,
      200,
      true,
      result,
      SUCCESS_GET_LIST(MODULE_NAME.APP)
    );
  } catch (e) {
    next(e);
  }
};

const AppUsecase = {
  GetById,
  GetList,
  GetListFavorite,
  GetCountries,
  TrackView,
  GetTop10Month,
};
export default AppUsecase;
