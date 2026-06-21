import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

export type Category = "needs" | "wants" | "savings";
export type ReimburseTarget = Category | "new_income";

export interface Transaction {
  id: string;
  amount: number;
  merchant: string;
  category: Category;
  date: string;
  method: "manual" | "upi_paste" | "split" | "received";
  p2pFlag: boolean;
  note?: string;
  // Split tracking
  splitTotal?: number;
  splitPeople?: number;
  splitPending?: number;
  // Received / reimbursement
  fromPerson?: string;
  reimbursesCategory?: ReimburseTarget;
}

export interface PendingReceivable {
  id: string;
  merchant: string;
  totalAmount: number;
  userShare: number;
  pendingAmount: number;
  participants: number;
  date: string;
}

export interface FinanceSettings {
  salary: number;
  baseCash: number;
  currency: string;
  savingsGoalName: string;
  savingsGoalTarget: number;
}

export interface DetectedSubscription {
  merchant: string;
  count: number;
  monthlyEstimate: number;
  lastDate: string;
}

interface FinanceContextType {
  transactions: Transaction[];
  settings: FinanceSettings;
  addTransaction: (t: Omit<Transaction, "id">) => void;
  deleteTransaction: (id: string) => void;
  updateTransaction: (id: string, updates: Partial<Transaction>) => void;
  updateSettings: (s: Partial<FinanceSettings>) => void;
  clearAllData: () => void;
  setReminder: (merchant: string) => void;
  reminders: Record<string, boolean>;
  currentMonthTransactions: Transaction[];
  netBalance: number;
  dailyBurnRate: number;
  runwayDays: number;
  totalSpent: number;
  totalReceived: number;
  needsSpent: number;
  wantsSpent: number;
  savingsSpent: number;
  effectiveNeedsSpent: number;
  effectiveWantsSpent: number;
  effectiveSavingsSpent: number;
  pendingReceivables: PendingReceivable[];
  totalPendingReceivables: number;
  noSpendStreak: number;
  streakUnlock: string | null;
  detectedSubscriptions: DetectedSubscription[];
  isLoaded: boolean;
}

const STORAGE_KEY_TXN = "fintrack_transactions";
const STORAGE_KEY_SETTINGS = "fintrack_settings";
const STORAGE_KEY_REMINDERS = "fintrack_reminders";

const DEFAULT_SETTINGS: FinanceSettings = {
  salary: 0,
  baseCash: 0,
  currency: "₹",
  savingsGoalName: "Emergency Fund",
  savingsGoalTarget: 100000,
};

const FinanceContext = createContext<FinanceContextType | null>(null);

function getCurrentMonthKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function getDaysElapsed() {
  return new Date().getDate();
}

function getDaysInMonth() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
}

function computeNoSpendStreak(transactions: Transaction[]): number {
  if (transactions.length === 0) return 0;
  const today = new Date();
  let streak = 0;
  for (let i = 0; i < 60; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const dateStr = d.toISOString().split("T")[0];
    const hasActivity = transactions.some((t) => t.date === dateStr);
    const hasWants = transactions.some(
      (t) => t.category === "wants" && t.method !== "received" && t.date === dateStr
    );
    if (hasWants) break;
    if (hasActivity) streak++;
  }
  return streak;
}

function detectSubscriptions(transactions: Transaction[]): DetectedSubscription[] {
  const map: Record<string, { count: number; total: number; lastDate: string }> = {};
  transactions
    .filter((t) => t.category === "wants" && t.method !== "received")
    .forEach((t) => {
      const key = t.merchant.toLowerCase().trim();
      if (!map[key]) map[key] = { count: 0, total: 0, lastDate: t.date };
      map[key].count++;
      map[key].total += t.amount;
      if (t.date > map[key].lastDate) map[key].lastDate = t.date;
    });

  return Object.entries(map)
    .filter(([, v]) => v.count >= 2)
    .map(([merchant, v]) => ({
      merchant: merchant.charAt(0).toUpperCase() + merchant.slice(1),
      count: v.count,
      monthlyEstimate: v.total,
      lastDate: v.lastDate,
    }))
    .sort((a, b) => b.monthlyEstimate - a.monthlyEstimate)
    .slice(0, 4);
}

function getStreakUnlock(streak: number): string | null {
  if (streak >= 10) return "FOCUS_MODE";
  if (streak >= 5) return "DARK_MODE";
  return null;
}

