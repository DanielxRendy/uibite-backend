import bodyParser from "body-parser";
import cors from "cors";
import Debug from "debug";
import express, { NextFunction, Request, Response } from "express";
import rateLimit from "express-rate-limit";
import fs from "fs";
import helmet from "helmet";
import http from "http";
import morgan from "morgan";
import multer from "multer";
import config from "./config";
import { MAX_SIZE_REQ_BODY } from "./constant/app";
import connectDB from "./db/mongo";
import AppRouter from "./routes";
import logger from "./utils/logger";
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

// const limiter = rateLimit({
//   windowMs: 60 * 1000, // 1 minute
//   max: 60, // limit each IP to 60 requests per minute
//   standardHeaders: true,
//   legacyHeaders: false,
// });

// app.use(limiter); // apply to all requests

// Protection http using helmet
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        "default-src": ["'self'"],
        "img-src": ["'self'", "http:", "https:"], // Allow images from HTTP/HTTPS
        "script-src": ["'self'"], // Adjust as per your needs
        "style-src": ["'self'", "'unsafe-inline'"], // For inline styles
        "font-src": ["'self'", "https:"],
      },
    },
    crossOriginResourcePolicy: { policy: "cross-origin" }, // Allow cross-origin resources
  })
);
// Cors enable (include before routes)
app.use(cors());

// app.use(
//   cors({
//     origin: FRONTEND_URL,
//   })
// );
// Protection from DDOS
// app.use(ExpressLimmiter);

// Set Public Folder
folders.forEach((f) => {
  app.use(`/${f}`, express.static(f));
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

// 404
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
