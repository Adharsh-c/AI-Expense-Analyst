import React, { useState, useRef, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  FlatList,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather, Ionicons } from "@expo/vector-icons";
import { format } from "date-fns";
import { useColors } from "@/hooks/useColors";
import { useFinance } from "@/context/FinanceContext";

interface Message {
  id: string;
  role: "system" | "user";
  text: string;
  ts: Date;
}

function formatCurrency(n: number, currency: string) {
  if (Math.abs(n) >= 100000) return `${currency}${(n / 100000).toFixed(2)}L`;
  if (Math.abs(n) >= 1000) return `${currency}${(n / 1000).toFixed(1)}K`;
  return `${currency}${Math.abs(n).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
}

function buildSummary(ctx: {
  currency: string;
  netBalance: number;
  dailyBurnRate: number;
  runwayDays: number;
  totalIncome: number;
  needsSpent: number;
  wantsSpent: number;
  savingsSpent: number;
  needsAllocated: number;
  wantsAllocated: number;
  savingsAllocated: number;
  savingsGoalName: string;
  savingsGoalTarget: number;
  goalProgress: number;
  recentTxns: { date: string; merchant: string; category: string; amount: number; method: string; p2pFlag: boolean }[];
  currency2: string;
}): string {
  const c = ctx.currency;
  const overNeeds = ctx.needsSpent > ctx.needsAllocated;
  const overWants = ctx.wantsSpent > ctx.wantsAllocated;
  const alerts: string[] = [];
  if (overNeeds) alerts.push(`**Needs:** EXCEEDED by ${formatCurrency(ctx.needsSpent - ctx.needsAllocated, c)}. Immediate category lock recommended.`);
  if (overWants) alerts.push(`**Wants:** EXCEEDED by ${formatCurrency(ctx.wantsSpent - ctx.wantsAllocated, c)}. Immediate category lock recommended.`);
  const p2pTxns = ctx.recentTxns.filter((t) => t.p2pFlag).slice(0, 3);
  p2pTxns.forEach((t) => {
    alerts.push(`⚠️ P2P Action Required: You transferred ${formatCurrency(t.amount, c)} to ${t.merchant} via UPI. Classified as 'Wants'. Update category if this was a Need.`);
  });

  const top3wants = [...ctx.recentTxns]
    .filter((t) => t.category === "wants")
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 3);

  const tip1 = top3wants[0]
    ? `**${top3wants[0].merchant}:** Eliminating this ${formatCurrency(top3wants[0].amount, c)} outflow extends your runway by ${ctx.dailyBurnRate > 0 ? Math.round(top3wants[0].amount / ctx.dailyBurnRate) : 0} days and reclaims ${formatCurrency(top3wants[0].amount, c)} monthly.`
    : "**Discretionary Review:** Log and categorize all Wants transactions for a full leakage analysis.";

  const streakMsg = ctx.recentTxns.length === 0
    ? "**No-Spend Streak:** Zero transactions logged. Start tracking to unlock behavioral insights."
    : `**Behavioral Insight:** ${ctx.recentTxns.filter((t) => t.category === "savings").length} savings entries logged this month — maintain this discipline to hit your ${ctx.savingsGoalName} goal faster.`;

  const recentLines = ctx.recentTxns.slice(0, 5).map((t) => {
    const dateStr = format(new Date(t.date), "HH:mm / dd-MM");
    const method = t.method === "upi_paste" ? "Automated UPI" : "Manual";
    const cat = t.category.charAt(0).toUpperCase() + t.category.slice(1);
    return `• ${dateStr} — ${method} — ${cat} — ${t.merchant} — ${formatCurrency(t.amount, c)}${t.p2pFlag ? " [P2P]" : ""}`;
  });

  return [
    "## 📊 EXECUTIVE FINANCIAL SUMMARY",
    `• **Current Net Balance:** ${formatCurrency(ctx.netBalance, c)}`,
    `• **Daily Burn Rate:** ${formatCurrency(ctx.dailyBurnRate, c)} / day (Average velocity this month)`,
    `• **Predicted Financial Runway:** ⏳ **${ctx.runwayDays} Days Remaining** before balance depletion based on current daily burn speed.`,
    "",
    "### 💰 Monthly Overview (50/30/20 Breakdown)",
    `• **Total Salary / Inflow:** ${formatCurrency(ctx.totalIncome, c)}`,
    `• **Remaining Needs (50%):** ${formatCurrency(Math.max(0, ctx.needsAllocated - ctx.needsSpent), c)} / ${formatCurrency(ctx.needsAllocated, c)}`,
    `• **Remaining Wants (30%):** ${formatCurrency(Math.max(0, ctx.wantsAllocated - ctx.wantsSpent), c)} / ${formatCurrency(ctx.wantsAllocated, c)}`,
    `• **Saved / Invested (20%):** ${formatCurrency(ctx.savingsSpent, c)} → *Goal Progress: ${ctx.goalProgress}% of ${ctx.savingsGoalName}*`,
    "",
    ...(recentLines.length > 0 ? ["### 📝 Recent Transactions", ...recentLines, ""] : []),
    "## 🚨 BUDGET ALERTS & UNWANTED EXPENSE FLAGS",
    alerts.length > 0 ? alerts.join("\n") : "🟢 All budget thresholds are in excellent standing.",
    "",
    "## ✂️ STRATEGIC EXPENSE REDUCTION ADVICE",
    `1. ${tip1}`,
    `2. ${streakMsg}`,
  ].join("\n");
}

function parseAmount(text: string): number | null {
  const patterns = [
    /(?:rs\.?|₹|inr)\s*([\d,]+(?:\.\d{1,2})?)/i,
    /([\d,]+(?:\.\d{1,2})?)\s*(?:rs\.?|₹|inr)/i,
    /\b([\d,]{3,}(?:\.\d{1,2})?)\b/,
  ];
  for (const p of patterns) {
    const m = text.match(p);
    if (m) {
      const n = parseFloat(m[1].replace(/,/g, ""));
      if (n > 0) return n;
    }
  }
  return null;
}

function computeWalletResponse(
  question: string,
  ctx: {
    currency: string;
    netBalance: number;
    dailyBurnRate: number;
    runwayDays: number;
  }
): string {
  const c = ctx.currency;
  const amount = parseAmount(question);
  if (amount === null) {
    return "I couldn't extract a transaction amount from your question. Please include an amount like ₹2,000 or Rs 5000.";
  }

  const newBalance = ctx.netBalance - amount;
  const newRunway = ctx.dailyBurnRate > 0 ? Math.floor(newBalance / ctx.dailyBurnRate) : ctx.runwayDays;
  const runwayImpact = ctx.runwayDays - newRunway;
  const verdict = newBalance < 0 ? "🔴 INSUFFICIENT BALANCE" : runwayImpact > 5 ? "🟡 HIGH IMPACT" : "🟢 MANAGEABLE";

  return [
    `## 💬 WALLET RESPONSIVENESS`,
    `**Purchase Requested:** ${formatCurrency(amount, c)}`,
    `**Verdict:** ${verdict}`,
    "",
    `• Current Balance: ${formatCurrency(ctx.netBalance, c)}`,
    `• Balance After: ${formatCurrency(newBalance, c)}`,
    `• Runway Before: ${ctx.runwayDays} days`,
    `• Runway After: ${newRunway} days`,
    `• **Runway Impact: −${runwayImpact} day${runwayImpact !== 1 ? "s" : ""}**`,
    "",
    newBalance < 0
      ? `❌ This purchase of ${formatCurrency(amount, c)} exceeds your current net balance. Do not proceed.`
      : runwayImpact > 5
      ? `⚠️ This purchase shrinks your runway by ${runwayImpact} days. Consider deferring or reducing the spend.`
      : `✅ Financially viable. Proceed — runway impact is within acceptable bounds.`,
  ].join("\n");
}

