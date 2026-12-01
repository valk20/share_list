import express from "express";

import { pool } from "../config/db.js";
import { authMiddleware } from "../middleware/authMiddleware.js";
import { findList } from "../utils/access.js";

const router = express.Router();

// Load an item together with the owner of its list. Returns null when it does not exist.
async function findItemWithOwner(itemId) {
  const [rows] = await pool.query(
    `SELECT li.id, li.list_id, l.owner_id
     FROM list_items li
     JOIN lists l ON li.list_id = l.id
     WHERE li.id = ?`,
    [itemId],
  );
  return rows[0] || null;
}

// POST /lists/:listId/items - add an item to my list
router.post("/lists/:listId/items", authMiddleware, async (req, res) => {
  try {
    const { listId } = req.params;
    const title = typeof req.body?.title === "string" ? req.body.title.trim() : "";

    if (!title) {
      return res.status(400).json({ message: "Title is required" });
    }

    const list = await findList(listId);
    if (!list) {
      return res.status(404).json({ message: "List not found" });
    }
    if (list.owner_id !== req.user.id) {
      return res.status(403).json({ message: "You can only add items to your own lists" });
    }

    const [result] = await pool.query(
      "INSERT INTO list_items (list_id, title) VALUES (?, ?)",
      [listId, title],
    );

    res.status(201).json({
      id: result.insertId,
      list_id: Number(listId),
      title,
      is_completed: false,
    });
  } catch (error) {
    req.log.error("Route handler failed: POST /lists/:listId/items", { error });
    res.status(500).json({ message: "Internal server error" });
  }
});

// PATCH /items/:id/toggle - set an item done / not done
router.patch("/items/:id/toggle", authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const isCompleted = req.body?.is_completed;

    if (typeof isCompleted !== "boolean") {
      return res.status(400).json({ message: "is_completed must be true or false" });
    }

    const item = await findItemWithOwner(id);
    if (!item) {
      return res.status(404).json({ message: "Item not found" });
    }
    if (item.owner_id !== req.user.id) {
      return res.status(403).json({ message: "You can only change items in your own lists" });
    }

    await pool.query("UPDATE list_items SET is_completed = ? WHERE id = ?", [isCompleted, id]);
    res.status(200).json({ message: "Item updated successfully" });
  } catch (error) {
    req.log.error("Route handler failed: PATCH /items/:id/toggle", { error });
    res.status(500).json({ message: "Internal server error" });
  }
});

// PUT /items/:id - rename an item
router.put("/items/:id", authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const title = typeof req.body?.title === "string" ? req.body.title.trim() : "";

    if (!title) {
      return res.status(400).json({ message: "Title is required" });
    }

    const item = await findItemWithOwner(id);
    if (!item) {
      return res.status(404).json({ message: "Item not found" });
    }
    if (item.owner_id !== req.user.id) {
      return res.status(403).json({ message: "You can only change items in your own lists" });
    }

    await pool.query("UPDATE list_items SET title = ? WHERE id = ?", [title, id]);
    res.status(200).json({ message: "Item updated successfully" });
  } catch (error) {
    req.log.error("Route handler failed: PUT /items/:id", { error });
    res.status(500).json({ message: "Internal server error" });
  }
});

// DELETE /items/:id - remove an item
router.delete("/items/:id", authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    const item = await findItemWithOwner(id);
    if (!item) {
      return res.status(404).json({ message: "Item not found" });
    }
    if (item.owner_id !== req.user.id) {
      return res.status(403).json({ message: "You can only delete items in your own lists" });
    }

    await pool.query("DELETE FROM list_items WHERE id = ?", [id]);
    res.status(200).json({ message: "Item deleted successfully" });
  } catch (error) {
    req.log.error("Route handler failed: DELETE /items/:id", { error });
    res.status(500).json({ message: "Internal server error" });
  }
});

export default router;
