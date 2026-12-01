import express from "express";
import jwt from "jsonwebtoken";

import { pool } from "../config/db.js";
import { configServer } from "../config/config.js";
import { authMiddleware } from "../middleware/authMiddleware.js";

const router = express.Router();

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

router.get("/users/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const [rows] = await pool.query("SELECT * FROM users WHERE id = ?", [id]);
    if (rows.length === 0) {
      return res.status(404).json({ message: "User not found" });
    }
    const user = rows[0];
    res.status(200).json({
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        created_at: user.created_at,
      },
    });
  } catch (error) {
    req.log.error("Route handler failed: GET /users/:id", { error });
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