function renderMarkdown(text: string, colors: ReturnType<typeof useColors>) {
  const lines = text.split("\n");
  return lines.map((line, i) => {
    if (line.startsWith("## ")) {
      return (
        <Text key={i} style={[styles.mdH2, { color: colors.foreground }]}>
          {line.replace("## ", "")}
        </Text>
      );
    }
    if (line.startsWith("### ")) {
      return (
        <Text key={i} style={[styles.mdH3, { color: colors.foreground }]}>
          {line.replace("### ", "")}
        </Text>
      );
    }
    if (line.startsWith("• ") || line.startsWith("* ")) {
      const content = line.replace(/^[•*]\s/, "");
      return (
        <Text key={i} style={[styles.mdBullet, { color: colors.foreground }]}>
          {"• "}{renderInline(content, colors)}
        </Text>
      );
    }
    if (/^\d+\.\s/.test(line)) {
      const content = line.replace(/^\d+\.\s/, "");
      return (
        <Text key={i} style={[styles.mdBullet, { color: colors.foreground }]}>
          {line.match(/^\d+/)![0] + ". "}{renderInline(content, colors)}
        </Text>
      );
    }
    if (line.trim() === "") return <View key={i} style={{ height: 6 }} />;
    return (
      <Text key={i} style={[styles.mdBody, { color: colors.foreground }]}>
        {renderInline(line, colors)}
      </Text>
    );
  });
}

