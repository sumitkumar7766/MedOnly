import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import type { SavedItemSummary } from '@medonly/shared-types';
import { mobileApiRequest } from '../../services/api';
import { AmbientBackdrop, ScreenHeader, mColors } from '../../components/ui';

export default function SavedTab() {
  const router = useRouter();
  const [items, setItems] = useState<SavedItemSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    try {
      const res = await mobileApiRequest<{ items: SavedItemSummary[] }>('/users/me/saved-items');
      setItems(res.items);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const remove = async (id: string) => {
    try {
      await mobileApiRequest(`/users/me/saved-items/${id}`, { method: 'DELETE' });
      setItems((prev) => prev.filter((x) => x.id !== id));
    } catch (err) {
      Alert.alert('Remove failed', err instanceof Error ? err.message : 'Try again.');
    }
  };

  return (
    <SafeAreaView style={s.safe} edges={['top']}>
      <AmbientBackdrop />
      <ScreenHeader title="Saved Items" showBack={false} />
      <ScrollView
        contentContainerStyle={s.container}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={mColors.emerald}
            onRefresh={() => {
              setRefreshing(true);
              void load();
            }}
          />
        }
      >
        {loading ? (
          <ActivityIndicator color={mColors.emerald} style={{ marginTop: 28 }} />
        ) : items.length === 0 ? (
          <View style={s.empty}>
            <Ionicons name="bookmark-outline" size={32} color={mColors.teal} />
            <Text style={s.emptyTitle}>No saved providers yet</Text>
            <Text style={s.emptySub}>
              Tap the heart icon on any hospital or doctor in Explore to keep them handy here.
            </Text>
            <TouchableOpacity style={s.exploreBtn} onPress={() => router.push('/(tabs)/discover')}>
              <Text style={s.exploreText}>Explore Providers</Text>
            </TouchableOpacity>
          </View>
        ) : (
          items.map((item) => (
            <TouchableOpacity
              key={item.id}
              style={s.card}
              activeOpacity={0.85}
              onPress={() => {
                if (item.itemType === 'HOSPITAL' && item.hospital) {
                  router.push(`/hospitals/${item.hospital.id}` as never);
                }
              }}
            >
              <View
                style={[
                  s.iconBox,
                  {
                    backgroundColor:
                      item.itemType === 'HOSPITAL' ? mColors.tealLight : mColors.amberBg,
                  },
                ]}
              >
                <Ionicons
                  name={item.itemType === 'HOSPITAL' ? 'business' : 'person'}
                  size={20}
                  color={item.itemType === 'HOSPITAL' ? mColors.emerald : mColors.amber}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.title}>
                  {item.hospital?.name || item.doctor?.fullName || 'Saved Provider'}
                </Text>
                <Text style={s.meta}>
                  {item.itemType} • {item.hospital?.city || item.doctor?.specialty || ''}
                </Text>
              </View>
              <TouchableOpacity onPress={() => void remove(item.id)} accessibilityLabel="Remove saved">
                <Ionicons name="trash-outline" size={18} color={mColors.danger} />
              </TouchableOpacity>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: mColors.canvas },
  container: { paddingHorizontal: 16, paddingBottom: 112 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: mColors.border,
    padding: 14,
    marginBottom: 10,
  },
  iconBox: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 14.5, fontWeight: '700', color: mColors.ink },
  meta: { fontSize: 12, color: mColors.secondary, marginTop: 2 },
  empty: {
    marginTop: 24,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: mColors.border,
    padding: 28,
  },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: mColors.ink, marginTop: 10 },
  emptySub: { fontSize: 13, color: mColors.secondary, textAlign: 'center', marginTop: 5, lineHeight: 19 },
  exploreBtn: {
    marginTop: 16,
    backgroundColor: mColors.emerald,
    borderRadius: 999,
    paddingHorizontal: 22,
    paddingVertical: 11,
  },
  exploreText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
});
