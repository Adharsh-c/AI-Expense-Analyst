import React, { useState } from "react";
import { format } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Plus, Trash2, Pencil, ArrowDownLeft, User } from "lucide-react";
import { useGetIncome } from "@workspace/api-client-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

interface ReceivedEntry {
  id: number;
  amount: number;
  description: string;
  fromPerson: string | null;
  date: string;
  createdAt: string;
}

interface FormData {
  amount: string;
  description: string;
  fromPerson: string;
  date: string;
}

const empty: FormData = {
  amount: "",
  description: "",
  fromPerson: "",
  date: format(new Date(), "yyyy-MM-dd"),
};

function useReceivedMoney(month?: string) {
  const [data, setData] = React.useState<ReceivedEntry[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);

  const refetch = React.useCallback(async () => {
    setIsLoading(true);
    try {
      const qs = month ? `?month=${month}` : "";
      const res = await fetch(`${BASE}/api/received-money${qs}`, { credentials: "include" });
      if (res.ok) setData(await res.json());
    } finally {
      setIsLoading(false);
    }
  }, [month]);

  React.useEffect(() => { refetch(); }, [refetch]);
  return { data, isLoading, refetch };
}

async function createEntry(body: object) {
  const res = await fetch(`${BASE}/api/received-money`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error("Failed");
  return res.json();
}

async function updateEntry(id: number, body: object) {
  const res = await fetch(`${BASE}/api/received-money/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error("Failed");
  return res.json();
}

async function deleteEntry(id: number) {
  const res = await fetch(`${BASE}/api/received-money/${id}`, {
    method: "DELETE",
    credentials: "include",
  });
  if (!res.ok) throw new Error("Failed");
}

export default function ReceivedMoney() {
  const { toast } = useToast();
  const [filterMonth, setFilterMonth] = useState(format(new Date(), "yyyy-MM"));
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<FormData>(empty);
  const [saving, setSaving] = useState(false);

  const { data: income } = useGetIncome();
  const currency = income?.currency || "USD";
  const { data: entries, isLoading, refetch } = useReceivedMoney(filterMonth);

  const formatCurrency = (n: number) =>
    new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(n);

  const totalReceived = entries.reduce((s, e) => s + e.amount, 0);

  const openCreate = () => {
    setEditingId(null);
    setForm(empty);
    setFormOpen(true);
  };

  const openEdit = (e: ReceivedEntry) => {
    setEditingId(e.id);
    setForm({
      amount: String(e.amount),
      description: e.description,
      fromPerson: e.fromPerson || "",
      date: e.date,
    });
    setFormOpen(true);
  };

  const handleSubmit = async () => {
    const parsed = parseFloat(form.amount);
    if (!form.description || isNaN(parsed) || parsed <= 0 || !form.date) {
      toast({ title: "Please fill all required fields", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const body = {
        amount: parsed,
        description: form.description,
        fromPerson: form.fromPerson || null,
        date: form.date,
      };
      if (editingId) {
        await updateEntry(editingId, body);
        toast({ title: "Entry updated" });
      } else {
        await createEntry(body);
        toast({ title: "Money received recorded" });
      }
      setFormOpen(false);
      refetch();
    } catch {
      toast({ title: "Failed to save", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await deleteEntry(id);
      toast({ title: "Entry deleted" });
      refetch();
    } catch {
      toast({ title: "Failed to delete", variant: "destructive" });
    }
  };

  return (
    <div className="p-6 md:p-8 max-w-3xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <ArrowDownLeft className="h-7 w-7 text-green-600" />
            Money Received
          </h1>
          <p className="text-muted-foreground mt-1">
            Track money people paid you back for expenses you covered
          </p>
        </div>
        <Button onClick={openCreate} className="bg-green-600 hover:bg-green-700">
          <Plus className="h-4 w-4 mr-2" /> Record Payment
        </Button>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 gap-4">
        <Card className="border-green-200 bg-green-50">
          <CardContent className="p-4">
            <p className="text-xs uppercase tracking-wider text-green-700 font-medium">Received This Month</p>
            <p className="text-2xl font-mono font-bold text-green-700 mt-1">{formatCurrency(totalReceived)}</p>
          </CardContent>
        </Card>
        <Card className="bg-muted/30 border-none">
          <CardContent className="p-4">
            <p className="text-xs uppercase tracking-wider text-muted-foreground font-medium">Transactions</p>
            <p className="text-2xl font-mono font-bold mt-1">{entries.length}</p>
          </CardContent>
        </Card>
      </div>

      {/* Filter */}
      <div className="flex items-center gap-3">
        <Label htmlFor="recv-month" className="text-sm whitespace-nowrap">Filter by month</Label>
        <Input
          id="recv-month"
          type="month"
          value={filterMonth}
          onChange={(e) => setFilterMonth(e.target.value)}
          className="w-auto"
        />
      </div>

      {/* List */}
      <Card>
        {isLoading ? (
          <div className="p-8 text-center text-muted-foreground text-sm">Loading...</div>
        ) : entries.length === 0 ? (
          <div className="p-12 text-center">
            <ArrowDownLeft className="h-10 w-10 mx-auto mb-3 text-muted-foreground/30" />
            <p className="text-muted-foreground text-sm">No payments received this month.</p>
            <Button onClick={openCreate} variant="outline" className="mt-4">
              <Plus className="h-4 w-4 mr-2" /> Record your first payment
            </Button>
          </div>
        ) : (
          <div className="divide-y">
            {entries.map((entry) => (
              <div
                key={entry.id}
                className="flex items-center justify-between p-4 hover:bg-muted/30 transition-colors group"
              >
                <div className="flex items-center gap-4 flex-1 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center flex-shrink-0">
                    <ArrowDownLeft className="h-5 w-5 text-green-600" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-medium truncate">{entry.description}</p>
                    <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                      {entry.fromPerson && (
                        <span className="flex items-center gap-1 text-xs text-muted-foreground">
                          <User className="h-3 w-3" />
                          {entry.fromPerson}
                        </span>
                      )}
                      <span className="text-xs text-muted-foreground">
                        {format(new Date(entry.date), "MMM d, yyyy")}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3 flex-shrink-0">
                  <span className="font-mono font-semibold text-green-600">
                    +{formatCurrency(entry.amount)}
                  </span>
                  <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button
                      size="icon" variant="ghost" className="h-7 w-7"
                      onClick={() => openEdit(entry)}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="icon" variant="ghost"
                      className="h-7 w-7 text-destructive hover:text-destructive"
                      onClick={() => handleDelete(entry.id)}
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

      {/* Form Dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingId ? "Edit Entry" : "Record Money Received"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <div>
              <Label htmlFor="recv-desc">Description <span className="text-destructive">*</span></Label>
              <Input
                id="recv-desc"
                placeholder="e.g. Dinner reimbursement, Shared trip cost"
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="recv-amount">Amount <span className="text-destructive">*</span></Label>
                <Input
                  id="recv-amount"
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                  value={form.amount}
                  onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
                />
              </div>
              <div>
                <Label htmlFor="recv-date">Date <span className="text-destructive">*</span></Label>
                <Input
                  id="recv-date"
                  type="date"
                  value={form.date}
                  onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
                />
              </div>
            </div>
            <div>
              <Label htmlFor="recv-person">From Person <span className="text-muted-foreground text-xs">(optional)</span></Label>
              <Input
                id="recv-person"
                placeholder="e.g. John, Sarah"
                value={form.fromPerson}
                onChange={(e) => setForm((f) => ({ ...f, fromPerson: e.target.value }))}
              />
            </div>
            <div className="flex gap-2 pt-2">
              <Button
                onClick={handleSubmit}
                disabled={saving}
                className="flex-1 bg-green-600 hover:bg-green-700"
              >
                {saving ? "Saving..." : editingId ? "Save Changes" : "Record Payment"}
              </Button>
              <Button variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
