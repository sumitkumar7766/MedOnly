import React, { useEffect, useState } from 'react';
import {
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import type { BillSummary, BudgetSummary } from '@medonly/shared-types';
import { useMobileAuth } from '../../context/AuthContext';
import { mobileApiRequest } from '../../services/api';
import { AmbientBackdrop, formatINR, mColors } from '../../components/ui';

function getGreeting(): string {
  const hr = new Date().getHours();
  if (hr < 12) return 'Good Morning,';
  if (hr < 17) return 'Good Afternoon,';
  return 'Good Evening,';
}

const QUICK_ACTIONS = [
  {
    label: 'Find\nHospitals',
    icon: 'business-outline' as const,
    bg: mColors.tealLight,
    color: mColors.emerald,
    route: '/(tabs)/discover',
  },
  {
    label: 'Find\nDoctors',
    icon: 'medkit-outline' as const,
    bg: mColors.amberBg,
    color: mColors.amber,
    route: '/(tabs)/discover?tab=doctors',
  },
  {
    label: 'Treatment\nCost',
    icon: 'calculator-outline' as const,
    bg: mColors.goldBg,
    color: mColors.gold,
    route: '/costs',
  },
  {
    label: 'Bill\nAnalyzer',
    icon: 'document-text-outline' as const,
    bg: mColors.blueBg,
    color: mColors.blue,
    route: '/bills',
  },
  {
    label: 'Medicine\nCompare',
    icon: 'bandage-outline' as const,
    bg: mColors.purpleBg,
    color: mColors.purple,
    route: '/medicines',
  },
  {
    label: 'Budget\nPlanner',
    icon: 'wallet-outline' as const,
    bg: mColors.greenBg,
    color: mColors.green,
    route: '/budget',
  },
  {
    label: 'Report\nSimplifier',
    icon: 'sparkles-outline' as const,
    bg: mColors.tealLight,
    color: mColors.emerald,
    route: '/reports',
  },
];

export default function HomeTab() {
  const { user } = useMobileAuth();
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [bills, setBills] = useState<BillSummary[]>([]);
  const [budgets, setBudgets] = useState<BudgetSummary[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const loadRecent = async () => {
    try {
      const [billsRes, budgetsRes] = await Promise.all([
        mobileApiRequest<{ items: BillSummary[] }>('/bills').catch(() => ({ items: [] })),
        mobileApiRequest<{ items: BudgetSummary[] }>('/budgets').catch(() => ({ items: [] })),
      ]);
      setBills(billsRes.items);
      setBudgets(budgetsRes.items);
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    void loadRecent();
  }, []);

  const firstName = user?.fullName?.split(' ')[0] || 'Guest';

  return (
    <SafeAreaView style={s.safe} edges={['top']}>
      <AmbientBackdrop />
      <ScrollView
        contentContainerStyle={s.container}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={mColors.emerald}
            onRefresh={() => {
              setRefreshing(true);
              void loadRecent();
            }}
          />
        }
      >
        {/* Header */}
        <View style={s.header}>
          <TouchableOpacity
            style={s.userRow}
            onPress={() => router.push('/(tabs)/profile')}
            activeOpacity={0.8}
          >
            <View style={s.avatar}>
              <Text style={s.avatarText}>{firstName[0]?.toUpperCase() || 'M'}</Text>
            </View>
            <View>
              <Text style={s.greeting}>{getGreeting()}</Text>
              <Text style={s.name}>{user?.fullName || 'Welcome'}</Text>
            </View>
          </TouchableOpacity>
          <TouchableOpacity
            style={s.bellBtn}
            onPress={() => router.push('/(tabs)/saved')}
            activeOpacity={0.8}
            accessibilityLabel="Saved items"
          >
            <Ionicons name="notifications-outline" size={21} color={mColors.ink} />
          </TouchableOpacity>
        </View>

        {/* Search Pill */}
        <View style={s.searchPill}>
          <Ionicons name="search" size={18} color={mColors.muted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search hospitals, doctors, treatments..."
            placeholderTextColor={mColors.muted}
            style={s.searchInput}
            onSubmitEditing={() =>
              router.push(`/(tabs)/discover?q=${encodeURIComponent(search.trim())}` as never)
            }
          />
        </View>

        {/* Featured AI Health Assistant Card */}
        <TouchableOpacity
          style={s.aiCard}
          activeOpacity={0.9}
          onPress={() => router.push('/(tabs)/assistant')}
        >
          <View style={{ flex: 1, paddingRight: 10 }}>
            <Text style={s.aiTitle}>AI Health Assistant</Text>
            <Text style={s.aiSub}>Get reliable healthcare guidance instantly</Text>
            <View style={s.aiChip}>
              <Text style={s.aiChipText}>Ask now</Text>
              <Ionicons name="arrow-forward" size={13} color={mColors.emerald} />
            </View>
          </View>
          <Image
            source={require('../../assets/images/ai-bot.jpg')}
            style={s.aiImg}
            resizeMode="cover"
          />
        </TouchableOpacity>

        {/* 3x2 Quick Action Grid */}
        <View style={s.grid}>
          {QUICK_ACTIONS.map((item) => (
            <TouchableOpacity
              key={item.label}
              style={s.tile}
              activeOpacity={0.82}
              onPress={() => router.push(item.route as never)}
            >
              <View style={[s.tileIcon, { backgroundColor: item.bg }]}>
                <Ionicons name={item.icon} size={23} color={item.color} />
              </View>
              <Text style={s.tileLabel}>{item.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Recent Activity (Real API data) */}
        <View style={s.sectionRow}>
          <Text style={s.sectionTitle}>Recent Activity</Text>
          <TouchableOpacity onPress={() => router.push('/budget')}>
            <Text style={s.viewAll}>View All ›</Text>
          </TouchableOpacity>
        </View>

        {bills.length === 0 && budgets.length === 0 ? (
          <View style={s.emptyCard}>
            <Ionicons name="sparkles-outline" size={20} color={mColors.teal} />
            <View style={{ flex: 1 }}>
              <Text style={s.activityTitle}>Ready when you are</Text>
              <Text style={s.activitySub}>
                Explore hospitals, estimate costs, or create a budget to see activity here.
              </Text>
            </View>
          </View>
        ) : (
          <View style={{ gap: 10 }}>
            {budgets.slice(0, 2).map((b) => (
              <TouchableOpacity
                key={b.id}
                style={s.activityCard}
                onPress={() => router.push('/budget')}
                activeOpacity={0.82}
              >
                <View style={[s.activityIcon, { backgroundColor: mColors.greenBg }]}>
                  <Ionicons name="wallet-outline" size={18} color={mColors.green} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.activityTitle}>{b.budgetName}</Text>
                  <Text style={s.activitySub}>
                    {formatINR(b.totalActualExpenses)} spent of {formatINR(b.plannedAmount)}
                  </Text>
                </View>
                <Ionicons name="arrow-forward" size={16} color={mColors.muted} />
              </TouchableOpacity>
            ))}
            {bills.slice(0, 2).map((bill) => (
              <TouchableOpacity
                key={bill.id}
                style={s.activityCard}
                onPress={() => router.push('/bills')}
                activeOpacity={0.82}
              >
                <View style={[s.activityIcon, { backgroundColor: mColors.blueBg }]}>
                  <Ionicons name="document-text-outline" size={18} color={mColors.blue} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.activityTitle} numberOfLines={1}>
                    {bill.hospitalName || bill.originalFileName}
                  </Text>
                  <Text style={s.activitySub}>
                    {bill.processingStatus.replace(/_/g, ' ')}
                  </Text>
                </View>
                <Ionicons name="arrow-forward" size={16} color={mColors.muted} />
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: mColors.canvas },
  container: { paddingHorizontal: 18, paddingTop: 10, paddingBottom: 112 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  userRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: mColors.teal,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  avatarText: { color: '#FFFFFF', fontSize: 17, fontWeight: '800' },
  greeting: { fontSize: 13, color: mColors.secondary, fontWeight: '500' },
  name: { fontSize: 18, fontWeight: '800', color: mColors.ink },
  bellBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: mColors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: mColors.border,
    paddingHorizontal: 16,
    minHeight: 48,
    marginBottom: 16,
    shadowColor: '#0A7F64',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  searchInput: { flex: 1, fontSize: 14, color: mColors.ink },
  aiCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DFF7EF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#BEEBD9',
    padding: 16,
    marginBottom: 18,
    overflow: 'hidden',
  },
  aiTitle: { fontSize: 17, fontWeight: '800', color: mColors.ink },
  aiSub: { fontSize: 12.5, color: '#395A52', marginTop: 4, lineHeight: 17 },
  aiChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginTop: 12,
  },
  aiChipText: { fontSize: 12, fontWeight: '700', color: mColors.emerald },
  aiImg: { width: 88, height: 88, borderRadius: 20 },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 22,
  },
  tile: {
    width: '31%',
    backgroundColor: 'rgba(255,255,255,0.94)',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: mColors.border,
    paddingVertical: 14,
    paddingHorizontal: 6,
    alignItems: 'center',
    shadowColor: '#0A7F64',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  tileIcon: {
    width: 46,
    height: 46,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  tileLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: mColors.ink,
    textAlign: 'center',
    lineHeight: 15,
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: mColors.ink },
  viewAll: { fontSize: 13, fontWeight: '700', color: mColors.emerald },
  activityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: mColors.border,
    padding: 13,
  },
  emptyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: 'rgba(255,255,255,0.88)',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: mColors.border,
    padding: 15,
  },
  activityIcon: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activityTitle: { fontSize: 14, fontWeight: '700', color: mColors.ink },
  activitySub: { fontSize: 12, color: mColors.secondary, marginTop: 2 },
});
