import healthRouter from "./routes/healthRouter.js";
import usersRouter from "./routes/usersRouter.js";
import listsRouter from "./routes/listsRouter.js";
import itemsRouter from "./routes/itemsRouter.js";
import likesRouter from "./routes/likesRouter.js";
import commentsRouter from "./routes/commentsRouter.js";

import express from "express";
import cors from "cors";

import { configServer, configLog } from "./config/config.js";
import { pool, testConnection } from "./config/db.js";
import { createLogger } from "./config/logger.js";
import { requestLogger } from "./middleware/requestLogger.js";
import { notFoundHandler, errorHandler } from "./middleware/errorHandler.js";

const log = createLogger("server");
const app = express();

// First, so every request (even a CORS preflight or a bad body) is logged
app.use(requestLogger);
// exposedHeaders: lets the frontend read the request id to report errors
app.use(cors({ exposedHeaders: ["X-Request-Id"] }));
app.use(express.json());

app.use("/api/v1", healthRouter);
app.use("/api/v1", usersRouter);
app.use("/api/v1", listsRouter);
app.use("/api/v1", itemsRouter);
app.use("/api/v1", likesRouter);
app.use("/api/v1", commentsRouter);

// Last: unknown routes, then the central error handler
app.use(notFoundHandler);
app.use(errorHandler);

const port = configServer.port || 3000;

const server = app.listen(port, async (error) => {
  if (error) {
    log.error("Server failed to start", { port, error });
    process.exit(1);
  }
  log.info(`Server is running on port ${port}`, {
    port: Number(port),
    nodeEnv: process.env.NODE_ENV || "development",
    logLevel: configLog.level,
    logFormat: configLog.format,
  });

  if (configServer.jwtSecret === "default_fallback_secret") {
    log.warn("JWT_SECRET is not set, using the insecure default secret");
  }

  if (await testConnection()) {
    log.info("Connected to MySQL");
  }
});

// ─── Graceful shutdown (docker stop sends SIGTERM, Ctrl+C sends SIGINT) ───
let shuttingDown = false;
function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  log.info("Shutdown signal received, closing server", { signal });

  // Give open requests up to 10s to finish
  const forceExit = setTimeout(() => {
    log.error("Shutdown took too long, forcing exit");
    process.exit(1);
  }, 10_000);
  forceExit.unref();

  server.close(async () => {
    try {
      await pool.end();
      log.info("Server and database pool closed");
    } catch (error) {
      log.error("Error while closing the database pool", { error });
    }
    process.exit(0);
  });
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

// ─── Crashes: log them instead of dying silently ───
process.on("unhandledRejection", (reason) => {
  log.error("Unhandled promise rejection", {
    error: reason instanceof Error ? reason : { message: String(reason) },
  });
});

process.on("uncaughtException", (error) => {
  log.error("Uncaught exception, exiting", { error });
  // The app may be in a broken state: exit after the log line is written
  setTimeout(() => process.exit(1), 200).unref();
});
