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
  Pressable,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, Feather } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { format, parseISO } from "date-fns";
import { useColors } from "@/hooks/useColors";
import { useFinance, Transaction, Category } from "@/context/FinanceContext";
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

function AddModal({
  visible,
  onClose,
  initial,
}: {
  visible: boolean;
  onClose: () => void;
  initial?: Partial<FormState>;
}) {
  const colors = useColors();
  const { addTransaction, settings } = useFinance();
  const today = new Date().toISOString().split("T")[0];

  const [form, setForm] = useState<FormState>({
    merchant: initial?.merchant ?? "",
    amount: initial?.amount ?? "",
    category: initial?.category ?? "wants",
    date: initial?.date ?? today,
    note: initial?.note ?? "",
  });
  const [p2pFlag] = useState(initial ? false : false);

  React.useEffect(() => {
    if (visible && initial) {
      setForm({
        merchant: initial.merchant ?? "",
        amount: initial.amount ?? "",
        category: initial.category ?? "wants",
        date: initial.date ?? today,
        note: initial.note ?? "",
      });
    }
  }, [visible]);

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
    onClose();
  };

  const inputStyle = {
    backgroundColor: colors.input,
    color: colors.foreground,
    borderColor: colors.border,
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={[styles.modalContainer, { backgroundColor: colors.background }]}>
        <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
          <TouchableOpacity onPress={onClose} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
            <Ionicons name="close" size={24} color={colors.mutedForeground} />
          </TouchableOpacity>
          <Text style={[styles.modalTitle, { color: colors.foreground }]}>Add Transaction</Text>
          <TouchableOpacity
            onPress={handleSave}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <Text style={[styles.saveBtn, { color: colors.primary }]}>Save</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.modalBody}>
          {/* Merchant */}
          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>MERCHANT / DESCRIPTION</Text>
            <TextInput
              style={[styles.input, inputStyle]}
              placeholder="e.g. Zomato, Rent"
              placeholderTextColor={colors.mutedForeground}
              value={form.merchant}
              onChangeText={(v) => setForm((f) => ({ ...f, merchant: v }))}
            />
          </View>

          {/* Amount */}
          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>AMOUNT ({settings.currency})</Text>
            <TextInput
              style={[styles.input, inputStyle]}
              placeholder="0"
              placeholderTextColor={colors.mutedForeground}
              keyboardType="numeric"
              value={form.amount}
              onChangeText={(v) => setForm((f) => ({ ...f, amount: v }))}
            />
          </View>

          {/* Category */}
          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>CATEGORY</Text>
            <View style={styles.catPicker}>
              {CATEGORIES.map((cat) => (
                <TouchableOpacity
                  key={cat.key}
                  style={[
                    styles.catOption,
                    {
                      backgroundColor:
                        form.category === cat.key ? colors.primary : colors.muted,
                      borderColor:
                        form.category === cat.key ? colors.primary : colors.border,
                    },
                  ]}
                  onPress={() => setForm((f) => ({ ...f, category: cat.key }))}
                >
                  <Text
                    style={{
                      color: form.category === cat.key ? colors.primaryForeground : colors.foreground,
                      fontFamily: "Inter_500Medium",
                      fontSize: 14,
                    }}
                  >
                    {cat.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Note */}
          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>NOTE (optional)</Text>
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

function TransactionItem({ item, onDelete }: { item: Transaction; onDelete: () => void }) {
  const colors = useColors();
  const catColor =
    item.category === "needs" ? colors.needs
    : item.category === "wants" ? colors.wants
    : colors.savings;

  return (
    <View style={[styles.txnItem, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={[styles.txnCatDot, { backgroundColor: catColor }]} />
      <View style={styles.txnInfo}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Text style={[styles.txnMerchant, { color: colors.foreground }]} numberOfLines={1}>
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
        <Text style={[styles.txnDate, { color: colors.mutedForeground }]}>
          {format(parseISO(item.date), "dd MMM yyyy")}
          {item.note ? ` · ${item.note}` : ""}
        </Text>
      </View>
      <View style={styles.txnRight}>
        <Text style={[styles.txnAmount, { color: colors.foreground }]}>
          -{item.amount.toLocaleString("en-IN")}
        </Text>
        <TouchableOpacity
          onPress={onDelete}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Feather name="trash-2" size={14} color={colors.mutedForeground} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

export default function TransactionsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { transactions, deleteTransaction, addTransaction, settings } = useFinance();
  const [showAdd, setShowAdd] = useState(false);
  const [pastedForm, setPastedForm] = useState<Partial<FormState> | undefined>();

  const topInset = Platform.OS === "web" ? 67 : 0;

  const handlePasteUPI = useCallback(async () => {
    try {
      const text = await Clipboard.getStringAsync();
      if (!text) {
        Alert.alert("Clipboard empty", "Copy a UPI/SMS notification first.");
        return;
      }
      const parsed = parseUPISMS(text);
      if (!parsed) {
        Alert.alert(
          "Could not parse",
          "Couldn't extract transaction details from clipboard. Try adding manually."
        );
        return;
      }
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      // Auto-add it directly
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
        `${settings.currency}${parsed.amount} at ${parsed.merchant} (${parsed.category})${parsed.p2pFlag ? "\n\n⚠️ P2P transfer — please verify category" : ""}`
      );
    } catch {
      Alert.alert("Error", "Could not read clipboard.");
    }
  }, [addTransaction, settings]);

  const topInsets = insets.top + topInset + 16;

  const renderItem = useCallback(
    ({ item }: { item: Transaction }) => (
      <TransactionItem
        item={item}
        onDelete={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          deleteTransaction(item.id);
        }}
      />
    ),
    [deleteTransaction]
  );

  const listHeader = (
    <View style={{ paddingHorizontal: 16, paddingTop: topInsets, paddingBottom: 12 }}>
      <Text style={[styles.screenTitle, { color: colors.foreground }]}>Transactions</Text>
      <View style={styles.actionRow}>
        <TouchableOpacity
          style={[styles.actionBtn, { backgroundColor: colors.muted, borderColor: colors.border }]}
          onPress={handlePasteUPI}
          activeOpacity={0.7}
        >
          <Feather name="clipboard" size={15} color={colors.foreground} />
          <Text style={[styles.actionBtnText, { color: colors.foreground }]}>Paste UPI SMS</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const empty = (
    <View style={styles.emptyState}>
      <Feather name="inbox" size={40} color={colors.mutedForeground} />
      <Text style={[styles.emptyTitle, { color: colors.foreground }]}>No transactions yet</Text>
      <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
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
          paddingHorizontal: 16,
          paddingBottom: insets.bottom + (Platform.OS === "web" ? 34 : 0) + 90,
          gap: 8,
        }}
        showsVerticalScrollIndicator={false}
        scrollEnabled={!!transactions.length}
      />

      {/* FAB */}
      <TouchableOpacity
        style={[
          styles.fab,
          {
            backgroundColor: colors.primary,
            bottom: insets.bottom + (Platform.OS === "web" ? 34 : 0) + 80,
          },
        ]}
        onPress={() => {
          setPastedForm(undefined);
          setShowAdd(true);
        }}
        activeOpacity={0.85}
      >
        <Ionicons name="add" size={28} color={colors.primaryForeground} />
      </TouchableOpacity>

      <AddModal
        visible={showAdd}
        onClose={() => setShowAdd(false)}
        initial={pastedForm}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  screenTitle: { fontSize: 28, fontFamily: "Inter_700Bold", marginBottom: 12 },
  actionRow: { flexDirection: "row", gap: 8 },
  actionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  actionBtnText: { fontSize: 13, fontFamily: "Inter_500Medium" },
  txnItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
  },
  txnCatDot: { width: 10, height: 10, borderRadius: 5, flexShrink: 0 },
  txnInfo: { flex: 1, gap: 3 },
  txnMerchant: { fontSize: 15, fontFamily: "Inter_500Medium" },
  txnDate: { fontSize: 12, fontFamily: "Inter_400Regular" },
  txnRight: { alignItems: "flex-end", gap: 4 },
  txnAmount: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  p2pBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  p2pText: { fontSize: 10, fontFamily: "Inter_600SemiBold" },
  upiBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  upiText: { fontSize: 10, fontFamily: "Inter_500Medium" },
  fab: {
    position: "absolute",
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 8,
  },
  emptyState: { alignItems: "center", justifyContent: "center", paddingTop: 80, gap: 8 },
  emptyTitle: { fontSize: 18, fontFamily: "Inter_600SemiBold" },
  emptyText: { fontSize: 14, fontFamily: "Inter_400Regular", textAlign: "center" },
  modalContainer: { flex: 1 },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  modalTitle: { fontSize: 17, fontFamily: "Inter_600SemiBold" },
  saveBtn: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
  modalBody: { padding: 20, gap: 20 },
  fieldGroup: { gap: 8 },
  fieldLabel: { fontSize: 11, fontFamily: "Inter_600SemiBold", letterSpacing: 1 },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    fontFamily: "Inter_400Regular",
  },
  catPicker: { flexDirection: "row", gap: 8 },
  catOption: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
});
