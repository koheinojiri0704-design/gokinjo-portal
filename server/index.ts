import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import { authMiddleware } from "./auth.ts";
import { apiRouter } from "./routes.ts";
import { ensureVapidConfigured } from "./push.ts";
import { startSchedulers } from "./scheduler.ts";

dotenv.config({ path: path.resolve(process.cwd(), ".env") });

const app = express();
const PORT = Number(process.env.PORT || 3000);
const DIST_DIR = path.resolve(process.cwd(), "dist");

app.disable("x-powered-by");
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: "1mb" }));

// 検索エンジン非索引（第13章）および簡易セキュリティヘッダー
app.use((_req, res, next) => {
  res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "same-origin");
  next();
});

app.use(authMiddleware);
app.use("/api", apiRouter);

if (fs.existsSync(DIST_DIR)) {
  app.use(
    express.static(DIST_DIR, {
      setHeaders(res, filePath) {
        if (filePath.endsWith("sw.js") || filePath.endsWith("manifest.webmanifest") || filePath.endsWith("index.html")) {
          res.setHeader("Cache-Control", "no-cache");
        }
        if (filePath.endsWith("manifest.webmanifest")) {
          res.setHeader("Content-Type", "application/manifest+json; charset=utf-8");
        }
      }
    })
  );

  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api/")) {
      next();
      return;
    }
    res.setHeader("Cache-Control", "no-cache");
    res.sendFile(path.join(DIST_DIR, "index.html"));
  });
}

ensureVapidConfigured();
startSchedulers();

app.listen(PORT, "0.0.0.0", () => {
  console.log(`[server] ご近所ポータル running on http://localhost:${PORT} (TZ=Europe/London)`);
});
