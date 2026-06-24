import rateLimit from "express-rate-limit";
import { Request } from "express";

/**
 * Identity for rate-limiting the smart search endpoint: prefer the
 * (unverified, just-stable) auth token if present, then the anonymous
 * device id the frontend already attaches (`x-anon-id`, see
 * WebApp/src/lib/axiosConfig.ts — built for the Free/Pro app-view quota),
 * then fall back to IP. We don't need a verified userId here, just a
 * reasonably stable per-client key.
 */
const searchRateLimitKey = (req: Request): string => {
  const token = req.headers["screenboard-token"] || req.headers.authorization;
  if (typeof token === "string" && token) return `token:${token}`;

  const anonId = req.headers["x-anon-id"];
  if (typeof anonId === "string" && anonId) return `anon:${anonId}`;

  return `ip:${req.ip}`;
};

// 20 AI-backed searches per 5 minutes per identity — generous for real use,
// tight enough to bound Gemini cost and block scripted abuse.
export const smartSearchLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: searchRateLimitKey,
  message: {
    success: false,
    data: null,
    message: "Too many searches — please wait a few minutes and try again.",
  },
});
