import express from "express";

import { pool } from "../config/db.js";
import { authMiddleware } from "../middleware/authMiddleware.js";
import { findList, canViewList, getOptionalUserId } from "../utils/access.js";

const router = express.Router();

// GET /lists/:listId/comments - all comments on a list, oldest first
router.get("/lists/:listId/comments", async (req, res) => {
  try {
    const { listId } = req.params;

    const list = await findList(listId);
    if (!list || !canViewList(list, getOptionalUserId(req))) {
      return res.status(404).json({ message: "List not found or private" });
    }

    const [rows] = await pool.query(
      `SELECT c.id, c.content, c.created_at, c.user_id, u.username
       FROM list_comments c
       JOIN users u ON c.user_id = u.id
       WHERE c.list_id = ?
       ORDER BY c.created_at ASC, c.id ASC`,
      [listId],
    );

    res.status(200).json(rows);
  } catch (error) {
    req.log.error("Route handler failed: GET /lists/:listId/comments", { error });
    res.status(500).json({ message: "Internal server error" });
  }
});

// POST /lists/:listId/comments - add a comment
router.post("/lists/:listId/comments", authMiddleware, async (req, res) => {
  try {
    const { listId } = req.params;
    const userId = req.user.id;
    const content = typeof req.body?.content === "string" ? req.body.content.trim() : "";

    if (!content) {
      return res.status(400).json({ message: "Comment content is required" });
    }

    const list = await findList(listId);
    if (!list || !canViewList(list, userId)) {
      return res.status(404).json({ message: "List not found or private" });
    }

    const [result] = await pool.query(
      "INSERT INTO list_comments (list_id, user_id, content) VALUES (?, ?, ?)",
      [listId, userId, content],
    );

    const [rows] = await pool.query(
      "SELECT id, list_id, user_id, content, created_at FROM list_comments WHERE id = ?",
      [result.insertId],
    );

    res.status(201).json(rows[0]);
  } catch (error) {
    req.log.error("Route handler failed: POST /lists/:listId/comments", { error });
    res.status(500).json({ message: "Internal server error" });
  }
});

// DELETE /comments/:id - the comment author or the list owner can delete it
router.delete("/comments/:id", authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const [rows] = await pool.query(
      `SELECT c.id, c.user_id, l.owner_id
       FROM list_comments c
       JOIN lists l ON c.list_id = l.id
       WHERE c.id = ?`,
      [id],
    );

    if (rows.length === 0) {
      return res.status(404).json({ message: "Comment not found" });
    }

    const comment = rows[0];
    if (comment.user_id !== userId && comment.owner_id !== userId) {
      return res
        .status(403)
        .json({ message: "Only the comment author or the list owner can delete this comment" });
    }

    await pool.query("DELETE FROM list_comments WHERE id = ?", [id]);
    req.log.info("Comment deleted", { commentId: Number(id), byListOwner: comment.user_id !== userId });
    res.status(200).json({ message: "Comment deleted successfully" });
  } catch (error) {
    req.log.error("Route handler failed: DELETE /comments/:id", { error });
    res.status(500).json({ message: "Internal server error" });
  }
});

export default router;
