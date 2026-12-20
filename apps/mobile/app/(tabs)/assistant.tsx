import { useState } from 'react';
import { Alert, ScrollView, Text } from 'react-native';
import { colors } from '@medonly/design-tokens';
import type { SymptomNavigationResult } from '@medonly/shared-types';
import { mobileApiRequest } from '../../services/api';
import { MedButton, MedCard, MedInput } from '../../components/ui';

export default function AssistantTab() {
  const [symptomsText, setSymptomsText] = useState('');
  const [result, setResult] = useState<SymptomNavigationResult | null>(null);
  const [loading, setLoading] = useState(false);

  const runCheck = async () => {
    const symptoms = symptomsText.split(',').map((s) => s.trim()).filter(Boolean);
    if (!symptoms.length) return;
    setLoading(true);
    try {
      const data = await mobileApiRequest<SymptomNavigationResult>('/ai/symptom-navigation', {
        method: 'POST',
        body: JSON.stringify({ symptoms }),
      });
      setResult(data);
    } catch (err) {
      Alert.alert('Assistant unavailable', err instanceof Error ? err.message : 'Try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.pageBackground }} contentContainerStyle={{ padding: 16 }}>
      <MedCard>
        <Text style={{ fontSize: 13, color: colors.secondaryText, marginBottom: 10 }}>
          Navigation guidance only — not a diagnosis. Emergency? Call 108 or 112.
        </Text>
        <MedInput label="Symptoms (comma-separated)" value={symptomsText} onChangeText={setSymptomsText} placeholder="e.g., headache, dizziness" />
        <MedButton title="Suggest Specialties" onPress={() => void runCheck()} loading={loading} />
      </MedCard>
      {result && (
        <MedCard>
          {result.safetyNotice ? (
            <Text style={{ color: colors.danger, fontWeight: '600', marginBottom: 8 }}>{result.safetyNotice}</Text>
          ) : null}
          {result.suggestedSpecialties.map((s) => (
            <Text key={s.specialty} style={{ fontSize: 14, color: colors.mainText, marginBottom: 6 }}>
              • {s.specialty}: {s.reason}
            </Text>
          ))}
        </MedCard>
      )}
    </ScrollView>
  );
}
