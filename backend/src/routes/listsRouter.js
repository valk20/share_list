import express from "express";
import jwt from "jsonwebtoken";

import { pool } from "../config/db.js";
import { configServer } from "../config/config.js";
import { authMiddleware } from "../middleware/authMiddleware.js";
import { findList, toBoolean } from "../utils/access.js";
import { FEED_COLUMNS, FEED_FROM, FEED_SORTS, parseDescription } from "../utils/listQueries.js";

const router = express.Router();

router.get("/lists", async (req, res) => {
  try {
    const category = req.query.category || null;
    const search = req.query.search || null;
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, parseInt(req.query.limit, 10) || 20);
    const offset = (page - 1) * limit;

    // ?sort=newest (default) | popular. Only whitelisted ORDER BY clauses reach the SQL.
    const sort = req.query.sort || "newest";
    if (!Object.hasOwn(FEED_SORTS, sort)) {
      return res.status(400).json({ message: "sort must be 'newest' or 'popular'" });
    }
    const orderBy = FEED_SORTS[sort];

    const query = `
            SELECT ${FEED_COLUMNS}
            ${FEED_FROM}
            WHERE l.is_public = TRUE
              AND (? IS NULL OR l.category = ?)
              AND (? IS NULL OR l.title LIKE CONCAT('%', ?, '%'))
            ORDER BY ${orderBy}
            LIMIT ? OFFSET ?;
        `;

    const [rows] = await pool.query(query, [
      category,
      category,
      search,
      search,
      limit,
      offset,
    ]);
    res.status(200).json({
      lists: rows,
    });
  } catch (error) {
    req.log.error("Route handler failed: GET /lists", { error });
    res.status(500).json({ message: "Internal server error" });
  }
});

router.get(
  ["/lists/my-lists", "/lists/mylists"],
  authMiddleware,
  async (req, res) => {
    try {
      const userId = req.user.id;
      const [rows] = await pool.query(
        `SELECT 
                l.id, 
                l.title,
                l.description,
                l.category,
                l.is_public,
                l.forked_from_id,
                l.created_at,
                COUNT(li.id) AS items_count,
                COUNT(CASE WHEN li.is_completed THEN 1 END) AS completed_count
            FROM lists l
            LEFT JOIN list_items li ON li.list_id = l.id
            WHERE l.owner_id = ?
            GROUP BY l.id
            ORDER BY l.created_at DESC;`,
        [userId],
      );
      res.status(200).json({
        lists: rows,
      });
    } catch (error) {
      req.log.error("Route handler failed: GET /lists/my-lists", { error });
      res.status(500).json({ message: "Internal server error" });
    }
  },
);

router.get("/lists/:id", async (req, res) => {
  try {
    const { id } = req.params;

    // // Check if caller sent a Bearer token (optional auth)
    let currentUserId = "null";
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith("Bearer ")) {
      try {
        const token = authHeader.split(" ")[1];
        const decoded = jwt.verify(token, configServer.jwtSecret);
        currentUserId = decoded.id;
      } catch {
        // Invalid or expired token: treat as guest
      }
    }

    const queryList = `
            SELECT l.*, u.username AS owner_username 
            FROM lists l 
            JOIN users u ON l.owner_id = u.id 
            WHERE l.id = ? AND (l.is_public = TRUE OR l.owner_id = ?)
        `;
    const queryItems = `
            SELECT id, title, is_completed, created_at 
            FROM list_items 
            WHERE list_id = ? 
            ORDER BY id ASC;
        `;

    const [listRows] = await pool.query(queryList, [id, currentUserId]);

    if (listRows.length === 0) {
      return res.status(404).json({ message: "List not found or private" });
    }

    const [items] = await pool.query(queryItems, [id]);

    res.status(200).json({
      ...listRows[0],
      items,
    });
  } catch (error) {
    req.log.error("Route handler failed: GET /lists/:id", { error });
    res.status(500).json({ message: "Internal server error" });
  }
});

