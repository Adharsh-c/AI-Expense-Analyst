import React from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, Feather } from "@expo/vector-icons";
import { format, parseISO } from "date-fns";
import { useColors } from "@/hooks/useColors";
import { useFinance } from "@/context/FinanceContext";
import { useScaling } from "@/hooks/useScaling";

interface BudgetCardProps {
  title: string;
  allocated: number;
  spent: number;
  color: string;
  currency: string;
  target: number;
}

function BudgetCard({ title, allocated, spent, color, currency, target }: BudgetCardProps) {
  const colors = useColors();
  const { fs } = useScaling();
  const remaining = Math.max(0, allocated - spent);
  const pct = allocated > 0 ? Math.min(spent / allocated, 1) : 0;
  const over = spent > allocated;

  return (
    <View style={[styles.budgetCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.budgetCardTop}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <View style={[styles.colorBar, { backgroundColor: color }]} />
          <View>
            <Text style={[styles.budgetCardTitle, { color: colors.foreground, fontSize: fs(15) }]}>{title}</Text>
            <Text style={[styles.budgetCardSub, { color: colors.mutedForeground, fontSize: fs(11) }]}>
              {target}% of income
            </Text>
          </View>
        </View>
        <View style={{ alignItems: "flex-end" }}>
          <Text style={[styles.budgetSpent, { color: over ? colors.destructive : colors.foreground, fontSize: fs(19) }]}>
            {currency}{spent.toLocaleString("en-IN")}
          </Text>
          <Text style={[styles.budgetOf, { color: colors.mutedForeground, fontSize: fs(11) }]}>
            / {currency}{allocated.toLocaleString("en-IN")}
          </Text>
        </View>
      </View>
      <View style={[styles.bigBar, { backgroundColor: colors.muted }]}>
        <View style={[styles.bigBarFill, { width: `${pct * 100}%` as any, backgroundColor: over ? colors.destructive : color }]} />
      </View>
      <View style={styles.budgetCardFoot}>
        <Text style={[styles.budgetRemText, { color: over ? colors.destructive : colors.savings, fontSize: fs(12) }]}>
          {over
            ? `Over by ${currency}${(spent - allocated).toLocaleString("en-IN")}`
            : `${currency}${remaining.toLocaleString("en-IN")} remaining`}
        </Text>
        {over && (
          <View style={[styles.lockBadge, { backgroundColor: colors.destructive + "20" }]}>
            <Ionicons name="lock-closed" size={10} color={colors.destructive} />
            <Text style={[styles.lockText, { color: colors.destructive }]}>Lock recommended</Text>
          </View>
        )}
      </View>
    </View>
  );
}

export default function BudgetScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { fs, sp, isSmall } = useScaling();
  const {
    settings, needsSpent, wantsSpent, savingsSpent,
    effectiveNeedsSpent, effectiveWantsSpent, effectiveSavingsSpent,
    currentMonthTransactions,
  } = useFinance();

  const { salary, currency, savingsGoalName, savingsGoalTarget } = settings;
  const needsAllocated = salary * 0.5;
  const wantsAllocated = salary * 0.3;
  const savingsAllocated = salary * 0.2;

  const goalProgress = savingsGoalTarget > 0
    ? Math.min(Math.round((savingsSpent / savingsGoalTarget) * 100), 100) : 0;
  const p2pFlags = currentMonthTransactions.filter((t) => t.p2pFlag);
  const wantsList = currentMonthTransactions
    .filter((t) => t.category === "wants")
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 5);

  const tip1 = wantsList[0]
    ? `Cut ${wantsList[0].merchant} spend of ${currency}${wantsList[0].amount.toLocaleString("en-IN")}/month to extend runway.`
    : "Track daily discretionary spending to find patterns you can reduce.";
  const tip2 = p2pFlags.length > 0
    ? `${p2pFlags.length} unverified P2P transfer${p2pFlags.length > 1 ? "s" : ""} classified as Wants. Confirm categories.`
    : currentMonthTransactions.length > 0
    ? "No unverified P2P transfers this month. Maintain this discipline."
    : "Start logging transactions to get personalized advice.";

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
      <Text style={[styles.screenTitle, { color: colors.foreground, fontSize: fs(26) }]}>Budget</Text>

      {salary === 0 ? (
        <View style={[styles.emptyBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Feather name="settings" size={26} color={colors.mutedForeground} />
          <Text style={[styles.emptyTitle, { color: colors.foreground, fontSize: fs(16) }]}>No salary set</Text>
          <Text style={[styles.emptyText, { color: colors.mutedForeground, fontSize: fs(13) }]}>
            Go to Settings and enter your monthly income to see budget allocations.
          </Text>
        </View>
      ) : (
        <>
          <BudgetCard title="Needs" allocated={needsAllocated} spent={effectiveNeedsSpent} color={colors.needs} currency={currency} target={50} />
          <BudgetCard title="Wants" allocated={wantsAllocated} spent={effectiveWantsSpent} color={colors.wants} currency={currency} target={30} />
          <BudgetCard title="Savings" allocated={savingsAllocated} spent={effectiveSavingsSpent} color={colors.savings} currency={currency} target={20} />
        </>
      )}

      {/* Savings Goal */}
      {savingsGoalTarget > 0 && (
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.sectionHeader}>
            <Feather name="target" size={15} color={colors.savings} />
            <Text style={[styles.sectionTitle, { color: colors.foreground, fontSize: fs(14) }]}>
              Goal: {savingsGoalName}
            </Text>
          </View>
          <View style={[styles.bigBar, { backgroundColor: colors.muted }]}>
            <View style={[styles.bigBarFill, { width: `${goalProgress}%` as any, backgroundColor: colors.savings }]} />
          </View>
          <Text style={[styles.goalText, { color: colors.mutedForeground, fontSize: fs(12) }]}>
            {currency}{savingsSpent.toLocaleString("en-IN")} of {currency}{savingsGoalTarget.toLocaleString("en-IN")} — {goalProgress}%
          </Text>
        </View>
      )}

      {/* P2P Flags */}
      {p2pFlags.length > 0 && (
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.sectionHeader}>
            <Ionicons name="warning-outline" size={15} color={colors.warning} />
            <Text style={[styles.sectionTitle, { color: colors.foreground, fontSize: fs(14) }]}>
              P2P Action Required ({p2pFlags.length})
            </Text>
          </View>
          {p2pFlags.map((t) => (
            <View key={t.id} style={[styles.p2pItem, { backgroundColor: colors.warning + "15", borderColor: colors.warning + "40" }]}>
              <View>
                <Text style={[styles.p2pMerchant, { color: colors.foreground, fontSize: fs(13) }]}>{t.merchant}</Text>
                <Text style={[styles.p2pDate, { color: colors.mutedForeground, fontSize: fs(11) }]}>
                  {format(parseISO(t.date), "dd MMM")} · {t.category}
                </Text>
              </View>
              <Text style={[styles.p2pAmount, { color: colors.warning, fontSize: fs(14) }]}>
                {currency}{t.amount.toLocaleString("en-IN")}
              </Text>
            </View>
          ))}
        </View>
      )}

      {/* Advice */}
      <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.sectionHeader}>
          <Feather name="scissors" size={15} color={colors.primary} />
          <Text style={[styles.sectionTitle, { color: colors.foreground, fontSize: fs(14) }]}>Reduction Advice</Text>
        </View>
        {[tip1, tip2].map((tip, i) => (
          <View key={i} style={[styles.tipItem, { backgroundColor: colors.muted, borderColor: colors.border }]}>
            <Text style={[styles.tipNum, { color: colors.mutedForeground, fontSize: fs(10) }]}>
              {String(i + 1).padStart(2, "0")}
            </Text>
            <Text style={[styles.tipText, { color: colors.foreground, fontSize: fs(13) }]}>{tip}</Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  screenTitle: { fontFamily: "Inter_700Bold" },
  budgetCard: { borderRadius: 16, padding: 14, gap: 10, borderWidth: 1 },
  budgetCardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  colorBar: { width: 4, height: 34, borderRadius: 2 },
  budgetCardTitle: { fontFamily: "Inter_600SemiBold" },
  budgetCardSub: { fontFamily: "Inter_400Regular", marginTop: 2 },
  budgetSpent: { fontFamily: "Inter_700Bold" },
  budgetOf: { fontFamily: "Inter_400Regular" },
  bigBar: { height: 7, borderRadius: 4, overflow: "hidden" },
  bigBarFill: { height: 7, borderRadius: 4 },
  budgetCardFoot: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  budgetRemText: { fontFamily: "Inter_500Medium" },
  lockBadge: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 6 },
  lockText: { fontSize: 10, fontFamily: "Inter_600SemiBold" },
  section: { borderRadius: 16, padding: 14, gap: 10, borderWidth: 1 },
  sectionHeader: { flexDirection: "row", alignItems: "center", gap: 7 },
  sectionTitle: { fontFamily: "Inter_600SemiBold" },
  goalText: { fontFamily: "Inter_400Regular" },
  p2pItem: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 11, borderRadius: 10, borderWidth: 1 },
  p2pMerchant: { fontFamily: "Inter_500Medium" },
  p2pDate: { fontFamily: "Inter_400Regular", marginTop: 2 },
  p2pAmount: { fontFamily: "Inter_600SemiBold" },
  tipItem: { borderRadius: 10, padding: 11, gap: 3, borderWidth: 1 },
  tipNum: { fontFamily: "Inter_600SemiBold", letterSpacing: 1 },
  tipText: { fontFamily: "Inter_400Regular", lineHeight: 19 },
  emptyBox: { borderRadius: 16, padding: 28, alignItems: "center", gap: 8, borderWidth: 1 },
  emptyTitle: { fontFamily: "Inter_600SemiBold", marginTop: 4 },
  emptyText: { fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 20 },
});
