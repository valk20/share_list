import express from "express";
import jwt from "jsonwebtoken";

import { pool } from "../config/db.js";
import { configServer } from "../config/config.js";
import { authMiddleware } from "../middleware/authMiddleware.js";
import { FEED_COLUMNS, FEED_FROM, FEED_SORTS } from "../utils/listQueries.js";

const router = express.Router();

const MAX_USERNAME = 50; // users.username VARCHAR(50)
const MAX_EMAIL = 100; // users.email VARCHAR(100)
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Positive integer id from a route param, or null.
function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function generateToken(user) {
  return jwt.sign(
    { id: user.id, username: user.username, email: user.email },
    configServer.jwtSecret,
    { expiresIn: "7d" },
  );
}

router.post("/auth/register", async (req, res) => {
  try {
    const { username, email, passwordHash } = req.body;

    if (!username) {
      return res.status(400).json({ message: "Username is required" });
    }
    if (!email) {
      return res.status(400).json({ message: "Email is required" });
    }
    if (!passwordHash) {
      return res.status(400).json({ message: "Password is required" });
    }

    const [result] = await pool.query(
      "INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)",
      [username, email, passwordHash],
    );

    const newUser = { id: result.insertId, username, email };
    const token = generateToken(newUser);

    req.log.info("User registered", { userId: newUser.id });
    res.status(201).json({
      message: "User registered successfully",
      user: newUser,
      token,
    });
  } catch (error) {
    if (error.errno === 1062 || error.code === "ER_DUP_ENTRY") {
      req.log.warn("Registration rejected: username or email already exists");
      return res
        .status(409)
        .json({ message: "Username or email already exists" });
    }

    req.log.error("Route handler failed: POST /auth/register", { error });
    res.status(500).json({ message: "Error registering user" });
  }
});

router.post("/auth/login", async (req, res) => {
  try {
    const { email, username, passwordHash } = req.body;

    if (!email && !username) {
      return res.status(400).json({ message: "Email or username is required" });
    }
    if (!passwordHash) {
      return res.status(400).json({ message: "Password is required" });
    }

    const [rows] = await pool.query(
      "SELECT * FROM users WHERE email = ? OR username = ?",
      [email || "", username || ""],
    );

    if (rows.length === 0) {
      req.log.warn("Login failed", { reason: "user_not_found" });
      return res.status(401).json({ message: "Username or email not found" });
    }

    const user = rows[0];

    if (user.password_hash !== passwordHash) {
      req.log.warn("Login failed", { reason: "wrong_password", userId: user.id });
      return res.status(401).json({ message: "Invalid password" });
    }

    const token = generateToken(user);

    req.log.info("User logged in", { userId: user.id });
    res.status(200).json({
      message: "User logged in successfully",
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
      },
      token,
    });
  } catch (error) {
    req.log.error("Route handler failed: POST /auth/login", { error });
    res.status(500).json({ message: "Internal server error" });
  }
});

router.get("/users/me", authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const [rows] = await pool.query(
      "SELECT id, username, email, created_at FROM users WHERE id = ?",
      [userId],
    );

    if (rows.length === 0) {
      return res.status(404).json({ message: "User not found" });
    }

    res.status(200).json({
      user: rows[0],
    });
  } catch (error) {
    req.log.error("Route handler failed: GET /users/me", { error });
    res.status(500).json({ message: "Internal server error" });
  }
});

// GET /users/me/stats - counts shown in the "Delete account" popup
router.get("/users/me/stats", authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const [rows] = await pool.query(
      `SELECT
        (SELECT COUNT(*) FROM lists WHERE owner_id = ?) AS lists_count,
        (SELECT COUNT(*) FROM list_items li JOIN lists l ON li.list_id = l.id WHERE l.owner_id = ?) AS items_count,
        (SELECT COUNT(*) FROM list_comments WHERE user_id = ?) AS comments_count,
        (SELECT COUNT(*) FROM list_likes WHERE user_id = ?) AS likes_count`,
      [userId, userId, userId, userId],
    );

    const stats = rows[0];
    res.status(200).json({
      lists_count: Number(stats.lists_count),
      items_count: Number(stats.items_count),
      comments_count: Number(stats.comments_count),
      likes_count: Number(stats.likes_count),
    });
  } catch (error) {
    req.log.error("Route handler failed: GET /users/me/stats", { error });
    res.status(500).json({ message: "Internal server error" });
  }
});

