import { Router } from "express";
import { db, receivedMoneyTable } from "@workspace/db";
import { eq, and, sql } from "drizzle-orm";
import { requireAuth } from "../middlewares/requireAuth";

const router = Router();

function fmt(row: typeof receivedMoneyTable.$inferSelect) {
  return {
    id: row.id,
    amount: parseFloat(row.amount),
    description: row.description,
    fromPerson: row.fromPerson ?? null,
    date: row.date,
    createdAt: row.createdAt.toISOString(),
  };
}

router.get("/received-money", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).userId;
    const { month } = req.query as Record<string, string>;
    const conditions = [eq(receivedMoneyTable.userId, userId)];
    if (month) {
      conditions.push(sql`TO_CHAR(${receivedMoneyTable.date}::date, 'YYYY-MM') = ${month}`);
    }
    const rows = await db
      .select()
      .from(receivedMoneyTable)
      .where(and(...conditions))
      .orderBy(sql`${receivedMoneyTable.date} DESC`);
    res.json(rows.map(fmt));
  } catch {
    res.status(500).json({ error: "Failed to list received money" });
  }
});

router.post("/received-money", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).userId;
    const { amount, description, fromPerson, date } = req.body;
    if (typeof amount !== "number" || amount <= 0 || !description || !date) {
      return res.status(400).json({ error: "Missing required fields" });
    }
    const inserted = await db
      .insert(receivedMoneyTable)
      .values({ userId, amount: amount.toString(), description, fromPerson: fromPerson ?? null, date })
      .returning();
    res.status(201).json(fmt(inserted[0]));
  } catch {
    res.status(500).json({ error: "Failed to create entry" });
  }
});

router.patch("/received-money/:id", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).userId;
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });
    const { amount, description, fromPerson, date } = req.body;
    const updates: Record<string, unknown> = {};
    if (amount !== undefined) updates.amount = amount.toString();
    if (description !== undefined) updates.description = description;
    if (fromPerson !== undefined) updates.fromPerson = fromPerson;
    if (date !== undefined) updates.date = date;
    const updated = await db
      .update(receivedMoneyTable)
      .set(updates)
      .where(and(eq(receivedMoneyTable.id, id), eq(receivedMoneyTable.userId, userId)))
      .returning();
    if (updated.length === 0) return res.status(404).json({ error: "Not found" });
    res.json(fmt(updated[0]));
  } catch {
    res.status(500).json({ error: "Failed to update entry" });
  }
});

router.delete("/received-money/:id", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).userId;
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });
    const deleted = await db
      .delete(receivedMoneyTable)
      .where(and(eq(receivedMoneyTable.id, id), eq(receivedMoneyTable.userId, userId)))
      .returning();
    if (deleted.length === 0) return res.status(404).json({ error: "Not found" });
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: "Failed to delete entry" });
  }
});

export default router;
