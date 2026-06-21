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
  ScrollView,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, Feather } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { format, parseISO } from "date-fns";
import { useColors } from "@/hooks/useColors";
import { useFinance, Transaction, Category, ReimburseTarget } from "@/context/FinanceContext";
import { useScaling } from "@/hooks/useScaling";
import { parseUPISMS } from "@/utils/upiParser";

const CATEGORIES: { key: Category; label: string }[] = [
  { key: "needs", label: "Needs" },
  { key: "wants", label: "Wants" },
  { key: "savings", label: "Savings" },
];

// ─────────────────────────────────────────────
// Add Expense Modal
// ─────────────────────────────────────────────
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
  const [form, setForm] = useState<FormState>({ merchant: "", amount: "", category: "wants", date: today, note: "" });

  const handleSave = () => {
    const amt = parseFloat(form.amount);
    if (!form.merchant.trim() || isNaN(amt) || amt <= 0) {
      Alert.alert("Please enter a valid description and amount");
      return;
    }
    addTransaction({ merchant: form.merchant.trim(), amount: amt, category: form.category, date: form.date || today, method: "manual", p2pFlag: false, note: form.note });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setForm({ merchant: "", amount: "", category: "wants", date: today, note: "" });
    onClose();
  };

  const inputStyle = { backgroundColor: colors.input, color: colors.foreground, borderColor: colors.border, fontSize: fs(15) };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={[styles.modalContainer, { backgroundColor: colors.background }]}>
        <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
          <TouchableOpacity onPress={onClose} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
            <Ionicons name="close" size={24} color={colors.mutedForeground} />
          </TouchableOpacity>
          <Text style={[styles.modalTitle, { color: colors.foreground, fontSize: fs(16) }]}>Add Expense</Text>
          <TouchableOpacity onPress={handleSave} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
            <Text style={[styles.saveLabel, { color: colors.primary, fontSize: fs(16) }]}>Save</Text>
          </TouchableOpacity>
        </View>
        <ScrollView style={styles.modalBody} keyboardShouldPersistTaps="handled">
          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: colors.mutedForeground, fontSize: fs(10) }]}>MERCHANT / DESCRIPTION</Text>
            <TextInput style={[styles.input, inputStyle]} placeholder="e.g. Zomato, Rent" placeholderTextColor={colors.mutedForeground} value={form.merchant} onChangeText={(v) => setForm((f) => ({ ...f, merchant: v }))} />
          </View>
          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: colors.mutedForeground, fontSize: fs(10) }]}>AMOUNT ({settings.currency})</Text>
            <TextInput style={[styles.input, inputStyle]} placeholder="0" placeholderTextColor={colors.mutedForeground} keyboardType="numeric" value={form.amount} onChangeText={(v) => setForm((f) => ({ ...f, amount: v }))} />
          </View>
          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: colors.mutedForeground, fontSize: fs(10) }]}>CATEGORY</Text>
            <View style={styles.catPicker}>
              {CATEGORIES.map((cat) => (
                <TouchableOpacity key={cat.key} style={[styles.catOption, { backgroundColor: form.category === cat.key ? colors.primary : colors.muted, borderColor: form.category === cat.key ? colors.primary : colors.border }]} onPress={() => setForm((f) => ({ ...f, category: cat.key }))}>
                  <Text style={{ color: form.category === cat.key ? colors.primaryForeground : colors.foreground, fontFamily: "Inter_500Medium", fontSize: fs(13) }}>{cat.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: colors.mutedForeground, fontSize: fs(10) }]}>NOTE (optional)</Text>
            <TextInput style={[styles.input, inputStyle]} placeholder="Optional note" placeholderTextColor={colors.mutedForeground} value={form.note} onChangeText={(v) => setForm((f) => ({ ...f, note: v }))} />
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

// ─────────────────────────────────────────────
// Split Expense Modal
// ─────────────────────────────────────────────
function SplitModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const colors = useColors();
  const { fs } = useScaling();
  const { addTransaction, settings } = useFinance();
  const today = new Date().toISOString().split("T")[0];
  const [eventName, setEventName] = useState("");
  const [total, setTotal] = useState("");
  const [people, setPeople] = useState(2);
  const [category, setCategory] = useState<Category>("wants");

  const totalAmt = parseFloat(total) || 0;
  const userShare = people > 0 ? Math.round(totalAmt / people) : 0;
  const pending = totalAmt - userShare;

  const handleSave = () => {
    if (!eventName.trim() || totalAmt <= 0) {
      Alert.alert("Please enter an event name and total amount");
      return;
    }
    addTransaction({
      merchant: eventName.trim(),
      amount: userShare,
      category,
      date: today,
      method: "split",
      p2pFlag: false,
      note: `Split ${people} ways`,
      splitTotal: totalAmt,
      splitPeople: people,
      splitPending: pending,
    });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setEventName("");
    setTotal("");
    setPeople(2);
    onClose();
    Alert.alert(
      "Split Logged",
      `Your share: ${settings.currency}${userShare.toLocaleString("en-IN")}\nPending from ${people - 1} friend${people - 1 !== 1 ? "s" : ""}: ${settings.currency}${pending.toLocaleString("en-IN")}`
    );
  };

  const inputStyle = { backgroundColor: colors.input, color: colors.foreground, borderColor: colors.border, fontSize: fs(15) };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={[styles.modalContainer, { backgroundColor: colors.background }]}>
        <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
          <TouchableOpacity onPress={onClose} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
            <Ionicons name="close" size={24} color={colors.mutedForeground} />
          </TouchableOpacity>
          <Text style={[styles.modalTitle, { color: colors.foreground, fontSize: fs(16) }]}>Log Split</Text>
          <TouchableOpacity onPress={handleSave} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
            <Text style={[styles.saveLabel, { color: colors.primary, fontSize: fs(16) }]}>Save</Text>
          </TouchableOpacity>
        </View>
        <ScrollView style={styles.modalBody} keyboardShouldPersistTaps="handled">
          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: colors.mutedForeground, fontSize: fs(10) }]}>EVENT NAME</Text>
            <TextInput style={[styles.input, inputStyle]} placeholder="e.g. Dinner at Olive Bar" placeholderTextColor={colors.mutedForeground} value={eventName} onChangeText={setEventName} />
          </View>
          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: colors.mutedForeground, fontSize: fs(10) }]}>TOTAL AMOUNT ({settings.currency})</Text>
            <TextInput style={[styles.input, inputStyle]} placeholder="0" placeholderTextColor={colors.mutedForeground} keyboardType="numeric" value={total} onChangeText={setTotal} />
          </View>
          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: colors.mutedForeground, fontSize: fs(10) }]}>NUMBER OF PEOPLE (including you)</Text>
            <View style={styles.stepper}>
              <TouchableOpacity style={[styles.stepBtn, { backgroundColor: colors.muted, borderColor: colors.border }]} onPress={() => setPeople(Math.max(2, people - 1))}>
                <Feather name="minus" size={18} color={colors.foreground} />
              </TouchableOpacity>
              <Text style={[styles.stepVal, { color: colors.foreground, fontSize: fs(22) }]}>{people}</Text>
              <TouchableOpacity style={[styles.stepBtn, { backgroundColor: colors.muted, borderColor: colors.border }]} onPress={() => setPeople(Math.min(20, people + 1))}>
                <Feather name="plus" size={18} color={colors.foreground} />
              </TouchableOpacity>
            </View>
          </View>
          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: colors.mutedForeground, fontSize: fs(10) }]}>CATEGORY</Text>
            <View style={styles.catPicker}>
              {CATEGORIES.map((cat) => (
                <TouchableOpacity key={cat.key} style={[styles.catOption, { backgroundColor: category === cat.key ? colors.primary : colors.muted, borderColor: category === cat.key ? colors.primary : colors.border }]} onPress={() => setCategory(cat.key)}>
                  <Text style={{ color: category === cat.key ? colors.primaryForeground : colors.foreground, fontFamily: "Inter_500Medium", fontSize: fs(13) }}>{cat.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Live preview */}
          {totalAmt > 0 && (
            <View style={[styles.splitPreview, { backgroundColor: colors.savings + "14", borderColor: colors.savings + "40" }]}>
              <Text style={[styles.splitPreviewTitle, { color: colors.savings, fontSize: fs(11) }]}>🎴 SPLIT LEDGER PREVIEW</Text>
              <View style={styles.splitRow}>
                <Text style={[styles.splitLabel, { color: colors.mutedForeground, fontSize: fs(13) }]}>Your share (deducted)</Text>
                <Text style={[styles.splitAmt, { color: colors.foreground, fontSize: fs(15) }]}>{settings.currency}{userShare.toLocaleString("en-IN")}</Text>
              </View>
              <View style={styles.splitRow}>
                <Text style={[styles.splitLabel, { color: colors.mutedForeground, fontSize: fs(13) }]}>Pending from {people - 1} friend{people - 1 !== 1 ? "s" : ""}</Text>
                <Text style={[styles.splitAmt, { color: colors.savings, fontSize: fs(15) }]}>⏳ {settings.currency}{pending.toLocaleString("en-IN")}</Text>
              </View>
            </View>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

// ─────────────────────────────────────────────
// Got Money (Received) Modal — 2-step
// ─────────────────────────────────────────────
const REIMBURSE_OPTIONS: { key: ReimburseTarget; label: string; desc: string }[] = [
  { key: "needs", label: "Needs", desc: "Rent, bills, groceries, commute" },
  { key: "wants", label: "Wants", desc: "Dinner, outing, subscription" },
  { key: "savings", label: "Savings", desc: "Investment or savings contribution" },
  { key: "new_income", label: "New Income", desc: "Fresh money, not a reimbursement" },
];

function ReceivedModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const colors = useColors();
  const { fs } = useScaling();
  const { addTransaction, settings } = useFinance();
  const today = new Date().toISOString().split("T")[0];
  const [step, setStep] = useState<1 | 2>(1);
  const [amount, setAmount] = useState("");
  const [fromPerson, setFromPerson] = useState("");
  const [reimburses, setRe] = useState<ReimburseTarget>("wants");

  const handleClose = () => {
    setStep(1);
    setAmount("");
    setFromPerson("");
    setRe("wants");
    onClose();
  };

  const handleSave = () => {
    const amt = parseFloat(amount);
    if (isNaN(amt) || amt <= 0) {
      Alert.alert("Please enter a valid amount");
      return;
    }
    addTransaction({
      merchant: fromPerson.trim() || "Received",
      amount: amt,
      category: reimburses === "new_income" ? "savings" : reimburses,
      date: today,
      method: "received",
      p2pFlag: false,
      note: reimburses === "new_income" ? "New income" : `Reimburses ${reimburses}`,
      fromPerson: fromPerson.trim() || undefined,
      reimbursesCategory: reimburses,
    });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const catLabel = REIMBURSE_OPTIONS.find((o) => o.key === reimburses)?.label ?? reimburses;
    handleClose();
    Alert.alert(
      "Money Received",
      reimburses === "new_income"
        ? `${settings.currency}${amt.toLocaleString("en-IN")} logged as new income.`
        : `${settings.currency}${amt.toLocaleString("en-IN")} restored to your ${catLabel} budget.`
    );
  };

  const inputStyle = { backgroundColor: colors.input, color: colors.foreground, borderColor: colors.border, fontSize: fs(15) };
  const amt = parseFloat(amount) || 0;

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={handleClose}>
      <View style={[styles.modalContainer, { backgroundColor: colors.background }]}>
        <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
          <TouchableOpacity onPress={step === 1 ? handleClose : () => setStep(1)} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
            <Ionicons name={step === 1 ? "close" : "arrow-back"} size={24} color={colors.mutedForeground} />
          </TouchableOpacity>
          <Text style={[styles.modalTitle, { color: colors.foreground, fontSize: fs(16) }]}>
            {step === 1 ? "Got Money" : "Reconcile Budget"}
          </Text>
          {step === 2 ? (
            <TouchableOpacity onPress={handleSave} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
              <Text style={[styles.saveLabel, { color: colors.primary, fontSize: fs(16) }]}>Confirm</Text>
            </TouchableOpacity>
          ) : <View style={{ width: 50 }} />}
        </View>

        {step === 1 ? (
          <ScrollView style={styles.modalBody} keyboardShouldPersistTaps="handled">
            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: colors.mutedForeground, fontSize: fs(10) }]}>AMOUNT RECEIVED ({settings.currency})</Text>
              <TextInput style={[styles.input, inputStyle]} placeholder="0" placeholderTextColor={colors.mutedForeground} keyboardType="numeric" value={amount} onChangeText={setAmount} />
            </View>
            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: colors.mutedForeground, fontSize: fs(10) }]}>FROM (person / contact)</Text>
              <TextInput style={[styles.input, inputStyle]} placeholder="e.g. Amit, Priya" placeholderTextColor={colors.mutedForeground} value={fromPerson} onChangeText={setFromPerson} />
            </View>
            <TouchableOpacity
              style={[styles.nextBtn, { backgroundColor: amount && parseFloat(amount) > 0 ? colors.primary : colors.muted }]}
              onPress={() => {
                if (!amount || parseFloat(amount) <= 0) { Alert.alert("Enter an amount first"); return; }
                setStep(2);
              }}
            >
              <Text style={[{ fontFamily: "Inter_600SemiBold", fontSize: fs(15), color: amount && parseFloat(amount) > 0 ? colors.primaryForeground : colors.mutedForeground }]}>
                Next — Choose Category →
              </Text>
            </TouchableOpacity>
          </ScrollView>
        ) : (
          <ScrollView style={styles.modalBody} keyboardShouldPersistTaps="handled">
            {/* Reconciliation prompt */}
            <View style={[styles.reconcileBox, { backgroundColor: colors.warning + "18", borderColor: colors.warning + "40" }]}>
              <Text style={[styles.reconcileTitle, { color: colors.warning, fontSize: fs(13) }]}>🔍 Income Source Verification</Text>
              <Text style={[styles.reconcileBody, { color: colors.foreground, fontSize: fs(13) }]}>
                I've detected an incoming transfer of <Text style={{ fontFamily: "Inter_700Bold" }}>{settings.currency}{amt.toLocaleString("en-IN")}</Text>
                {fromPerson.trim() ? ` from ${fromPerson.trim()}` : ""}.{"\n\n"}
                Which past expense is this money reimbursing? Your budget will be restored accordingly.
              </Text>
            </View>

            {REIMBURSE_OPTIONS.map((opt) => (
              <TouchableOpacity
                key={opt.key}
                style={[
                  styles.reimburseOption,
                  { borderColor: reimburses === opt.key ? colors.primary : colors.border, backgroundColor: reimburses === opt.key ? colors.primary + "18" : colors.card },
                ]}
                onPress={() => setRe(opt.key)}
              >
                <View style={[styles.radioCircle, { borderColor: reimburses === opt.key ? colors.primary : colors.border }]}>
                  {reimburses === opt.key && <View style={[styles.radioDot, { backgroundColor: colors.primary }]} />}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.reimburseLabel, { color: colors.foreground, fontSize: fs(14) }]}>{opt.label}</Text>
                  <Text style={[styles.reimburseDesc, { color: colors.mutedForeground, fontSize: fs(12) }]}>{opt.desc}</Text>
                </View>
                {reimburses === opt.key && opt.key !== "new_income" && (
                  <Text style={[{ color: colors.savings, fontFamily: "Inter_600SemiBold", fontSize: fs(12) }]}>
                    +{settings.currency}{amt.toLocaleString("en-IN")} restored
                  </Text>
                )}
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}
      </View>
    </Modal>
  );
}

