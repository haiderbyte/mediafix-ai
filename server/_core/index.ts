import "dotenv/config";
import express from "express";
import { createServer } from "http";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { registerStorageProxy } from "./storageProxy";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { createCorsMiddleware } from "./cors";
import { clearLegacySessionCookie } from "./cookies";
import { streamDownload } from "../media";

async function startServer() {
  const app = express();
  const server = createServer(app);

  app.use(createCorsMiddleware());
  app.use(clearLegacySessionCookie());

  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));

  registerStorageProxy(app);
  registerOAuthRoutes(app);

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, timestamp: Date.now() });
  });

  app.get("/api/media/download", async (req, res) => {
    const rawUrl = typeof req.query.url === "string" ? req.query.url : "";
    const format = req.query.format === "audio" ? "audio" : "video";
    if (!rawUrl) {
      res.status(400).json({ error: "missing_url", message: "أرسل رابط الوسائط." });
      return;
    }
    try {
      await streamDownload(rawUrl, format, res);
    } catch (error) {
      const message = error instanceof Error ? error.message : "تعذر بدء التنزيل.";
      if (!res.headersSent) res.status(400).json({ error: "download_failed", message });
      else res.end();
    }
  });

  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    }),
  );

  const port = parseInt(process.env.PORT || "3000");
  server.listen(port, "0.0.0.0", () => {
    console.log(`[api] server listening on ${port}`);
  });
}

startServer().catch(() => {
  console.error("[api] server failed to start");
});
