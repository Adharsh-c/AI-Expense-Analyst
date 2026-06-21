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
  const remaining = Math.max(0, allocated - spent);
  const pct = allocated > 0 ? Math.min(spent / allocated, 1) : 0;
  const over = spent > allocated;

  return (
    <View style={[styles.budgetCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.budgetCardTop}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <View style={[styles.colorBar, { backgroundColor: color }]} />
          <View>
            <Text style={[styles.budgetCardTitle, { color: colors.foreground }]}>{title}</Text>
            <Text style={[styles.budgetCardSub, { color: colors.mutedForeground }]}>
              {target}% of income
            </Text>
          </View>
        </View>
        <View style={{ alignItems: "flex-end" }}>
          <Text style={[styles.budgetSpent, { color: over ? colors.destructive : colors.foreground }]}>
            {currency}{spent.toLocaleString("en-IN")}
          </Text>
          <Text style={[styles.budgetOf, { color: colors.mutedForeground }]}>
            / {currency}{allocated.toLocaleString("en-IN")}
          </Text>
        </View>
      </View>

      <View style={[styles.bigBar, { backgroundColor: colors.muted }]}>
        <View
          style={[
            styles.bigBarFill,
            { width: `${pct * 100}%` as any, backgroundColor: over ? colors.destructive : color },
          ]}
        />
      </View>

      <View style={styles.budgetCardFoot}>
        <Text style={[styles.budgetRemText, { color: over ? colors.destructive : colors.savings }]}>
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
  const {
    settings,
    needsSpent,
    wantsSpent,
    savingsSpent,
    currentMonthTransactions,
    totalSpent,
  } = useFinance();

  const { salary, currency, savingsGoalName, savingsGoalTarget, baseCash } = settings;

  const needsAllocated = salary * 0.5;
  const wantsAllocated = salary * 0.3;
  const savingsAllocated = salary * 0.2;

  const goalProgress =
    savingsGoalTarget > 0
      ? Math.min(Math.round((savingsSpent / savingsGoalTarget) * 100), 100)
      : 0;

  const p2pFlags = currentMonthTransactions.filter((t) => t.p2pFlag);
  const wantsList = currentMonthTransactions
    .filter((t) => t.category === "wants")
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 5);

  // Strategic reduction advice
  const tip1 = wantsList[0]
    ? `Cut recurring ${wantsList[0].merchant} spend of ${currency}${wantsList[0].amount.toLocaleString("en-IN")}/month to reclaim ${currency}${wantsList[0].amount.toLocaleString("en-IN")} and extend runway significantly.`
    : "Track daily discretionary spending to find patterns you can reduce.";
  const tip2 = p2pFlags.length > 0
    ? `You have ${p2pFlags.length} unverified P2P transfer${p2pFlags.length > 1 ? "s" : ""} classified as Wants. Confirm their categories to improve accuracy.`
    : `${currentMonthTransactions.length > 0 ? "Great job — no unverified P2P transfers this month! Maintain this no-spend discipline." : "Start logging transactions to get personalized reduction advice."}`;

  const topInset = Platform.OS === "web" ? 67 : 0;

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={{
        paddingTop: insets.top + topInset + 16,
        paddingBottom: insets.bottom + (Platform.OS === "web" ? 34 : 0) + 100,
        paddingHorizontal: 16,
        gap: 16,
      }}
      showsVerticalScrollIndicator={false}
    >
      <Text style={[styles.screenTitle, { color: colors.foreground }]}>Budget</Text>

      {/* Category Cards */}
      {salary === 0 ? (
        <View style={[styles.emptyBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Feather name="settings" size={28} color={colors.mutedForeground} />
          <Text style={[styles.emptyTitle, { color: colors.foreground }]}>No salary set</Text>
          <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
            Go to Settings and enter your monthly income to see budget allocations.
          </Text>
        </View>
      ) : (
        <>
          <BudgetCard
            title="Needs"
            allocated={needsAllocated}
            spent={needsSpent}
            color={colors.needs}
            currency={currency}
            target={50}
          />
          <BudgetCard
            title="Wants"
            allocated={wantsAllocated}
            spent={wantsSpent}
            color={colors.wants}
            currency={currency}
            target={30}
          />
          <BudgetCard
            title="Savings"
            allocated={savingsAllocated}
            spent={savingsSpent}
            color={colors.savings}
            currency={currency}
            target={20}
          />
        </>
      )}

      {/* Savings Goal */}
      {savingsGoalTarget > 0 && (
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.sectionHeader}>
            <Feather name="target" size={16} color={colors.savings} />
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
              Goal: {savingsGoalName}
            </Text>
          </View>
          <View style={[styles.bigBar, { backgroundColor: colors.muted }]}>
            <View
              style={[
                styles.bigBarFill,
                { width: `${goalProgress}%` as any, backgroundColor: colors.savings },
              ]}
            />
          </View>
          <Text style={[styles.goalText, { color: colors.mutedForeground }]}>
            {currency}{savingsSpent.toLocaleString("en-IN")} saved of{" "}
            {currency}{savingsGoalTarget.toLocaleString("en-IN")} — {goalProgress}%
          </Text>
        </View>
      )}

      {/* P2P Flags */}
      {p2pFlags.length > 0 && (
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.sectionHeader}>
            <Ionicons name="warning-outline" size={16} color={colors.warning} />
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
              P2P Action Required ({p2pFlags.length})
            </Text>
          </View>
          {p2pFlags.map((t) => (
            <View
              key={t.id}
              style={[styles.p2pItem, { backgroundColor: colors.warning + "15", borderColor: colors.warning + "40" }]}
            >
              <View>
                <Text style={[styles.p2pMerchant, { color: colors.foreground }]}>{t.merchant}</Text>
                <Text style={[styles.p2pDate, { color: colors.mutedForeground }]}>
                  {format(parseISO(t.date), "dd MMM")} · {t.category}
                </Text>
              </View>
              <Text style={[styles.p2pAmount, { color: colors.warning }]}>
                {currency}{t.amount.toLocaleString("en-IN")}
              </Text>
            </View>
          ))}
        </View>
      )}

      {/* Strategic Advice */}
      <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.sectionHeader}>
          <Feather name="scissors" size={16} color={colors.primary} />
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
            Reduction Advice
          </Text>
        </View>
        <View style={[styles.tipItem, { backgroundColor: colors.muted, borderColor: colors.border }]}>
          <Text style={[styles.tipNum, { color: colors.mutedForeground }]}>01</Text>
          <Text style={[styles.tipText, { color: colors.foreground }]}>{tip1}</Text>
        </View>
        <View style={[styles.tipItem, { backgroundColor: colors.muted, borderColor: colors.border }]}>
          <Text style={[styles.tipNum, { color: colors.mutedForeground }]}>02</Text>
          <Text style={[styles.tipText, { color: colors.foreground }]}>{tip2}</Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  screenTitle: { fontSize: 28, fontFamily: "Inter_700Bold" },
  budgetCard: {
    borderRadius: 16,
    padding: 16,
    gap: 12,
    borderWidth: 1,
  },
  budgetCardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  colorBar: { width: 4, height: 36, borderRadius: 2 },
  budgetCardTitle: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
  budgetCardSub: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2 },
  budgetSpent: { fontSize: 20, fontFamily: "Inter_700Bold" },
  budgetOf: { fontSize: 12, fontFamily: "Inter_400Regular" },
  bigBar: { height: 8, borderRadius: 4, overflow: "hidden" },
  bigBarFill: { height: 8 },
  budgetCardFoot: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  budgetRemText: { fontSize: 13, fontFamily: "Inter_500Medium" },
  lockBadge: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  lockText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  section: { borderRadius: 16, padding: 16, gap: 12, borderWidth: 1 },
  sectionHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  sectionTitle: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  goalText: { fontSize: 13, fontFamily: "Inter_400Regular" },
  p2pItem: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 12, borderRadius: 10, borderWidth: 1 },
  p2pMerchant: { fontSize: 14, fontFamily: "Inter_500Medium" },
  p2pDate: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2 },
  p2pAmount: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  tipItem: { borderRadius: 10, padding: 12, gap: 4, borderWidth: 1 },
  tipNum: { fontSize: 11, fontFamily: "Inter_600SemiBold", letterSpacing: 1 },
  tipText: { fontSize: 14, fontFamily: "Inter_400Regular", lineHeight: 20 },
  emptyBox: { borderRadius: 16, padding: 32, alignItems: "center", gap: 8, borderWidth: 1 },
  emptyTitle: { fontSize: 17, fontFamily: "Inter_600SemiBold", marginTop: 4 },
  emptyText: { fontSize: 14, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 20, color: "gray" },
});
