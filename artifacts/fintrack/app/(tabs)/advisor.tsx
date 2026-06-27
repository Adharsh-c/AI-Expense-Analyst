import React, { useState, useRef, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  FlatList,
  Animated,
  Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather, Ionicons } from "@expo/vector-icons";
import { format } from "date-fns";
import * as Haptics from "expo-haptics";
import { useColors } from "@/hooks/useColors";
import { useFinance } from "@/context/FinanceContext";
import { parseUPISMS } from "@/utils/upiParser";

// ─────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────
function fmtAmt(n: number, c: string) {
  if (Math.abs(n) >= 100000) return `${c}${(n / 100000).toFixed(2)}L`;
  if (Math.abs(n) >= 1000) return `${c}${(n / 1000).toFixed(1)}K`;
  return `${c}${Math.abs(n).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
}

function parseAmount(text: string): number | null {
  const pats = [
    /(?:rs\.?|₹|inr)\s*([\d,]+(?:\.\d{1,2})?)/i,
    /([\d,]+(?:\.\d{1,2})?)\s*(?:rs\.?|₹|inr)/i,
    /\b([\d,]{3,}(?:\.\d{1,2})?)\b/,
  ];
  for (const p of pats) {
    const m = text.match(p);
    if (m) {
      const n = parseFloat(m[1].replace(/,/g, ""));
      if (n > 0) return n;
    }
  }
  return null;
}

// ─────────────────────────────────────────────
// Streak card
// ─────────────────────────────────────────────
const STREAK_MILESTONES = [
  { days: 1, emoji: "🌱", label: "Getting started" },
  { days: 3, emoji: "🔥", label: "On a roll!" },
  { days: 5, emoji: "⚡", label: "Dark Mode Unlocked!" },
  { days: 7, emoji: "🏆", label: "Week warrior!" },
  { days: 10, emoji: "💎", label: "Focus Mode Unlocked!" },
];

function StreakCard({ streak, unlock }: { streak: number; unlock: string | null }) {
  const colors = useColors();
  const milestone = [...STREAK_MILESTONES].reverse().find((m) => streak >= m.days);
  const emoji = streak === 0 ? "💤" : milestone?.emoji ?? "🌱";
  const label = streak === 0 ? "No active streak" : (milestone?.label ?? "Keep going!");
  const nextMilestone = STREAK_MILESTONES.find((m) => m.days > streak);
  const daysToNext = nextMilestone ? nextMilestone.days - streak : null;

  return (
    <View style={[styles.streakCard, { backgroundColor: streak > 0 ? colors.savings + "22" : colors.muted, borderColor: streak > 0 ? colors.savings + "55" : colors.border }]}>
      <View style={styles.streakLeft}>
        <Text style={styles.streakEmoji}>{emoji}</Text>
        <View>
          <Text style={[styles.streakTitle, { color: colors.foreground }]}>
            {streak === 0 ? "No-Spend Streak" : `${streak}-Day No-Spend Streak`}
          </Text>
          <Text style={[styles.streakLabel, { color: streak > 0 ? colors.savings : colors.mutedForeground }]}>
            {label}
          </Text>
          {daysToNext && streak > 0 && (
            <Text style={[styles.streakNext, { color: colors.mutedForeground }]}>
              {daysToNext} day{daysToNext !== 1 ? "s" : ""} to next milestone
            </Text>
          )}
        </View>
      </View>
      {unlock && (
        <View style={[styles.unlockBadge, { backgroundColor: colors.savings }]}>
          <Ionicons name="lock-open" size={10} color="#fff" />
          <Text style={styles.unlockText}>{unlock.replace("_", " ")}</Text>
        </View>
      )}
    </View>
  );
}

// ─────────────────────────────────────────────
// Subscription action card
// ─────────────────────────────────────────────
function SubscriptionCard({
  merchant,
  count,
  monthlyEstimate,
  currency,
  hasReminder,
  onReminder,
}: {
  merchant: string;
  count: number;
  monthlyEstimate: number;
  currency: string;
  hasReminder: boolean;
  onReminder: () => void;
}) {
  const colors = useColors();
  const [expanded, setExpanded] = useState(false);

  const CANCEL_STEPS: Record<string, string[]> = {
    netflix: ["Open Netflix app", "Tap Profile → Manage Account", "Select Plan → Cancel Membership"],
    spotify: ["Open Spotify app", "Settings → Account → Subscription", "Tap Cancel Spotify Free / Premium"],
    amazon: ["Open Amazon app", "Account → Prime Membership", "Tap End Membership"],
    hotstar: ["Open Disney+ Hotstar", "Profile → Subscription", "Cancel Auto-Renewal"],
    swiggy: ["Open Swiggy app", "Profile → Swiggy One", "Cancel Membership"],
    zomato: ["Open Zomato app", "Account → Zomato Gold/Pro", "Manage Subscription → Cancel"],
  };

  const steps =
    CANCEL_STEPS[merchant.toLowerCase()] ??
    [`Open the ${merchant} app`, "Go to Account / Profile settings", "Find Subscription or Membership section", "Select Cancel or Deactivate"];

  return (
    <View style={[styles.subCard, { backgroundColor: colors.card, borderColor: colors.warning + "55" }]}>
      <TouchableOpacity onPress={() => setExpanded((p) => !p)} activeOpacity={0.7} style={styles.subCardHeader}>
        <View style={styles.subCardLeft}>
          <View style={[styles.subDot, { backgroundColor: colors.warning }]} />
          <View>
            <Text style={[styles.subMerchant, { color: colors.foreground }]}>{merchant}</Text>
            <Text style={[styles.subMeta, { color: colors.mutedForeground }]}>
              {count}× · {fmtAmt(monthlyEstimate, currency)} leakage detected
            </Text>
          </View>
        </View>
        <Feather
          name={expanded ? "chevron-up" : "chevron-down"}
          size={16}
          color={colors.mutedForeground}
        />
      </TouchableOpacity>

      {expanded && (
        <View style={[styles.subExpanded, { borderTopColor: colors.border }]}>
          <Text style={[styles.subStepsTitle, { color: colors.mutedForeground }]}>HOW TO CANCEL</Text>
          {steps.map((step, i) => (
            <View key={i} style={styles.subStep}>
              <View style={[styles.subStepNum, { backgroundColor: colors.muted }]}>
                <Text style={[styles.subStepNumText, { color: colors.mutedForeground }]}>{i + 1}</Text>
              </View>
              <Text style={[styles.subStepText, { color: colors.foreground }]}>{step}</Text>
            </View>
          ))}

          <TouchableOpacity
            style={[
              styles.reminderBtn,
              {
                backgroundColor: hasReminder ? colors.savings + "22" : colors.muted,
                borderColor: hasReminder ? colors.savings : colors.border,
              },
            ]}
            onPress={onReminder}
          >
            <Ionicons
              name={hasReminder ? "checkmark-circle" : "alarm-outline"}
              size={14}
              color={hasReminder ? colors.savings : colors.foreground}
            />
            <Text style={[styles.reminderBtnText, { color: hasReminder ? colors.savings : colors.foreground }]}>
              {hasReminder ? "Reminder set ✓" : "Remind me 1 day before next billing"}
            </Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

// ─────────────────────────────────────────────
// Chat types & rendering
// ─────────────────────────────────────────────
interface Message {
  id: string;
  role: "system" | "user";
  blocks: Block[];
  ts: Date;
}

type Block =
  | { type: "heading"; level: 2 | 3; text: string }
  | { type: "bullet"; text: string }
  | { type: "spacer" }
  | { type: "body"; text: string }
  | { type: "verdict"; ok: boolean | null; text: string }
  | { type: "ingestion"; status: "Success" | "Failed"; data: Record<string, string> };

function parseInline(text: string, colors: ReturnType<typeof useColors>): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return parts.map((p, i) => {
    if (p.startsWith("**") && p.endsWith("**"))
      return <Text key={i} style={{ fontFamily: "Inter_600SemiBold", color: colors.foreground }}>{p.slice(2, -2)}</Text>;
    if (p.startsWith("*") && p.endsWith("*"))
      return <Text key={i} style={{ fontFamily: "Inter_400Regular", color: colors.mutedForeground }}>{p.slice(1, -1)}</Text>;
    return <Text key={i}>{p}</Text>;
  });
}

function BlockView({ block, colors }: { block: Block; colors: ReturnType<typeof useColors> }) {
  switch (block.type) {
    case "heading":
      return (
        <Text style={block.level === 2
          ? [styles.bH2, { color: colors.foreground }]
          : [styles.bH3, { color: colors.foreground }]}>
          {block.text}
        </Text>
      );
    case "bullet":
      return (
        <Text style={[styles.bBullet, { color: colors.foreground }]}>
          {"• "}{parseInline(block.text, colors)}
        </Text>
      );
    case "spacer":
      return <View style={{ height: 6 }} />;
    case "body":
      return (
        <Text style={[styles.bBody, { color: colors.foreground }]}>
          {parseInline(block.text, colors)}
        </Text>
      );
    case "verdict":
      return (
        <View style={[styles.verdictBox, {
          backgroundColor: block.ok === null ? colors.muted
            : block.ok ? colors.savings + "22" : colors.destructive + "18",
          borderColor: block.ok === null ? colors.border
            : block.ok ? colors.savings + "55" : colors.destructive + "55",
        }]}>
          <Text style={[styles.verdictText, {
            color: block.ok === null ? colors.foreground
              : block.ok ? colors.savings : colors.destructive,
          }]}>{block.text}</Text>
        </View>
      );
    case "ingestion": {
      const isOk = block.status === "Success";
      return (
        <View style={[styles.ingestionBox, { backgroundColor: colors.muted, borderColor: colors.border }]}>
          <View style={styles.ingestionHeader}>
            <Ionicons name={isOk ? "checkmark-circle" : "close-circle"} size={14} color={isOk ? colors.savings : colors.destructive} />
            <Text style={[styles.ingestionStatus, { color: isOk ? colors.savings : colors.destructive }]}>
              Parsing {block.status}
            </Text>
          </View>
          {Object.entries(block.data).map(([k, v]) => (
            <Text key={k} style={[styles.ingestionRow, { color: colors.foreground }]}>
              <Text style={{ color: colors.mutedForeground, fontFamily: "Inter_500Medium" }}>{k}: </Text>{v}
            </Text>
          ))}
        </View>
      );
    }
  }
}

function ChatBubble({ msg, colors }: { msg: Message; colors: ReturnType<typeof useColors> }) {
  const isUser = msg.role === "user";
  return (
    <View style={[styles.bubbleWrapper, isUser ? styles.bubbleRight : styles.bubbleLeft]}>
      {!isUser && (
        <View style={[styles.avatarDot, { backgroundColor: colors.needs }]}>
          <Text style={{ color: "#fff", fontSize: 9, fontFamily: "Inter_700Bold" }}>FT</Text>
        </View>
      )}
      <View style={[
        styles.bubble,
        { maxWidth: "88%" },
        isUser
          ? { backgroundColor: colors.primary }
          : { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1 },
      ]}>
        {isUser
          ? <Text style={[styles.bBody, { color: colors.primaryForeground }]}>{msg.blocks[0]?.type === "body" ? (msg.blocks[0] as any).text : ""}</Text>
          : <View style={{ gap: 3 }}>{msg.blocks.map((b, i) => <BlockView key={i} block={b} colors={colors} />)}</View>
        }
        <Text style={[styles.ts, {
          color: isUser ? colors.primaryForeground : colors.mutedForeground,
          opacity: 0.55,
        }]}>{format(msg.ts, "HH:mm")}</Text>
      </View>
    </View>
  );
}

// ─────────────────────────────────────────────
// Response builders
// ─────────────────────────────────────────────
function buildWalletResponse(question: string, ctx: {
  currency: string; netBalance: number; dailyBurnRate: number; runwayDays: number;
}): Block[] {
  const c = ctx.currency;
  const amount = parseAmount(question);
  if (amount === null) {
    return [
      { type: "heading", level: 2, text: "💬 WALLET CONVERSATION LAYER" },
      { type: "body", text: "**Agent Response:** I couldn't extract an amount from your question. Include a value like ₹2,000 or Rs 5000." },
    ];
  }
  const newBalance = ctx.netBalance - amount;
  const newRunway = ctx.dailyBurnRate > 0 ? Math.floor(newBalance / ctx.dailyBurnRate) : ctx.runwayDays;
  const impact = ctx.runwayDays - newRunway;
  const ok = newBalance >= 0 && impact <= 5;
  const verdict = newBalance < 0 ? "🔴 INSUFFICIENT BALANCE — Do not proceed."
    : impact > 5 ? `🟡 HIGH IMPACT — Runway shrinks ${impact} days. Consider waiting.`
    : `🟢 VIABLE — Within acceptable bounds. Runway impact: −${impact} day${impact !== 1 ? "s" : ""}.`;

  return [
    { type: "heading", level: 2, text: "💬 WALLET CONVERSATION LAYER" },
    { type: "bullet", text: `Purchase Requested: **${fmtAmt(amount, c)}**` },
    { type: "bullet", text: `Balance Before: **${fmtAmt(ctx.netBalance, c)}**  →  After: **${fmtAmt(newBalance, c)}**` },
    { type: "bullet", text: `Runway Before: **${ctx.runwayDays} days**  →  After: **${newRunway} days** (−${impact})` },
    { type: "spacer" },
    { type: "verdict", ok, text: verdict },
  ];
}

function buildIngestionResponse(text: string): Block[] {
  const parsed = parseUPISMS(text);
  if (!parsed) {
    return [
      { type: "heading", level: 2, text: "📲 AUTOMATED INGESTION LOG" },
      { type: "ingestion", status: "Failed", data: { reason: "Could not extract transaction fields from the provided string." } },
    ];
  }
  return [
    { type: "heading", level: 2, text: "📲 AUTOMATED INGESTION LOG" },
    {
      type: "ingestion",
      status: "Success",
      data: {
        amount: String(parsed.amount),
        type: "Debit",
        merchant: parsed.merchant,
        category: parsed.category.charAt(0).toUpperCase() + parsed.category.slice(1),
        p2p_flag: parsed.p2pFlag ? "true" : "false",
      },
    },
    { type: "spacer" },
    { type: "body", text: "**Action:** Transaction added to your logs. Review category if flagged as P2P." },
  ];
}

function buildSummaryResponse(ctx: {
  currency: string; netBalance: number; dailyBurnRate: number; runwayDays: number;
  totalIncome: number; totalReceived: number;
  needsSpent: number; wantsSpent: number; savingsSpent: number;
  needsAllocated: number; wantsAllocated: number; savingsAllocated: number;
  savingsGoalName: string; savingsGoalTarget: number; goalProgress: number;
  noSpendStreak: number; streakUnlock: string | null;
  recentTxns: { date: string; merchant: string; category: string; amount: number; method: string; p2pFlag: boolean }[];
  p2pTxns: { merchant: string; amount: number }[];
  subscriptions: { merchant: string; monthlyEstimate: number }[];
}): Block[] {
  const c = ctx.currency;
  const blocks: Block[] = [
    { type: "heading", level: 2, text: "📊 EXECUTIVE FINANCIAL SUMMARY" },
    { type: "bullet", text: `Current Net Balance: **${fmtAmt(ctx.netBalance, c)}**` },
    { type: "bullet", text: `Daily Burn Rate: **${fmtAmt(ctx.dailyBurnRate, c)} / day** (average velocity this month)` },
    { type: "bullet", text: `Predicted Financial Runway: ⏳ **${ctx.runwayDays} Days Remaining** before balance depletion at current burn speed.` },
    { type: "spacer" },
    { type: "heading", level: 3, text: "💰 Monthly Overview (50/30/20)" },
    { type: "bullet", text: `Total Salary / Inflow: **${fmtAmt(ctx.totalIncome + ctx.totalReceived, c)}**` },
    { type: "bullet", text: `Remaining Needs (50%): **${fmtAmt(Math.max(0, ctx.needsAllocated - ctx.needsSpent), c)} / ${fmtAmt(ctx.needsAllocated, c)}**` },
    { type: "bullet", text: `Remaining Wants (30%): **${fmtAmt(Math.max(0, ctx.wantsAllocated - ctx.wantsSpent), c)} / ${fmtAmt(ctx.wantsAllocated, c)}**` },
    { type: "bullet", text: `Saved / Invested (20%): **${fmtAmt(ctx.savingsSpent, c)}** → *${ctx.goalProgress}% of ${ctx.savingsGoalName}*` },
  ];

  // Upcoming / Recurring Bills from detected subscriptions
  if (ctx.subscriptions.length > 0) {
    blocks.push({ type: "spacer" });
    blocks.push({ type: "heading", level: 3, text: "📅 Upcoming / Recurring Bills" });
    ctx.subscriptions.forEach((sub) => {
      blocks.push({
        type: "bullet",
        text: `Next cycle — **${sub.merchant}** — ${fmtAmt(sub.monthlyEstimate, c)} (Status: ⏳ Pending auto-renewal)`,
      });
    });
  }

  // Recent transactions log
  if (ctx.recentTxns.length > 0) {
    blocks.push({ type: "spacer" });
    blocks.push({ type: "heading", level: 3, text: "📝 Recent Transactions & Automated Logs" });
    ctx.recentTxns.slice(0, 5).forEach((t) => {
      const d = format(new Date(t.date), "HH:mm / dd-MM");
      const method = t.method === "upi_paste" ? "Automated UPI" : t.method === "split" ? "Split" : t.method === "received" ? "Received" : "Manual";
      const cat = t.category.charAt(0).toUpperCase() + t.category.slice(1);
      blocks.push({ type: "bullet", text: `${d} — ${method} — ${cat} — ${t.merchant} — ${fmtAmt(t.amount, c)}${t.p2pFlag ? " ⚠️P2P" : ""}` });
    });
  }

  // Budget Alerts
  const needsOver = ctx.needsSpent > ctx.needsAllocated && ctx.needsAllocated > 0;
  const wantsOver = ctx.wantsSpent > ctx.wantsAllocated && ctx.wantsAllocated > 0;
  const savingsOver = ctx.savingsSpent > ctx.savingsAllocated && ctx.savingsAllocated > 0;
  const hasBudgetAlerts = needsOver || wantsOver || savingsOver || ctx.p2pTxns.length > 0 || ctx.subscriptions.length > 0;

  blocks.push({ type: "spacer" });
  blocks.push({ type: "heading", level: 2, text: "🚨 BUDGET ALERTS & UNWANTED EXPENSE FLAGS" });

  if (!hasBudgetAlerts) {
    blocks.push({ type: "verdict", ok: true, text: "🟢 All budget thresholds are in excellent standing." });
  } else {
    if (needsOver) {
      const over = ctx.needsSpent - ctx.needsAllocated;
      blocks.push({ type: "verdict", ok: false, text: `Needs: EXCEEDED by ${fmtAmt(over, c)}. Immediate category lock recommended.` });
    }
    if (wantsOver) {
      const over = ctx.wantsSpent - ctx.wantsAllocated;
      blocks.push({ type: "verdict", ok: false, text: `Wants: EXCEEDED by ${fmtAmt(over, c)}. Immediate category lock recommended.` });
    }
    if (savingsOver) {
      const over = ctx.savingsSpent - ctx.savingsAllocated;
      blocks.push({ type: "verdict", ok: false, text: `Savings: EXCEEDED by ${fmtAmt(over, c)}. Review savings allocation.` });
    }
    ctx.p2pTxns.slice(0, 3).forEach((p) => {
      blocks.push({
        type: "body",
        text: `⚠️ **P2P Action Required:** You transferred **${fmtAmt(p.amount, c)}** to **${p.merchant}** via UPI. Classified as 'Wants'. Reply 'change to need' to manually override category layer.`,
      });
    });
    if (ctx.subscriptions.length > 0) {
      const totalLeak = ctx.subscriptions.reduce((s, sub) => s + sub.monthlyEstimate, 0);
      blocks.push({
        type: "body",
        text: `🔍 **Subscription Leak Warning:** ${ctx.subscriptions.length} recurring charge${ctx.subscriptions.length !== 1 ? "s" : ""} detected. Total potential monthly leakage: **${fmtAmt(totalLeak, c)}**.`,
      });
    }
  }

  // Strategic Expense Reduction — exactly 2 items
  const topWantsTxn = [...ctx.recentTxns]
    .filter((t) => t.category === "wants" && t.method !== "received")
    .sort((a, b) => b.amount - a.amount)[0];
  const runwayGain = topWantsTxn && ctx.dailyBurnRate > 0
    ? Math.round(topWantsTxn.amount / ctx.dailyBurnRate) : 0;

  blocks.push({ type: "spacer" });
  blocks.push({ type: "heading", level: 2, text: "✂️ STRATEGIC EXPENSE REDUCTION ADVICE" });
  if (topWantsTxn) {
    blocks.push({
      type: "bullet",
      text: `**Wants — ${topWantsTxn.merchant}:** Eliminating this ${fmtAmt(topWantsTxn.amount, c)} recurring line item reclaims **${fmtAmt(topWantsTxn.amount, c)}** of capital and extends your runway by **${runwayGain} day${runwayGain !== 1 ? "s" : ""}** (${(runwayGain / (ctx.runwayDays || 1) * 100).toFixed(0)}% improvement).`,
    });
  } else {
    blocks.push({ type: "bullet", text: "**Wants:** No discretionary transactions logged yet. Start tracking to unlock personalized reduction targets." });
  }
  blocks.push({
    type: "bullet",
    text: ctx.noSpendStreak === 0
      ? `**No-Spend Streak Challenge:** Log a Wants-free day today to start building momentum. A 5-day streak unlocks Dark Mode and typically reduces monthly Wants spend by 15–20%.`
      : ctx.noSpendStreak < 5
      ? `**No-Spend Streak — Day ${ctx.noSpendStreak}:** ${5 - ctx.noSpendStreak} more days locks in Dark Mode. Sustaining this pace for 30 days projects a ${fmtAmt(Math.round(ctx.wantsSpent * 0.18), c)} monthly Wants reduction.`
      : `**No-Spend Streak — Day ${ctx.noSpendStreak}:** Elite discipline. Your trajectory suggests a **${fmtAmt(Math.round(ctx.wantsSpent * 0.22), c)}** monthly saving versus average peer cohort.`,
  });

  // Streak state
  blocks.push({ type: "spacer" });
  blocks.push({ type: "heading", level: 2, text: "🎮 GAMIFICATION & STREAK STATE" });
  blocks.push({ type: "bullet", text: `Current No-Spend Streak: **${ctx.noSpendStreak} Day${ctx.noSpendStreak !== 1 ? "s" : ""}**` });
  blocks.push({
    type: "bullet",
    text: ctx.noSpendStreak === 0
      ? "Agent Feedback: Log a want-free day to start your streak."
      : ctx.noSpendStreak < 5
      ? `Agent Feedback: ${ctx.noSpendStreak} day${ctx.noSpendStreak !== 1 ? "s" : ""} strong — ${5 - ctx.noSpendStreak} more to unlock Dark Mode. Keep the discipline.`
      : `Agent Feedback: Outstanding discipline. ${ctx.noSpendStreak}-day streak achieved.`,
  });
  blocks.push({ type: "bullet", text: `UI_UNLOCK_FLAG: **${ctx.streakUnlock ?? "NONE"}**` });

  return blocks;
}

function buildStreakResponse(streak: number, unlock: string | null): Block[] {
  return [
    { type: "heading", level: 2, text: "🎮 GAMIFICATION & STREAK STATE" },
    { type: "bullet", text: `Current No-Spend Streak: **${streak} Day${streak !== 1 ? "s" : ""}**` },
    {
      type: "bullet",
      text: streak === 0
        ? "Agent Feedback: No active streak. Avoid Wants transactions today to start building momentum."
        : streak < 3
        ? `Agent Feedback: ${streak}-day streak started. Early discipline is the hardest — and most valuable — habit to build.`
        : streak < 5
        ? `Agent Feedback: ${streak} days strong! ${5 - streak} more days to unlock **Dark Mode** theme.`
        : streak < 10
        ? `Agent Feedback: ⚡ Dark Mode unlocked at day 5. Now targeting day 10 for **Focus Mode**. ${10 - streak} days to go.`
        : `Agent Feedback: 💎 Focus Mode unlocked. Elite-tier discipline. Your runway is materially longer than when you started.`,
    },
    { type: "bullet", text: `UI_UNLOCK_FLAG: **${unlock ?? "NONE"}**` },
    { type: "spacer" },
    {
      type: "verdict",
      ok: streak >= 5,
      text: streak >= 5
        ? `🏆 ${unlock?.replace("_", " ")} active — milestone achieved.`
        : `${streak === 0 ? "Start your streak today." : `${5 - streak} day${5 - streak !== 1 ? "s" : ""} to Dark Mode unlock.`}`,
    },
  ];
}

function buildFallbackResponse(currency: string): Block[] {
  return [
    { type: "heading", level: 2, text: "💬 WALLET CONVERSATION LAYER" },
    { type: "body", text: "**Agent Response:** I'm your financial intelligence layer. Try:" },
    { type: "bullet", text: `"Can I afford ${currency}3,000 right now?"` },
    { type: "bullet", text: "\"Show my financial summary\"" },
    { type: "bullet", text: "\"What is my streak?\"" },
    { type: "bullet", text: `"Split ${currency}3,000 dinner with 3 friends"` },
    { type: "bullet", text: `"I received ${currency}1,500 from Amit"` },
    { type: "bullet", text: "Paste any UPI SMS string to auto-parse it" },
  ];
}

function buildSplitResponse(
  text: string,
  ctx: { currency: string; wantsAllocated: number; effectiveWantsSpent: number }
): Block[] {
  const total = parseAmount(text);
  const friendsMatch =
    text.match(/(?:with|among|between)\s+(\d+)\s*(?:friends?|people|persons?|others?|guys?)/i) ||
    text.match(/(\d+)\s*(?:friends?|people|persons?|others?|guys?)/i);
  const friends = friendsMatch ? parseInt(friendsMatch[1]) : 1;
  const totalPeople = friends + 1;
  const c = ctx.currency;

  if (!total) {
    return [
      { type: "heading", level: 2, text: "🎴 ACTIVE SPLIT-EXPENSE LEDGER" },
      { type: "body", text: `**Agent Response:** Couldn't extract the total. Try: "Spent ${c}3,000 on dinner, split with 3 friends".` },
    ];
  }

  const userShare = Math.round(total / totalPeople);
  const pendingAmount = total - userShare;
  const wantsRemaining = Math.max(0, ctx.wantsAllocated - ctx.effectiveWantsSpent);
  const canAfford = wantsRemaining >= userShare;

  return [
    { type: "heading", level: 2, text: "🎴 ACTIVE SPLIT-EXPENSE LEDGER" },
    { type: "bullet", text: `**Total Event Cost:** ${c}${total.toLocaleString("en-IN")} (shared by ${totalPeople} people)` },
    { type: "bullet", text: `**Your Personal Share (Deducted from Wants):** ${c}${userShare.toLocaleString("en-IN")}` },
    { type: "bullet", text: `**Pending Receivables (Owed to You):** ⏳ ${c}${pendingAmount.toLocaleString("en-IN")} from ${friends} friend${friends !== 1 ? "s" : ""}` },
    { type: "spacer" },
    {
      type: "verdict",
      ok: canAfford,
      text: canAfford
        ? `✅ Your share of ${c}${userShare.toLocaleString("en-IN")} is within Wants budget.`
        : `⚠️ Your share of ${c}${userShare.toLocaleString("en-IN")} exceeds remaining Wants (${c}${wantsRemaining.toLocaleString("en-IN")} left).`,
    },
    { type: "body", text: `*Tap **Log Split** in Transactions to record this and track the pending ${c}${pendingAmount.toLocaleString("en-IN")} receivable.*` },
  ];
}

