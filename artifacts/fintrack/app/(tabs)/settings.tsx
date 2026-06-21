import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import { useFinance } from "@/context/FinanceContext";

const CURRENCIES = ["₹", "$", "€", "£", "¥"];

function Row({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  const colors = useColors();
  return (
    <View style={[styles.row, { borderBottomColor: colors.border }]}>
      <Text style={[styles.rowLabel, { color: colors.mutedForeground }]}>{label}</Text>
      {children}
    </View>
  );
}

export default function SettingsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { settings, updateSettings, clearAllData, transactions } = useFinance();

  const [salary, setSalary] = useState(String(settings.salary || ""));
  const [baseCash, setBaseCash] = useState(String(settings.baseCash || ""));
  const [goalName, setGoalName] = useState(settings.savingsGoalName);
  const [goalTarget, setGoalTarget] = useState(String(settings.savingsGoalTarget || ""));

  useEffect(() => {
    setSalary(String(settings.salary || ""));
    setBaseCash(String(settings.baseCash || ""));
    setGoalName(settings.savingsGoalName);
    setGoalTarget(String(settings.savingsGoalTarget || ""));
  }, [settings]);

  const handleSave = () => {
    const s = parseFloat(salary) || 0;
    const b = parseFloat(baseCash) || 0;
    const gt = parseFloat(goalTarget) || 0;
    updateSettings({
      salary: s,
      baseCash: b,
      savingsGoalName: goalName || "Emergency Fund",
      savingsGoalTarget: gt,
    });
    Alert.alert("Saved", "Your settings have been updated.");
  };

  const handleClear = () => {
    Alert.alert(
      "Clear All Data",
      `This will permanently delete all ${transactions.length} transactions and reset your settings. This cannot be undone.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Clear",
          style: "destructive",
          onPress: clearAllData,
        },
      ]
    );
  };

  const inputStyle = {
    color: colors.foreground,
    backgroundColor: "transparent",
  };

  const topInset = Platform.OS === "web" ? 67 : 0;

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={{
        paddingTop: insets.top + topInset + 16,
        paddingBottom: insets.bottom + (Platform.OS === "web" ? 34 : 0) + 100,
      }}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={[styles.screenTitle, { color: colors.foreground }]}>Settings</Text>

      {/* Income */}
      <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>INCOME</Text>

        <Row label="Monthly Salary">
          <TextInput
            style={[styles.rowInput, inputStyle]}
            value={salary}
            onChangeText={setSalary}
            keyboardType="numeric"
            placeholder="0"
            placeholderTextColor={colors.mutedForeground}
            returnKeyType="done"
          />
        </Row>
        <Row label="Existing Cash / Savings">
          <TextInput
            style={[styles.rowInput, inputStyle]}
            value={baseCash}
            onChangeText={setBaseCash}
            keyboardType="numeric"
            placeholder="0"
            placeholderTextColor={colors.mutedForeground}
            returnKeyType="done"
          />
        </Row>
      </View>

      {/* Currency */}
      <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>CURRENCY</Text>
        <View style={styles.currencyRow}>
          {CURRENCIES.map((c) => (
            <TouchableOpacity
              key={c}
              style={[
                styles.currencyBtn,
                {
                  backgroundColor:
                    settings.currency === c ? colors.primary : colors.muted,
                  borderColor:
                    settings.currency === c ? colors.primary : colors.border,
                },
              ]}
              onPress={() => updateSettings({ currency: c })}
            >
              <Text
                style={{
                  fontSize: 18,
                  color:
                    settings.currency === c
                      ? colors.primaryForeground
                      : colors.foreground,
                  fontFamily: "Inter_600SemiBold",
                }}
              >
                {c}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Savings Goal */}
      <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>SAVINGS GOAL</Text>
        <Row label="Goal Name">
          <TextInput
            style={[styles.rowInput, inputStyle]}
            value={goalName}
            onChangeText={setGoalName}
            placeholder="Emergency Fund"
            placeholderTextColor={colors.mutedForeground}
            returnKeyType="done"
          />
        </Row>
        <Row label={`Target (${settings.currency})`}>
          <TextInput
            style={[styles.rowInput, inputStyle]}
            value={goalTarget}
            onChangeText={setGoalTarget}
            keyboardType="numeric"
            placeholder="0"
            placeholderTextColor={colors.mutedForeground}
            returnKeyType="done"
          />
        </Row>
      </View>

      {/* Summary */}
      {parseFloat(salary) > 0 && (
        <View style={[styles.summaryBox, { backgroundColor: colors.muted, borderColor: colors.border }]}>
          <Text style={[styles.summaryTitle, { color: colors.foreground }]}>50/30/20 Allocations</Text>
          {[
            { label: "Needs (50%)", val: parseFloat(salary) * 0.5 },
            { label: "Wants (30%)", val: parseFloat(salary) * 0.3 },
            { label: "Savings (20%)", val: parseFloat(salary) * 0.2 },
          ].map((item) => (
            <View key={item.label} style={styles.summaryRow}>
              <Text style={[styles.summaryLabel, { color: colors.mutedForeground }]}>{item.label}</Text>
              <Text style={[styles.summaryVal, { color: colors.foreground }]}>
                {settings.currency}{item.val.toLocaleString("en-IN")}
              </Text>
            </View>
          ))}
        </View>
      )}

      {/* Save */}
      <TouchableOpacity
        style={[styles.saveBtn, { backgroundColor: colors.primary }]}
        onPress={handleSave}
        activeOpacity={0.85}
      >
        <Feather name="check" size={18} color={colors.primaryForeground} />
        <Text style={[styles.saveBtnText, { color: colors.primaryForeground }]}>Save Settings</Text>
      </TouchableOpacity>

      {/* Danger */}
      <TouchableOpacity
        style={[styles.clearBtn, { borderColor: colors.destructive + "60" }]}
        onPress={handleClear}
        activeOpacity={0.7}
      >
        <Feather name="trash-2" size={16} color={colors.destructive} />
        <Text style={[styles.clearBtnText, { color: colors.destructive }]}>
          Clear All Data ({transactions.length} transactions)
        </Text>
      </TouchableOpacity>

      <Text style={[styles.version, { color: colors.mutedForeground }]}>FinTrack v1.0</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  screenTitle: { fontSize: 28, fontFamily: "Inter_700Bold", paddingHorizontal: 16, marginBottom: 24 },
  section: { marginHorizontal: 16, borderRadius: 16, borderWidth: 1, marginBottom: 16, overflow: "hidden" },
  sectionLabel: { fontSize: 11, fontFamily: "Inter_600SemiBold", letterSpacing: 1, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 4 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  rowLabel: { fontSize: 15, fontFamily: "Inter_400Regular" },
  rowInput: { fontSize: 15, fontFamily: "Inter_500Medium", textAlign: "right", minWidth: 100 },
  currencyRow: { flexDirection: "row", gap: 8, paddingHorizontal: 16, paddingBottom: 16, paddingTop: 8 },
  currencyBtn: { flex: 1, alignItems: "center", paddingVertical: 12, borderRadius: 10, borderWidth: 1 },
  summaryBox: { marginHorizontal: 16, borderRadius: 16, padding: 16, borderWidth: 1, gap: 10, marginBottom: 16 },
  summaryTitle: { fontSize: 14, fontFamily: "Inter_600SemiBold", marginBottom: 4 },
  summaryRow: { flexDirection: "row", justifyContent: "space-between" },
  summaryLabel: { fontSize: 14, fontFamily: "Inter_400Regular" },
  summaryVal: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  saveBtn: { marginHorizontal: 16, borderRadius: 14, paddingVertical: 16, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginBottom: 12 },
  saveBtnText: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
  clearBtn: { marginHorizontal: 16, borderRadius: 14, paddingVertical: 14, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderWidth: 1, marginBottom: 24 },
  clearBtnText: { fontSize: 14, fontFamily: "Inter_500Medium" },
  version: { textAlign: "center", fontSize: 12, fontFamily: "Inter_400Regular", paddingBottom: 8 },
});
