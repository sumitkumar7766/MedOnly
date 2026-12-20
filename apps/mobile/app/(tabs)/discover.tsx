import { useEffect, useState } from 'react';
import { ScrollView, Text } from 'react-native';
import { colors } from '@medonly/design-tokens';
import type { HospitalSummary } from '@medonly/shared-types';
import { mobileApiRequest } from '../../services/api';
import { MedButton, MedCard, MedInput } from '../../components/ui';

export default function DiscoverTab() {
  const [city, setCity] = useState('');
  const [hospitals, setHospitals] = useState<HospitalSummary[]>([]);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const qs = city.trim() ? `?city=${encodeURIComponent(city.trim())}` : '';
      const data = await mobileApiRequest<{ items: HospitalSummary[] }>(`/hospitals${qs}`);
      setHospitals(data.items);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.pageBackground }} contentContainerStyle={{ padding: 16 }}>
      <MedCard>
        <MedInput label="Filter by City" value={city} onChangeText={setCity} placeholder="e.g., Indore" />
        <MedButton title="Search Hospitals" onPress={() => void load()} loading={loading} />
      </MedCard>
      {hospitals.map((h) => (
        <MedCard key={h.id}>
          <Text style={{ fontSize: 15, fontWeight: '600', color: colors.mainText }}>{h.name}</Text>
          <Text style={{ fontSize: 12, color: colors.secondaryText, marginTop: 2 }}>
            {h.city}, {h.state} • {h.provenance?.verificationStatus}
          </Text>
          <Text style={{ fontSize: 12, color: colors.primaryTeal, marginTop: 6 }}>
            {h.specialties.slice(0, 3).join(', ')}
          </Text>
        </MedCard>
      ))}
    </ScrollView>
  );
}
