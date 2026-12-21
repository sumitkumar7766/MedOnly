import React, { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { BudgetExpenseCategory, BudgetSummary } from '@medonly/shared-types';
import { mobileApiRequest } from '../../services/api';
import { BudgetRing } from '../../components/BudgetRing';
import {
  AmbientBackdrop,
  MedButton,
  MedCard,
  MedInput,
  ScreenHeader,
  formatINR,
  mColors,
} from '../../components/ui';

const CATEGORY_META: Record<
  string,
  { label: string; icon: keyof typeof Ionicons.glyphMap; bg: string; color: string }
> = {
  MEDICINES: { label: 'Medicines', icon: 'bandage-outline', bg: mColors.purpleBg, color: mColors.purple },
  CONSULTATION: { label: 'Doctor Consultation', icon: 'medkit-outline', bg: mColors.blueBg, color: mColors.blue },
  DIAGNOSTICS: { label: 'Diagnostics & Tests', icon: 'flask-outline', bg: mColors.amberBg, color: mColors.amber },
  TREATMENT: { label: 'Treatment', icon: 'heart-outline', bg: mColors.tealLight, color: mColors.emerald },
  HOSPITALIZATION: { label: 'Hospitalization', icon: 'business-outline', bg: mColors.pinkBg, color: mColors.pink },
  FOLLOW_UP: { label: 'Follow-up', icon: 'calendar-outline', bg: mColors.greenBg, color: mColors.green },
  OTHER: { label: 'Others', icon: 'ellipsis-horizontal', bg: mColors.greenBg, color: mColors.green },
};

export default function BudgetScreen() {
  const [period, setPeriod] = useState<'monthly' | 'annual'>('monthly');
  const [budgets, setBudgets] = useState<BudgetSummary[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [expTitle, setExpTitle] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expCat, setExpCat] = useState<BudgetExpenseCategory>('MEDICINES');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      const res = await mobileApiRequest<{ items: BudgetSummary[] }>('/budgets');
      setBudgets(res.items);
    } catch {
      setBudgets([]);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const totalBudget = budgets.reduce((s, b) => s + b.plannedAmount, 0);
  const totalSpent = budgets.reduce((s, b) => s + b.totalActualExpenses, 0);
  const remaining = totalBudget - totalSpent;

  // Real category totals across all budgets
  const categoryTotals: Record<string, number> = {};
  for (const b of budgets) {
    for (const e of b.expenses) {
      if (e.status === 'CANCELLED') continue;
      categoryTotals[e.category] = (categoryTotals[e.category] || 0) + e.actualAmount;
    }
  }
  const categoryRows = Object.entries(categoryTotals).sort((a, b) => b[1] - a[1]);

  const handleAddExpense = async () => {
    const amt = Number(expAmount);
    if (!expTitle.trim() || !Number.isFinite(amt) || amt <= 0) {
      Alert.alert('Check input', 'Enter a valid expense title and amount.');
      return;
    }
    setSaving(true);
    try {
      let targetId = budgets[0]?.id;
      if (!targetId) {
        const created = await mobileApiRequest<BudgetSummary>('/budgets', {
          method: 'POST',
          body: JSON.stringify({ budgetName: 'Personal Healthcare Budget', plannedAmount: Math.max(amt, 20000) }),
        });
        targetId = created.id;
      }
      await mobileApiRequest(`/budgets/${targetId}/expenses`, {
        method: 'POST',
        body: JSON.stringify({
          category: expCat,
          title: expTitle.trim(),
          plannedAmount: amt,
          actualAmount: amt,
          status: 'PAID',
        }),
      });
      setExpTitle('');
      setExpAmount('');
      setModalOpen(false);
      await load();
    } catch (err) {
      Alert.alert('Failed to add expense', err instanceof Error ? err.message : 'Try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={s.safe} edges={['top']}>
      <AmbientBackdrop />
      <ScreenHeader title="Healthcare Budget" />
      <ScrollView contentContainerStyle={s.container} showsVerticalScrollIndicator={false}>
        {/* Monthly / Annual Toggle */}
        <View style={s.toggleWrap}>
          {(['monthly', 'annual'] as const).map((p) => (
            <TouchableOpacity
              key={p}
              style={[s.toggleBtn, period === p && s.toggleActive]}
              onPress={() => setPeriod(p)}
            >
              <Text style={[s.toggleText, period === p && { color: '#FFFFFF' }]}>
                {p === 'monthly' ? 'Monthly' : 'Annual'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Donut Ring + Legend */}
        <MedCard>
          <View style={s.ringRow}>
            <BudgetRing
              spent={period === 'annual' ? totalSpent * 12 : totalSpent}
              total={period === 'annual' ? totalBudget * 12 : totalBudget}
            />
            <View style={{ flex: 1, gap: 12, paddingLeft: 14 }}>
              <View>
                <View style={s.legendHead}>
                  <View style={[s.dot, { backgroundColor: mColors.emerald }]} />
                  <Text style={s.legendLabel}>Total Budget</Text>
                </View>
                <Text style={s.legendVal}>
                  {formatINR(period === 'annual' ? totalBudget * 12 : totalBudget)}
                </Text>
              </View>
              <View>
                <View style={s.legendHead}>
                  <View style={[s.dot, { backgroundColor: mColors.amber }]} />
                  <Text style={s.legendLabel}>Spent</Text>
                </View>
                <Text style={s.legendVal}>
                  {formatINR(period === 'annual' ? totalSpent * 12 : totalSpent)}
                </Text>
              </View>
              <View>
                <View style={s.legendHead}>
                  <View style={[s.dot, { backgroundColor: mColors.teal }]} />
                  <Text style={s.legendLabel}>Remaining</Text>
                </View>
                <Text style={s.legendVal}>
                  {formatINR(period === 'annual' ? remaining * 12 : remaining)}
                </Text>
              </View>
            </View>
          </View>
        </MedCard>

        <MedButton
          title="+ Add Expense"
          onPress={() => setModalOpen(true)}
          style={{ marginVertical: 10 }}
        />

        <Text style={s.secTitle}>Spending by Category</Text>
        {categoryRows.length === 0 ? (
          <MedCard>
            <Text style={{ fontSize: 13, color: mColors.secondary }}>
              No expenses recorded yet. Tap "+ Add Expense" to start tracking.
            </Text>
          </MedCard>
        ) : (
          categoryRows.map(([cat, amount]) => {
            const meta = CATEGORY_META[cat] || CATEGORY_META.OTHER;
            const pct = totalSpent > 0 ? Math.round((amount / totalSpent) * 100) : 0;
            return (
              <MedCard key={cat} style={{ padding: 13 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <View style={[s.catIcon, { backgroundColor: meta.bg }]}>
                    <Ionicons name={meta.icon} size={18} color={meta.color} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <Text style={s.catLabel}>{meta.label}</Text>
                      <Text style={s.catAmt}>
                        {formatINR(amount)}{' '}
                        <Text style={{ color: mColors.secondary, fontWeight: '500' }}>({pct}%)</Text>
                      </Text>
                    </View>
                    <View style={s.track}>
                      <View style={[s.fill, { width: `${pct}%`, backgroundColor: meta.color }]} />
                    </View>
                  </View>
                </View>
              </MedCard>
            );
          })
        )}
      </ScrollView>

      <Modal visible={modalOpen} transparent animationType="slide" onRequestClose={() => setModalOpen(false)}>
        <View style={s.modalOverlay}>
          <View style={s.modalSheet}>
            <Text style={s.modalTitle}>Add Healthcare Expense</Text>
            <MedInput label="Title" value={expTitle} onChangeText={setExpTitle} placeholder="e.g., CBC Blood Test" />
            <MedInput label="Amount (₹)" value={expAmount} onChangeText={setExpAmount} keyboardType="numeric" placeholder="500" />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {(['MEDICINES', 'CONSULTATION', 'DIAGNOSTICS', 'TREATMENT', 'OTHER'] as BudgetExpenseCategory[]).map((c) => (
                  <TouchableOpacity
                    key={c}
                    style={[s.catPill, expCat === c && s.catPillActive]}
                    onPress={() => setExpCat(c)}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '700', color: expCat === c ? '#FFFFFF' : mColors.ink }}>
                      {c}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <MedButton title="Cancel" variant="outline" onPress={() => setModalOpen(false)} style={{ flex: 1 }} />
              <MedButton title="Save" onPress={() => void handleAddExpense()} loading={saving} style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: mColors.canvas },
  container: { paddingHorizontal: 16, paddingBottom: 32 },
  toggleWrap: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    padding: 4,
    borderWidth: 1,
    borderColor: mColors.border,
    marginBottom: 14,
  },
  toggleBtn: { flex: 1, paddingVertical: 9, borderRadius: 999, alignItems: 'center' },
  toggleActive: { backgroundColor: mColors.emerald },
  toggleText: { fontSize: 13.5, fontWeight: '700', color: mColors.secondary },
  ringRow: { flexDirection: 'row', alignItems: 'center' },
  legendHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  legendLabel: { fontSize: 12, color: mColors.secondary },
  legendVal: { fontSize: 15, fontWeight: '800', color: mColors.ink, marginTop: 2, paddingLeft: 14 },
  secTitle: { fontSize: 15, fontWeight: '800', color: mColors.ink, marginTop: 12, marginBottom: 10 },
  catIcon: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  catLabel: { fontSize: 13.5, fontWeight: '700', color: mColors.ink },
  catAmt: { fontSize: 13, fontWeight: '800', color: mColors.ink },
  track: { height: 7, borderRadius: 4, backgroundColor: '#EDF3F1', marginTop: 8, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(18,38,46,0.4)', justifyContent: 'flex-end' },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 20,
    paddingBottom: 34,
  },
  modalTitle: { fontSize: 18, fontWeight: '800', color: mColors.ink, marginBottom: 14 },
  catPill: {
    backgroundColor: mColors.canvas,
    borderWidth: 1,
    borderColor: mColors.border,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  catPillActive: { backgroundColor: mColors.emerald, borderColor: mColors.emerald },
});
