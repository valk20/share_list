import { logger } from "../config/logger.js";

// Any /api/v1 path that no router handled. The request logger records it as a 404 warning.
export function notFoundHandler(req, res) {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl.split("?")[0]}` });
}

// Last stop for errors: thrown in a route (Express 5 forwards async errors here),
// passed with next(error), or raised by express.json() for a bad body.
// eslint-disable-next-line no-unused-vars
export function errorHandler(error, req, res, next) {
  const log = req.log || logger;

  if (res.headersSent) {
    log.error("Error after the response was sent", { error });
    return;
  }

  // Body was not valid JSON
  if (error.type === "entity.parse.failed") {
    log.warn("Invalid JSON in request body", { reason: error.message });
    return res.status(400).json({ message: "Invalid JSON in request body" });
  }

  // Body too large
  if (error.type === "entity.too.large") {
    log.warn("Request body too large", { limit: error.limit, length: error.length });
    return res.status(413).json({ message: "Request body is too large" });
  }

  // Unexpected error: log every detail, but never send them to the client
  log.error("Unhandled error", { error });
  res.status(500).json({ message: "Internal server error" });
}
