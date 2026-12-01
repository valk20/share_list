import winston from "winston";

import { configLog } from "./config.js";

// Keys whose values must never reach the logs (matched case-insensitively, anywhere in the key name)
const SENSITIVE_KEY = /pass(word)?|passwd|secret|token|authorization|cookie|api[-_]?key/i;
const MASK = "[REDACTED]";
const MAX_DEPTH = 6;

// Turn an Error into a plain object so its details survive JSON output.
function serializeError(err) {
  const out = { name: err.name, message: err.message, stack: err.stack };
  // Extra fields mysql2 and Node put on errors
  for (const key of ["code", "errno", "sqlState", "sqlMessage", "status", "type"]) {
    if (err[key] !== undefined) out[key] = err[key];
  }
  return out;
}

// Deep-copy a value, masking sensitive keys and serializing errors.
function sanitize(value, depth = 0) {
  if (value instanceof Error) return serializeError(value);
  if (value === null || typeof value !== "object") return value;
  if (depth >= MAX_DEPTH) return "[Truncated]";
  if (Array.isArray(value)) return value.map((v) => sanitize(v, depth + 1));
  const out = {};
  for (const [key, v] of Object.entries(value)) {
    out[key] = SENSITIVE_KEY.test(key) ? MASK : sanitize(v, depth + 1);
  }
  return out;
}

// Winston format: clean every metadata field (level/message are left alone).
const redact = winston.format((info) => {
  for (const key of Object.keys(info)) {
    if (key === "level" || key === "message") continue;
    info[key] = SENSITIVE_KEY.test(key) ? MASK : sanitize(info[key]);
  }
  return info;
});

// One JSON object per line: easy for Docker / Grafana Loki / any log tool to parse.
const jsonFormat = winston.format.combine(
  winston.format.errors({ stack: true }),
  winston.format.timestamp(),
  redact(),
  winston.format.json(),
);

// Colored, human-friendly lines for local development.
const prettyFormat = winston.format.combine(
  winston.format.errors({ stack: true }),
  winston.format.timestamp({ format: "HH:mm:ss.SSS" }),
  redact(),
  winston.format.colorize(),
  winston.format.printf(({ timestamp, level, message, service, stack, ...meta }) => {
    const errorStack = stack || meta.error?.stack;
    if (meta.error?.stack) meta.error = { ...meta.error, stack: undefined };
    const extra = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : "";
    return `${timestamp} ${level} ${message}${extra}${errorStack ? `\n${errorStack}` : ""}`;
  }),
);

const transports = [
  // Best practice in containers: log to stdout and let Docker collect it.
  new winston.transports.Console(),
];

if (configLog.dir) {
  // Optional files (set LOG_DIR). Rotates at 10 MB, keeps the newest 5 files.
  const fileOptions = { maxsize: 10 * 1024 * 1024, maxFiles: 5, tailable: true, format: jsonFormat };
  transports.push(
    new winston.transports.File({ ...fileOptions, filename: `${configLog.dir}/error.log`, level: "error" }),
    new winston.transports.File({ ...fileOptions, filename: `${configLog.dir}/combined.log` }),
  );
}

export const logger = winston.createLogger({
  level: configLog.level,
  format: configLog.format === "json" ? jsonFormat : prettyFormat,
  defaultMeta: { service: "listshare-api" },
  transports,
});

// A logger that tags every line with the module it came from, e.g. createLogger("db").
export function createLogger(moduleName) {
  return logger.child({ module: moduleName });
}