// ─────────────────────────────────────────────
// Comparative spending query
// ─────────────────────────────────────────────
function getWeekRange(weeksAgo: number): { start: string; end: string } {
  const today = new Date();
  const dow = today.getDay();
  const daysToMon = dow === 0 ? 6 : dow - 1;
  const thisMon = new Date(today);
  thisMon.setDate(today.getDate() - daysToMon);
  const start = new Date(thisMon);
  start.setDate(thisMon.getDate() - weeksAgo * 7);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  const fmt = (d: Date) => d.toISOString().split("T")[0];
  return { start: fmt(start), end: fmt(end) };
}

function sumRange(
  txns: { date: string; amount: number; category: string; merchant: string; method: string }[],
  start: string, end: string,
  filter?: (t: { date: string; amount: number; category: string; merchant: string; method: string }) => boolean
): number {
  return txns
    .filter((t) => t.date >= start && t.date <= end && t.method !== "received" && (!filter || filter(t)))
    .reduce((s, t) => s + t.amount, 0);
}

function buildComparisonResponse(
  text: string,
  ctx: {
    currency: string;
    allTransactions: { date: string; amount: number; category: string; merchant: string; method: string }[];
    dailyBurnRate: number;
  }
): Block[] {
  const lower = text.toLowerCase();
  const c = ctx.currency;

  // Detect category of interest
  let catLabel = "All Spending";
  let catFilter: ((t: { category: string; merchant: string }) => boolean) | undefined;
  if (/food|dining|restaurant|eat|swiggy|zomato|lunch|dinner|breakfast/i.test(lower)) {
    catLabel = "Food & Dining";
    catFilter = (t) => t.category === "wants";
  } else if (/groceries?|grocery|supermarket|bigbasket|dmart|vegetables?/i.test(lower)) {
    catLabel = "Groceries";
    catFilter = (t) => t.category === "needs";
  } else if (/subscription|stream|netflix|spotify|prime|hotstar/i.test(lower)) {
    catLabel = "Subscriptions";
    catFilter = (t) => t.category === "wants";
  } else if (/want|entertainment|leisure|fun|shop|retail/i.test(lower)) {
    catLabel = "Wants";
    catFilter = (t) => t.category === "wants";
  } else if (/need|bill|rent|essential|utilit/i.test(lower)) {
    catLabel = "Needs";
    catFilter = (t) => t.category === "needs";
  }

  // Detect period: week or month
  const isMonth = /month/i.test(lower);

  let thisLabel: string, lastLabel: string;
  let thisTotal: number, lastTotal: number;

  if (isMonth) {
    const now = new Date();
    const thisStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
    const thisEnd = now.toISOString().split("T")[0];
    const lastDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastStart = `${lastDate.getFullYear()}-${String(lastDate.getMonth() + 1).padStart(2, "0")}-01`;
    const lastEndDate = new Date(now.getFullYear(), now.getMonth(), 0);
    const lastEnd = lastEndDate.toISOString().split("T")[0];
    thisLabel = "This Month";
    lastLabel = "Last Month";
    thisTotal = sumRange(ctx.allTransactions, thisStart, thisEnd, catFilter);
    lastTotal = sumRange(ctx.allTransactions, lastStart, lastEnd, catFilter);
  } else {
    const thisWeek = getWeekRange(0);
    const lastWeek = getWeekRange(1);
    thisLabel = "This Week";
    lastLabel = "Last Week";
    thisTotal = sumRange(ctx.allTransactions, thisWeek.start, thisWeek.end, catFilter);
    lastTotal = sumRange(ctx.allTransactions, lastWeek.start, lastWeek.end, catFilter);
  }

  const delta = thisTotal - lastTotal;
  const pct = lastTotal > 0 ? Math.round((Math.abs(delta) / lastTotal) * 100) : null;
  const up = delta > 0;
  const runwayImpact = ctx.dailyBurnRate > 0 ? Math.abs(Math.round(delta / ctx.dailyBurnRate)) : 0;

  return [
    { type: "heading", level: 2, text: "💬 WALLET CONVERSATION LAYER" },
    { type: "heading", level: 3, text: `📊 ${catLabel} — ${lastLabel} vs ${thisLabel}` },
    { type: "bullet", text: `**${lastLabel}:** ${c}${lastTotal.toLocaleString("en-IN")}` },
    { type: "bullet", text: `**${thisLabel}:** ${c}${thisTotal.toLocaleString("en-IN")}` },
    { type: "spacer" },
    {
      type: "verdict",
      ok: !up,
      text: delta === 0
        ? `🟢 Identical spend in both periods — flat trajectory.`
        : up
        ? `🔴 UP ${c}${Math.abs(delta).toLocaleString("en-IN")}${pct !== null ? ` (+${pct}%)` : ""} — ${runwayImpact > 0 ? `${runwayImpact}-day runway cost` : "velocity accelerating"}.`
        : `🟢 DOWN ${c}${Math.abs(delta).toLocaleString("en-IN")}${pct !== null ? ` (−${pct}%)` : ""} — ${runwayImpact > 0 ? `${runwayImpact}-day runway recovered` : "good trajectory"}.`,
    },
    {
      type: "body",
      text: delta === 0
        ? "No change detected across periods."
        : up
        ? `**Agent Response:** ${catLabel} spend accelerated ${c}${Math.abs(delta).toLocaleString("en-IN")} ${isMonth ? "month-over-month" : "week-over-week"}. At current burn velocity this trims your runway by ${runwayImpact} day${runwayImpact !== 1 ? "s" : ""}. Consider a ${catLabel.toLowerCase()} freeze for the next ${Math.ceil(runwayImpact / 2)} days.`
        : `**Agent Response:** Excellent discipline — ${catLabel} spend compressed ${c}${Math.abs(delta).toLocaleString("en-IN")} ${isMonth ? "month-over-month" : "week-over-week"}. That efficiency recovers ${runwayImpact} day${runwayImpact !== 1 ? "s" : ""} of financial runway.`,
    },
  ];
}

