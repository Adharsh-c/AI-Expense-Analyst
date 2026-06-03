import { Router } from "express";
import { db, expensesTable, incomeTable, receivedMoneyTable } from "@workspace/db";
import { eq, and, sql } from "drizzle-orm";
import { requireAuth } from "../middlewares/requireAuth";

const router = Router();

function getCurrentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

router.get("/analytics/summary", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).userId;
    const month = (req.query.month as string) || getCurrentMonth();

    const incomeRows = await db.select().from(incomeTable).where(eq(incomeTable.userId, userId)).limit(1);
    const baseIncome = incomeRows.length > 0 ? parseFloat(incomeRows[0].amount) : 0;

    // Add received money for the month to effective income
    const receivedRows = await db
      .select()
      .from(receivedMoneyTable)
      .where(and(
        eq(receivedMoneyTable.userId, userId),
        sql`TO_CHAR(${receivedMoneyTable.date}::date, 'YYYY-MM') = ${month}`
      ));
    const totalReceived = receivedRows.reduce((s, r) => s + parseFloat(r.amount), 0);
    const income = baseIncome + totalReceived;

    const expenses = await db
      .select()
      .from(expensesTable)
      .where(and(
        eq(expensesTable.userId, userId),
        sql`TO_CHAR(${expensesTable.date}::date, 'YYYY-MM') = ${month}`
      ));

    const totals = { needs: 0, wants: 0, savings: 0 };
    for (const e of expenses) {
      const cat = e.category as "needs" | "wants" | "savings";
      if (cat in totals) totals[cat] += parseFloat(e.amount);
    }

    const totalSpent = totals.needs + totals.wants + totals.savings;
    const targets = { needs: 50, wants: 30, savings: 20 };

    function buildCategory(cat: "needs" | "wants" | "savings") {
      const target = targets[cat];
      const allocated = income * (target / 100);
      const spent = totals[cat];
      const percentage = income > 0 ? (spent / income) * 100 : 0;
      let status = "on_track";
      if (spent > allocated) status = "over_budget";
      else if (spent < allocated * 0.5) status = "under_budget";
      return { allocated, spent, percentage, target, status };
    }

    res.json({
      month,
      income,
      baseIncome,
      totalReceived,
      totalSpent,
      needs: buildCategory("needs"),
      wants: buildCategory("wants"),
      savings: buildCategory("savings"),
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to get summary" });
  }
});

router.get("/analytics/by-category", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).userId;
    const month = (req.query.month as string) || getCurrentMonth();

    const expenses = await db
      .select()
      .from(expensesTable)
      .where(and(
        eq(expensesTable.userId, userId),
        sql`TO_CHAR(${expensesTable.date}::date, 'YYYY-MM') = ${month}`
      ));

    const totalSpent = expenses.reduce((sum, e) => sum + parseFloat(e.amount), 0);
    const grouped: Record<string, { total: number; count: number }> = {};
    for (const e of expenses) {
      const key = e.subcategory ? `${e.category}::${e.subcategory}` : e.category;
      if (!grouped[key]) grouped[key] = { total: 0, count: 0 };
      grouped[key].total += parseFloat(e.amount);
      grouped[key].count++;
    }

    const result = Object.entries(grouped).map(([key, val]) => {
      const [category, subcategory] = key.split("::");
      return {
        category,
        subcategory: subcategory ?? null,
        total: val.total,
        count: val.count,
        percentage: totalSpent > 0 ? (val.total / totalSpent) * 100 : 0,
      };
    }).sort((a, b) => b.total - a.total);

    res.json(result);
  } catch (err) {
    res.status(500).json({ error: "Failed to get category breakdown" });
  }
});

router.get("/analytics/trends", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).userId;
    const incomeRows = await db.select().from(incomeTable).where(eq(incomeTable.userId, userId)).limit(1);
    const baseIncome = incomeRows.length > 0 ? parseFloat(incomeRows[0].amount) : 0;

    const months: string[] = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
    }

    const [expenses, received] = await Promise.all([
      db.select().from(expensesTable).where(and(
        eq(expensesTable.userId, userId),
        sql`TO_CHAR(${expensesTable.date}::date, 'YYYY-MM') = ANY(${months})`
      )),
      db.select().from(receivedMoneyTable).where(and(
        eq(receivedMoneyTable.userId, userId),
        sql`TO_CHAR(${receivedMoneyTable.date}::date, 'YYYY-MM') = ANY(${months})`
      )),
    ]);

    const trends = months.map((month) => {
      const me = expenses.filter((e) => e.date.substring(0, 7) === month);
      const mr = received.filter((r) => r.date.substring(0, 7) === month);
      const totalReceived = mr.reduce((s, r) => s + parseFloat(r.amount), 0);
      const needs = me.filter((e) => e.category === "needs").reduce((s, e) => s + parseFloat(e.amount), 0);
      const wants = me.filter((e) => e.category === "wants").reduce((s, e) => s + parseFloat(e.amount), 0);
      const savings = me.filter((e) => e.category === "savings").reduce((s, e) => s + parseFloat(e.amount), 0);
      return { month, income: baseIncome + totalReceived, needs, wants, savings, total: needs + wants + savings };
    });

    res.json(trends);
  } catch (err) {
    res.status(500).json({ error: "Failed to get trends" });
  }
});

router.get("/analytics/flagged", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).userId;
    const month = req.query.month as string | undefined;
    const conditions = [eq(expensesTable.userId, userId), eq(expensesTable.isFlagged, true)];
    if (month) {
      conditions.push(sql`TO_CHAR(${expensesTable.date}::date, 'YYYY-MM') = ${month}`);
    }

    const rows = await db
      .select()
      .from(expensesTable)
      .where(and(...conditions))
      .orderBy(sql`${expensesTable.date} DESC`);

    res.json(rows.map((row) => ({
      id: row.id,
      description: row.description,
      amount: parseFloat(row.amount),
      category: row.category,
      subcategory: row.subcategory ?? null,
      date: row.date,
      isFlagged: row.isFlagged,
      flagReason: row.flagReason ?? null,
      createdAt: row.createdAt.toISOString(),
    })));
  } catch (err) {
    res.status(500).json({ error: "Failed to get flagged expenses" });
  }
});

export default router;