// ─────────────────────────────────────────────
// Transaction Row
// ─────────────────────────────────────────────
function TransactionItem({ item, onDelete, currency }: { item: Transaction; onDelete: () => void; currency: string }) {
  const colors = useColors();
  const { fs } = useScaling();
  const isReceived = item.method === "received";
  const isSplit = item.method === "split";
  const catColor = item.category === "needs" ? colors.needs : item.category === "wants" ? colors.wants : colors.savings;

  return (
    <View style={[styles.txnItem, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={[styles.txnCatDot, { backgroundColor: isReceived ? colors.savings : catColor }]} />
      <View style={styles.txnInfo}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 5, flexWrap: "nowrap" }}>
          <Text style={[styles.txnMerchant, { color: colors.foreground, fontSize: fs(14) }]} numberOfLines={1}>
            {item.merchant}
          </Text>
          {isReceived && (
            <View style={[styles.badge, { backgroundColor: colors.savings + "25" }]}>
              <Text style={[styles.badgeText, { color: colors.savings }]}>+RCVD</Text>
            </View>
          )}
          {isSplit && (
            <View style={[styles.badge, { backgroundColor: colors.wants + "25" }]}>
              <Text style={[styles.badgeText, { color: colors.wants }]}>SPLIT</Text>
            </View>
          )}
          {item.p2pFlag && (
            <View style={[styles.badge, { backgroundColor: colors.warning + "25" }]}>
              <Text style={[styles.badgeText, { color: colors.warning }]}>P2P</Text>
            </View>
          )}
        </View>
        <Text style={[styles.txnDate, { color: colors.mutedForeground, fontSize: fs(11) }]} numberOfLines={1}>
          {format(parseISO(item.date), "dd MMM yyyy")}
          {item.fromPerson ? ` · from ${item.fromPerson}` : ""}
          {item.splitPending ? ` · ⏳ ${currency}${item.splitPending.toLocaleString("en-IN")} pending` : ""}
          {!item.fromPerson && !item.splitPending && item.note ? ` · ${item.note}` : ""}
        </Text>
      </View>
      <View style={styles.txnRight}>
        <Text style={[styles.txnAmount, {
          color: isReceived ? colors.savings : colors.foreground,
          fontSize: fs(14),
        }]}>
          {isReceived ? "+" : "-"}{item.amount.toLocaleString("en-IN")}
        </Text>
        <TouchableOpacity onPress={onDelete} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Feather name="trash-2" size={13} color={colors.mutedForeground} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ─────────────────────────────────────────────
// Main Screen
// ─────────────────────────────────────────────
export default function TransactionsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { fs, sp, isSmall } = useScaling();
  const { transactions, deleteTransaction, addTransaction, settings } = useFinance();
  const [showAdd, setShowAdd] = useState(false);
  const [showSplit, setShowSplit] = useState(false);
  const [showReceived, setShowReceived] = useState(false);

  const tabBarH = Platform.OS === "web" ? (isSmall ? 76 : 84) : 80;
  const topPad = insets.top + (Platform.OS === "web" ? 20 : 0) + 16;

  const handlePasteUPI = useCallback(async () => {
    try {
      const text = await Clipboard.getStringAsync();
      if (!text) { Alert.alert("Clipboard empty", "Copy a UPI/SMS notification first."); return; }
      const parsed = parseUPISMS(text);
      if (!parsed) { Alert.alert("Could not parse", "Couldn't extract transaction details. Try adding manually."); return; }
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      addTransaction({ merchant: parsed.merchant, amount: parsed.amount, category: parsed.category, date: new Date().toISOString().split("T")[0], method: "upi_paste", p2pFlag: parsed.p2pFlag });
      Alert.alert("Transaction Added", `${settings.currency}${parsed.amount} at ${parsed.merchant} (${parsed.category})${parsed.p2pFlag ? "\n\n⚠️ P2P — verify category" : ""}`);
    } catch {
      Alert.alert("Error", "Could not read clipboard.");
    }
  }, [addTransaction, settings]);

  const renderItem = useCallback(
    ({ item }: { item: Transaction }) => (
      <TransactionItem item={item} currency={settings.currency} onDelete={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        deleteTransaction(item.id);
      }} />
    ),
    [deleteTransaction, settings.currency]
  );

  const listHeader = (
    <View style={{ paddingBottom: 12 }}>
      <Text style={[styles.screenTitle, { color: colors.foreground, fontSize: fs(26) }]}>Transactions</Text>
      <View style={styles.actionRow}>
        <TouchableOpacity style={[styles.actionBtn, { backgroundColor: colors.muted, borderColor: colors.border }]} onPress={handlePasteUPI} activeOpacity={0.7}>
          <Feather name="clipboard" size={13} color={colors.foreground} />
          <Text style={[styles.actionBtnText, { color: colors.foreground, fontSize: fs(12) }]}>Paste UPI</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.actionBtn, { backgroundColor: colors.wants + "18", borderColor: colors.wants + "55" }]} onPress={() => setShowSplit(true)} activeOpacity={0.7}>
          <Feather name="users" size={13} color={colors.wants} />
          <Text style={[styles.actionBtnText, { color: colors.wants, fontSize: fs(12) }]}>Log Split</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.actionBtn, { backgroundColor: colors.savings + "18", borderColor: colors.savings + "55" }]} onPress={() => setShowReceived(true)} activeOpacity={0.7}>
          <Feather name="arrow-down-circle" size={13} color={colors.savings} />
          <Text style={[styles.actionBtnText, { color: colors.savings, fontSize: fs(12) }]}>Got Money</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const empty = (
    <View style={styles.emptyState}>
      <Feather name="inbox" size={38} color={colors.mutedForeground} />
      <Text style={[styles.emptyTitle, { color: colors.foreground, fontSize: fs(17) }]}>No transactions yet</Text>
      <Text style={[styles.emptyText, { color: colors.mutedForeground, fontSize: fs(13) }]}>
        Tap + to add, paste a UPI SMS, or log a split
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
        contentContainerStyle={{ paddingTop: topPad, paddingHorizontal: sp(16), paddingBottom: insets.bottom + tabBarH + 80, gap: 8, flexGrow: 1 }}
        showsVerticalScrollIndicator={false}
      />

      {/* FAB */}
      <TouchableOpacity
        style={[styles.fab, { backgroundColor: colors.primary, bottom: insets.bottom + tabBarH + 12 }]}
        onPress={() => setShowAdd(true)}
        activeOpacity={0.85}
      >
        <Ionicons name="add" size={28} color={colors.primaryForeground} />
      </TouchableOpacity>

      <AddModal visible={showAdd} onClose={() => setShowAdd(false)} />
      <SplitModal visible={showSplit} onClose={() => setShowSplit(false)} />
      <ReceivedModal visible={showReceived} onClose={() => setShowReceived(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  screenTitle: { fontFamily: "Inter_700Bold", marginBottom: 12 },
  actionRow: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  actionBtn: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, borderWidth: 1 },
  actionBtnText: { fontFamily: "Inter_500Medium" },
  txnItem: { flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderRadius: 12, borderWidth: 1 },
  txnCatDot: { width: 9, height: 9, borderRadius: 5, flexShrink: 0 },
  txnInfo: { flex: 1, gap: 2, minWidth: 0 },
  txnMerchant: { fontFamily: "Inter_500Medium" },
  txnDate: { fontFamily: "Inter_400Regular" },
  txnRight: { alignItems: "flex-end", gap: 4, flexShrink: 0 },
  txnAmount: { fontFamily: "Inter_600SemiBold" },
  badge: { paddingHorizontal: 5, paddingVertical: 2, borderRadius: 4 },
  badgeText: { fontSize: 9, fontFamily: "Inter_600SemiBold" },
  fab: { position: "absolute", right: 20, width: 54, height: 54, borderRadius: 27, alignItems: "center", justifyContent: "center", shadowColor: "#000", shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.18, shadowRadius: 6, elevation: 6 },
  emptyState: { alignItems: "center", justifyContent: "center", paddingTop: 60, gap: 8 },
  emptyTitle: { fontFamily: "Inter_600SemiBold" },
  emptyText: { fontFamily: "Inter_400Regular", textAlign: "center" },
  // Modals
  modalContainer: { flex: 1 },
  modalHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 20, paddingVertical: 16, borderBottomWidth: 1 },
  modalTitle: { fontFamily: "Inter_600SemiBold" },
  saveLabel: { fontFamily: "Inter_600SemiBold" },
  modalBody: { padding: 20 },
  fieldGroup: { gap: 7, marginBottom: 18 },
  fieldLabel: { fontFamily: "Inter_600SemiBold", letterSpacing: 1 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 11, fontFamily: "Inter_400Regular" },
  catPicker: { flexDirection: "row", gap: 8 },
  catOption: { flex: 1, alignItems: "center", paddingVertical: 10, borderRadius: 10, borderWidth: 1 },
  // Stepper
  stepper: { flexDirection: "row", alignItems: "center", gap: 20 },
  stepBtn: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", borderWidth: 1 },
  stepVal: { fontFamily: "Inter_700Bold", minWidth: 36, textAlign: "center" },
  // Split preview
  splitPreview: { borderRadius: 12, padding: 14, borderWidth: 1, gap: 10, marginTop: 4, marginBottom: 18 },
  splitPreviewTitle: { fontFamily: "Inter_700Bold", letterSpacing: 1, marginBottom: 2 },
  splitRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  splitLabel: { fontFamily: "Inter_400Regular" },
  splitAmt: { fontFamily: "Inter_700Bold" },
  // Received modal
  nextBtn: { borderRadius: 14, paddingVertical: 15, alignItems: "center", justifyContent: "center", marginTop: 8 },
  reconcileBox: { borderRadius: 12, padding: 14, borderWidth: 1, marginBottom: 20 },
  reconcileTitle: { fontFamily: "Inter_700Bold", marginBottom: 6 },
  reconcileBody: { fontFamily: "Inter_400Regular", lineHeight: 20 },
  reimburseOption: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 14, borderWidth: 1.5, marginBottom: 10 },
  radioCircle: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  radioDot: { width: 10, height: 10, borderRadius: 5 },
  reimburseLabel: { fontFamily: "Inter_600SemiBold" },
  reimburseDesc: { fontFamily: "Inter_400Regular", marginTop: 2 },
});