function buildReceivedResponse(text: string, ctx: { currency: string }): Block[] {
  const amount = parseAmount(text);
  const fromMatch = text.match(/from\s+([A-Za-z][a-z]+|[A-Z][A-Z]+|\w{2,})/i);
  const fromPerson = fromMatch ? fromMatch[1] : "your contact";
  const c = ctx.currency;

  if (!amount) {
    return [
      { type: "heading", level: 2, text: "🚨 RETRO-ACTIVE RECONCILIATION PROMPT" },
      { type: "body", text: `**Agent Response:** Couldn't detect an amount. Try: "I received ${c}1,500 from Amit".` },
    ];
  }

  return [
    { type: "heading", level: 2, text: "🚨 RETRO-ACTIVE RECONCILIATION PROMPT" },
    { type: "verdict", ok: null, text: "🔍 Income Source Verification Required" },
    { type: "body", text: `I've detected an incoming transfer of **${c}${amount.toLocaleString("en-IN")}** from **${fromPerson}**.` },
    { type: "spacer" },
    { type: "body", text: "To accurately restore your budget, tell me: **Which past expense is this money reimbursing?**" },
    { type: "bullet", text: "**Needs** — shared electricity bill, rent split, groceries, commute" },
    { type: "bullet", text: "**Wants** — last week's dinner, outing, shared subscription" },
    { type: "bullet", text: "**New Income** — fresh money, not a reimbursement for a past spend" },
    { type: "spacer" },
    { type: "body", text: `*Tap **Got Money** in Transactions → select which bucket this restores. The ${c}${amount.toLocaleString("en-IN")} will be subtracted from that category's spent total.*` },
  ];
}

