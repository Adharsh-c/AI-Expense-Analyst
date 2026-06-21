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
import { useScaling } from "@/hooks/useScaling";

const CURRENCIES = ["₹", "$", "€", "£", "¥"];

function Row({
  label,
  children,
  last,
}: {
  label: string;
  children: React.ReactNode;
  last?: boolean;
}) {
  const colors = useColors();
  const { fs } = useScaling();
  return (
    <View style={[styles.row, { borderBottomColor: colors.border, borderBottomWidth: last ? 0 : StyleSheet.hairlineWidth }]}>
      <Text style={[styles.rowLabel, { color: colors.mutedForeground, fontSize: fs(14) }]} numberOfLines={1}>
        {label}
      </Text>
      {children}
    </View>
  );
}

export default function SettingsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { fs, sp, isSmall } = useScaling();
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
    updateSettings({
      salary: parseFloat(salary) || 0,
      baseCash: parseFloat(baseCash) || 0,
      savingsGoalName: goalName || "Emergency Fund",
      savingsGoalTarget: parseFloat(goalTarget) || 0,
    });
    Alert.alert("Saved", "Settings updated.");
  };

  const handleClear = () => {
    Alert.alert(
      "Clear All Data",
      `Permanently delete all ${transactions.length} transactions and reset settings?`,
      [
        { text: "Cancel", style: "cancel" },
        { text: "Clear", style: "destructive", onPress: clearAllData },
      ]
    );
  };

  const tabBarH = Platform.OS === "web" ? (isSmall ? 76 : 84) : 80;
  const topPad = insets.top + (Platform.OS === "web" ? 20 : 0) + 16;

  const inputStyle = { color: colors.foreground };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={{
        paddingTop: topPad,
        paddingBottom: insets.bottom + tabBarH + 16,
        gap: sp(14),
      }}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={[styles.screenTitle, { color: colors.foreground, fontSize: fs(26), paddingHorizontal: sp(16) }]}>
        Settings
      </Text>

      {/* Income */}
      <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border, marginHorizontal: sp(16) }]}>
        <Text style={[styles.sectionLabel, { color: colors.mutedForeground, fontSize: fs(10) }]}>INCOME</Text>
        <Row label="Monthly Salary">
          <TextInput
            style={[styles.rowInput, inputStyle, { fontSize: fs(15) }]}
            value={salary}
            onChangeText={setSalary}
            keyboardType="numeric"
            placeholder="0"
            placeholderTextColor={colors.mutedForeground}
            returnKeyType="done"
          />
        </Row>
        <Row label="Existing Cash" last>
          <TextInput
            style={[styles.rowInput, inputStyle, { fontSize: fs(15) }]}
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
      <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border, marginHorizontal: sp(16) }]}>
        <Text style={[styles.sectionLabel, { color: colors.mutedForeground, fontSize: fs(10) }]}>CURRENCY</Text>
        <View style={[styles.currencyRow, { paddingHorizontal: sp(14), paddingBottom: sp(14) }]}>
          {CURRENCIES.map((c) => (
            <TouchableOpacity
              key={c}
              style={[
                styles.currencyBtn,
                {
                  backgroundColor: settings.currency === c ? colors.primary : colors.muted,
                  borderColor: settings.currency === c ? colors.primary : colors.border,
                },
              ]}
              onPress={() => updateSettings({ currency: c })}
            >
              <Text style={{
                fontSize: fs(17),
                color: settings.currency === c ? colors.primaryForeground : colors.foreground,
                fontFamily: "Inter_600SemiBold",
              }}>
                {c}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Savings Goal */}
      <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border, marginHorizontal: sp(16) }]}>
        <Text style={[styles.sectionLabel, { color: colors.mutedForeground, fontSize: fs(10) }]}>SAVINGS GOAL</Text>
        <Row label="Goal Name">
          <TextInput
            style={[styles.rowInput, inputStyle, { fontSize: fs(14) }]}
            value={goalName}
            onChangeText={setGoalName}
            placeholder="Emergency Fund"
            placeholderTextColor={colors.mutedForeground}
            returnKeyType="done"
          />
        </Row>
        <Row label={`Target (${settings.currency})`} last>
          <TextInput
            style={[styles.rowInput, inputStyle, { fontSize: fs(15) }]}
            value={goalTarget}
            onChangeText={setGoalTarget}
            keyboardType="numeric"
            placeholder="0"
            placeholderTextColor={colors.mutedForeground}
            returnKeyType="done"
          />
        </Row>
      </View>

      {/* Allocations preview */}
      {parseFloat(salary) > 0 && (
        <View style={[styles.summaryBox, { backgroundColor: colors.muted, borderColor: colors.border, marginHorizontal: sp(16) }]}>
          <Text style={[styles.summaryTitle, { color: colors.foreground, fontSize: fs(13) }]}>50/30/20 Allocations</Text>
          {[
            { label: "Needs (50%)", val: parseFloat(salary) * 0.5 },
            { label: "Wants (30%)", val: parseFloat(salary) * 0.3 },
            { label: "Savings (20%)", val: parseFloat(salary) * 0.2 },
          ].map((item) => (
            <View key={item.label} style={styles.summaryRow}>
              <Text style={[styles.summaryLabel, { color: colors.mutedForeground, fontSize: fs(13) }]}>{item.label}</Text>
              <Text style={[styles.summaryVal, { color: colors.foreground, fontSize: fs(13) }]}>
                {settings.currency}{item.val.toLocaleString("en-IN")}
              </Text>
            </View>
          ))}
        </View>
      )}

      {/* Save */}
      <TouchableOpacity
        style={[styles.saveBtn, { backgroundColor: colors.primary, marginHorizontal: sp(16) }]}
        onPress={handleSave}
        activeOpacity={0.85}
      >
        <Feather name="check" size={17} color={colors.primaryForeground} />
        <Text style={[styles.saveBtnText, { color: colors.primaryForeground, fontSize: fs(15) }]}>Save Settings</Text>
      </TouchableOpacity>

      {/* Danger */}
      <TouchableOpacity
        style={[styles.clearBtn, { borderColor: colors.destructive + "60", marginHorizontal: sp(16) }]}
        onPress={handleClear}
        activeOpacity={0.7}
      >
        <Feather name="trash-2" size={15} color={colors.destructive} />
        <Text style={[styles.clearBtnText, { color: colors.destructive, fontSize: fs(13) }]}>
          Clear All Data ({transactions.length} transactions)
        </Text>
      </TouchableOpacity>

      <Text style={[styles.version, { color: colors.mutedForeground, fontSize: fs(11) }]}>FinTrack v1.0</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  screenTitle: { fontFamily: "Inter_700Bold" },
  section: { borderRadius: 16, borderWidth: 1, overflow: "hidden" },
  sectionLabel: { fontFamily: "Inter_600SemiBold", letterSpacing: 1, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4 },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  rowLabel: { fontFamily: "Inter_400Regular", flex: 1, marginRight: 12 },
  rowInput: { fontFamily: "Inter_500Medium", textAlign: "right", minWidth: 80, maxWidth: 150 },
  currencyRow: { flexDirection: "row", gap: 8, paddingTop: 8 },
  currencyBtn: { flex: 1, alignItems: "center", paddingVertical: 11, borderRadius: 10, borderWidth: 1 },
  summaryBox: { borderRadius: 16, padding: 14, borderWidth: 1, gap: 8 },
  summaryTitle: { fontFamily: "Inter_600SemiBold", marginBottom: 2 },
  summaryRow: { flexDirection: "row", justifyContent: "space-between" },
  summaryLabel: { fontFamily: "Inter_400Regular" },
  summaryVal: { fontFamily: "Inter_600SemiBold" },
  saveBtn: { borderRadius: 14, paddingVertical: 15, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  saveBtnText: { fontFamily: "Inter_600SemiBold" },
  clearBtn: { borderRadius: 14, paddingVertical: 13, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderWidth: 1 },
  clearBtnText: { fontFamily: "Inter_500Medium" },
  version: { textAlign: "center", fontFamily: "Inter_400Regular", paddingBottom: 4 },
});
