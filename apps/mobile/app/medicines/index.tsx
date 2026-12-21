import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { MedicineComparisonResult, MedicineProductSummary } from '@medonly/shared-types';
import { mobileApiRequest } from '../../services/api';
import {
  AmbientBackdrop,
  MedButton,
  MedCard,
  MedInput,
  ProvenancePill,
  ScreenHeader,
  formatINR,
  mColors,
} from '../../components/ui';

export default function MedicinesScreen() {
  const [q, setQ] = useState('');
  const [items, setItems] = useState<MedicineProductSummary[]>([]);
  const [comparison, setComparison] = useState<MedicineComparisonResult | null>(null);

  const search = async () => {
    try {
      const res = await mobileApiRequest<{ items: MedicineProductSummary[] }>(
        `/medicines/search?q=${encodeURIComponent(q.trim())}`,
      );
      setItems(res.items);
    } catch {
      setItems([]);
    }
  };

  useEffect(() => {
    void search();
  }, []);

  const compare = async (productId: string) => {
    try {
      const res = await mobileApiRequest<MedicineComparisonResult>('/medicines/compare', {
        method: 'POST',
        body: JSON.stringify({ productId }),
      });
      setComparison(res);
    } catch {
      setComparison(null);
    }
  };

  return (
    <SafeAreaView style={s.safe} edges={['top']}>
      <AmbientBackdrop />
      <ScreenHeader title="Medicine Compare" />
      <ScrollView contentContainerStyle={s.container} showsVerticalScrollIndicator={false}>
        <MedCard>
          <MedInput
            icon="search"
            value={q}
            onChangeText={setQ}
            placeholder="Search brand, generic, or ingredient..."
            onSubmitEditing={() => void search()}
          />
          <MedButton title="Search Medicines" onPress={() => void search()} />
        </MedCard>

        {comparison && (
          <MedCard style={{ backgroundColor: '#EFFAF6', borderColor: '#BEEBD9' }}>
            <Text style={s.warn}>
              Always confirm any medicine switch with your doctor or pharmacist.
            </Text>
            <Text style={s.compTitle}>
              Strict matches for {comparison.referenceProduct.brandName}
            </Text>
            {comparison.alternatives.length === 0 ? (
              <Text style={s.meta}>No strictly equivalent formulations found.</Text>
            ) : (
              comparison.alternatives.map((a) => (
                <View key={a.product.id} style={s.altRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.name}>{a.product.brandName}</Text>
                    <Text style={s.meta}>{a.assumption}</Text>
                  </View>
                  <Text style={s.price}>
                    {formatINR(a.product.price)} / {a.product.packSize} {a.product.packUnit}
                  </Text>
                </View>
              ))
            )}
          </MedCard>
        )}

        {items.map((m) => (
          <MedCard key={m.id}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <Text style={[s.name, { flex: 1 }]}>{m.brandName}</Text>
              <ProvenancePill status={m.provenance?.verificationStatus} />
            </View>
            <Text style={s.meta}>
              {m.genericName} • {m.dosageForm} • {m.route} • {m.releaseType}
            </Text>
            <Text style={[s.price, { marginVertical: 8 }]}>
              {formatINR(m.price)} ({m.packSize} {m.packUnit})
            </Text>
            <MedButton title="Compare Equivalent Formulations" variant="secondary" onPress={() => void compare(m.id)} />
          </MedCard>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: mColors.canvas },
  container: { paddingHorizontal: 16, paddingBottom: 32 },
  name: { fontSize: 15, fontWeight: '700', color: mColors.ink },
  meta: { fontSize: 12, color: mColors.secondary, marginTop: 3 },
  price: { fontSize: 15, fontWeight: '800', color: mColors.emerald },
  warn: { fontSize: 12, color: mColors.amber, fontWeight: '600', marginBottom: 8 },
  compTitle: { fontSize: 14, fontWeight: '800', color: mColors.ink, marginBottom: 8 },
  altRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, borderTopWidth: 1, borderTopColor: '#CBE9DD' },
});
