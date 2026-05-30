import { Router } from "express";
import { db, expensesTable } from "@workspace/db";
import { eq, and, sql } from "drizzle-orm";
import { requireAuth } from "../middlewares/requireAuth";

const router = Router();

function formatExpense(row: typeof expensesTable.$inferSelect) {
  return {
    id: row.id,
    description: row.description,
    amount: parseFloat(row.amount),
    category: row.category,
    subcategory: row.subcategory ?? null,
    date: row.date,
    isFlagged: row.isFlagged,
    flagReason: row.flagReason ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

router.get("/expenses", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).userId;
    const { month, category, flagged } = req.query as Record<string, string>;
    const conditions = [eq(expensesTable.userId, userId)];

    if (month) {
      conditions.push(sql`TO_CHAR(${expensesTable.date}::date, 'YYYY-MM') = ${month}`);
    }
    if (category) {
      conditions.push(eq(expensesTable.category, category));
    }
    if (flagged !== undefined) {
      conditions.push(eq(expensesTable.isFlagged, flagged === "true"));
    }

    const rows = await db
      .select()
      .from(expensesTable)
      .where(and(...conditions))
      .orderBy(sql`${expensesTable.date} DESC`);

    res.json(rows.map(formatExpense));
  } catch (err) {
    res.status(500).json({ error: "Failed to list expenses" });
  }
});

router.post("/expenses", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).userId;
    const { description, amount, category, subcategory, date, isFlagged = false, flagReason } = req.body;

    if (!description || typeof amount !== "number" || !category || !date) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    const inserted = await db
      .insert(expensesTable)
      .values({
        userId,
        description,
        amount: amount.toString(),
        category,
        subcategory: subcategory ?? null,
        date,
        isFlagged,
        flagReason: flagReason ?? null,
      })
      .returning();

    res.status(201).json(formatExpense(inserted[0]));
  } catch (err) {
    res.status(500).json({ error: "Failed to create expense" });
  }
});

router.get("/expenses/:id", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).userId;
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });

    const rows = await db
      .select()
      .from(expensesTable)
      .where(and(eq(expensesTable.id, id), eq(expensesTable.userId, userId)));
    if (rows.length === 0) return res.status(404).json({ error: "Expense not found" });

    res.json(formatExpense(rows[0]));
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch expense" });
  }
});

router.patch("/expenses/:id", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).userId;
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });

    const { description, amount, category, subcategory, date, isFlagged, flagReason } = req.body;
    const updates: Record<string, unknown> = {};
    if (description !== undefined) updates.description = description;
    if (amount !== undefined) updates.amount = amount.toString();
    if (category !== undefined) updates.category = category;
    if (subcategory !== undefined) updates.subcategory = subcategory;
    if (date !== undefined) updates.date = date;
    if (isFlagged !== undefined) updates.isFlagged = isFlagged;
    if (flagReason !== undefined) updates.flagReason = flagReason;

    const updated = await db
      .update(expensesTable)
      .set(updates)
      .where(and(eq(expensesTable.id, id), eq(expensesTable.userId, userId)))
      .returning();

    if (updated.length === 0) return res.status(404).json({ error: "Expense not found" });

    res.json(formatExpense(updated[0]));
  } catch (err) {
    res.status(500).json({ error: "Failed to update expense" });
  }
});

router.delete("/expenses/:id", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).userId;
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });

    const deleted = await db
      .delete(expensesTable)
      .where(and(eq(expensesTable.id, id), eq(expensesTable.userId, userId)))
      .returning();
    if (deleted.length === 0) return res.status(404).json({ error: "Expense not found" });

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: "Failed to delete expense" });
  }
});

export default router;
