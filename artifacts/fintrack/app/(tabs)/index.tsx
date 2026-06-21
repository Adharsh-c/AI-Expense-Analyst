import React from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, Feather } from "@expo/vector-icons";
import { format } from "date-fns";
import { useColors } from "@/hooks/useColors";
import { useFinance } from "@/context/FinanceContext";

function formatAmount(n: number, currency: string) {
  if (Math.abs(n) >= 100000) return `${currency}${(n / 100000).toFixed(1)}L`;
  if (Math.abs(n) >= 1000) return `${currency}${(n / 1000).toFixed(1)}K`;
  return `${currency}${n.toFixed(0)}`;
}

interface CategoryBarProps {
  label: string;
  spent: number;
  allocated: number;
  target: number;
  barColor: string;
  currency: string;
}

function CategoryBar({ label, spent, allocated, barColor, target, currency }: CategoryBarProps) {
  const colors = useColors();
  const pct = allocated > 0 ? Math.min(spent / allocated, 1) : 0;
  const over = spent > allocated;
  const displayPct = allocated > 0 ? ((spent / allocated) * target).toFixed(1) : "0";

  return (
    <View style={styles.catRow}>
      <View style={styles.catHeader}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <View style={[styles.catDot, { backgroundColor: barColor }]} />
          <Text style={[styles.catLabel, { color: colors.foreground }]}>{label}</Text>
          <Text style={[styles.catTarget, { color: colors.mutedForeground }]}>({target}%)</Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          {over && (
            <Ionicons name="warning" size={12} color={colors.destructive} />
          )}
          <Text style={[styles.catAmount, { color: over ? colors.destructive : colors.foreground }]}>
            {formatAmount(spent, currency)}
            <Text style={[styles.catOf, { color: colors.mutedForeground }]}>
              {" "}/ {formatAmount(allocated, currency)}
            </Text>
          </Text>
        </View>
      </View>
      <View style={[styles.barTrack, { backgroundColor: colors.muted }]}>
        <View
          style={[
            styles.barFill,
            {
              width: `${pct * 100}%` as any,
              backgroundColor: over ? colors.destructive : barColor,
              borderRadius: 3,
            },
          ]}
        />
      </View>
      <Text style={[styles.catPct, { color: colors.mutedForeground }]}>
        {displayPct}% of income
      </Text>
    </View>
  );
}

