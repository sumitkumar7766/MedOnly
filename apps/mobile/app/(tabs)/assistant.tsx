import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { colors } from '@medonly/design-tokens';
import type { SymptomNavigationResult } from '@medonly/shared-types';
import { mobileApiRequest } from '../../services/api';

const PROMPT_CARDS = [
  { icon: '▤', label: 'How can I consult a doctor online?', query: 'headache, dizziness' },
  { icon: '▥', label: 'How do I manage my appointments?', query: 'fever, cough' },
  { icon: '+', label: 'How do I check doctor availability?', query: 'skin rash' },
  { icon: '▣', label: 'Where can I view my medical records?', query: 'fatigue' },
];

export default function AssistantTab() {
  const router = useRouter();
  const [symptomsText, setSymptomsText] = useState('');
  const [result, setResult] = useState<SymptomNavigationResult | null>(null);
  const [loading, setLoading] = useState(false);

  const runCheck = async (overrideText?: string) => {
    const raw = (overrideText ?? symptomsText).trim();
    const symptoms = raw.split(',').map((s) => s.trim()).filter(Boolean);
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
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        {/* Top Bar */}
        <View style={styles.topBar}>
          <TouchableOpacity
            style={styles.glassCircle}
            onPress={() => (result ? setResult(null) : router.push('/(tabs)'))}
          >
            <Text style={styles.glassIcon}>←</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.glassCircle} onPress={() => setResult(null)}>
            <Text style={styles.glassIcon}>⋮</Text>
          </TouchableOpacity>
        </View>

        {/* Heading */}
        <Text style={styles.heading}>How can I help you?</Text>
        <Text style={styles.sub}>
          Get instant insights powered by AI - simple, fast, reliable. Emergency? Call 108 or 112.
        </Text>

        {/* 3D Sage Glass Orb */}
        <View style={styles.orbWrap}>
          <Image
            source={require('../../assets/images/ai-orb.jpg')}
            style={styles.orb}
            resizeMode="cover"
          />
        </View>

        {/* 2x2 Frosted Prompt Cards */}
        {!result ? (
          <View style={styles.grid}>
            {PROMPT_CARDS.map((card) => (
              <TouchableOpacity
                key={card.label}
                style={styles.promptCard}
                onPress={() => {
                  setSymptomsText(card.query);
                  void runCheck(card.query);
                }}
                activeOpacity={0.85}
              >
                <View style={styles.promptTop}>
                  <View style={styles.sageDot}>
                    <Text style={styles.sageDotText}>{card.icon}</Text>
                  </View>
                  <View style={styles.arrowCircle}>
                    <Text style={styles.arrowText}>↗</Text>
                  </View>
                </View>
                <Text style={styles.promptLabel}>{card.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        ) : (
          <View style={styles.resultCard}>
            {result.safetyNotice ? (
              <Text style={styles.dangerText}>{result.safetyNotice}</Text>
            ) : null}
            <Text style={styles.resultTitle}>Suggested Specialties</Text>
            {result.suggestedSpecialties.map((s) => (
              <Text key={s.specialty} style={styles.resultItem}>
                • {s.specialty}: {s.reason}
              </Text>
            ))}
            <TouchableOpacity style={styles.resetBtn} onPress={() => setResult(null)}>
              <Text style={styles.resetBtnText}>Ask another question</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Solid Black Bottom Pill Input */}
        <View style={styles.inputBar}>
          <TextInput
            value={symptomsText}
            onChangeText={setSymptomsText}
            placeholder="Ask anything..."
            placeholderTextColor="rgba(255,255,255,0.58)"
            style={styles.input}
            onSubmitEditing={() => void runCheck()}
          />
          <TouchableOpacity
            style={styles.sendBtn}
            onPress={() => void runCheck()}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color={colors.white} size="small" />
            ) : (
              <Text style={styles.sendIcon}>➤</Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#758F6E' },
  container: { padding: 18, paddingBottom: 112, flexGrow: 1 },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 20 },
  glassCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  glassIcon: { color: colors.white, fontSize: 18, fontWeight: '600' },
  heading: { fontSize: 30, fontWeight: '600', color: colors.white, letterSpacing: -0.4 },
  sub: { fontSize: 13, color: 'rgba(255,255,255,0.85)', marginTop: 6, lineHeight: 19 },
  orbWrap: { alignItems: 'center', justifyContent: 'center', marginVertical: 18 },
  orb: { width: 200, height: 200, borderRadius: 100 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between' },
  promptCard: {
    width: '48.3%',
    minHeight: 118,
    backgroundColor: 'rgba(242,247,241,0.78)',
    borderRadius: 22,
    padding: 14,
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.6)',
  },
  promptTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sageDot: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.primaryTeal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sageDotText: { color: colors.white, fontSize: 14, fontWeight: '700' },
  arrowCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowText: { color: colors.mainText, fontSize: 14, fontWeight: '700' },
  promptLabel: { fontSize: 12.5, fontWeight: '600', color: colors.mainText, marginTop: 12 },
  resultCard: {
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderRadius: 24,
    padding: 16,
  },
  dangerText: { color: colors.danger, fontWeight: '700', marginBottom: 8, fontSize: 13 },
  resultTitle: { fontSize: 15, fontWeight: '700', color: colors.mainText, marginBottom: 8 },
  resultItem: { fontSize: 13, color: '#2D3730', marginBottom: 6, lineHeight: 19 },
  resetBtn: {
    alignSelf: 'flex-start',
    marginTop: 8,
    backgroundColor: colors.sageSoft,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  resetBtnText: { fontSize: 12, fontWeight: '700', color: colors.primaryTealDark },
  inputBar: {
    marginTop: 18,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.obsidian,
    borderRadius: 999,
    paddingLeft: 18,
    paddingRight: 8,
    paddingVertical: 6,
  },
  input: { flex: 1, color: colors.white, fontSize: 14, paddingVertical: 10 },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendIcon: { color: colors.white, fontSize: 16 },
});
