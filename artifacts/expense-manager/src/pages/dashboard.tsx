import React, { useState, useEffect } from "react";
import { format } from "date-fns";
import { 
  useGetAnalyticsSummary, 
  useGetIncome,
  useListExpenses
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, Sparkles, Receipt, ArrowDownLeft } from "lucide-react";
import { Link } from "wouter";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import { cn } from "@/lib/utils";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

interface ReceivedEntry {
  id: number;
  amount: number;
  description: string;
  fromPerson: string | null;
  date: string;
}

export default function Dashboard() {
  const currentMonth = format(new Date(), "yyyy-MM");
  
  const { data: income } = useGetIncome();
  const { data: summary, isLoading: loadingSummary } = useGetAnalyticsSummary({ month: currentMonth });
  const { data: expenses } = useListExpenses({ month: currentMonth } as any);
  const [received, setReceived] = useState<ReceivedEntry[]>([]);

  useEffect(() => {
    fetch(`${BASE}/api/received-money?month=${currentMonth}`, { credentials: "include" })
      .then((r) => r.ok ? r.json() : [])
      .then(setReceived)
      .catch(() => {});
  }, [currentMonth]);

  const recentExpenses = expenses?.slice(0, 5) || [];
  const flaggedCount = expenses?.filter(e => e.isFlagged).length || 0;
  const totalReceived = received.reduce((s, r) => s + r.amount, 0);

  if (loadingSummary) {
    return <div className="p-8 text-muted-foreground animate-pulse">Loading dashboard...</div>;
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: income?.currency || 'USD',
      maximumFractionDigits: 0
    }).format(amount);
  };

  const ringData = summary ? [
    { name: 'Needs', value: summary.needs.spent, color: 'hsl(var(--chart-1))' },
    { name: 'Wants', value: summary.wants.spent, color: 'hsl(var(--chart-2))' },
    { name: 'Savings', value: summary.savings.spent, color: 'hsl(var(--chart-3))' },
    { name: 'Remaining', value: Math.max(0, summary.income - summary.totalSpent), color: 'hsl(var(--muted))' }
  ] : [];

  return (
    <div className="p-6 md:p-8 max-w-6xl mx-auto space-y-8">
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Overview</h1>
          <p className="text-muted-foreground mt-1">
            Financial summary for {format(new Date(), "MMMM yyyy")}
          </p>
        </div>
        {flaggedCount > 0 && (
          <Link href="/ai-advisor" className="inline-flex items-center gap-2 px-4 py-2 bg-destructive/10 text-destructive rounded-full font-medium text-sm hover:bg-destructive/20 transition-colors" data-testid="link-flagged-alert">
            <AlertTriangle className="h-4 w-4" />
            {flaggedCount} expenses need review
          </Link>
        )}
      </header>

      {summary && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card className="border-none shadow-sm bg-card/50">
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                Monthly Income
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-mono font-medium">{formatCurrency(summary.baseIncome ?? summary.income)}</div>
            </CardContent>
          </Card>

          {/* Money Received card */}
          <Card className={cn("border-none shadow-sm", totalReceived > 0 ? "bg-green-50 border-green-100" : "bg-card/50")}>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium uppercase tracking-wider flex items-center gap-1.5"
                style={{ color: totalReceived > 0 ? 'rgb(22 101 52)' : undefined }}
              >
                <ArrowDownLeft className="h-3.5 w-3.5" />
                Money Received
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className={cn("text-3xl font-mono font-medium", totalReceived > 0 ? "text-green-700" : "text-muted-foreground")}>
                {totalReceived > 0 ? `+${formatCurrency(totalReceived)}` : formatCurrency(0)}
              </div>
              {totalReceived > 0 && (
                <p className="text-xs text-green-600 mt-1">Added to your income</p>
              )}
            </CardContent>
          </Card>

          <Card className="border-none shadow-sm bg-card/50">
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                Total Spent
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-mono font-medium">
                {formatCurrency(summary.totalSpent)}
              </div>
            </CardContent>
          </Card>

          <Card className="border-none shadow-sm bg-card/50 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-24 h-24 bg-primary/5 rounded-bl-full -z-10" />
            <CardHeader className="pb-2 flex flex-row items-center justify-between">
              <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                Remaining
              </CardTitle>
              <Sparkles className="h-3.5 w-3.5 text-primary/40" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-mono font-medium">
                {formatCurrency(summary.income - summary.totalSpent)}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* 50/30/20 Rule */}
        <div className="lg:col-span-2 space-y-6">
          <h2 className="text-xl font-semibold">50/30/20 Allocation</h2>
          {summary && (
            <div className="grid gap-6">
              <CategoryProgress title="Needs" data={summary.needs} formatCurrency={formatCurrency} colorClass="bg-chart-1" textColorClass="text-chart-1" />
              <CategoryProgress title="Wants" data={summary.wants} formatCurrency={formatCurrency} colorClass="bg-chart-2" textColorClass="text-chart-2" />
              <CategoryProgress title="Savings" data={summary.savings} formatCurrency={formatCurrency} colorClass="bg-chart-3" textColorClass="text-chart-3" />
            </div>
          )}

          {/* Recent received payments */}
          {received.length > 0 && (
            <div>
              <div className="flex justify-between items-center mb-3">
                <h3 className="font-semibold flex items-center gap-2 text-green-700">
                  <ArrowDownLeft className="h-4 w-4" />
                  Recent Payments Received
                </h3>
                <Link href="/received-money" className="text-sm font-medium text-primary hover:underline">
                  View all
                </Link>
              </div>
              <Card className="border-green-100 bg-green-50/50">
                <div className="divide-y divide-green-100">
                  {received.slice(0, 3).map((r) => (
                    <div key={r.id} className="flex items-center justify-between px-4 py-3">
                      <div>
                        <p className="text-sm font-medium">{r.description}</p>
                        {r.fromPerson && (
                          <p className="text-xs text-muted-foreground mt-0.5">from {r.fromPerson}</p>
                        )}
                      </div>
                      <span className="font-mono text-sm font-semibold text-green-700">
                        +{formatCurrency(r.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          )}
        </div>

        {/* AI Insight & Ring */}
        <div className="space-y-6">
          <Card className="bg-primary/5 border-primary/10">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-primary" />
                AI Insight
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Your spending on "Wants" is slightly elevated this month. Consider reviewing your recent flagged expenses to stay aligned with your 30% target.
              </p>
              <div className="mt-4">
                <Link href="/ai-advisor" className="text-sm font-medium text-primary hover:underline flex items-center gap-1">
                  Get full analysis <Sparkles className="h-3 w-3" />
                </Link>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Distribution</CardTitle>
            </CardHeader>
            <CardContent className="flex justify-center">
              <div className="h-48 w-full max-w-[200px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={ringData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={80}
                      paddingAngle={2}
                      dataKey="value"
                      stroke="none"
                    >
                      {ringData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip 
                      formatter={(value: number) => formatCurrency(value)}
                      contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Recent Expenses */}
      <div>
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-semibold">Recent Expenses</h2>
          <Link href="/expenses" className="text-sm font-medium text-primary hover:underline">
            View all
          </Link>
        </div>
        <Card>
          <div className="divide-y">
            {recentExpenses.length === 0 ? (
              <div className="p-6 text-center text-muted-foreground text-sm">No recent expenses</div>
            ) : (
              recentExpenses.map((expense) => (
                <div key={expense.id} className="flex items-center justify-between p-4 hover:bg-muted/50 transition-colors">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center text-muted-foreground">
                      <Receipt className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="font-medium flex items-center gap-2">
                        {expense.description}
                        {expense.isFlagged && (
                          <AlertTriangle className="h-3 w-3 text-destructive" />
                        )}
                      </div>
                      <div className="text-sm text-muted-foreground capitalize">
                        {expense.category} {expense.subcategory ? `• ${expense.subcategory}` : ''}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono font-medium">
                      -{formatCurrency(expense.amount)}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {format(new Date(expense.date), "MMM d")}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}

function CategoryProgress({ title, data, formatCurrency, colorClass, textColorClass }: any) {
  const percentOfTarget = (data.percentage / data.target) * 100;
  const isOver = data.status === 'over_budget';
  
  return (
    <div>
      <div className="flex justify-between items-end mb-2">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="font-medium text-lg">{title}</h3>
            <Badge variant="outline" className={cn("text-xs font-normal uppercase tracking-wider",
              isOver ? "border-destructive/50 text-destructive" : ""
            )}>
              {data.target}% target
            </Badge>
          </div>
          <div className="text-sm text-muted-foreground mt-1">
            {formatCurrency(data.spent)} of {formatCurrency(data.allocated)}
          </div>
        </div>
        <div className="text-right">
          <div className={cn("text-2xl font-mono", isOver ? "text-destructive" : textColorClass)}>
            {data.percentage.toFixed(1)}%
          </div>
        </div>
      </div>
      <div className="h-3 w-full bg-muted rounded-full overflow-hidden">
        <div 
          className={cn("h-full transition-all duration-500", isOver ? "bg-destructive" : colorClass)}
          style={{ width: `${Math.min(100, percentOfTarget)}%` }}
        />
      </div>
    </div>
  );
}
