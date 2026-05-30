import { Router } from "express";
import { db, expensesTable, incomeTable } from "@workspace/db";
import { openai } from "@workspace/integrations-openai-ai-server";
import { eq, and, sql } from "drizzle-orm";
import { requireAuth } from "../middlewares/requireAuth";

const router = Router();

function getCurrentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

router.post("/ai/analyze", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).userId;
    const month = req.body.month || getCurrentMonth();

    const incomeRows = await db.select().from(incomeTable).where(eq(incomeTable.userId, userId)).limit(1);
    const income = incomeRows.length > 0 ? parseFloat(incomeRows[0].amount) : 0;
    const currency = incomeRows[0]?.currency || "USD";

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

    const systemPrompt = `You are a sharp, empathetic personal finance advisor. You analyze expense data against the 50/30/20 budgeting rule (50% needs, 30% wants, 20% savings). You are honest, concise, and actionable. You highlight specific problem areas and give concrete suggestions. Do not use bullet points with dashes — use clean formatting with clear sections.`;

    const userPrompt = `Analyze my financial data for ${month}:

Monthly Income: ${currency} ${income.toFixed(2)}
Total Spent: ${currency} ${totalSpent.toFixed(2)}

Spending by Category:
- Needs: ${currency} ${totals.needs.toFixed(2)} (target: 50% = ${currency} ${(income * 0.5).toFixed(2)})
- Wants: ${currency} ${totals.wants.toFixed(2)} (target: 30% = ${currency} ${(income * 0.3).toFixed(2)})
- Savings: ${currency} ${totals.savings.toFixed(2)} (target: 20% = ${currency} ${(income * 0.2).toFixed(2)})

All expenses this month:
${expenses.map((e) => `${e.date}: ${e.description} - ${currency} ${parseFloat(e.amount).toFixed(2)} [${e.category}${e.subcategory ? "/" + e.subcategory : ""}]`).join("\n")}

Please provide:
1. A brief overall assessment of my 50/30/20 adherence
2. Which categories are over/under budget and by how much
3. 3-5 specific expenses that look unnecessary or could be reduced
4. 3 concrete actionable steps I can take this month to improve
5. A savings projection if I follow your advice`;

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    const stream = await openai.chat.completions.create({
      model: "gpt-5.1",
      max_completion_tokens: 8192,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      stream: true,
    });

    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content;
      if (content) {
        res.write(`data: ${JSON.stringify({ content })}\n\n`);
      }
    }

    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (err) {
    console.error("AI analyze error:", err);
    res.write(`data: ${JSON.stringify({ error: "Analysis failed" })}\n\n`);
    res.end();
  }
});

router.post("/ai/flag-expense", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).userId;
    const { expenseId, description, amount, category } = req.body;

    if (!expenseId || !description || amount === undefined || !category) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    const incomeRows = await db.select().from(incomeTable).where(eq(incomeTable.userId, userId)).limit(1);
    const income = incomeRows.length > 0 ? parseFloat(incomeRows[0].amount) : 3000;

    const response = await openai.chat.completions.create({
      model: "gpt-5-nano",
      max_completion_tokens: 200,
      messages: [
        {
          role: "system",
          content: `You are a financial advisor. Determine if an expense is "unwanted" or "unnecessary" — meaning it's an impulse purchase, luxury, or something the person could reasonably cut. Respond in JSON only: {"isFlagged": boolean, "reason": "brief reason or null"}`,
        },
        {
          role: "user",
          content: `Expense: "${description}", Amount: $${amount}, Category: ${category}, Monthly income: $${income}. Is this an unnecessary/unwanted expense?`,
        },
      ],
    });

    const text = response.choices[0]?.message?.content || "{}";
    let result = { isFlagged: false, reason: null as string | null };
    try {
      result = JSON.parse(text.replace(/```json\n?|```/g, "").trim());
    } catch {}

    if (result.isFlagged) {
      await db
        .update(expensesTable)
        .set({ isFlagged: true, flagReason: result.reason })
        .where(and(eq(expensesTable.id, expenseId), eq(expensesTable.userId, userId)));
    }

    res.json({
      expenseId,
      isFlagged: result.isFlagged,
      reason: result.reason ?? null,
    });
  } catch (err) {
    console.error("Flag expense error:", err);
    res.status(500).json({ error: "Failed to analyze expense" });
  }
});

export default router;