export default function DashboardScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const {
    settings,
    netBalance,
    dailyBurnRate,
    runwayDays,
    totalSpent,
    needsSpent,
    wantsSpent,
    savingsSpent,
    currentMonthTransactions,
  } = useFinance();

  const { salary, baseCash, currency } = settings;
  const totalIncome = salary + baseCash;
  const now = new Date();
  const monthLabel = format(now, "MMMM yyyy");
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const daysLeft = daysInMonth - now.getDate();

  const needsAllocated = salary * 0.5;
  const wantsAllocated = salary * 0.3;
  const savingsAllocated = salary * 0.2;

  const p2pFlags = currentMonthTransactions.filter((t) => t.p2pFlag);
  const overBudgetCategories: string[] = [];
  if (needsSpent > needsAllocated) overBudgetCategories.push("Needs");
  if (wantsSpent > wantsAllocated) overBudgetCategories.push("Wants");
  if (savingsSpent > savingsAllocated) overBudgetCategories.push("Savings");

  const topInset = Platform.OS === "web" ? 67 : 0;
  const bottomInset = Platform.OS === "web" ? 34 : 0;

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={{
        paddingTop: insets.top + topInset + 16,
        paddingBottom: insets.bottom + bottomInset + 100,
        paddingHorizontal: 16,
        gap: 16,
      }}
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={[styles.greeting, { color: colors.mutedForeground }]}>{monthLabel}</Text>
          <Text style={[styles.headerTitle, { color: colors.foreground }]}>Overview</Text>
        </View>
        <View style={[styles.badge, { backgroundColor: colors.muted }]}>
          <Text style={[styles.badgeText, { color: colors.mutedForeground }]}>
            {daysLeft}d left
          </Text>
        </View>
      </View>

      {/* Net Balance Hero */}
      <View style={[styles.heroCard, { backgroundColor: colors.primary }]}>
        <Text style={[styles.heroLabel, { color: colors.primaryForeground, opacity: 0.7 }]}>
          NET BALANCE
        </Text>
        <Text style={[styles.heroBalance, { color: colors.primaryForeground }]}>
          {netBalance < 0 ? "-" : ""}{currency}{Math.abs(netBalance).toLocaleString("en-IN")}
        </Text>
        <View style={styles.heroRow}>
          <View style={styles.heroStat}>
            <Feather name="trending-down" size={12} color={colors.primaryForeground} style={{ opacity: 0.7 }} />
            <Text style={[styles.heroStatText, { color: colors.primaryForeground, opacity: 0.85 }]}>
              {currency}{totalSpent.toLocaleString("en-IN")} spent
            </Text>
          </View>
          <View style={styles.heroStat}>
            <Feather name="arrow-up-circle" size={12} color={colors.primaryForeground} style={{ opacity: 0.7 }} />
            <Text style={[styles.heroStatText, { color: colors.primaryForeground, opacity: 0.85 }]}>
              {currency}{totalIncome.toLocaleString("en-IN")} inflow
            </Text>
          </View>
        </View>
      </View>

      {/* Burn Rate + Runway */}
      <View style={styles.metricsRow}>
        <View style={[styles.metricCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Feather name="activity" size={18} color={colors.wants} />
          <Text style={[styles.metricValue, { color: colors.foreground }]}>
            {currency}{dailyBurnRate.toFixed(0)}/day
          </Text>
          <Text style={[styles.metricLabel, { color: colors.mutedForeground }]}>Burn Rate</Text>
        </View>
        <View style={[styles.metricCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Feather
            name="clock"
            size={18}
            color={runwayDays > 10 ? colors.savings : colors.destructive}
          />
          <Text
            style={[
              styles.metricValue,
              { color: runwayDays > 10 ? colors.foreground : colors.destructive },
            ]}
          >
            {runwayDays} days
          </Text>
          <Text style={[styles.metricLabel, { color: colors.mutedForeground }]}>Runway</Text>
        </View>
      </View>

      {/* Alerts */}
      {(overBudgetCategories.length > 0 || p2pFlags.length > 0) && (
        <View style={[styles.alertBox, { backgroundColor: colors.destructive + "15", borderColor: colors.destructive + "40" }]}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 6 }}>
            <Ionicons name="warning-outline" size={16} color={colors.destructive} />
            <Text style={[styles.alertTitle, { color: colors.destructive }]}>Budget Alerts</Text>
          </View>
          {overBudgetCategories.map((cat) => (
            <Text key={cat} style={[styles.alertItem, { color: colors.destructive }]}>
              • {cat} EXCEEDED — review your spending immediately
            </Text>
          ))}
          {p2pFlags.map((t) => (
            <Text key={t.id} style={[styles.alertItem, { color: colors.warning }]}>
              • P2P: {currency}{t.amount} to {t.merchant} — verify category
            </Text>
          ))}
        </View>
      )}

      {/* 50/30/20 Breakdown */}
      <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>50 / 30 / 20 Rule</Text>
        {salary === 0 ? (
          <Text style={[styles.emptyHint, { color: colors.mutedForeground }]}>
            Set your salary in Settings to see allocations
          </Text>
        ) : (
          <>
            <CategoryBar
              label="Needs"
              spent={needsSpent}
              allocated={needsAllocated}
              target={50}
              barColor={colors.needs}
              currency={currency}
            />
            <CategoryBar
              label="Wants"
              spent={wantsSpent}
              allocated={wantsAllocated}
              target={30}
              barColor={colors.wants}
              currency={currency}
            />
            <CategoryBar
              label="Savings"
              spent={savingsSpent}
              allocated={savingsAllocated}
              target={20}
              barColor={colors.savings}
              currency={currency}
            />
          </>
        )}
      </View>

      {/* All clear */}
      {overBudgetCategories.length === 0 && p2pFlags.length === 0 && totalSpent > 0 && (
        <View style={[styles.allGoodBox, { backgroundColor: colors.savings + "20", borderColor: colors.savings + "40" }]}>
          <Ionicons name="checkmark-circle" size={18} color={colors.savings} />
          <Text style={[styles.allGoodText, { color: colors.savings }]}>
            All budget thresholds in excellent standing
          </Text>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end" },
  greeting: { fontSize: 13, fontFamily: "Inter_400Regular", letterSpacing: 0.5 },
  headerTitle: { fontSize: 28, fontFamily: "Inter_700Bold", marginTop: 2 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  badgeText: { fontSize: 12, fontFamily: "Inter_500Medium" },
  heroCard: {
    borderRadius: 16,
    padding: 20,
    gap: 4,
  },
  heroLabel: { fontSize: 11, fontFamily: "Inter_600SemiBold", letterSpacing: 1.5 },
  heroBalance: { fontSize: 48, fontFamily: "Inter_700Bold", letterSpacing: -1 },
  heroRow: { flexDirection: "row", gap: 16, marginTop: 8 },
  heroStat: { flexDirection: "row", alignItems: "center", gap: 4 },
  heroStatText: { fontSize: 13, fontFamily: "Inter_400Regular" },
  metricsRow: { flexDirection: "row", gap: 12 },
  metricCard: {
    flex: 1,
    borderRadius: 14,
    padding: 16,
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
  },
  metricValue: { fontSize: 20, fontFamily: "Inter_700Bold" },
  metricLabel: { fontSize: 12, fontFamily: "Inter_400Regular" },
  section: {
    borderRadius: 16,
    padding: 16,
    gap: 14,
    borderWidth: 1,
  },
  sectionTitle: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
  emptyHint: { fontSize: 14, fontFamily: "Inter_400Regular", textAlign: "center", paddingVertical: 16 },
  catRow: { gap: 6 },
  catHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  catDot: { width: 8, height: 8, borderRadius: 4 },
  catLabel: { fontSize: 14, fontFamily: "Inter_500Medium" },
  catTarget: { fontSize: 12, fontFamily: "Inter_400Regular" },
  catAmount: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  catOf: { fontSize: 12, fontFamily: "Inter_400Regular" },
  barTrack: { height: 6, borderRadius: 3, overflow: "hidden" },
  barFill: { height: 6 },
  catPct: { fontSize: 11, fontFamily: "Inter_400Regular" },
  alertBox: { borderRadius: 12, padding: 14, borderWidth: 1, gap: 2 },
  alertTitle: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  alertItem: { fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 20 },
  allGoodBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
  },
  allGoodText: { fontSize: 14, fontFamily: "Inter_500Medium" },
});
