import { Router } from "express";
import { db, incomeTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireAuth } from "../middlewares/requireAuth";

const router = Router();

router.get("/income", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).userId;
    const rows = await db.select().from(incomeTable).where(eq(incomeTable.userId, userId)).limit(1);
    if (rows.length === 0) {
      return res.status(404).json({ error: "No income set" });
    }
    const row = rows[0];
    res.json({
      id: row.id,
      amount: parseFloat(row.amount),
      currency: row.currency,
      updatedAt: row.updatedAt.toISOString(),
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch income" });
  }
});

router.post("/income", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).userId;
    const { amount, currency = "USD" } = req.body;
    if (typeof amount !== "number" || amount <= 0) {
      return res.status(400).json({ error: "Invalid amount" });
    }

    const existing = await db.select().from(incomeTable).where(eq(incomeTable.userId, userId)).limit(1);
    let row;
    if (existing.length > 0) {
      const updated = await db
        .update(incomeTable)
        .set({ amount: amount.toString(), currency, updatedAt: new Date() })
        .where(and(eq(incomeTable.id, existing[0].id), eq(incomeTable.userId, userId)))
        .returning();
      row = updated[0];
    } else {
      const inserted = await db
        .insert(incomeTable)
        .values({ userId, amount: amount.toString(), currency })
        .returning();
      row = inserted[0];
    }

    res.json({
      id: row.id,
      amount: parseFloat(row.amount),
      currency: row.currency,
      updatedAt: row.updatedAt.toISOString(),
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to set income" });
  }
});

export default router;
