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
import { useScaling } from "@/hooks/useScaling";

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
  const { fs } = useScaling();
  const pct = allocated > 0 ? Math.min(spent / allocated, 1) : 0;
  const over = spent > allocated;

  return (
    <View style={styles.catRow}>
      <View style={styles.catHeader}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <View style={[styles.catDot, { backgroundColor: barColor }]} />
          <Text style={[styles.catLabel, { color: colors.foreground, fontSize: fs(14) }]}>{label}</Text>
          <Text style={[styles.catTarget, { color: colors.mutedForeground, fontSize: fs(12) }]}>({target}%)</Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          {over && <Ionicons name="warning" size={12} color={colors.destructive} />}
          <Text style={[styles.catAmount, { color: over ? colors.destructive : colors.foreground, fontSize: fs(13) }]}>
            {formatAmount(spent, currency)}
            <Text style={[{ color: colors.mutedForeground, fontSize: fs(12) }]}>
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
            },
          ]}
        />
      </View>
      <Text style={[styles.catPct, { color: colors.mutedForeground, fontSize: fs(11) }]}>
        {((spent / (allocated || 1)) * target).toFixed(1)}% of income
      </Text>
    </View>
  );
}

export default function DashboardScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { fs, sp, isSmall } = useScaling();
  const {
    settings,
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
  if (effectiveNeedsSpent > needsAllocated && needsAllocated > 0) overBudgetCategories.push("Needs");
  if (effectiveWantsSpent > wantsAllocated && wantsAllocated > 0) overBudgetCategories.push("Wants");
  if (effectiveSavingsSpent > savingsAllocated && savingsAllocated > 0) overBudgetCategories.push("Savings");

  const tabBarH = Platform.OS === "web" ? (isSmall ? 76 : 84) : 80;
  const topPad = insets.top + (Platform.OS === "web" ? 20 : 0) + 16;

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={{
        paddingTop: topPad,
        paddingBottom: insets.bottom + tabBarH + 16,
        paddingHorizontal: sp(16),
        gap: sp(14),
      }}
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={[styles.greeting, { color: colors.mutedForeground, fontSize: fs(12) }]}>{monthLabel}</Text>
          <Text style={[styles.headerTitle, { color: colors.foreground, fontSize: fs(26) }]}>Overview</Text>
        </View>
        <View style={[styles.badge, { backgroundColor: colors.muted }]}>
          <Text style={[styles.badgeText, { color: colors.mutedForeground, fontSize: fs(12) }]}>
            {daysLeft}d left
          </Text>
        </View>
      </View>

      {/* Net Balance Hero */}
      <View style={[styles.heroCard, { backgroundColor: colors.primary }]}>
        <Text style={[styles.heroLabel, { color: colors.primaryForeground, opacity: 0.7, fontSize: fs(11) }]}>
          NET BALANCE
        </Text>
        <Text style={[styles.heroBalance, { color: colors.primaryForeground, fontSize: isSmall ? 38 : 46 }]}>
          {netBalance < 0 ? "-" : ""}{currency}{Math.abs(netBalance).toLocaleString("en-IN")}
        </Text>
        <View style={styles.heroRow}>
          <View style={styles.heroStat}>
            <Feather name="trending-down" size={12} color={colors.primaryForeground} style={{ opacity: 0.7 }} />
            <Text style={[styles.heroStatText, { color: colors.primaryForeground, opacity: 0.85, fontSize: fs(12) }]}>
              {currency}{totalSpent.toLocaleString("en-IN")} spent
            </Text>
          </View>
          <View style={styles.heroStat}>
            <Feather name="arrow-up-circle" size={12} color={colors.primaryForeground} style={{ opacity: 0.7 }} />
            <Text style={[styles.heroStatText, { color: colors.primaryForeground, opacity: 0.85, fontSize: fs(12) }]}>
              {currency}{(totalIncome + totalReceived).toLocaleString("en-IN")} inflow
            </Text>
          </View>
        </View>
      </View>

      {/* Burn Rate + Runway */}
      <View style={styles.metricsRow}>
        <View style={[styles.metricCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Feather name="activity" size={isSmall ? 16 : 18} color={colors.wants} />
          <Text style={[styles.metricValue, { color: colors.foreground, fontSize: fs(18) }]}>
            {currency}{dailyBurnRate.toFixed(0)}/day
          </Text>
          <Text style={[styles.metricLabel, { color: colors.mutedForeground, fontSize: fs(12) }]}>Burn Rate</Text>
        </View>
        <View style={[styles.metricCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Feather name="clock" size={isSmall ? 16 : 18}
            color={runwayDays > 10 ? colors.savings : colors.destructive}
          />
          <Text style={[styles.metricValue, {
            color: runwayDays > 10 ? colors.foreground : colors.destructive,
            fontSize: fs(18),
          }]}>
            {runwayDays} days
          </Text>
          <Text style={[styles.metricLabel, { color: colors.mutedForeground, fontSize: fs(12) }]}>Runway</Text>
        </View>
      </View>

      {/* Alerts */}
      {(overBudgetCategories.length > 0 || p2pFlags.length > 0) && (
        <View style={[styles.alertBox, { backgroundColor: colors.destructive + "15", borderColor: colors.destructive + "40" }]}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 4 }}>
            <Ionicons name="warning-outline" size={15} color={colors.destructive} />
            <Text style={[styles.alertTitle, { color: colors.destructive, fontSize: fs(13) }]}>Budget Alerts</Text>
          </View>
          {overBudgetCategories.map((cat) => (
            <Text key={cat} style={[styles.alertItem, { color: colors.destructive, fontSize: fs(12) }]}>
              • {cat} EXCEEDED — review spending
            </Text>
          ))}
          {p2pFlags.slice(0, 3).map((t) => (
            <Text key={t.id} style={[styles.alertItem, { color: colors.warning, fontSize: fs(12) }]}>
              • P2P: {currency}{t.amount} to {t.merchant}
            </Text>
          ))}
        </View>
      )}

      {/* 50/30/20 Breakdown */}
      <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[styles.sectionTitle, { color: colors.foreground, fontSize: fs(15) }]}>50 / 30 / 20 Rule</Text>
        {salary === 0 ? (
          <Text style={[styles.emptyHint, { color: colors.mutedForeground, fontSize: fs(13) }]}>
            Set your salary in Settings to see allocations
          </Text>
        ) : (
          <>
            <CategoryBar label="Needs" spent={effectiveNeedsSpent} allocated={needsAllocated} target={50} barColor={colors.needs} currency={currency} />
            <CategoryBar label="Wants" spent={effectiveWantsSpent} allocated={wantsAllocated} target={30} barColor={colors.wants} currency={currency} />
            <CategoryBar label="Savings" spent={effectiveSavingsSpent} allocated={savingsAllocated} target={20} barColor={colors.savings} currency={currency} />
          </>
        )}
      </View>

      {/* Pending Receivables */}
      {pendingReceivables.length > 0 && (
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 7, marginBottom: 4 }}>
            <Feather name="clock" size={fs(14)} color={colors.savings} />
            <Text style={[styles.sectionTitle, { color: colors.foreground, fontSize: fs(14) }]}>
              Pending Receivables ({pendingReceivables.length})
            </Text>
            <Text style={[{ color: colors.savings, fontFamily: "Inter_600SemiBold", marginLeft: "auto", fontSize: fs(14) }]}>
              {currency}{totalPendingReceivables.toLocaleString("en-IN")}
            </Text>
          </View>
          {pendingReceivables.map((r) => (
            <View key={r.id} style={[styles.receivableRow, { backgroundColor: colors.savings + "14", borderColor: colors.savings + "35" }]}>
              <View>
                <Text style={[{ color: colors.foreground, fontFamily: "Inter_500Medium", fontSize: fs(13) }]} numberOfLines={1}>
                  {r.merchant}
                </Text>
                <Text style={[{ color: colors.mutedForeground, fontFamily: "Inter_400Regular", fontSize: fs(11) }]}>
                  {r.participants} friend{r.participants !== 1 ? "s" : ""} · total {currency}{r.totalAmount.toLocaleString("en-IN")}
                </Text>
              </View>
              <Text style={[{ color: colors.savings, fontFamily: "Inter_700Bold", fontSize: fs(14) }]}>
                ⏳ {currency}{r.pendingAmount.toLocaleString("en-IN")}
              </Text>
            </View>
          ))}
        </View>
      )}

      {/* All clear */}
      {overBudgetCategories.length === 0 && p2pFlags.length === 0 && totalSpent > 0 && (
        <View style={[styles.allGoodBox, { backgroundColor: colors.savings + "20", borderColor: colors.savings + "40" }]}>
          <Ionicons name="checkmark-circle" size={16} color={colors.savings} />
          <Text style={[styles.allGoodText, { color: colors.savings, fontSize: fs(13) }]}>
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
  greeting: { fontFamily: "Inter_400Regular", letterSpacing: 0.3 },
  headerTitle: { fontFamily: "Inter_700Bold", marginTop: 2 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  badgeText: { fontFamily: "Inter_500Medium" },
  heroCard: { borderRadius: 16, padding: 18, gap: 4 },
  heroLabel: { fontFamily: "Inter_600SemiBold", letterSpacing: 1.5 },
  heroBalance: { fontFamily: "Inter_700Bold", letterSpacing: -1 },
  heroRow: { flexDirection: "row", gap: 16, marginTop: 6 },
  heroStat: { flexDirection: "row", alignItems: "center", gap: 4 },
  heroStatText: { fontFamily: "Inter_400Regular" },
  metricsRow: { flexDirection: "row", gap: 10 },
  metricCard: { flex: 1, borderRadius: 14, padding: 14, alignItems: "center", gap: 5, borderWidth: 1 },
  metricValue: { fontFamily: "Inter_700Bold" },
  metricLabel: { fontFamily: "Inter_400Regular" },
  section: { borderRadius: 16, padding: 14, gap: 12, borderWidth: 1 },
  sectionTitle: { fontFamily: "Inter_600SemiBold" },
  emptyHint: { fontFamily: "Inter_400Regular", textAlign: "center", paddingVertical: 12 },
  catRow: { gap: 5 },
  catHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  catDot: { width: 8, height: 8, borderRadius: 4 },
  catLabel: { fontFamily: "Inter_500Medium" },
  catTarget: { fontFamily: "Inter_400Regular" },
  catAmount: { fontFamily: "Inter_600SemiBold" },
  barTrack: { height: 6, borderRadius: 3, overflow: "hidden" },
  barFill: { height: 6, borderRadius: 3 },
  catPct: { fontFamily: "Inter_400Regular" },
  receivableRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 10, borderRadius: 10, borderWidth: 1, marginTop: 6 },
  alertBox: { borderRadius: 12, padding: 12, borderWidth: 1, gap: 2 },
  alertTitle: { fontFamily: "Inter_600SemiBold" },
  alertItem: { fontFamily: "Inter_400Regular", lineHeight: 20 },
  allGoodBox: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 12, padding: 12, borderWidth: 1 },
  allGoodText: { fontFamily: "Inter_500Medium" },
});