export function FinanceProvider({ children }: { children: React.ReactNode }) {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [settings, setSettings] = useState<FinanceSettings>(DEFAULT_SETTINGS);
  const [reminders, setRemindersState] = useState<Record<string, boolean>>({});
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const [txnRaw, settingsRaw, remindersRaw] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEY_TXN),
          AsyncStorage.getItem(STORAGE_KEY_SETTINGS),
          AsyncStorage.getItem(STORAGE_KEY_REMINDERS),
        ]);
        if (txnRaw) setTransactions(JSON.parse(txnRaw));
        if (settingsRaw) setSettings({ ...DEFAULT_SETTINGS, ...JSON.parse(settingsRaw) });
        if (remindersRaw) setRemindersState(JSON.parse(remindersRaw));
      } catch {}
      setIsLoaded(true);
    }
    load();
  }, []);

  const saveTransactions = useCallback(async (txns: Transaction[]) => {
    await AsyncStorage.setItem(STORAGE_KEY_TXN, JSON.stringify(txns));
  }, []);

  const saveSettings = useCallback(async (s: FinanceSettings) => {
    await AsyncStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(s));
  }, []);

  const addTransaction = useCallback(
    (t: Omit<Transaction, "id">) => {
      const newTxn: Transaction = {
        ...t,
        id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
      };
      setTransactions((prev) => {
        const updated = [newTxn, ...prev];
        saveTransactions(updated);
        return updated;
      });
    },
    [saveTransactions]
  );

  const deleteTransaction = useCallback(
    (id: string) => {
      setTransactions((prev) => {
        const updated = prev.filter((t) => t.id !== id);
        saveTransactions(updated);
        return updated;
      });
    },
    [saveTransactions]
  );

  const updateTransaction = useCallback(
    (id: string, updates: Partial<Transaction>) => {
      setTransactions((prev) => {
        const updated = prev.map((t) => (t.id === id ? { ...t, ...updates } : t));
        saveTransactions(updated);
        return updated;
      });
    },
    [saveTransactions]
  );

  const updateSettings = useCallback(
    (s: Partial<FinanceSettings>) => {
      setSettings((prev) => {
        const updated = { ...prev, ...s };
        saveSettings(updated);
        return updated;
      });
    },
    [saveSettings]
  );

  const setReminder = useCallback((merchant: string) => {
    setRemindersState((prev) => {
      const updated = { ...prev, [merchant.toLowerCase()]: true };
      AsyncStorage.setItem(STORAGE_KEY_REMINDERS, JSON.stringify(updated));
      return updated;
    });
  }, []);

  const clearAllData = useCallback(() => {
    setTransactions([]);
    setSettings(DEFAULT_SETTINGS);
    setRemindersState({});
    AsyncStorage.multiRemove([STORAGE_KEY_TXN, STORAGE_KEY_SETTINGS, STORAGE_KEY_REMINDERS]);
  }, []);

  const monthKey = getCurrentMonthKey();
  const currentMonthTransactions = transactions.filter((t) =>
    t.date.startsWith(monthKey)
  );

  // Separate expense vs received transactions
  const expenseTxns = currentMonthTransactions.filter((t) => t.method !== "received");
  const receivedTxns = currentMonthTransactions.filter((t) => t.method === "received");

  // Raw category totals (expenses only)
  const needsSpent = expenseTxns
    .filter((t) => t.category === "needs")
    .reduce((s, t) => s + t.amount, 0);
  const wantsSpent = expenseTxns
    .filter((t) => t.category === "wants")
    .reduce((s, t) => s + t.amount, 0);
  const savingsSpent = expenseTxns
    .filter((t) => t.category === "savings")
    .reduce((s, t) => s + t.amount, 0);
  const totalSpent = needsSpent + wantsSpent + savingsSpent;

  // Received money (reimbursements + new income)
  const totalReceived = receivedTxns.reduce((s, t) => s + t.amount, 0);

  // Per-category reimbursements restore budget headroom
  const needsReimbursed = receivedTxns
    .filter((t) => t.reimbursesCategory === "needs")
    .reduce((s, t) => s + t.amount, 0);
  const wantsReimbursed = receivedTxns
    .filter((t) => t.reimbursesCategory === "wants")
    .reduce((s, t) => s + t.amount, 0);
  const savingsReimbursed = receivedTxns
    .filter((t) => t.reimbursesCategory === "savings")
    .reduce((s, t) => s + t.amount, 0);

  const effectiveNeedsSpent = Math.max(0, needsSpent - needsReimbursed);
  const effectiveWantsSpent = Math.max(0, wantsSpent - wantsReimbursed);
  const effectiveSavingsSpent = Math.max(0, savingsSpent - savingsReimbursed);

  // Pending receivables from split transactions
  const pendingReceivables: PendingReceivable[] = expenseTxns
    .filter((t) => t.method === "split" && (t.splitPending ?? 0) > 0)
    .map((t) => ({
      id: t.id,
      merchant: t.merchant,
      totalAmount: t.splitTotal ?? t.amount,
      userShare: t.amount,
      pendingAmount: t.splitPending!,
      participants: Math.max((t.splitPeople ?? 2) - 1, 1),
      date: t.date,
    }));
  const totalPendingReceivables = pendingReceivables.reduce((s, p) => s + p.pendingAmount, 0);

  const netBalance = settings.salary + settings.baseCash + totalReceived - totalSpent;
  const daysElapsed = getDaysElapsed();
  const daysInMonth = getDaysInMonth();
  const effectiveTotalSpent = effectiveNeedsSpent + effectiveWantsSpent + effectiveSavingsSpent;
  const dailyBurnRate = daysElapsed > 0 ? effectiveTotalSpent / daysElapsed : 0;
  const runwayDays =
    dailyBurnRate > 0
      ? Math.floor(netBalance / dailyBurnRate)
      : daysInMonth - daysElapsed;

  const noSpendStreak = computeNoSpendStreak(transactions);
  const streakUnlock = getStreakUnlock(noSpendStreak);
  const detectedSubscriptions = detectSubscriptions(transactions);

  return (
    <FinanceContext.Provider
      value={{
        transactions,
        settings,
        addTransaction,
        deleteTransaction,
        updateTransaction,
        updateSettings,
        clearAllData,
        setReminder,
        reminders,
        currentMonthTransactions,
        netBalance,
        dailyBurnRate,
        runwayDays,
        totalSpent,
        totalReceived,
        needsSpent,
        wantsSpent,
        savingsSpent,
        effectiveNeedsSpent,
        effectiveWantsSpent,
        effectiveSavingsSpent,
        pendingReceivables,
        totalPendingReceivables,
        noSpendStreak,
        streakUnlock,
        detectedSubscriptions,
        isLoaded,
      }}
    >
      {children}
    </FinanceContext.Provider>
  );
}

export function useFinance() {
  const ctx = useContext(FinanceContext);
  if (!ctx) throw new Error("useFinance must be used within FinanceProvider");
  return ctx;
}
