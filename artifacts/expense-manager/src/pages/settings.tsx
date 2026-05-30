import React, { useEffect, useState } from "react";
import {
  useGetIncome,
  useSetIncome,
  getGetIncomeQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { DollarSign, CheckCircle } from "lucide-react";

const CURRENCIES = ["USD", "EUR", "GBP", "JPY", "CAD", "AUD", "INR", "SGD", "AED", "CHF"];

export default function Settings() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: income, isLoading } = useGetIncome();
  const setIncome = useSetIncome();

  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("USD");

  useEffect(() => {
    if (income) {
      setAmount(String(income.amount));
      setCurrency(income.currency);
    }
  }, [income]);

  const handleSave = () => {
    const parsed = parseFloat(amount);
    if (isNaN(parsed) || parsed <= 0) {
      toast({ title: "Please enter a valid income amount", variant: "destructive" });
      return;
    }
    setIncome.mutate(
      { data: { amount: parsed, currency } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetIncomeQueryKey() });
          toast({ title: "Income updated successfully" });
        },
        onError: () => toast({ title: "Failed to update income", variant: "destructive" }),
      }
    );
  };

  const monthlyNeeds = parseFloat(amount) * 0.5 || 0;
  const monthlyWants = parseFloat(amount) * 0.3 || 0;
  const monthlySavings = parseFloat(amount) * 0.2 || 0;

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(val);

  return (
    <div className="p-6 md:p-8 max-w-2xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground mt-1">Configure your income and budget preferences</p>
      </div>

      {/* Income Setup */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <DollarSign className="h-5 w-5 text-primary" />
            Monthly Income
          </CardTitle>
          <CardDescription>
            Your income determines how the 50/30/20 rule allocates your budget. Update this whenever your income changes.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {isLoading ? (
            <div className="h-24 bg-muted animate-pulse rounded-lg" />
          ) : (
            <>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="income-amount">Monthly Income</Label>
                  <Input
                    id="income-amount"
                    type="number"
                    min="0"
                    step="100"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="e.g. 5000"
                    className="mt-1"
                    data-testid="input-income-amount"
                  />
                </div>
                <div>
                  <Label htmlFor="currency">Currency</Label>
                  <Select value={currency} onValueChange={setCurrency}>
                    <SelectTrigger id="currency" className="mt-1" data-testid="select-currency">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CURRENCIES.map((c) => (
                        <SelectItem key={c} value={c}>{c}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <Button
                onClick={handleSave}
                disabled={setIncome.isPending}
                className="w-full"
                data-testid="button-save-income"
              >
                {setIncome.isPending ? "Saving..." : "Save Income"}
              </Button>
            </>
          )}
        </CardContent>
      </Card>

      {/* 50/30/20 Preview */}
      {parseFloat(amount) > 0 && (
        <Card className="bg-muted/30">
          <CardHeader>
            <CardTitle>Your 50/30/20 Budget</CardTitle>
            <CardDescription>
              Based on your monthly income of {formatCurrency(parseFloat(amount))}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {[
              {
                label: "Needs",
                description: "Housing, food, utilities, transport, healthcare",
                value: monthlyNeeds,
                pct: 50,
                color: "bg-chart-1",
              },
              {
                label: "Wants",
                description: "Entertainment, dining, hobbies, subscriptions",
                value: monthlyWants,
                pct: 30,
                color: "bg-chart-2",
              },
              {
                label: "Savings",
                description: "Emergency fund, investments, retirement",
                value: monthlySavings,
                pct: 20,
                color: "bg-chart-3",
              },
            ].map((item) => (
              <div key={item.label} data-testid={`setting-category-${item.label.toLowerCase()}`}>
                <div className="flex justify-between items-center mb-1">
                  <div>
                    <div className="flex items-center gap-2">
                      <div className={`w-3 h-3 rounded-full ${item.color}`} />
                      <span className="font-medium text-sm">{item.label}</span>
                      <span className="text-xs text-muted-foreground">{item.pct}%</span>
                    </div>
                    <p className="text-xs text-muted-foreground ml-5 mt-0.5">{item.description}</p>
                  </div>
                  <span className="font-mono font-semibold">{formatCurrency(item.value)}</span>
                </div>
                <div className="h-1.5 bg-muted rounded-full overflow-hidden mt-2">
                  <div className={`h-full rounded-full ${item.color}`} style={{ width: `${item.pct}%` }} />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* About */}
      <Card className="border-none bg-muted/20">
        <CardContent className="p-5">
          <div className="flex items-start gap-3">
            <CheckCircle className="h-5 w-5 text-primary mt-0.5 flex-shrink-0" />
            <div>
              <p className="font-medium text-sm">About the 50/30/20 Rule</p>
              <p className="text-sm text-muted-foreground mt-1 leading-relaxed">
                This time-tested budgeting framework divides your after-tax income into three categories:
                50% for essential needs, 30% for personal wants, and 20% for savings and debt repayment.
                It's a flexible guideline — adjust targets as your life circumstances change.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
