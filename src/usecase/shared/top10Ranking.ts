import App from "../../models/app";
import Screen from "../../models/screen";
import AppView from "../../models/appView";

export const getCurrentMonthRange = () => {
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const endOfMonth = new Date(
    now.getFullYear(),
    now.getMonth() + 1,
    0,
    23,
    59,
    59,
    999
  );
  return { startOfMonth, endOfMonth };
};

// Rank apps by view count within the given date range, optionally excluding some app ids.
export const getViewRankedAppIds = async (
  startOfMonth: Date,
  endOfMonth: Date,
  limit: number,
  excludeIds: any[] = []
) => {
  const match: any = { createdAt: { $gte: startOfMonth, $lte: endOfMonth } };
  if (excludeIds.length > 0) {
    match.app = { $nin: excludeIds };
  }

  const topViews = await AppView.aggregate([
    { $match: match },
    { $group: { _id: "$app", viewCount: { $sum: 1 } } },
    { $sort: { viewCount: -1 } },
    { $limit: limit },
  ]);

  const ids = topViews.map((v) => v._id);
  const viewCountMap = new Map(
    topViews.map((v) => [v._id.toString(), v.viewCount])
  );

  return { ids, viewCountMap };
};

// Get real view counts (not ranked/limited) for a specific set of app ids within a date range.
export const getViewCountsForApps = async (
  appIds: any[],
  startOfMonth: Date,
  endOfMonth: Date
) => {
  if (appIds.length === 0) return new Map<string, number>();

  const counts = await AppView.aggregate([
    {
      $match: {
        app: { $in: appIds },
        createdAt: { $gte: startOfMonth, $lte: endOfMonth },
      },
    },
    { $group: { _id: "$app", viewCount: { $sum: 1 } } },
  ]);

  return new Map(counts.map((c) => [c._id.toString(), c.viewCount]));
};

// Pad a ranking up to `limit` using apps with the most screens, excluding given ids.
export const getScreenCountPaddedAppIds = async (
  excludeIds: any[],
  limit: number
) => {
  if (limit <= 0) return [];

  const padResult = await Screen.aggregate([
    { $match: { deletedAt: { $eq: null }, app: { $nin: excludeIds } } },
    { $group: { _id: "$app", screenCount: { $sum: 1 } } },
    { $sort: { screenCount: -1 } },
    { $limit: limit },
    {
      $lookup: {
        from: "apps",
        localField: "_id",
        foreignField: "_id",
        as: "appData",
      },
    },
    { $unwind: "$appData" },
    { $match: { "appData.deletedAt": { $eq: null } } },
  ]);

  return padResult.map((r) => r._id);
};

// Fetch full app docs + up to 7 screens per app, for the given ids.
export const fetchAppsWithScreens = async (appIds: any[]) => {
  const apps = await App.find({
    _id: { $in: appIds },
    deletedAt: { $eq: null },
  })
    .populate("category", "_id name")
    .populate("subcategory", "_id name");

  const allScreens = await Screen.aggregate([
    { $match: { app: { $in: appIds }, deletedAt: { $eq: null } } },
    { $sort: { order: 1 } },
    { $group: { _id: "$app", screens: { $push: "$$ROOT" } } },
    { $project: { screens: { $slice: ["$screens", 7] } } },
    { $unwind: "$screens" },
    { $replaceRoot: { newRoot: "$screens" } },
    {
      $lookup: {
        from: "moduls",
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
    { $unwind: { path: "$modul", preserveNullAndEmptyArrays: true } },
    { $unwind: { path: "$category", preserveNullAndEmptyArrays: true } },
    {
      $project: {
        "modul._id": 1,
        "modul.name": 1,
        "category._id": 1,
        "category.name": 1,
        app: 1,
        name: 1,
        order: 1,
        image: 1,
        description: 1,
        originalName: 1,
      },
    },
  ]);

  const screensByAppId = allScreens.reduce((acc: any, screen: any) => {
    const id = screen.app.toString();
    if (!acc[id]) acc[id] = [];
    acc[id].push(screen);
    return acc;
  }, {});

  return { apps, screensByAppId };
};

// Fetch full app docs + screens for the given ids, returned in the exact order of orderedAppIds.
// Mongo's `$in` does not guarantee result order, so callers must not rely on `apps` array order —
// this helper rebuilds the array from `orderedAppIds` explicitly.
export const fetchAppsWithScreensOrdered = async (orderedAppIds: any[]) => {
  const { apps, screensByAppId } = await fetchAppsWithScreens(orderedAppIds);
  const appsMap = new Map(apps.map((a: any) => [a._id.toString(), a]));

  return orderedAppIds
    .map((id) => {
      const idStr = id.toString();
      const app: any = appsMap.get(idStr);
      if (!app) return null;
      return {
        ...(app.toObject?.() ?? app),
        screens: screensByAppId[idStr] || [],
      };
    })
    .filter(Boolean);
};