// ─────────────────────────────────────────────
// Main screen
// ─────────────────────────────────────────────
const SUGGESTIONS = ["Show summary", "What's my streak?", "Split ₹3,000 dinner with 3 friends", "I received ₹1,500 from Amit", "Food spending last week vs this week"];

export default function AdvisorScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const finance = useFinance();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const listRef = useRef<FlatList>(null);

  const {
    settings, netBalance, dailyBurnRate, runwayDays,
    needsSpent, wantsSpent, savingsSpent,
    effectiveWantsSpent, totalReceived,
    transactions,
    currentMonthTransactions, noSpendStreak, streakUnlock,
    detectedSubscriptions, reminders, setReminder, addTransaction,
  } = finance;

  const { salary, baseCash, currency, savingsGoalName, savingsGoalTarget } = settings;
  const totalIncome = salary + baseCash;
  const needsAllocated = salary * 0.5;
  const wantsAllocated = salary * 0.3;
  const savingsAllocated = salary * 0.2;
  const goalProgress = savingsGoalTarget > 0
    ? Math.min(Math.round((savingsSpent / savingsGoalTarget) * 100), 100) : 0;

  const topInset = Platform.OS === "web" ? 67 : 0;

  const pushMessages = useCallback((userText: string | null, sysBlocks: Block[]) => {
    const next: Message[] = [];
    if (userText) {
      next.push({ id: Date.now().toString(), role: "user", blocks: [{ type: "body", text: userText }], ts: new Date() });
    }
    next.push({ id: (Date.now() + 1).toString(), role: "system", blocks: sysBlocks, ts: new Date() });
    setMessages((prev) => [...prev, ...next]);
    setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 120);
  }, []);

  const handleSend = useCallback(() => {
    const q = input.trim();
    if (!q) return;
    setInput("");

    const lower = q.toLowerCase();
    let blocks: Block[];

    // UPI/SMS detection: long string with rupee/debit indicators
    const isUPI =
      (q.length > 30 && /(?:debited?|upi|rs\.?|₹|credited?|deducted|account|bank)/i.test(q)) ||
      /debited?\s*(?:rs\.?|₹|inr)/i.test(q);

    // Received / reimbursement
    const isReceived =
      /(?:received|got back)\s+(?:₹|rs\.?|inr)?\s*[\d,]+/i.test(q) ||
      /(?:₹|rs\.?|inr)\s*[\d,]+\s*from\s+\w+/i.test(q) ||
      /^i\s+(?:received|got)\b/i.test(lower);

    // Split expense
    const isSplit =
      /split\s+(?:with|among|between)/i.test(lower) ||
      /(?:dinner|lunch|bill|outing|restaurant|food|meal).*split/i.test(lower) ||
      /split.*(?:dinner|lunch|bill|outing|restaurant|food|meal)/i.test(lower) ||
      (/split/i.test(lower) && parseAmount(q) !== null && /(?:friends?|people|persons?)/i.test(lower));

    // Purchase feasibility
    const isPurchase =
      /can i (buy|afford|spend|get|purchase)/i.test(lower) ||
      /should i (buy|spend)/i.test(lower) ||
      /what (if|happens)/i.test(lower) ||
      /impact of/i.test(lower);

    // Summary
    const isSummary = /summary|overview|status|how am i doing|my finances|financial report/i.test(lower);

    // Streak
    const isStreak = /streak|no.spend|gamif|unlock|achievement|milestone/i.test(lower);

    // Comparative spending query
    const isComparison =
      /(?:last|this)\s+week|week.+vs|vs.+week/i.test(lower) ||
      /(?:last|this)\s+month|month.+vs|vs.+month/i.test(lower) ||
      /how much did i spend on/i.test(lower) ||
      /(?:food|dining|groceries?|want|subscription).*(?:spend|spent|last|this|week|month)/i.test(lower) ||
      /compare|comparison|vs\b/i.test(lower);

    if (isUPI) {
      const parsed = parseUPISMS(q);
      if (parsed) {
        addTransaction({
          merchant: parsed.merchant,
          amount: parsed.amount,
          category: parsed.category,
          date: new Date().toISOString().split("T")[0],
          method: "upi_paste",
          p2pFlag: parsed.p2pFlag,
        });
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
      blocks = buildIngestionResponse(q);
    } else if (isComparison) {
      blocks = buildComparisonResponse(q, { currency, allTransactions: transactions, dailyBurnRate });
    } else if (isReceived) {
      blocks = buildReceivedResponse(q, { currency });
    } else if (isSplit) {
      blocks = buildSplitResponse(q, { currency, wantsAllocated, effectiveWantsSpent });
    } else if (isPurchase || parseAmount(lower) !== null) {
      blocks = buildWalletResponse(q, { currency, netBalance, dailyBurnRate, runwayDays });
    } else if (isSummary) {
      blocks = buildSummaryResponse({
        currency, netBalance, dailyBurnRate, runwayDays, totalIncome, totalReceived,
        needsSpent, wantsSpent, savingsSpent,
        needsAllocated, wantsAllocated, savingsAllocated,
        savingsGoalName, savingsGoalTarget, goalProgress,
        noSpendStreak, streakUnlock,
        recentTxns: currentMonthTransactions.slice(0, 10).map((t) => ({
          date: t.date, merchant: t.merchant, category: t.category,
          amount: t.amount, method: t.method, p2pFlag: t.p2pFlag,
        })),
        p2pTxns: currentMonthTransactions.filter((t) => t.p2pFlag).map((t) => ({ merchant: t.merchant, amount: t.amount })),
        subscriptions: detectedSubscriptions.map((s) => ({ merchant: s.merchant, monthlyEstimate: s.monthlyEstimate })),
      });
    } else if (isStreak) {
      blocks = buildStreakResponse(noSpendStreak, streakUnlock);
    } else {
      blocks = buildFallbackResponse(currency);
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    pushMessages(q, blocks);
  }, [input, currency, netBalance, dailyBurnRate, runwayDays, totalIncome, totalReceived, needsSpent, wantsSpent, savingsSpent, effectiveWantsSpent, needsAllocated, wantsAllocated, savingsAllocated, savingsGoalName, savingsGoalTarget, goalProgress, noSpendStreak, streakUnlock, currentMonthTransactions, transactions, detectedSubscriptions, addTransaction, pushMessages]);

  const handleQuickSummary = useCallback(() => {
    const blocks = buildSummaryResponse({
      currency, netBalance, dailyBurnRate, runwayDays, totalIncome, totalReceived,
      needsSpent, wantsSpent, savingsSpent,
      needsAllocated, wantsAllocated, savingsAllocated,
      savingsGoalName, savingsGoalTarget, goalProgress,
      noSpendStreak, streakUnlock,
      recentTxns: currentMonthTransactions.slice(0, 10).map((t) => ({
        date: t.date, merchant: t.merchant, category: t.category,
        amount: t.amount, method: t.method, p2pFlag: t.p2pFlag,
      })),
      p2pTxns: currentMonthTransactions.filter((t) => t.p2pFlag).map((t) => ({ merchant: t.merchant, amount: t.amount })),
      subscriptions: detectedSubscriptions.map((s) => ({ merchant: s.merchant, monthlyEstimate: s.monthlyEstimate })),
    });
    pushMessages(null, blocks);
  }, [currency, netBalance, dailyBurnRate, runwayDays, totalIncome, totalReceived, needsSpent, wantsSpent, savingsSpent, needsAllocated, wantsAllocated, savingsAllocated, savingsGoalName, savingsGoalTarget, goalProgress, noSpendStreak, streakUnlock, currentMonthTransactions, detectedSubscriptions, pushMessages]);

  const listHeader = (
    <View style={{ gap: 12, paddingBottom: 8 }}>
      <StreakCard streak={noSpendStreak} unlock={streakUnlock} />
      {detectedSubscriptions.length > 0 && (
        <View style={{ gap: 8 }}>
          <View style={styles.subSectionHeader}>
            <Feather name="alert-circle" size={14} color={colors.warning} />
            <Text style={[styles.subSectionTitle, { color: colors.foreground }]}>
              🎴 Subscription Leaks Detected ({detectedSubscriptions.length})
            </Text>
          </View>
          {detectedSubscriptions.map((sub) => (
            <SubscriptionCard
              key={sub.merchant}
              merchant={sub.merchant}
              count={sub.count}
              monthlyEstimate={sub.monthlyEstimate}
              currency={currency}
              hasReminder={!!reminders[sub.merchant.toLowerCase()]}
              onReminder={() => {
                setReminder(sub.merchant);
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                Alert.alert("Reminder Set", `You'll be reminded 1 day before your next ${sub.merchant} billing.`);
              }}
            />
          ))}
        </View>
      )}
    </View>
  );

  const listEmpty = (
    <View style={styles.empty}>
      <View style={[styles.emptyIcon, { backgroundColor: colors.muted }]}>
        <Text style={{ fontSize: 28 }}>🧠</Text>
      </View>
      <Text style={[styles.emptyTitle, { color: colors.foreground }]}>Financial Intelligence Ready</Text>
      <Text style={[styles.emptyBody, { color: colors.mutedForeground }]}>
        Ask about any purchase, check runway, or paste a UPI SMS to auto-parse it.
      </Text>
      <View style={styles.chips}>
        {SUGGESTIONS.map((s) => (
          <TouchableOpacity
            key={s}
            style={[styles.chip, { backgroundColor: colors.muted, borderColor: colors.border }]}
            onPress={() => setInput(s)}
          >
            <Text style={[styles.chipText, { color: colors.foreground }]}>{s}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.background }]}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      {/* Header */}
      <View style={[styles.header, {
        paddingTop: insets.top + topInset + 16,
        backgroundColor: colors.background,
        borderBottomColor: colors.border,
      }]}>
        <View>
          <Text style={[styles.headerTitle, { color: colors.foreground }]}>FinTrack Advisor</Text>
          <Text style={[styles.headerSub, { color: colors.mutedForeground }]}>
            Financial intelligence engine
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

      {/* Messages list */}
      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(m) => m.id}
        renderItem={({ item }) => <ChatBubble msg={item} colors={colors} />}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={listEmpty}
        style={{ flex: 1 }}
        contentContainerStyle={{
          padding: 16,
          gap: 12,
          flexGrow: 1,
          paddingBottom: 24,
        }}
        showsVerticalScrollIndicator={false}
        onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
      />

      {/* Input bar */}
      <View style={[styles.inputBar, {
        backgroundColor: colors.background,
        borderTopColor: colors.border,
        paddingBottom: insets.bottom + (Platform.OS === "web" ? 84 : 16) + 8,
      }]}>
        <View style={[styles.inputWrapper, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <TextInput
            style={[styles.textInput, { color: colors.foreground }]}
            placeholder={`Can I spend ${currency}3,000? Or paste a UPI SMS…`}
            placeholderTextColor={colors.mutedForeground}
            value={input}
            onChangeText={setInput}
            returnKeyType="send"
            onSubmitEditing={handleSend}
            multiline={false}
          />
          <TouchableOpacity
            onPress={handleSend}
            style={[styles.sendBtn, { backgroundColor: input.trim() ? colors.primary : colors.muted }]}
            disabled={!input.trim()}
          >
            <Feather name="send" size={15} color={input.trim() ? colors.primaryForeground : colors.mutedForeground} />
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

// ─────────────────────────────────────────────
// Styles
// ─────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end",
    paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: { fontSize: 22, fontFamily: "Inter_700Bold" },
  headerSub: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2 },
  summaryBtn: {
    flexDirection: "row", alignItems: "center", gap: 6,
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, borderWidth: 1,
  },
  summaryBtnText: { fontSize: 13, fontFamily: "Inter_500Medium" },

  // Streak
  streakCard: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    borderRadius: 14, padding: 14, borderWidth: 1,
  },
  streakLeft: { flexDirection: "row", alignItems: "center", gap: 12 },
  streakEmoji: { fontSize: 28 },
  streakTitle: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  streakLabel: { fontSize: 13, fontFamily: "Inter_500Medium", marginTop: 1 },
  streakNext: { fontSize: 11, fontFamily: "Inter_400Regular", marginTop: 2 },
  unlockBadge: {
    flexDirection: "row", alignItems: "center", gap: 4,
    paddingHorizontal: 8, paddingVertical: 5, borderRadius: 8,
  },
  unlockText: { fontSize: 10, fontFamily: "Inter_700Bold", color: "#fff" },

  // Subscription cards
  subSectionHeader: { flexDirection: "row", alignItems: "center", gap: 6 },
  subSectionTitle: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  subCard: { borderRadius: 14, borderWidth: 1, overflow: "hidden" },
  subCardHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 14 },
  subCardLeft: { flexDirection: "row", alignItems: "center", gap: 10 },
  subDot: { width: 8, height: 8, borderRadius: 4 },
  subMerchant: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  subMeta: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2 },
  subExpanded: { padding: 14, gap: 10, borderTopWidth: StyleSheet.hairlineWidth },
  subStepsTitle: { fontSize: 10, fontFamily: "Inter_600SemiBold", letterSpacing: 1 },
  subStep: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  subStepNum: { width: 20, height: 20, borderRadius: 10, alignItems: "center", justifyContent: "center", flexShrink: 0 },
  subStepNumText: { fontSize: 10, fontFamily: "Inter_700Bold" },
  subStepText: { fontSize: 13, fontFamily: "Inter_400Regular", flex: 1, lineHeight: 18 },
  reminderBtn: {
    flexDirection: "row", alignItems: "center", gap: 8,
    paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10, borderWidth: 1, marginTop: 4,
  },
  reminderBtnText: { fontSize: 13, fontFamily: "Inter_500Medium" },

  // Chat
  bubbleWrapper: { flexDirection: "row", gap: 8, alignItems: "flex-end" },
  bubbleLeft: { justifyContent: "flex-start" },
  bubbleRight: { justifyContent: "flex-end" },
  avatarDot: { width: 26, height: 26, borderRadius: 13, alignItems: "center", justifyContent: "center", flexShrink: 0, marginBottom: 2 },
  bubble: { borderRadius: 16, padding: 13, gap: 2 },
  ts: { fontSize: 10, fontFamily: "Inter_400Regular", marginTop: 4, textAlign: "right" },

  // Block types
  bH2: { fontSize: 14, fontFamily: "Inter_700Bold", marginTop: 4, marginBottom: 1 },
  bH3: { fontSize: 13, fontFamily: "Inter_600SemiBold", marginTop: 3 },
  bBullet: { fontSize: 12, fontFamily: "Inter_400Regular", lineHeight: 19 },
  bBody: { fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 19 },
  verdictBox: { borderRadius: 8, padding: 10, borderWidth: 1, marginTop: 2 },
  verdictText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  ingestionBox: { borderRadius: 10, padding: 10, borderWidth: 1, gap: 3 },
  ingestionHeader: { flexDirection: "row", alignItems: "center", gap: 5, marginBottom: 2 },
  ingestionStatus: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  ingestionRow: { fontSize: 12, fontFamily: "Inter_400Regular" },

  // Empty + chips
  empty: { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 32, gap: 10 },
  emptyIcon: { width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center", marginBottom: 2 },
  emptyTitle: { fontSize: 17, fontFamily: "Inter_600SemiBold", textAlign: "center" },
  emptyBody: { fontSize: 13, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 19, maxWidth: 270 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "center", marginTop: 4 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1 },
  chipText: { fontSize: 13, fontFamily: "Inter_500Medium" },

  // Input
  inputBar: { paddingHorizontal: 12, paddingTop: 8, borderTopWidth: StyleSheet.hairlineWidth },
  inputWrapper: { flexDirection: "row", alignItems: "center", borderRadius: 24, borderWidth: 1, paddingLeft: 16, paddingRight: 6, paddingVertical: 6, gap: 8 },
  textInput: { flex: 1, fontSize: 14, fontFamily: "Inter_400Regular", paddingVertical: 6 },
  sendBtn: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },
});
