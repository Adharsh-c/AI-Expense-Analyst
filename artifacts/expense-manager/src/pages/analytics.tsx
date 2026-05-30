import React, { useState } from "react";
import { format } from "date-fns";
import {
  useGetAnalyticsSummary,
  useGetExpensesByCategory,
  useGetExpenseTrends,
  useGetIncome,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Legend,
  BarChart,
  Bar,
} from "recharts";
import { cn } from "@/lib/utils";

const CATEGORY_COLORS = {
  needs: "hsl(var(--chart-1))",
  wants: "hsl(var(--chart-2))",
  savings: "hsl(var(--chart-3))",
};

export default function Analytics() {
  const [selectedMonth, setSelectedMonth] = useState(format(new Date(), "yyyy-MM"));
  const { data: income } = useGetIncome();
  const currency = income?.currency || "USD";

  const { data: summary } = useGetAnalyticsSummary({ month: selectedMonth });
  const { data: byCategory = [] } = useGetExpensesByCategory({ month: selectedMonth });
  const { data: trends = [] } = useGetExpenseTrends();

  const formatCurrency = (amount: number) =>
    new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);

  const formatMonth = (m: string) => {
    const [year, month] = m.split("-");
    return format(new Date(parseInt(year), parseInt(month) - 1, 1), "MMM");
  };

  const topCategories = byCategory.slice(0, 6);
  const pieData = [
    { name: "Needs", value: summary?.needs.spent || 0 },
    { name: "Wants", value: summary?.wants.spent || 0 },
    { name: "Savings", value: summary?.savings.spent || 0 },
  ].filter((d) => d.value > 0);

  const pieColors = [
    "hsl(var(--chart-1))",
    "hsl(var(--chart-2))",
    "hsl(var(--chart-3))",
  ];

  return (
    <div className="p-6 md:p-8 max-w-6xl mx-auto space-y-8">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Analytics</h1>
          <p className="text-muted-foreground mt-1">Visual breakdown of your spending</p>
        </div>
        <div className="flex items-center gap-2">
          <Label htmlFor="month-select" className="text-sm font-medium whitespace-nowrap">
            View month
          </Label>
          <Input
            id="month-select"
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="w-auto"
            data-testid="input-analytics-month"
          />
        </div>
      </div>

      {/* 50/30/20 Status Cards */}
      {summary && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(["needs", "wants", "savings"] as const).map((cat) => {
            const data = summary[cat];
            const isOver = data.status === "over_budget";
            const isUnder = data.status === "under_budget";
            return (
              <Card
                key={cat}
                className={cn(
                  "border-2",
                  isOver ? "border-destructive/30 bg-destructive/5" :
                  isUnder ? "border-muted" : "border-green-500/30 bg-green-500/5"
                )}
                data-testid={`card-category-${cat}`}
              >
                <CardContent className="p-5">
                  <div className="flex justify-between items-start mb-3">
                    <div>
                      <p className="text-xs uppercase tracking-wider text-muted-foreground font-medium">{cat}</p>
                      <p className="text-2xl font-mono font-semibold mt-1">{formatCurrency(data.spent)}</p>
                    </div>
                    <Badge
                      variant="outline"
                      className={cn(
                        "text-xs",
                        isOver ? "border-destructive/50 text-destructive" :
                        isUnder ? "text-muted-foreground" : "border-green-500/50 text-green-600"
                      )}
                    >
                      {data.status.replace("_", " ")}
                    </Badge>
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>Target: {formatCurrency(data.allocated)}</span>
                      <span>{data.percentage.toFixed(1)}% of income</span>
                    </div>
                    <div className="h-2 bg-muted rounded-full overflow-hidden">
                      <div
                        className={cn(
                          "h-full rounded-full transition-all duration-500",
                          isOver ? "bg-destructive" :
                          cat === "needs" ? "bg-chart-1" :
                          cat === "wants" ? "bg-chart-2" : "bg-chart-3"
                        )}
                        style={{ width: `${Math.min(100, (data.spent / data.allocated) * 100)}%` }}
                      />
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {isOver
                        ? `${formatCurrency(data.spent - data.allocated)} over budget`
                        : `${formatCurrency(data.allocated - data.spent)} remaining`}
                    </p>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Pie Chart */}
        <Card>
          <CardHeader>
            <CardTitle>Spending Distribution</CardTitle>
            <CardDescription>How your money is allocated this month</CardDescription>
          </CardHeader>
          <CardContent>
            {pieData.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-muted-foreground text-sm">
                No expenses this month
              </div>
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      cx="50%"
                      cy="50%"
                      innerRadius={70}
                      outerRadius={100}
                      paddingAngle={3}
                      dataKey="value"
                      stroke="none"
                    >
                      {pieData.map((_, i) => (
                        <Cell key={i} fill={pieColors[i]} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(v: number) => formatCurrency(v)}
                      contentStyle={{ borderRadius: "8px", border: "none", boxShadow: "0 4px 6px -1px rgb(0 0 0/0.1)" }}
                    />
                    <Legend
                      formatter={(value) => <span className="text-sm text-foreground">{value}</span>}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Category Breakdown Bar */}
        <Card>
          <CardHeader>
            <CardTitle>Top Spending Areas</CardTitle>
            <CardDescription>Subcategory breakdown for {selectedMonth}</CardDescription>
          </CardHeader>
          <CardContent>
            {topCategories.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-muted-foreground text-sm">
                No data available
              </div>
            ) : (
              <div className="space-y-3">
                {topCategories.map((item) => (
                  <div key={`${item.category}-${item.subcategory}`} data-testid={`bar-category-${item.category}`}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="font-medium truncate max-w-[60%]">
                        {item.subcategory || item.category}
                        <span className="text-muted-foreground ml-1 text-xs capitalize">({item.category})</span>
                      </span>
                      <span className="font-mono text-sm">{formatCurrency(item.total)}</span>
                    </div>
                    <div className="h-2 bg-muted rounded-full overflow-hidden">
                      <div
                        className={cn(
                          "h-full rounded-full",
                          item.category === "needs" ? "bg-chart-1" :
                          item.category === "wants" ? "bg-chart-2" : "bg-chart-3"
                        )}
                        style={{ width: `${item.percentage}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* 6-Month Area Trend */}
      <Card>
        <CardHeader>
          <CardTitle>6-Month Spending Trend</CardTitle>
          <CardDescription>How your categories have changed over time</CardDescription>
        </CardHeader>
        <CardContent>
          {trends.length === 0 ? (
            <div className="h-72 flex items-center justify-center text-muted-foreground text-sm">
              Not enough data
            </div>
          ) : (
            <div className="h-72" data-testid="chart-trends">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trends} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                  <defs>
                    <linearGradient id="needsGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--chart-1))" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="hsl(var(--chart-1))" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="wantsGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--chart-2))" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="hsl(var(--chart-2))" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="savingsGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--chart-3))" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="hsl(var(--chart-3))" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis
                    dataKey="month"
                    tickFormatter={formatMonth}
                    tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`}
                    tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }}
                    axisLine={false}
                    tickLine={false}
                    width={40}
                  />
                  <Tooltip
                    formatter={(v: number, name: string) => [formatCurrency(v), name.charAt(0).toUpperCase() + name.slice(1)]}
                    labelFormatter={formatMonth}
                    contentStyle={{ borderRadius: "8px", border: "none", boxShadow: "0 4px 6px -1px rgb(0 0 0/0.1)" }}
                  />
                  <Legend formatter={(v) => <span className="text-sm text-foreground capitalize">{v}</span>} />
                  <Area type="monotone" dataKey="needs" stroke="hsl(var(--chart-1))" fill="url(#needsGrad)" strokeWidth={2} />
                  <Area type="monotone" dataKey="wants" stroke="hsl(var(--chart-2))" fill="url(#wantsGrad)" strokeWidth={2} />
                  <Area type="monotone" dataKey="savings" stroke="hsl(var(--chart-3))" fill="url(#savingsGrad)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
