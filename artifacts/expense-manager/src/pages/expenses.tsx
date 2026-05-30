import React, { useState } from "react";
import { format } from "date-fns";
import {
  useListExpenses,
  useCreateExpense,
  useUpdateExpense,
  useDeleteExpense,
  useFlagExpenseWithAI,
  useGetIncome,
  getListExpensesQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { AlertTriangle, Plus, Trash2, Pencil, Sparkles, Filter } from "lucide-react";
import { cn } from "@/lib/utils";

const CATEGORIES = ["needs", "wants", "savings"] as const;
const SUBCATEGORIES: Record<string, string[]> = {
  needs: ["Housing", "Food", "Transport", "Healthcare", "Utilities", "Insurance"],
  wants: ["Entertainment", "Dining Out", "Shopping", "Travel", "Subscriptions", "Hobbies"],
  savings: ["Emergency Fund", "Investment", "Retirement", "Education", "Other"],
};

type Category = (typeof CATEGORIES)[number];

interface ExpenseFormData {
  description: string;
  amount: string;
  category: Category;
  subcategory: string;
  date: string;
}

const emptyForm: ExpenseFormData = {
  description: "",
  amount: "",
  category: "needs",
  subcategory: "",
  date: format(new Date(), "yyyy-MM-dd"),
};

export default function Expenses() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [filterMonth, setFilterMonth] = useState(format(new Date(), "yyyy-MM"));
  const [filterCategory, setFilterCategory] = useState<string>("all");
  const [filterFlagged, setFilterFlagged] = useState<string>("all");
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<ExpenseFormData>(emptyForm);

  const { data: income } = useGetIncome();
  const currency = income?.currency || "USD";

  const params: Record<string, string | boolean> = {};
  if (filterMonth) params.month = filterMonth;
  if (filterCategory !== "all") params.category = filterCategory;
  if (filterFlagged !== "all") params.flagged = filterFlagged === "true";

  const { data: expenses = [], isLoading } = useListExpenses(params as any);

  const createExpense = useCreateExpense();
  const updateExpense = useUpdateExpense();
  const deleteExpense = useDeleteExpense();
  const flagWithAI = useFlagExpenseWithAI();

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: getListExpensesQueryKey() });
  };

  const formatCurrency = (amount: number) =>
    new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setFormOpen(true);
  };

  const openEdit = (e: (typeof expenses)[0]) => {
    setEditingId(e.id);
    setForm({
      description: e.description,
      amount: String(e.amount),
      category: e.category as Category,
      subcategory: e.subcategory || "",
      date: e.date,
    });
    setFormOpen(true);
  };

  const handleSubmit = async () => {
    if (!form.description || !form.amount || !form.date) {
      toast({ title: "Please fill all required fields", variant: "destructive" });
      return;
    }
    const data = {
      description: form.description,
      amount: parseFloat(form.amount),
      category: form.category,
      subcategory: form.subcategory || null,
      date: form.date,
    };
    if (editingId) {
      updateExpense.mutate(
        { id: editingId, data },
        {
          onSuccess: () => { invalidate(); setFormOpen(false); toast({ title: "Expense updated" }); },
          onError: () => toast({ title: "Failed to update", variant: "destructive" }),
        }
      );
    } else {
      createExpense.mutate(
        { data },
        {
          onSuccess: () => { invalidate(); setFormOpen(false); toast({ title: "Expense added" }); },
          onError: () => toast({ title: "Failed to add expense", variant: "destructive" }),
        }
      );
    }
  };

  const handleDelete = (id: number) => {
    deleteExpense.mutate(
      { id },
      {
        onSuccess: () => { invalidate(); toast({ title: "Expense deleted" }); },
        onError: () => toast({ title: "Failed to delete", variant: "destructive" }),
      }
    );
  };

  const handleAIFlag = (e: (typeof expenses)[0]) => {
    flagWithAI.mutate(
      { data: { expenseId: e.id, description: e.description, amount: e.amount, category: e.category } },
      {
        onSuccess: (result) => {
          invalidate();
          if (result.isFlagged) {
            toast({ title: "Marked as unwanted", description: result.reason || undefined });
          } else {
            toast({ title: "Looks fine — no issues found" });
          }
        },
      }
    );
  };

  const totalSpent = expenses.reduce((s, e) => s + e.amount, 0);
  const flaggedCount = expenses.filter((e) => e.isFlagged).length;

  return (
    <div className="p-6 md:p-8 max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Expenses</h1>
          <p className="text-muted-foreground mt-1">
            {expenses.length} transactions &middot; {formatCurrency(totalSpent)} total
            {flaggedCount > 0 && (
              <span className="ml-2 text-destructive">&middot; {flaggedCount} flagged</span>
            )}
          </p>
        </div>
        <Button onClick={openCreate} data-testid="button-add-expense">
          <Plus className="h-4 w-4 mr-2" /> Add Expense
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap gap-3 items-center">
            <Filter className="h-4 w-4 text-muted-foreground" />
            <Input
              type="month"
              value={filterMonth}
              onChange={(e) => setFilterMonth(e.target.value)}
              className="w-auto"
              data-testid="input-filter-month"
            />
            <Select value={filterCategory} onValueChange={setFilterCategory}>
              <SelectTrigger className="w-36" data-testid="select-filter-category">
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {CATEGORIES.map((c) => (
                  <SelectItem key={c} value={c} className="capitalize">{c}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={filterFlagged} onValueChange={setFilterFlagged}>
              <SelectTrigger className="w-36" data-testid="select-filter-flagged">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Expenses</SelectItem>
                <SelectItem value="true">Flagged Only</SelectItem>
                <SelectItem value="false">Not Flagged</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Expense List */}
      <Card>
        {isLoading ? (
          <div className="p-8 text-center text-muted-foreground">Loading expenses...</div>
        ) : expenses.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-muted-foreground">No expenses found for this period.</p>
            <Button onClick={openCreate} variant="outline" className="mt-4">
              <Plus className="h-4 w-4 mr-2" /> Add your first expense
            </Button>
          </div>
        ) : (
          <div className="divide-y">
            {expenses.map((expense) => (
              <div
                key={expense.id}
                data-testid={`row-expense-${expense.id}`}
                className={cn(
                  "flex items-center justify-between p-4 hover:bg-muted/30 transition-colors group",
                  expense.isFlagged && "bg-destructive/5"
                )}
              >
                <div className="flex items-center gap-4 flex-1 min-w-0">
                  <div className={cn(
                    "w-2 h-10 rounded-full flex-shrink-0",
                    expense.category === "needs" ? "bg-chart-1" :
                    expense.category === "wants" ? "bg-chart-2" : "bg-chart-3"
                  )} />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium truncate" data-testid={`text-expense-description-${expense.id}`}>
                        {expense.description}
                      </span>
                      {expense.isFlagged && (
                        <span title={expense.flagReason || "Flagged as unwanted"}>
                          <AlertTriangle className="h-3.5 w-3.5 text-destructive flex-shrink-0" />
                        </span>
                      )}
                    </div>
                    <div className="text-sm text-muted-foreground flex items-center gap-2 mt-0.5">
                      <Badge variant="outline" className="capitalize text-xs py-0">{expense.category}</Badge>
                      {expense.subcategory && <span>{expense.subcategory}</span>}
                      <span>{format(new Date(expense.date), "MMM d, yyyy")}</span>
                    </div>
                    {expense.isFlagged && expense.flagReason && (
                      <p className="text-xs text-destructive/80 mt-1">{expense.flagReason}</p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-3 flex-shrink-0">
                  <span className="font-mono font-semibold" data-testid={`text-expense-amount-${expense.id}`}>
                    -{formatCurrency(expense.amount)}
                  </span>
                  <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7"
                      onClick={() => handleAIFlag(expense)}
                      disabled={flagWithAI.isPending}
                      data-testid={`button-ai-flag-${expense.id}`}
                      title="Ask AI if this is necessary"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7"
                      onClick={() => openEdit(expense)}
                      data-testid={`button-edit-expense-${expense.id}`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7 text-destructive hover:text-destructive"
                      onClick={() => handleDelete(expense.id)}
                      data-testid={`button-delete-expense-${expense.id}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Add/Edit Dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingId ? "Edit Expense" : "Add Expense"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <div>
              <Label htmlFor="description">Description</Label>
              <Input
                id="description"
                placeholder="e.g. Grocery shopping"
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                data-testid="input-description"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="amount">Amount</Label>
                <Input
                  id="amount"
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                  value={form.amount}
                  onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
                  data-testid="input-amount"
                />
              </div>
              <div>
                <Label htmlFor="date">Date</Label>
                <Input
                  id="date"
                  type="date"
                  value={form.date}
                  onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
                  data-testid="input-date"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="category">Category</Label>
                <Select
                  value={form.category}
                  onValueChange={(v) => setForm((f) => ({ ...f, category: v as Category, subcategory: "" }))}
                >
                  <SelectTrigger id="category" data-testid="select-category">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c} className="capitalize">{c}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="subcategory">Subcategory</Label>
                <Select
                  value={form.subcategory || "none"}
                  onValueChange={(v) => setForm((f) => ({ ...f, subcategory: v === "none" ? "" : v }))}
                >
                  <SelectTrigger id="subcategory" data-testid="select-subcategory">
                    <SelectValue placeholder="Optional" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    {(SUBCATEGORIES[form.category] || []).map((s) => (
                      <SelectItem key={s} value={s}>{s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex gap-2 pt-2">
              <Button
                onClick={handleSubmit}
                disabled={createExpense.isPending || updateExpense.isPending}
                className="flex-1"
                data-testid="button-submit-expense"
              >
                {editingId ? "Save Changes" : "Add Expense"}
              </Button>
              <Button variant="outline" onClick={() => setFormOpen(false)}>
                Cancel
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
