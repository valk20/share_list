import jwt from "jsonwebtoken";

import { pool } from "../config/db.js";
import { configServer } from "../config/config.js";

// Read the user id from an optional "Bearer <JWT>" header.
// Returns null for guests or for an invalid/expired token.
export function getOptionalUserId(req) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) return null;
  try {
    const decoded = jwt.verify(authHeader.split(" ")[1], configServer.jwtSecret);
    return decoded.id;
  } catch {
    return null;
  }
}

// Load a list's id, owner and visibility. Returns null when it does not exist.
export async function findList(listId) {
  const [rows] = await pool.query(
    "SELECT id, owner_id, is_public FROM lists WHERE id = ?",
    [listId],
  );
  return rows[0] || null;
}

// A list can be seen when it is public or when the viewer owns it.
export function canViewList(list, userId) {
  return Boolean(list.is_public) || list.owner_id === userId;
}

// Accept real booleans plus the common "true"/"1"/1 forms.
export function toBoolean(value) {
  return value === true || value === 1 || value === "true" || value === "1";
}