// PUT /users/me - change my username and/or email.
// Returns the updated user and a fresh token (the JWT also carries username/email).
router.put("/users/me", authMiddleware, async (req, res) => {
  try {
    const { username, email } = req.body || {};
    const fields = [];
    const values = [];

    if (username !== undefined) {
      if (typeof username !== "string" || username.trim() === "") {
        return res.status(400).json({ message: "Username can not be empty" });
      }
      if (username.trim().length > MAX_USERNAME) {
        return res.status(400).json({ message: `Username can be at most ${MAX_USERNAME} characters` });
      }
      fields.push("username = ?");
      values.push(username.trim());
    }
    if (email !== undefined) {
      if (typeof email !== "string" || !EMAIL_PATTERN.test(email.trim())) {
        return res.status(400).json({ message: "Email is not valid" });
      }
      if (email.trim().length > MAX_EMAIL) {
        return res.status(400).json({ message: `Email can be at most ${MAX_EMAIL} characters` });
      }
      fields.push("email = ?");
      values.push(email.trim());
    }

    if (fields.length === 0) {
      return res.status(400).json({ message: "Nothing to update" });
    }

    await pool.query(`UPDATE users SET ${fields.join(", ")} WHERE id = ?`, [...values, req.user.id]);

    const [rows] = await pool.query(
      "SELECT id, username, email, created_at FROM users WHERE id = ?",
      [req.user.id],
    );
    if (rows.length === 0) {
      return res.status(404).json({ message: "User not found" });
    }

    const user = rows[0];
    req.log.info("Profile updated", { userId: user.id, fields: fields.map((f) => f.split(" ")[0]) });
    res.status(200).json({ user, token: generateToken(user) });
  } catch (error) {
    if (error.errno === 1062 || error.code === "ER_DUP_ENTRY") {
      req.log.warn("Profile update rejected: username or email already exists", { userId: req.user.id });
      return res.status(409).json({ message: "Username or email already exists" });
    }
    req.log.error("Route handler failed: PUT /users/me", { error });
    res.status(500).json({ message: "Internal server error" });
  }
});

// GET /users/me/likes - lists I liked that I can still see (public, or my own), latest like first.
router.get("/users/me/likes", authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    const [rows] = await pool.query(
      `SELECT ${FEED_COLUMNS}
       ${FEED_FROM}
       JOIN list_likes ml ON ml.list_id = l.id AND ml.user_id = ?
       WHERE l.is_public = TRUE OR l.owner_id = ?
       ORDER BY ml.created_at DESC, ml.id DESC`,
      [userId, userId],
    );
    res.status(200).json({ lists: rows });
  } catch (error) {
    req.log.error("Route handler failed: GET /users/me/likes", { error });
    res.status(500).json({ message: "Internal server error" });
  }
});

// DELETE /users/me - delete my account (the DB cascades lists, items, likes, comments)
// Must stay above "/users/:id" so "me" is not read as an id.
router.delete("/users/me", authMiddleware, async (req, res) => {
  try {
    const [result] = await pool.query("DELETE FROM users WHERE id = ?", [req.user.id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "User not found" });
    }

    req.log.info("Account deleted", { userId: req.user.id });
    res.status(200).json({ message: "Account deleted successfully" });
  } catch (error) {
    req.log.error("Route handler failed: DELETE /users/me", { error });
    res.status(500).json({ message: "Internal server error" });
  }
});

// GET /users/:id - public profile. Never sends email or password_hash.
router.get("/users/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const [rows] = await pool.query(
      "SELECT id, username, created_at FROM users WHERE id = ?",
      [id],
    );
    if (rows.length === 0) {
      return res.status(404).json({ message: "User not found" });
    }
    res.status(200).json({ user: rows[0] });
  } catch (error) {
    req.log.error("Route handler failed: GET /users/:id", { error });
    res.status(500).json({ message: "Internal server error" });
  }
});

// GET /users/:id/lists - a user's PUBLIC lists (feed fields), newest first.
router.get("/users/:id/lists", async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      return res.status(400).json({ message: "User id must be a positive number" });
    }

    const [users] = await pool.query("SELECT id FROM users WHERE id = ?", [id]);
    if (users.length === 0) {
      return res.status(404).json({ message: "User not found" });
    }

    const [rows] = await pool.query(
      `SELECT ${FEED_COLUMNS}
       ${FEED_FROM}
       WHERE l.owner_id = ? AND l.is_public = TRUE
       ORDER BY ${FEED_SORTS.newest}`,
      [id],
    );
    res.status(200).json({ lists: rows });
  } catch (error) {
    req.log.error("Route handler failed: GET /users/:id/lists", { error });
    res.status(500).json({ message: "Internal server error" });
  }
});

router.delete("/users/:id", authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    if (parseInt(id) !== userId) {
      return res
        .status(403)
        .json({ message: "You can only delete your own account" });
    }

    await pool.query("DELETE FROM users WHERE id = ?", [id]);
    req.log.info("Account deleted", { userId: Number(id) });
    res.status(200).json({ message: "User deleted successfully" });
  } catch (error) {
    req.log.error("Route handler failed: DELETE /users/:id", { error });
    res.status(500).json({ message: "Internal server error" });
  }
});

export default router;