router.post("/lists", authMiddleware, async (req, res) => {
  try {
    const { title, category, is_public, items } = req.body;
    const description = parseDescription(req.body.description);
    if (description.error) {
      return res.status(400).json({ message: description.error });
    }
    const isPublic =
      is_public === "true" ||
      is_public === true ||
      is_public === "1" ||
      is_public === 1;

    if (!title || title === "") {
      return res.status(400).json({ message: "Title is required" });
    }

    const [result] = await pool.query(
      "INSERT INTO lists (title, description, category, is_public, owner_id) VALUES (?, ?, ?, ?, ?)",
      [title, description.value, category, isPublic, req.user.id],
    );

    const listId = result.insertId;

    if (items && items.length > 0) {
      for (const item of items) {
        await pool.query(
          "INSERT INTO list_items (list_id, title) VALUES (?, ?)",
          [listId, item],
        );
      }
    }

    req.log.info("List created", { listId, itemsCount: items?.length || 0, isPublic });
    res.status(201).json({
      message: "List created successfully",
      list: {
        id: listId,
        title,
        description: description.value,
        category,
        isPublic,
        owner_id: req.user.id,
        items,
      },
    });
  } catch (error) {
    req.log.error("Route handler failed: POST /lists", { error });
    res.status(500).json({ message: "Internal Server Error" });
  }
});

// PUT /lists/:id - change title, description, category or visibility. Owner only.
router.put("/lists/:id", authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const { title, description, category, is_public } = req.body || {};

    const list = await findList(id);
    if (!list) {
      return res.status(404).json({ message: "List not found" });
    }
    if (list.owner_id !== req.user.id) {
      return res.status(403).json({ message: "You can only edit your own lists" });
    }

    // Only update the fields that were sent
    const fields = [];
    const values = [];

    if (title !== undefined) {
      if (typeof title !== "string" || title.trim() === "") {
        return res.status(400).json({ message: "Title can not be empty" });
      }
      fields.push("title = ?");
      values.push(title.trim());
    }
    if (description !== undefined) {
      const parsed = parseDescription(description);
      if (parsed.error) {
        return res.status(400).json({ message: parsed.error });
      }
      fields.push("description = ?");
      values.push(parsed.value);
    }
    if (category !== undefined) {
      fields.push("category = ?");
      values.push(category || null);
    }
    if (is_public !== undefined) {
      fields.push("is_public = ?");
      values.push(toBoolean(is_public));
    }

    if (fields.length === 0) {
      return res.status(400).json({ message: "Nothing to update" });
    }

    await pool.query(`UPDATE lists SET ${fields.join(", ")} WHERE id = ?`, [...values, id]);
    req.log.info("List updated", { listId: Number(id), fields: fields.map((f) => f.split(" ")[0]) });
    res.status(200).json({ message: "List updated successfully" });
  } catch (error) {
    req.log.error("Route handler failed: PUT /lists/:id", { error });
    res.status(500).json({ message: "Internal server error" });
  }
});

// DELETE /lists/:id - delete the list (the DB cascades items, likes and comments). Owner only.
router.delete("/lists/:id", authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    const list = await findList(id);
    if (!list) {
      return res.status(404).json({ message: "List not found" });
    }
    if (list.owner_id !== req.user.id) {
      return res.status(403).json({ message: "You can only delete your own lists" });
    }

    await pool.query("DELETE FROM lists WHERE id = ?", [id]);
    req.log.info("List deleted", { listId: Number(id) });
    res.status(200).json({ message: "List deleted successfully" });
  } catch (error) {
    req.log.error("Route handler failed: DELETE /lists/:id", { error });
    res.status(500).json({ message: "Internal server error" });
  }
});

// POST /lists/:id/fork - copy a public list and its items into my library (as a private list)
router.post("/lists/:id/fork", authMiddleware, async (req, res) => {
  const connection = await pool.getConnection();
  try {
    const { id } = req.params;

    const list = await findList(id);
    if (!list) {
      return res.status(404).json({ message: "List not found" });
    }
    if (!list.is_public) {
      return res.status(403).json({ message: "Only public lists can be forked" });
    }

    // A transaction: either the list AND its items are copied, or nothing is.
    await connection.beginTransaction();

    const [result] = await connection.query(
      `INSERT INTO lists (owner_id, title, description, category, is_public, forked_from_id)
       SELECT ?, title, description, category, FALSE, id
       FROM lists
       WHERE id = ?`,
      [req.user.id, id],
    );
    const newListId = result.insertId;

    await connection.query(
      `INSERT INTO list_items (list_id, title, is_completed)
       SELECT ?, title, FALSE
       FROM list_items
       WHERE list_id = ?
       ORDER BY id ASC`,
      [newListId, id],
    );

    await connection.commit();
    req.log.info("List forked", { sourceListId: Number(id), newListId });
    res.status(201).json({ message: "List forked successfully", newListId });
  } catch (error) {
    await connection.rollback().catch(() => {});
    req.log.error("Route handler failed: POST /lists/:id/fork", { error });
    res.status(500).json({ message: "Internal server error" });
  } finally {
    connection.release();
  }
});

export default router;