function renderInline(text: string, colors: ReturnType<typeof useColors>) {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <Text key={i} style={{ fontFamily: "Inter_600SemiBold", color: colors.foreground }}>
          {part.slice(2, -2)}
        </Text>
      );
    }
    if (part.startsWith("*") && part.endsWith("*")) {
      return (
        <Text key={i} style={{ fontFamily: "Inter_400Regular", color: colors.mutedForeground }}>
          {part.slice(1, -1)}
        </Text>
      );
    }
    return <Text key={i}>{part}</Text>;
  });
}

function ChatBubble({ msg, colors }: { msg: Message; colors: ReturnType<typeof useColors> }) {
  const isUser = msg.role === "user";
  return (
    <View style={[styles.bubbleWrapper, isUser ? styles.bubbleRight : styles.bubbleLeft]}>
      {!isUser && (
        <View style={[styles.avatarDot, { backgroundColor: colors.needs }]}>
          <Text style={{ color: "#fff", fontSize: 10, fontFamily: "Inter_700Bold" }}>FT</Text>
        </View>
      )}
      <View
        style={[
          styles.bubble,
          isUser
            ? { backgroundColor: colors.primary }
            : { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1 },
          { maxWidth: "85%" },
        ]}
      >
        {isUser ? (
          <Text style={[styles.mdBody, { color: colors.primaryForeground }]}>{msg.text}</Text>
        ) : (
          <View style={{ gap: 2 }}>{renderMarkdown(msg.text, colors)}</View>
        )}
        <Text style={[styles.ts, { color: isUser ? colors.primaryForeground : colors.mutedForeground, opacity: 0.6 }]}>
          {format(msg.ts, "HH:mm")}
        </Text>
      </View>
    </View>
  );
}

