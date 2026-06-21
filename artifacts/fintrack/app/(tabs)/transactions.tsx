import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  Modal,
  Platform,
  Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, Feather } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { format, parseISO } from "date-fns";
import { useColors } from "@/hooks/useColors";
import { useFinance, Transaction, Category } from "@/context/FinanceContext";
import { useScaling } from "@/hooks/useScaling";
import { parseUPISMS } from "@/utils/upiParser";

const CATEGORIES: { key: Category; label: string }[] = [
  { key: "needs", label: "Needs" },
  { key: "wants", label: "Wants" },
  { key: "savings", label: "Savings" },
];

interface FormState {
  merchant: string;
  amount: string;
  category: Category;
  date: string;
  note: string;
}

function AddModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const colors = useColors();
  const { fs } = useScaling();
  const { addTransaction, settings } = useFinance();
  const today = new Date().toISOString().split("T")[0];

  const [form, setForm] = useState<FormState>({
    merchant: "",
    amount: "",
    category: "wants",
    date: today,
    note: "",
  });

  const handleSave = () => {
    const amt = parseFloat(form.amount);
    if (!form.merchant.trim() || isNaN(amt) || amt <= 0) {
      Alert.alert("Please enter a valid description and amount");
      return;
    }
    addTransaction({
      merchant: form.merchant.trim(),
      amount: amt,
      category: form.category,
      date: form.date || today,
      method: "manual",
      p2pFlag: false,
      note: form.note,
    });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setForm({ merchant: "", amount: "", category: "wants", date: today, note: "" });
    onClose();
  };

  const inputStyle = {
    backgroundColor: colors.input,
    color: colors.foreground,
    borderColor: colors.border,
    fontSize: fs(15),
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={[styles.modalContainer, { backgroundColor: colors.background }]}>
        <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
          <TouchableOpacity onPress={onClose} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
            <Ionicons name="close" size={24} color={colors.mutedForeground} />
          </TouchableOpacity>
          <Text style={[styles.modalTitle, { color: colors.foreground, fontSize: fs(16) }]}>Add Transaction</Text>
          <TouchableOpacity onPress={handleSave} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
            <Text style={[styles.saveBtn, { color: colors.primary, fontSize: fs(16) }]}>Save</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.modalBody}>
          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: colors.mutedForeground, fontSize: fs(10) }]}>MERCHANT / DESCRIPTION</Text>
            <TextInput
              style={[styles.input, inputStyle]}
              placeholder="e.g. Zomato, Rent"
              placeholderTextColor={colors.mutedForeground}
              value={form.merchant}
              onChangeText={(v) => setForm((f) => ({ ...f, merchant: v }))}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: colors.mutedForeground, fontSize: fs(10) }]}>
              AMOUNT ({settings.currency})
            </Text>
            <TextInput
              style={[styles.input, inputStyle]}
              placeholder="0"
              placeholderTextColor={colors.mutedForeground}
              keyboardType="numeric"
              value={form.amount}
              onChangeText={(v) => setForm((f) => ({ ...f, amount: v }))}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: colors.mutedForeground, fontSize: fs(10) }]}>CATEGORY</Text>
            <View style={styles.catPicker}>
              {CATEGORIES.map((cat) => (
                <TouchableOpacity
                  key={cat.key}
                  style={[
                    styles.catOption,
                    {
                      backgroundColor: form.category === cat.key ? colors.primary : colors.muted,
                      borderColor: form.category === cat.key ? colors.primary : colors.border,
                    },
                  ]}
                  onPress={() => setForm((f) => ({ ...f, category: cat.key }))}
                >
                  <Text style={{
                    color: form.category === cat.key ? colors.primaryForeground : colors.foreground,
                    fontFamily: "Inter_500Medium",
                    fontSize: fs(13),
                  }}>
                    {cat.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: colors.mutedForeground, fontSize: fs(10) }]}>NOTE (optional)</Text>
            <TextInput
              style={[styles.input, inputStyle]}
              placeholder="Optional note"
              placeholderTextColor={colors.mutedForeground}
              value={form.note}
              onChangeText={(v) => setForm((f) => ({ ...f, note: v }))}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

function TransactionItem({ item, onDelete, currency }: { item: Transaction; onDelete: () => void; currency: string }) {
  const colors = useColors();
  const { fs } = useScaling();
  const catColor =
    item.category === "needs" ? colors.needs
    : item.category === "wants" ? colors.wants
    : colors.savings;

  return (
    <View style={[styles.txnItem, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={[styles.txnCatDot, { backgroundColor: catColor }]} />
      <View style={styles.txnInfo}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 5, flexWrap: "nowrap" }}>
          <Text style={[styles.txnMerchant, { color: colors.foreground, fontSize: fs(14) }]} numberOfLines={1}>
            {item.merchant}
          </Text>
          {item.p2pFlag && (
            <View style={[styles.p2pBadge, { backgroundColor: colors.warning + "25" }]}>
              <Text style={[styles.p2pText, { color: colors.warning }]}>P2P</Text>
            </View>
          )}
          {item.method === "upi_paste" && (
            <View style={[styles.upiBadge, { backgroundColor: colors.muted }]}>
              <Text style={[styles.upiText, { color: colors.mutedForeground }]}>UPI</Text>
            </View>
          )}
        </View>
        <Text style={[styles.txnDate, { color: colors.mutedForeground, fontSize: fs(11) }]} numberOfLines={1}>
          {format(parseISO(item.date), "dd MMM yyyy")}
          {item.note ? ` · ${item.note}` : ""}
        </Text>
      </View>
      <View style={styles.txnRight}>
        <Text style={[styles.txnAmount, { color: colors.foreground, fontSize: fs(14) }]}>
          -{item.amount.toLocaleString("en-IN")}
        </Text>
        <TouchableOpacity onPress={onDelete} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Feather name="trash-2" size={13} color={colors.mutedForeground} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

export default function TransactionsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { fs, sp, isSmall } = useScaling();
  const { transactions, deleteTransaction, addTransaction, settings } = useFinance();
  const [showAdd, setShowAdd] = useState(false);

  const tabBarH = Platform.OS === "web" ? (isSmall ? 76 : 84) : 80;
  const topPad = insets.top + (Platform.OS === "web" ? 20 : 0) + 16;

  const handlePasteUPI = useCallback(async () => {
    try {
      const text = await Clipboard.getStringAsync();
      if (!text) {
        Alert.alert("Clipboard empty", "Copy a UPI/SMS notification first.");
        return;
      }
      const parsed = parseUPISMS(text);
      if (!parsed) {
        Alert.alert("Could not parse", "Couldn't extract transaction details. Try adding manually.");
        return;
      }
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      addTransaction({
        merchant: parsed.merchant,
        amount: parsed.amount,
        category: parsed.category,
        date: new Date().toISOString().split("T")[0],
        method: "upi_paste",
        p2pFlag: parsed.p2pFlag,
      });
      Alert.alert(
        "Transaction Added",
        `${settings.currency}${parsed.amount} at ${parsed.merchant} (${parsed.category})${parsed.p2pFlag ? "\n\n⚠️ P2P — verify category" : ""}`
      );
    } catch {
      Alert.alert("Error", "Could not read clipboard.");
    }
  }, [addTransaction, settings]);

  const renderItem = useCallback(
    ({ item }: { item: Transaction }) => (
      <TransactionItem
        item={item}
        currency={settings.currency}
        onDelete={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          deleteTransaction(item.id);
        }}
      />
    ),
    [deleteTransaction, settings.currency]
  );

  const listHeader = (
    <View style={{ paddingBottom: 12 }}>
      <Text style={[styles.screenTitle, { color: colors.foreground, fontSize: fs(26) }]}>Transactions</Text>
      <TouchableOpacity
        style={[styles.actionBtn, { backgroundColor: colors.muted, borderColor: colors.border }]}
        onPress={handlePasteUPI}
        activeOpacity={0.7}
      >
        <Feather name="clipboard" size={14} color={colors.foreground} />
        <Text style={[styles.actionBtnText, { color: colors.foreground, fontSize: fs(13) }]}>Paste UPI SMS</Text>
      </TouchableOpacity>
    </View>
  );

  const empty = (
    <View style={styles.emptyState}>
      <Feather name="inbox" size={38} color={colors.mutedForeground} />
      <Text style={[styles.emptyTitle, { color: colors.foreground, fontSize: fs(17) }]}>No transactions yet</Text>
      <Text style={[styles.emptyText, { color: colors.mutedForeground, fontSize: fs(13) }]}>
        Tap + to add one or paste a UPI SMS
      </Text>
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <FlatList
        data={transactions}
        renderItem={renderItem}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={empty}
        contentContainerStyle={{
          paddingTop: topPad,
          paddingHorizontal: sp(16),
          paddingBottom: insets.bottom + tabBarH + 80,
          gap: 8,
          flexGrow: 1,
        }}
        showsVerticalScrollIndicator={false}
      />

      {/* FAB */}
      <TouchableOpacity
        style={[
          styles.fab,
          {
            backgroundColor: colors.primary,
            bottom: insets.bottom + tabBarH + 12,
          },
        ]}
        onPress={() => setShowAdd(true)}
        activeOpacity={0.85}
      >
        <Ionicons name="add" size={28} color={colors.primaryForeground} />
      </TouchableOpacity>

      <AddModal visible={showAdd} onClose={() => setShowAdd(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  screenTitle: { fontFamily: "Inter_700Bold", marginBottom: 12 },
  actionBtn: {
    flexDirection: "row", alignItems: "center", gap: 6,
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1,
    alignSelf: "flex-start",
  },
  actionBtnText: { fontFamily: "Inter_500Medium" },
  txnItem: { flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderRadius: 12, borderWidth: 1 },
  txnCatDot: { width: 9, height: 9, borderRadius: 5, flexShrink: 0 },
  txnInfo: { flex: 1, gap: 2, minWidth: 0 },
  txnMerchant: { fontFamily: "Inter_500Medium" },
  txnDate: { fontFamily: "Inter_400Regular" },
  txnRight: { alignItems: "flex-end", gap: 4, flexShrink: 0 },
  txnAmount: { fontFamily: "Inter_600SemiBold" },
  p2pBadge: { paddingHorizontal: 5, paddingVertical: 2, borderRadius: 4 },
  p2pText: { fontSize: 9, fontFamily: "Inter_600SemiBold" },
  upiBadge: { paddingHorizontal: 5, paddingVertical: 2, borderRadius: 4 },
  upiText: { fontSize: 9, fontFamily: "Inter_500Medium" },
  fab: {
    position: "absolute", right: 20, width: 54, height: 54, borderRadius: 27,
    alignItems: "center", justifyContent: "center",
    shadowColor: "#000", shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.18, shadowRadius: 6, elevation: 6,
  },
  emptyState: { alignItems: "center", justifyContent: "center", paddingTop: 60, gap: 8 },
  emptyTitle: { fontFamily: "Inter_600SemiBold" },
  emptyText: { fontFamily: "Inter_400Regular", textAlign: "center" },
  modalContainer: { flex: 1 },
  modalHeader: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
    paddingHorizontal: 20, paddingVertical: 16, borderBottomWidth: 1,
  },
  modalTitle: { fontFamily: "Inter_600SemiBold" },
  saveBtn: { fontFamily: "Inter_600SemiBold" },
  modalBody: { padding: 20, gap: 18 },
  fieldGroup: { gap: 7 },
  fieldLabel: { fontFamily: "Inter_600SemiBold", letterSpacing: 1 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 11, fontFamily: "Inter_400Regular" },
  catPicker: { flexDirection: "row", gap: 8 },
  catOption: { flex: 1, alignItems: "center", paddingVertical: 10, borderRadius: 10, borderWidth: 1 },
});
