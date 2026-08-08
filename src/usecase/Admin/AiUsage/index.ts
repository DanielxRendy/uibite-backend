import { NextFunction, Request, Response } from "express";
import AiSearchLog from "../../../models/aiSearchLog";
import { sendResponse } from "../../../utils/express";

const GetStats = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { days = "30" } = req.query as { days?: string };
    const daysNum = Math.min(Math.max(parseInt(days, 10) || 30, 1), 365);
    const since = new Date(Date.now() - daysNum * 24 * 60 * 60 * 1000);

    const [totals, byMode, byDay] = await Promise.all([
      // Overall totals
      AiSearchLog.aggregate([
        { $match: { createdAt: { $gte: since } } },
        {
          $group: {
            _id: null,
            totalRequests: { $sum: 1 },
            aiRequests: { $sum: { $cond: ["$aiUsed", 1, 0] } },
            totalInputTokens: { $sum: "$inputTokens" },
            totalOutputTokens: { $sum: "$outputTokens" },
            totalCostUsd: { $sum: "$costUsd" },
            avgDurationMs: { $avg: "$durationMs" },
          },
        },
      ]),

      // Breakdown by mode
      AiSearchLog.aggregate([
        { $match: { createdAt: { $gte: since } } },
        {
          $group: {
            _id: "$mode",
            requests: { $sum: 1 },
            inputTokens: { $sum: "$inputTokens" },
            outputTokens: { $sum: "$outputTokens" },
            costUsd: { $sum: "$costUsd" },
          },
        },
        { $sort: { requests: -1 } },
      ]),

      // Daily breakdown
      AiSearchLog.aggregate([
        { $match: { createdAt: { $gte: since } } },
        {
          $group: {
            _id: {
              $dateToString: { format: "%Y-%m-%d", date: "$createdAt" },
            },
            requests: { $sum: 1 },
            inputTokens: { $sum: "$inputTokens" },
            outputTokens: { $sum: "$outputTokens" },
            costUsd: { $sum: "$costUsd" },
          },
        },
        { $sort: { _id: -1 } },
        { $limit: daysNum },
        { $project: { _id: 0, date: "$_id", requests: 1, inputTokens: 1, outputTokens: 1, costUsd: 1 } },
      ]),
    ]);

    const t = totals[0] ?? {
      totalRequests: 0,
      aiRequests: 0,
      totalInputTokens: 0,
      totalOutputTokens: 0,
      totalCostUsd: 0,
      avgDurationMs: 0,
    };

    const byModeMap: Record<string, any> = {};
    for (const row of byMode) {
      byModeMap[row._id] = {
        requests: row.requests,
        inputTokens: row.inputTokens,
        outputTokens: row.outputTokens,
        costUsd: parseFloat(row.costUsd.toFixed(6)),
      };
    }

    const payload = {
      period: `last ${daysNum} days`,
      totalRequests: t.totalRequests,
      aiRequests: t.aiRequests,
      cacheHits: t.totalRequests - t.aiRequests,
      totalInputTokens: t.totalInputTokens,
      totalOutputTokens: t.totalOutputTokens,
      totalCostUsd: parseFloat((t.totalCostUsd ?? 0).toFixed(6)),
      avgAiDurationMs: Math.round(t.avgDurationMs ?? 0),
      byMode: byModeMap,
      byDay,
    };

    return sendResponse(res, 200, true, payload, "AI usage stats retrieved");
  } catch (e) {
    next(e);
  }
};

const AiUsageUsecase = { GetStats };
export default AiUsageUsecase;