export default function AdvisorScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const finance = useFinance();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const listRef = useRef<FlatList>(null);
  const topInset = Platform.OS === "web" ? 67 : 0;

  const {
    settings,
    netBalance,
    dailyBurnRate,
    runwayDays,
    needsSpent,
    wantsSpent,
    savingsSpent,
    currentMonthTransactions,
  } = finance;

  const { salary, baseCash, currency, savingsGoalName, savingsGoalTarget } = settings;
  const totalIncome = salary + baseCash;
  const needsAllocated = salary * 0.5;
  const wantsAllocated = salary * 0.3;
  const savingsAllocated = salary * 0.2;
  const goalProgress =
    savingsGoalTarget > 0
      ? Math.min(Math.round((savingsSpent / savingsGoalTarget) * 100), 100)
      : 0;

  const getSummary = useCallback(() => {
    return buildSummary({
      currency,
      netBalance,
      dailyBurnRate,
      runwayDays,
      totalIncome,
      needsSpent,
      wantsSpent,
      savingsSpent,
      needsAllocated,
      wantsAllocated,
      savingsAllocated,
      savingsGoalName,
      savingsGoalTarget,
      goalProgress,
      recentTxns: currentMonthTransactions.slice(0, 10).map((t) => ({
        date: t.date,
        merchant: t.merchant,
        category: t.category,
        amount: t.amount,
        method: t.method,
        p2pFlag: t.p2pFlag,
      })),
      currency2: currency,
    });
  }, [currency, netBalance, dailyBurnRate, runwayDays, totalIncome, needsSpent, wantsSpent, savingsSpent, needsAllocated, wantsAllocated, savingsAllocated, savingsGoalName, savingsGoalTarget, goalProgress, currentMonthTransactions]);

  const handleSend = useCallback(() => {
    if (!input.trim()) return;
    const userMsg: Message = {
      id: Date.now().toString(),
      role: "user",
      text: input.trim(),
      ts: new Date(),
    };
    const text = input.trim().toLowerCase();
    let responseText: string;

    const isWalletQuery =
      /can i (buy|afford|spend|get|purchase)/i.test(text) ||
      /should i (buy|spend|purchase)/i.test(text) ||
      /what (if|happens) (i|if)/i.test(text) ||
      /impact of/i.test(text) ||
      /how much (runway|days)/i.test(text) ||
      parseAmount(text) !== null;

    const isSummaryQuery =
      /summary|overview|status|how am i doing|my finances|financial/i.test(text);

    if (isWalletQuery) {
      responseText = computeWalletResponse(input.trim(), {
        currency,
        netBalance,
        dailyBurnRate,
        runwayDays,
      });
    } else if (isSummaryQuery) {
      responseText = getSummary();
    } else {
      responseText = `I'm your financial intelligence layer. Ask me:\n\n• "Can I buy a ${currency}3,000 shirt?"\n• "What if I spend ${currency}10,000 on a trip?"\n• "Show my financial summary"\n• Any purchase amount for instant runway impact analysis.`;
    }

    const sysMsg: Message = {
      id: (Date.now() + 1).toString(),
      role: "system",
      text: responseText,
      ts: new Date(),
    };
    setMessages((prev) => [...prev, userMsg, sysMsg]);
    setInput("");
    setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
  }, [input, currency, netBalance, dailyBurnRate, runwayDays, getSummary]);

  const handleQuickSummary = useCallback(() => {
    const sysMsg: Message = {
      id: Date.now().toString(),
      role: "system",
      text: getSummary(),
      ts: new Date(),
    };
    setMessages((prev) => [...prev, sysMsg]);
    setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
  }, [getSummary]);

  const SUGGESTIONS = [
    `Can I spend ${currency}2,000?`,
    `What if I buy for ${currency}5,000?`,
    "Show my summary",
  ];

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.background }]}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={0}
    >
      {/* Header */}
      <View
        style={[
          styles.header,
          {
            paddingTop: insets.top + topInset + 16,
            backgroundColor: colors.background,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <View>
          <Text style={[styles.headerTitle, { color: colors.foreground }]}>FinTrack Advisor</Text>
          <Text style={[styles.headerSub, { color: colors.mutedForeground }]}>
            AI-powered financial intelligence
          </Text>
        </View>
        <TouchableOpacity
          onPress={handleQuickSummary}
          style={[styles.summaryBtn, { backgroundColor: colors.muted, borderColor: colors.border }]}
        >
          <Feather name="bar-chart" size={14} color={colors.foreground} />
          <Text style={[styles.summaryBtnText, { color: colors.foreground }]}>Summary</Text>
        </TouchableOpacity>
      </View>

      {/* Messages */}
      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(m) => m.id}
        renderItem={({ item }) => <ChatBubble msg={item} colors={colors} />}
        contentContainerStyle={{
          padding: 16,
          gap: 12,
          flexGrow: 1,
          paddingBottom: 16,
        }}
        ListEmptyComponent={
          <View style={styles.empty}>
            <View style={[styles.emptyIcon, { backgroundColor: colors.muted }]}>
              <Text style={{ fontSize: 32 }}>🧠</Text>
            </View>
            <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
              Financial Intelligence Ready
            </Text>
            <Text style={[styles.emptyBody, { color: colors.mutedForeground }]}>
              Ask about any purchase impact, check your runway, or request a full financial summary.
            </Text>
            <View style={styles.suggestions}>
              {SUGGESTIONS.map((s) => (
                <TouchableOpacity
                  key={s}
                  style={[styles.chip, { backgroundColor: colors.muted, borderColor: colors.border }]}
                  onPress={() => {
                    setInput(s);
                  }}
                >
                  <Text style={[styles.chipText, { color: colors.foreground }]}>{s}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        }
        showsVerticalScrollIndicator={false}
        onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
      />

      {/* Input */}
      <View
        style={[
          styles.inputBar,
          {
            backgroundColor: colors.background,
            borderTopColor: colors.border,
            paddingBottom: insets.bottom + (Platform.OS === "web" ? 34 : 0) + 8,
          },
        ]}
      >
        <View style={[styles.inputWrapper, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <TextInput
            style={[styles.textInput, { color: colors.foreground }]}
            placeholder={`Can I spend ${currency}3,000 on a shirt?`}
            placeholderTextColor={colors.mutedForeground}
            value={input}
            onChangeText={setInput}
            returnKeyType="send"
            onSubmitEditing={handleSend}
            multiline={false}
          />
          <TouchableOpacity
            onPress={handleSend}
            style={[
              styles.sendBtn,
              { backgroundColor: input.trim() ? colors.primary : colors.muted },
            ]}
            disabled={!input.trim()}
          >
            <Feather name="send" size={16} color={input.trim() ? colors.primaryForeground : colors.mutedForeground} />
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: { fontSize: 22, fontFamily: "Inter_700Bold" },
  headerSub: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2 },
  summaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  summaryBtnText: { fontSize: 13, fontFamily: "Inter_500Medium" },
  bubbleWrapper: { flexDirection: "row", gap: 8, alignItems: "flex-end" },
  bubbleLeft: { justifyContent: "flex-start" },
  bubbleRight: { justifyContent: "flex-end" },
  avatarDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    marginBottom: 2,
  },
  bubble: { borderRadius: 16, padding: 14, gap: 4 },
  ts: { fontSize: 10, fontFamily: "Inter_400Regular", marginTop: 4, textAlign: "right" },
  mdH2: { fontSize: 15, fontFamily: "Inter_700Bold", marginTop: 4, marginBottom: 2 },
  mdH3: { fontSize: 14, fontFamily: "Inter_600SemiBold", marginTop: 4, marginBottom: 1 },
  mdBullet: { fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 20 },
  mdBody: { fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 20 },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 40, gap: 12 },
  emptyIcon: { width: 72, height: 72, borderRadius: 36, alignItems: "center", justifyContent: "center", marginBottom: 4 },
  emptyTitle: { fontSize: 18, fontFamily: "Inter_600SemiBold", textAlign: "center" },
  emptyBody: { fontSize: 14, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 20, maxWidth: 280 },
  suggestions: { flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "center", marginTop: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1 },
  chipText: { fontSize: 13, fontFamily: "Inter_500Medium" },
  inputBar: { paddingHorizontal: 12, paddingTop: 8, borderTopWidth: StyleSheet.hairlineWidth },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 24,
    borderWidth: 1,
    paddingLeft: 16,
    paddingRight: 6,
    paddingVertical: 6,
    gap: 8,
  },
  textInput: { flex: 1, fontSize: 15, fontFamily: "Inter_400Regular", paddingVertical: 6 },
  sendBtn: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
});
