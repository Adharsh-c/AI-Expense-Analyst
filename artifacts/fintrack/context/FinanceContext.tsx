import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

export type Category = "needs" | "wants" | "savings";

export interface Transaction {
  id: string;
  amount: number;
  merchant: string;
  category: Category;
  date: string;
  method: "manual" | "upi_paste";
  p2pFlag: boolean;
  note?: string;
}

export interface FinanceSettings {
  salary: number;
  baseCash: number;
  currency: string;
  savingsGoalName: string;
  savingsGoalTarget: number;
}

interface FinanceContextType {
  transactions: Transaction[];
  settings: FinanceSettings;
  addTransaction: (t: Omit<Transaction, "id">) => void;
  deleteTransaction: (id: string) => void;
  updateTransaction: (id: string, updates: Partial<Transaction>) => void;
  updateSettings: (s: Partial<FinanceSettings>) => void;
  clearAllData: () => void;
  currentMonthTransactions: Transaction[];
  netBalance: number;
  dailyBurnRate: number;
  runwayDays: number;
  totalSpent: number;
  needsSpent: number;
  wantsSpent: number;
  savingsSpent: number;
  isLoaded: boolean;
}

const STORAGE_KEY_TXN = "fintrack_transactions";
const STORAGE_KEY_SETTINGS = "fintrack_settings";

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

export function FinanceProvider({ children }: { children: React.ReactNode }) {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [settings, setSettings] = useState<FinanceSettings>(DEFAULT_SETTINGS);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const [txnRaw, settingsRaw] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEY_TXN),
          AsyncStorage.getItem(STORAGE_KEY_SETTINGS),
        ]);
        if (txnRaw) setTransactions(JSON.parse(txnRaw));
        if (settingsRaw) setSettings({ ...DEFAULT_SETTINGS, ...JSON.parse(settingsRaw) });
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

  const addTransaction = useCallback((t: Omit<Transaction, "id">) => {
    const newTxn: Transaction = {
      ...t,
      id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
    };
    setTransactions((prev) => {
      const updated = [newTxn, ...prev];
      saveTransactions(updated);
      return updated;
    });
  }, [saveTransactions]);

  const deleteTransaction = useCallback((id: string) => {
    setTransactions((prev) => {
      const updated = prev.filter((t) => t.id !== id);
      saveTransactions(updated);
      return updated;
    });
  }, [saveTransactions]);

  const updateTransaction = useCallback((id: string, updates: Partial<Transaction>) => {
    setTransactions((prev) => {
      const updated = prev.map((t) => (t.id === id ? { ...t, ...updates } : t));
      saveTransactions(updated);
      return updated;
    });
  }, [saveTransactions]);

  const updateSettings = useCallback((s: Partial<FinanceSettings>) => {
    setSettings((prev) => {
      const updated = { ...prev, ...s };
      saveSettings(updated);
      return updated;
    });
  }, [saveSettings]);

  const clearAllData = useCallback(() => {
    setTransactions([]);
    setSettings(DEFAULT_SETTINGS);
    AsyncStorage.multiRemove([STORAGE_KEY_TXN, STORAGE_KEY_SETTINGS]);
  }, []);

  const monthKey = getCurrentMonthKey();
  const currentMonthTransactions = transactions.filter((t) =>
    t.date.startsWith(monthKey)
  );

  const needsSpent = currentMonthTransactions
    .filter((t) => t.category === "needs")
    .reduce((s, t) => s + t.amount, 0);
  const wantsSpent = currentMonthTransactions
    .filter((t) => t.category === "wants")
    .reduce((s, t) => s + t.amount, 0);
  const savingsSpent = currentMonthTransactions
    .filter((t) => t.category === "savings")
    .reduce((s, t) => s + t.amount, 0);
  const totalSpent = needsSpent + wantsSpent + savingsSpent;

  const netBalance = settings.salary + settings.baseCash - totalSpent;
  const daysElapsed = getDaysElapsed();
  const daysInMonth = getDaysInMonth();
  const dailyBurnRate = daysElapsed > 0 ? totalSpent / daysElapsed : 0;
  const runwayDays = dailyBurnRate > 0
    ? Math.floor(netBalance / dailyBurnRate)
    : daysInMonth - daysElapsed;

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
        currentMonthTransactions,
        netBalance,
        dailyBurnRate,
        runwayDays,
        totalSpent,
        needsSpent,
        wantsSpent,
        savingsSpent,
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
