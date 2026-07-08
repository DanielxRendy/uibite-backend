import bodyParser from "body-parser";
import compression from "compression";
import cors from "cors";
import Debug from "debug";
import express, { NextFunction, Request, Response } from "express";
import fs from "fs";
import helmet from "helmet";
import http from "http";
import morgan from "morgan";
import multer from "multer";
import config from "./config";
import { MAX_SIZE_REQ_BODY } from "./constant/app";
import connectDB from "./db/mongo";
import AppModel from "./models/app";
import ScreenModel from "./models/screen";
import AppRouter from "./routes";
import logger from "./utils/logger";

// ─── OG helpers (untuk /og/app/:id) ────────────────────────────────────────

const SITE_URL = process.env.SITE_URL || "https://uibite.xyz";
// URL publik backend untuk assets (gambar di folder uploads)
const BACKEND_PUBLIC_URL =
  process.env.BACKEND_PUBLIC_URL || "https://be.uibite.xyz";

function escapeHtml(str: string): string {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function buildOgPage(opts: {
  title: string;
  description: string;
  image: string;
  url: string;
}): string {
  const t = escapeHtml(opts.title);
  const d = escapeHtml(opts.description);
  const i = escapeHtml(opts.image);
  const u = escapeHtml(opts.url);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${t}</title>
  <meta name="description" content="${d}" />
  <meta property="og:site_name" content="UIBite" />
  <meta property="og:type" content="article" />
  <meta property="og:title" content="${t}" />
  <meta property="og:description" content="${d}" />
  <meta property="og:url" content="${u}" />
  <meta property="og:image" content="${i}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:locale" content="en_US" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${t}" />
  <meta name="twitter:description" content="${d}" />
  <meta name="twitter:image" content="${i}" />
  <link rel="canonical" href="${u}" />
</head>
<body></body>
</html>`;
}
// import { createUserSeeds } from "./db/seed/user";

require("dotenv").config();
const debug = Debug("screenboard:server");
// init express app
const app = express();

const folders: string[] = [
  "uploads/screen",
  "uploads/screenshot",
  "uploads/component",
  "uploads/global-component",
];
for (const folder of folders) {
  if (!fs.existsSync(folder)) {
    fs.mkdirSync(folder, { recursive: true });
  }
}

// Init MongoDB
connectDB(() => {
  console.log("Successfully connected to database");
  // create UserSeeds();
});

const FRONTEND_URL = process.env.FRONTEND_URL || "https://uibite.xyz";

// const limiter = rateLimit({
//   windowMs: 60 * 1000, // 1 minute
//   max: 60, // limit each IP to 60 requests per minute
//   standardHeaders: true,
//   legacyHeaders: false,
//   message: { success: false, message: "Too many requests, please try again later." },
// });

// app.use(limiter);

// Compress JSON responses (big win for large admin list payloads)
app.use(compression());

// Protection http using helmet
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        "default-src": ["'self'"],
        "connect-src": ["'self'", FRONTEND_URL, "https://be.uibite.xyz"],
        "img-src": ["'self'", "https://be.uibite.xyz", "data:"],
        "script-src": ["'self'"],
        "style-src": ["'self'", "'unsafe-inline'"],
        "font-src": ["'self'", "https:"],
        "frame-ancestors": ["'none'"],
      },
    },
    crossOriginResourcePolicy: { policy: "cross-origin" },
  })
);

// CORS — allow frontend domain + Figma plugin (sandboxed iframe sends null origin)
const ALLOWED_ORIGINS = [FRONTEND_URL, "http://localhost:8081", "http://localhost:3000"];
app.use(
  cors({
    // origin: (origin, callback) => {
    //   // Allow: no origin (server-to-server / mobile), null (Figma plugin sandbox), known web origins
    //   if (!origin || origin === "null" || ALLOWED_ORIGINS.includes(origin)) {
    //     callback(null, true);
    //   } else {
    //     callback(new Error("Not allowed by CORS"));
    //   }
    // },
    // methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    // allowedHeaders: ["Content-Type", "screenboard-token"],
    // credentials: true,
  })
);

// Set Public Folder — with X-Robots-Tag to prevent image indexing
folders.forEach((f) => {
  app.use(`/${f}`, (req, res, next) => {
    res.setHeader("X-Robots-Tag", "noindex, nofollow, noimageindex");
    next();
  }, express.static(f));
});

// Logger Morgan
app.use(
  morgan(function (tokens, req, res) {
    const responseCode = tokens?.status(req, res) ?? "500";
    if (responseCode.charAt(0) === "4" || responseCode.charAt(0) === "5") {
      if (req.body.files) {
        req.body.files = undefined; // except files
      }
      console.log("request.body", req.body);
      console.log("request.query", req.query);
      return [
        tokens.method(req, res),
        tokens.url(req, res),
        responseCode,
        tokens["response-time"](req, res),
        "ms",
      ].join(" ");
    }
  })
);

// Stripe webhook route (must be before bodyParser.json to use raw body)
app.use(
  "/api/v1/user/subscription/webhook",
  bodyParser.raw({ type: "application/json" }),
  async (req: Request, res: Response) => {
    const { stripeWebhookController } = await import(
      "./controller/User/Subscription/webhook"
    );
    return stripeWebhookController(req, res);
  }
);

// Enable Json Body
app.use(bodyParser.json({ limit: MAX_SIZE_REQ_BODY }));
app.use(express.urlencoded({ limit: MAX_SIZE_REQ_BODY, extended: false }));

// Mount routes
app.use("/api", AppRouter);

// ─── /og/app/:id — return minimal HTML dengan OG tags untuk bot/crawler ───────
// Dipakai oleh nginx untuk forward request dari bot (WA, FB, IG, dll)
// User biasa tidak pernah hit endpoint ini — mereka tetap ke frontend PM2
app.get("/og/app/:id", async (req: Request, res: Response) => {
  try {
    const appData = await AppModel.findOne({
      _id: req.params.id,
      deletedAt: null,
    })
      .select("name description iconFile iconUrl")
      .lean();

    console.log("appData", appData);
    if (!appData) {
      return res.status(404).json({ success: false, message: "App not found" });
    }

    const firstScreen = await ScreenModel.findOne({
      app: req.params.id,
      deletedAt: null,
    })
      .select("image")
      .sort({ order: 1 })
      .lean();

    console.log("firstScreen", firstScreen);

    // Gambar tersimpan di backend (folder uploads), bukan di domain frontend
    const toPublicUrl = (p: string) =>
      p ? `${BACKEND_PUBLIC_URL}${p.startsWith("/") ? "" : "/"}${p}` : "";

    const ogImage = firstScreen
      ? toPublicUrl(firstScreen.image)
      : toPublicUrl(appData?.iconFile) ||
        appData?.iconUrl ||
        `${SITE_URL}/og-image.png`;

    const title = `${appData.name} – UI Screens & Design Patterns | UIBite`;
    const description = appData.description
      ? `${appData.description.slice(0, 155)}…`
      : `Explore ${appData.name} app screens, UI patterns and design inspiration on UIBite.`;
    const pageUrl = `${SITE_URL}/app/${req.params.id}`;

    const html = buildOgPage({
      title,
      description,
      image: ogImage,
      url: pageUrl,
    });
    return res.setHeader("Content-Type", "text/html").send(html);
  } catch (err) {
    logger.error(err, "og-route-error");
    return res
      .status(500)
      .json({ success: false, message: "Internal server error" });
  }
});

// 404 — tetap seperti semula
app.get("*", (req: Request, res: Response) => {
  res.status(404).send({
    success: false,
    data: null,
    message: "Page Not found",
  });
});

app.use(
  async (err: Error | any, req: Request, res: Response, next: NextFunction) => {
    let isDev =
      config.NODE_ENV === "development" || config.NODE_ENV === "staging";

    // 🔧 Cek apakah error berasal dari multer
    if (err instanceof multer.MulterError) {
      console.log("err", err.message);
      logger.error(err, "multer-error");
      return res.status(400).send({
        success: false,
        data: null,
        message: isDev ? err.message : "Gagal mengunggah file.",
      });
    }

    if (
      err.message?.includes("Ukuran") ||
      err.message?.includes("format") ||
      err.message?.includes("File harus")
    ) {
      logger.error(err, "upload-error");
      return res.status(400).send({
        success: false,
        data: null,
        message: isDev ? err.message : "File tidak valid.",
      });
    }

    // 🔧 Fallback error
    logger.error(err, "general-error");
    let errorMessage = err.message || err;

    if (errorMessage?.includes("too large")) {
      isDev = true;
      errorMessage = "Ukuran file terlalu besar";
    }

    res.status(err.status || 500).send({
      success: false,
      data: null,
      message: isDev ? errorMessage : "Ooops ada kesalahan pada sistem.",
    });
  }
);

// Listen
const port = normalizePort(config.PORT || "8080");
app.set("port", port);

if (config.NODE_ENV === "development") {
  // dummy server options (only for development)
  // const credentials = {
  //   key: fs.readFileSync('key.pem'),
  //   cert: fs.readFileSync('cert.pem'),
  // };
  // const httpsServer = https.createServer(credentials, app);
  const httpsServer = http.createServer(app);
  httpsServer.listen(port, () => {
    const addr: any = httpsServer.address();
    const bind =
      typeof addr === "string" ? "pipe " + addr : "port " + addr.port;
    debug(`Listening on ${bind}`);
    console.log(
      `🚀 Server start on port ${port}`,
      `Running with ${config.NODE_ENV} environment...`
    );
  });
  httpsServer.on("error", onError);
} else {
  const server = http.createServer(app);
  server.listen(port);
  console.log("Running on", server.address());
  server.on("error", onError);
}

/**
 * Normalize a port into a number, string, or false.
 */
function normalizePort(val: any) {
  const port = parseInt(val, 10);

  if (isNaN(port)) {
    // named pipe
    return val;
  }

  if (port >= 0) {
    // port number
    return port;
  }

  return false;
}

/**
 * Event listener for HTTP server "error" event.
 */

function onError(error: any) {
  if (error.syscall !== "listen") {
    throw error;
  }

  const bind = typeof port === "string" ? "Pipe " + port : "Port " + port;

  // handle specific listen errors with friendly messages
  switch (error.code) {
    case "EACCES":
      console.error(bind + " requires elevated privileges");
      process.exit(1);
      break;
    case "EADDRINUSE":
      console.error(bind + " is already in use");
      process.exit(1);
      break;
    default:
      throw error;
  }
}
