import express from "express";

import { pool } from "../config/db.js";
import { authMiddleware } from "../middleware/authMiddleware.js";
import { findList, canViewList, getOptionalUserId } from "../utils/access.js";

const router = express.Router();

// POST /lists/:listId/likes/toggle - like if not liked yet, unlike otherwise
router.post("/lists/:listId/likes/toggle", authMiddleware, async (req, res) => {
  try {
    const { listId } = req.params;
    const userId = req.user.id;

    const list = await findList(listId);
    if (!list || !canViewList(list, userId)) {
      return res.status(404).json({ message: "List not found or private" });
    }

    // Try to remove an existing like first; if there was none, add one.
    const [deleted] = await pool.query(
      "DELETE FROM list_likes WHERE list_id = ? AND user_id = ?",
      [listId, userId],
    );

    let liked = false;
    if (deleted.affectedRows === 0) {
      // INSERT IGNORE: a double click can not create a duplicate (UNIQUE list_id, user_id)
      await pool.query(
        "INSERT IGNORE INTO list_likes (list_id, user_id) VALUES (?, ?)",
        [listId, userId],
      );
      liked = true;
    }

    const [countRows] = await pool.query(
      "SELECT COUNT(*) AS likes_count FROM list_likes WHERE list_id = ?",
      [listId],
    );

    res.status(200).json({ liked, likes_count: Number(countRows[0].likes_count) });
  } catch (error) {
    req.log.error("Route handler failed: POST /lists/:listId/likes/toggle", { error });
    res.status(500).json({ message: "Internal server error" });
  }
});

// GET /lists/:listId/likes - users who liked the list (id is the user id)
router.get("/lists/:listId/likes", async (req, res) => {
  try {
    const { listId } = req.params;

    const list = await findList(listId);
    if (!list || !canViewList(list, getOptionalUserId(req))) {
      return res.status(404).json({ message: "List not found or private" });
    }

    const [rows] = await pool.query(
      `SELECT u.id, u.username, lk.created_at
       FROM list_likes lk
       JOIN users u ON lk.user_id = u.id
       WHERE lk.list_id = ?
       ORDER BY lk.created_at DESC`,
      [listId],
    );

    res.status(200).json(rows);
  } catch (error) {
    req.log.error("Route handler failed: GET /lists/:listId/likes", { error });
    res.status(500).json({ message: "Internal server error" });
  }
});

export default router;
