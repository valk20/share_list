import dotenv from "dotenv";

dotenv.config({ quiet: true });

export const configDB = {
    dbHost: process.env.DB_HOST || "127.0.0.1",
    dbUser: process.env.DB_USER,
    dbPassword: process.env.DB_PASSWORD,
    dbName: process.env.DB_NAME,
    dbPort: process.env.DB_PORT || 3306,
};

export const configServer = {
    port: process.env.PORT || 3000,
    jwtSecret: process.env.JWT_SECRET || "default_fallback_secret"
};

const isProduction = process.env.NODE_ENV === "production";

export const configLog = {
    // error | warn | info | http | verbose | debug | silly
    level: process.env.LOG_LEVEL || (isProduction ? "info" : "debug"),
    // "json" (one JSON object per line, for Docker/Grafana) or "pretty" (colored, for your terminal)
    format: process.env.LOG_FORMAT || (isProduction ? "json" : "pretty"),
    // Optional folder for log files; empty = only stdout
    dir: process.env.LOG_DIR || "",
}