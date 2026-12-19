import "dotenv/config";
import express from "express";
import { randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import { createServer } from "http";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { registerStorageProxy } from "./storageProxy";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { createCorsMiddleware } from "./cors";
import { clearLegacySessionCookie } from "./cookies";
import { queueDownload } from "../media";
import { taskManager } from "../task-manager";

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

  app.post("/api/media/tasks", async (req, res) => {
    const rawUrl = typeof req.query.url === "string" ? req.query.url : "";
    const bodyUrl = typeof req.body?.url === "string" ? req.body.url : rawUrl;
    const format = req.body?.format === "audio" || req.query.format === "audio" ? "audio" : "video";
    if (!bodyUrl) {
      res.status(400).json({ error: "missing_url", message: "أرسل رابط الوسائط." });
      return;
    }
    try {
      const id = randomUUID();
      await queueDownload(id, bodyUrl, format);
      res.status(202).json({ task: taskManager.getTask(id) });
    } catch (error) {
      const message = error instanceof Error ? error.message : "تعذر بدء التنزيل.";
      if (!res.headersSent) res.status(400).json({ error: "download_failed", message });
    }
  });

  app.get("/api/media/tasks", (_req, res) => res.json({ tasks: taskManager.getTasks() }));
  app.get("/api/media/tasks/:id", (req, res) => {
    const task = taskManager.getTask(req.params.id);
    if (!task) return res.status(404).json({ error: "task_not_found" });
    return res.json({ task });
  });
  app.get("/api/media/tasks/:id/file", (req, res) => {
    const task = taskManager.getTask(req.params.id);
    if (!task?.filePath || task.status !== "completed") return res.status(404).json({ error: "file_not_ready" });
    res.download(task.filePath, task.filename ?? `mediafix-${task.id}`);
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
