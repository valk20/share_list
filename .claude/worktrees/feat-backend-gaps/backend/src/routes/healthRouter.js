import express from "express";
import { testConnection } from "../config/db.js";

const router = express.Router();

router.get("/health", async (_req, res) => {
  const databaseUp = await testConnection();
  res
    .status(databaseUp ? 200 : 503)
    .json({ status: databaseUp ? "OK" : "ERROR", database: databaseUp ? "up" : "down" });
});

export default router;
