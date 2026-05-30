import React, { useState, useRef } from "react";
import { format } from "date-fns";
import {
  useGetFlaggedExpenses,
  useGetAnalyticsSummary,
  useGetIncome,
  getGetFlaggedExpensesQueryKey,
  useUpdateExpense,
  getListExpensesQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sparkles, AlertTriangle, TrendingDown, RefreshCw, X } from "lucide-react";
import { cn } from "@/lib/utils";

export default function AiAdvisor() {
  const queryClient = useQueryClient();
  const [selectedMonth, setSelectedMonth] = useState(format(new Date(), "yyyy-MM"));
  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState("");
  const [done, setDone] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const { data: income } = useGetIncome();
  const currency = income?.currency || "USD";
  const { data: summary } = useGetAnalyticsSummary({ month: selectedMonth });
  const { data: flagged = [] } = useGetFlaggedExpenses({ month: selectedMonth });
  const updateExpense = useUpdateExpense();

  const formatCurrency = (amount: number) =>
    new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);

  const handleAnalyze = async () => {
    setAnalysis("");
    setDone(false);
    setAnalyzing(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await fetch(`${import.meta.env.BASE_URL}api/ai/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ month: selectedMonth }),
        signal: controller.signal,
      });

      if (!response.body) throw new Error("No response body");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done: streamDone, value } = await reader.read();
        if (streamDone) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            try {
              const payload = JSON.parse(line.slice(6));
              if (payload.content) {
                setAnalysis((prev) => prev + payload.content);
              }
              if (payload.done) {
                setDone(true);
              }
              if (payload.error) {
                setAnalysis("Analysis failed. Please try again.");
                setDone(true);
              }
            } catch {}
          }
        }
      }
    } catch (err: any) {
      if (err.name !== "AbortError") {
        setAnalysis("Something went wrong. Please try again.");
      }
    } finally {
      setAnalyzing(false);
      setDone(true);
    }
  };

  const handleStop = () => {
    abortRef.current?.abort();
    setAnalyzing(false);
    setDone(true);
  };

  const handleUnflag = (id: number) => {
    updateExpense.mutate(
      { id, data: { isFlagged: false, flagReason: null } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetFlaggedExpensesQueryKey() });
          queryClient.invalidateQueries({ queryKey: getListExpensesQueryKey() });
        },
      }
    );
  };

  return (
    <div className="p-6 md:p-8 max-w-5xl mx-auto space-y-8">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <Sparkles className="h-7 w-7 text-primary" />
            AI Advisor
          </h1>
          <p className="text-muted-foreground mt-1">Real-time AI analysis of your spending habits</p>
        </div>
        <div className="flex items-center gap-2">
          <Label htmlFor="advisor-month" className="text-sm whitespace-nowrap">Analyze month</Label>
          <Input
            id="advisor-month"
            type="month"
            value={selectedMonth}
            onChange={(e) => { setSelectedMonth(e.target.value); setAnalysis(""); setDone(false); }}
            className="w-auto"
            data-testid="input-advisor-month"
          />
        </div>
      </div>

      {/* Budget Snapshot */}
      {summary && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: "Income", value: summary.income, color: "text-foreground" },
            { label: "Spent", value: summary.totalSpent, color: summary.totalSpent > summary.income ? "text-destructive" : "text-foreground" },
            { label: "Needs", value: summary.needs.spent, color: summary.needs.status === "over_budget" ? "text-destructive" : "text-chart-1" },
            { label: "Wants", value: summary.wants.spent, color: summary.wants.status === "over_budget" ? "text-destructive" : "text-chart-2" },
          ].map((item) => (
            <Card key={item.label} className="border-none bg-muted/40">
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground uppercase tracking-wider">{item.label}</p>
                <p className={cn("text-xl font-mono font-semibold mt-1", item.color)}>
                  {formatCurrency(item.value)}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* AI Analysis */}
      <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-transparent">
        <CardHeader>
          <div className="flex justify-between items-center">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-primary" />
                Financial Analysis
              </CardTitle>
              <CardDescription className="mt-1">
                AI-powered insights based on your 50/30/20 budget adherence
              </CardDescription>
            </div>
            <div className="flex gap-2">
              {analyzing && (
                <Button variant="outline" size="sm" onClick={handleStop} data-testid="button-stop-analysis">
                  <X className="h-4 w-4 mr-1" /> Stop
                </Button>
              )}
              <Button
                onClick={handleAnalyze}
                disabled={analyzing}
                data-testid="button-analyze"
              >
                {analyzing ? (
                  <>
                    <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                    Analyzing...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4 mr-2" />
                    {done || analysis ? "Re-analyze" : "Analyze Now"}
                  </>
                )}
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {!analysis && !analyzing && (
            <div className="py-8 text-center text-muted-foreground">
              <Sparkles className="h-12 w-12 mx-auto mb-3 opacity-20" />
              <p>Click "Analyze Now" to get AI-powered insights about your spending</p>
            </div>
          )}
          {(analysis || analyzing) && (
            <div className="relative">
              <div
                className="prose prose-sm max-w-none text-foreground leading-relaxed whitespace-pre-wrap font-sans"
                data-testid="text-ai-analysis"
              >
                {analysis}
                {analyzing && !done && (
                  <span className="inline-block w-1 h-4 bg-primary animate-pulse ml-0.5 align-text-bottom" />
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Flagged Expenses */}
      <div>
        <div className="flex items-center gap-2 mb-4">
          <AlertTriangle className="h-5 w-5 text-destructive" />
          <h2 className="text-xl font-semibold">Flagged Expenses</h2>
          {flagged.length > 0 && (
            <Badge variant="destructive">{flagged.length}</Badge>
          )}
        </div>

        {flagged.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center">
              <TrendingDown className="h-10 w-10 mx-auto mb-3 text-muted-foreground/30" />
              <p className="text-muted-foreground text-sm">
                No flagged expenses for this month. AI will highlight unnecessary spending automatically.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {flagged.map((expense) => (
              <Card
                key={expense.id}
                className="border-destructive/20 bg-destructive/5"
                data-testid={`card-flagged-${expense.id}`}
              >
                <CardContent className="p-4">
                  <div className="flex justify-between items-start gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <AlertTriangle className="h-4 w-4 text-destructive flex-shrink-0" />
                        <span className="font-medium" data-testid={`text-flagged-desc-${expense.id}`}>
                          {expense.description}
                        </span>
                        <Badge variant="outline" className="capitalize text-xs">{expense.category}</Badge>
                      </div>
                      {expense.flagReason && (
                        <p className="text-sm text-destructive/80 mt-1.5 leading-relaxed" data-testid={`text-flag-reason-${expense.id}`}>
                          {expense.flagReason}
                        </p>
                      )}
                      <p className="text-xs text-muted-foreground mt-1">
                        {format(new Date(expense.date), "MMMM d, yyyy")}
                        {expense.subcategory && ` · ${expense.subcategory}`}
                      </p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="font-mono font-semibold text-destructive" data-testid={`text-flagged-amount-${expense.id}`}>
                        -{formatCurrency(expense.amount)}
                      </p>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-xs mt-1 h-7"
                        onClick={() => handleUnflag(expense.id)}
                        data-testid={`button-unflag-${expense.id}`}
                      >
                        Dismiss
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
