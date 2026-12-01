import { randomUUID } from "node:crypto";

import { logger } from "../config/logger.js";

// Health checks run often; log them only at debug level to keep the logs quiet.
const QUIET_PATHS = new Set(["/api/v1/health"]);
// Accept a caller's X-Request-Id only if it looks safe (letters, digits, - and _).
const SAFE_REQUEST_ID = /^[\w-]{1,100}$/;

/**
 * Logs one line per HTTP request when the response is finished, e.g.
 *   PUT /api/v1/lists/5 200 12.3ms
 * and gives every request:
 *   - req.id  : a request id (also sent back in the X-Request-Id header)
 *   - req.log : a logger that adds requestId, method and path to every line,
 *               so all logs of one request can be found together.
 */
export function requestLogger(req, res, next) {
  const incomingId = req.get("x-request-id");
  const requestId = incomingId && SAFE_REQUEST_ID.test(incomingId) ? incomingId : randomUUID();
  const path = req.originalUrl.split("?")[0];
  const startedAt = process.hrtime.bigint();

  req.id = requestId;
  req.log = logger.child({ module: "http", requestId, method: req.method, path });
  res.setHeader("X-Request-Id", requestId);

  let finished = false;

  res.on("finish", () => {
    finished = true;
    const status = res.statusCode;
    const durationMs = Math.round(Number(process.hrtime.bigint() - startedAt) / 1e4) / 100;

    let level = "info";
    if (status >= 500) level = "error";
    else if (status >= 400) level = "warn";
    else if (QUIET_PATHS.has(path)) level = "debug";

    req.log.log(level, `${req.method} ${req.originalUrl} ${status} ${durationMs}ms`, {
      status,
      durationMs,
      userId: req.user?.id ?? null, // set by authMiddleware on protected routes
      ip: req.ip,
      userAgent: req.get("user-agent"),
      contentLength: Number(res.get("content-length")) || 0,
    });
  });

  // The client went away before we answered (closed tab, timeout, ...)
  res.on("close", () => {
    if (!finished) {
      req.log.warn(`${req.method} ${req.originalUrl} aborted by client`, {
        durationMs: Math.round(Number(process.hrtime.bigint() - startedAt) / 1e4) / 100,
      });
    }
  });

  next();
}
