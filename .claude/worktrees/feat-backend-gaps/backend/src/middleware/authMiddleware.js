import jwt from "jsonwebtoken";
import { configServer } from "../config/config.js";
import { logger } from "../config/logger.js";

export function authMiddleware(req, res, next) {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        (req.log || logger).debug("Missing bearer token");
        return res.status(401).json({ message: "Authorization token required" });
    }

    const token = authHeader.split(" ")[1];

    try {
        const decoded = jwt.verify(token, configServer.jwtSecret);
        req.user = decoded; // Contains { id, username, email, iat, exp }
        next();
    } catch (error) {
        // reason is e.g. TokenExpiredError or JsonWebTokenError, never the token itself
        (req.log || logger).warn("Rejected bearer token", { reason: error.name });
        return res.status(401).json({ message: "Invalid or expired token" });
    }
}
