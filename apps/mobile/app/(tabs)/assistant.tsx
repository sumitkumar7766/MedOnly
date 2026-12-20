import { useEffect, useState } from 'react';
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
import type {
  AiChatResponsePayload,
  ConversationMessage,
  ConversationSummary,
} from '@medonly/shared-types';
import { mobileApiRequest } from '../../services/api';

const PRIMARY_PROMPTS = [
  { icon: '⌂', label: 'Help me find an affordable hospital.', query: 'Help me find an affordable hospital in Indore for orthopedic care.' },
  { icon: '✚', label: 'Which specialist should I consider?', query: 'Mujhe 2 din se pet mein pain ho raha hai. Which specialist should I consider?' },
  { icon: '₹', label: 'Estimate my treatment expenses.', query: 'Estimate treatment expenses for cataract surgery in Indore.' },
  { icon: '▤', label: 'Explain my medical bill.', query: 'Explain my latest uploaded medical bill.' },
];

const EXTRA_PROMPTS = [
  { label: 'Compare hospitals in my city.', query: 'Compare hospitals in Indore.' },
  { label: 'Compare medicine prices.', query: 'Compare medicine prices for Paracetamol 500mg.' },
  { label: 'Help me prepare for a hospital visit.', query: 'Help me prepare questions for a hospital visit.' },
];

export default function AssistantTab() {
  const router = useRouter();
  const [conversationId, setConversationId] = useState<string | undefined>(undefined);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [messages, setMessages] = useState<Array<Partial<ConversationMessage> & { id: string; role: 'user' | 'assistant'; content: string }>>([]);
  const [input, setInput] = useState('');
  const [city, setCity] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const loadConversations = async () => {
    try {
      const data = await mobileApiRequest<{ items: ConversationSummary[] }>('/ai/conversations');
      setConversations(data.items);
    } catch {
      // ignore initial offline state
    }
  };

  useEffect(() => {
    void loadConversations();
  }, []);

  const openConversation = async (id: string) => {
    setShowHistory(false);
    setErrorMsg('');
    try {
      const data = await mobileApiRequest<{
        conversation: ConversationSummary;
        messages: ConversationMessage[];
      }>(`/ai/conversations/${id}`);
      setConversationId(id);
      setMessages(
        data.messages.map((m) => ({
          ...m,
          role: m.role === 'user' ? 'user' : 'assistant',
        })),
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load conversation.');
    }
  };

  const deleteConversation = async (id: string) => {
    try {
      await mobileApiRequest(`/ai/conversations/${id}`, { method: 'DELETE' });
      if (conversationId === id) {
        setConversationId(undefined);
        setMessages([]);
      }
      void loadConversations();
    } catch {
      Alert.alert('Delete failed', 'Could not delete conversation.');
    }
  };

  const sendMessage = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if (!text || loading) return;
    setErrorMsg('');
    setInput('');
    const tmpUserId = `u-${Date.now()}`;
    setMessages((prev) => [...prev, { id: tmpUserId, role: 'user', content: text }]);
    setLoading(true);

    try {
      const data = await mobileApiRequest<AiChatResponsePayload>('/ai/chat', {
        method: 'POST',
        body: JSON.stringify({
          conversationId,
          message: text,
          city: city.trim() || undefined,
        }),
      });
      setConversationId(data.conversationId);
      setMessages((prev) => [
        ...prev,
        {
          id: data.messageId || `a-${Date.now()}`,
          role: 'assistant',
          content: data.content || data.answer,
          emergency: data.emergency,
          safetyMetadata: data.safetyMetadata,
          suggestedSpecialties: data.suggestedSpecialties,
          hospitalResults: data.hospitalResults,
          costResults: data.costResults,
          doctorResults: data.doctorResults,
          medicineResults: data.medicineResults,
          sources: data.sources,
          limitations: data.limitations,
          model: data.model,
        },
      ]);
      void loadConversations();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'AI assistant is unavailable. Verify OpenRouter API key on the server.',
      );
    } finally {
      setLoading(false);
    }
  };

  const startNewChat = () => {
    setConversationId(undefined);
    setMessages([]);
    setErrorMsg('');
    setShowHistory(false);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        {/* Top Bar */}
        <View style={styles.topBar}>
          <TouchableOpacity
            style={styles.glassCircle}
            onPress={() => (messages.length ? startNewChat() : router.push('/(tabs)'))}
          >
            <Text style={styles.glassIcon}>←</Text>
          </TouchableOpacity>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {messages.length > 0 && (
              <TouchableOpacity style={styles.newPill} onPress={startNewChat}>
                <Text style={styles.newPillText}>+ New Chat</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity style={styles.glassCircle} onPress={() => setShowHistory((v) => !v)}>
              <Text style={styles.glassIcon}>⋮</Text>
            </TouchableOpacity>
          </View>
        </View>

        {showHistory && (
          <View style={styles.historyCard}>
            <Text style={styles.historyTitle}>Conversation History</Text>
            {conversations.length === 0 ? (
              <Text style={styles.historyEmpty}>No saved conversations yet.</Text>
            ) : (
              conversations.map((c) => (
                <View key={c.id} style={styles.historyRow}>
                  <TouchableOpacity style={{ flex: 1 }} onPress={() => void openConversation(c.id)}>
                    <Text style={styles.historyItem} numberOfLines={1}>{c.title}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => void deleteConversation(c.id)}>
                    <Text style={{ color: colors.danger, fontSize: 12, fontWeight: '700' }}>Delete</Text>
                  </TouchableOpacity>
                </View>
              ))
            )}
          </View>
        )}

        {messages.length === 0 ? (
          <>
            <Text style={styles.heading}>Your healthcare journey starts here.</Text>
            <Text style={styles.sub}>
              Tell me what healthcare help you need. I&apos;ll help you understand your options and
              compare available information.
            </Text>

            <View style={styles.orbWrap}>
              <Image
                source={require('../../assets/images/ai-orb.jpg')}
                style={styles.orb}
                resizeMode="cover"
              />
            </View>

            <View style={styles.grid}>
              {PRIMARY_PROMPTS.map((card) => (
                <TouchableOpacity
                  key={card.label}
                  style={styles.promptCard}
                  onPress={() => void sendMessage(card.query)}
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

            <View style={styles.chipWrap}>
              {EXTRA_PROMPTS.map((p) => (
                <TouchableOpacity key={p.label} style={styles.chip} onPress={() => void sendMessage(p.query)}>
                  <Text style={styles.chipText}>{p.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </>
        ) : (
          <View style={styles.thread}>
            {messages.map((m) => (
              <View
                key={m.id}
                style={[
                  styles.bubble,
                  m.role === 'user'
                    ? styles.userBubble
                    : m.emergency || m.safetyMetadata?.level === 'EMERGENCY'
                      ? styles.emergencyBubble
                      : styles.aiBubble,
                ]}
              >
                {(m.emergency || m.safetyMetadata?.level === 'EMERGENCY') && (
                  <Text style={styles.emergencyTag}>⚠ Emergency Safety Alert • Call 112 / 108</Text>
                )}
                <Text
                  style={[
                    styles.bubbleText,
                    m.role === 'user' && { color: colors.white },
                    (m.emergency || m.safetyMetadata?.level === 'EMERGENCY') && { color: '#9E2D34' },
                  ]}
                >
                  {m.content}
                </Text>

                {(m.hospitalResults ?? []).map((h) => (
                  <View key={h.id} style={styles.dataCard}>
                    <Text style={styles.dataTitle}>{h.name}</Text>
                    <Text style={styles.dataSub}>
                      {h.city} • {h.hospitalType.replace(/_/g, ' ')} • {h.verificationStatus}
                    </Text>
                    {h.estimatedMinCost != null && h.estimatedMaxCost != null && (
                      <Text style={styles.dataPrice}>
                        Est. ₹{h.estimatedMinCost.toLocaleString('en-IN')} – ₹{h.estimatedMaxCost.toLocaleString('en-IN')}
                      </Text>
                    )}
                  </View>
                ))}

                {(m.costResults ?? []).map((c, idx) => (
                  <View key={`${c.treatmentName}-${idx}`} style={styles.dataCard}>
                    <Text style={styles.dataTitle}>{c.treatmentName}</Text>
                    <Text style={styles.dataSub}>
                      {c.city} • {String(c.roomCategory).replace(/_/g, ' ')}
                    </Text>
                    <Text style={styles.dataPrice}>
                      {c.minimumCost != null && c.maximumCost != null
                        ? `₹${c.minimumCost.toLocaleString('en-IN')} – ₹${c.maximumCost.toLocaleString('en-IN')}`
                        : 'Pricing unavailable'}
                    </Text>
                  </View>
                ))}

                {(m.suggestedSpecialties ?? []).length > 0 && (
                  <View style={styles.badgeRow}>
                    {m.suggestedSpecialties!.map((s) => (
                      <View key={s.specialty} style={styles.specBadge}>
                        <Text style={styles.specBadgeText}>{s.specialty}</Text>
                      </View>
                    ))}
                  </View>
                )}

                {m.role === 'assistant' && m.model ? (
                  <Text style={styles.modelNote}>Model: {m.model}</Text>
                ) : null}
              </View>
            ))}
            {loading && (
              <View style={[styles.bubble, styles.aiBubble, { flexDirection: 'row', alignItems: 'center', gap: 8 }]}>
                <ActivityIndicator color={colors.primaryTeal} size="small" />
                <Text style={styles.bubbleText}>Checking MedOnly records &amp; OpenRouter...</Text>
              </View>
            )}
          </View>
        )}

        {errorMsg ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{errorMsg}</Text>
          </View>
        ) : null}

        {/* Optional City Filter */}
        <TextInput
          value={city}
          onChangeText={setCity}
          placeholder="Optional city (e.g., Indore)"
          placeholderTextColor="rgba(255,255,255,0.68)"
          style={styles.cityInput}
        />

        {/* Solid Black Bottom Pill Input */}
        <View style={styles.inputBar}>
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder="Ask in English, Hindi, or Hinglish..."
            placeholderTextColor="rgba(255,255,255,0.58)"
            style={styles.input}
            onSubmitEditing={() => void sendMessage()}
          />
          <TouchableOpacity
            style={styles.sendBtn}
            onPress={() => void sendMessage()}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color={colors.white} size="small" />
            ) : (
              <Text style={styles.sendIcon}>➤</Text>
            )}
          </TouchableOpacity>
        </View>
        <Text style={styles.disclaimer}>
          Guide only — never diagnoses or prescribes. Final decisions stay with you &amp; your doctor.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#758F6E' },
  container: { padding: 18, paddingBottom: 112, flexGrow: 1 },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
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
  newPill: {
    backgroundColor: 'rgba(255,255,255,0.22)',
    borderRadius: 999,
    paddingHorizontal: 14,
    justifyContent: 'center',
  },
  newPillText: { color: colors.white, fontSize: 12, fontWeight: '700' },
  historyCard: {
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderRadius: 20,
    padding: 14,
    marginBottom: 14,
  },
  historyTitle: { fontSize: 12, fontWeight: '700', color: colors.secondaryText, marginBottom: 8 },
  historyEmpty: { fontSize: 12, color: colors.secondaryText },
  historyRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8 },
  historyItem: { fontSize: 13, fontWeight: '600', color: colors.mainText, marginRight: 10 },
  heading: { fontSize: 28, fontWeight: '600', color: colors.white, letterSpacing: -0.4, lineHeight: 34 },
  sub: { fontSize: 13, color: 'rgba(255,255,255,0.88)', marginTop: 6, lineHeight: 19 },
  orbWrap: { alignItems: 'center', justifyContent: 'center', marginVertical: 14 },
  orb: { width: 165, height: 165, borderRadius: 83 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between' },
  promptCard: {
    width: '48.3%',
    minHeight: 108,
    backgroundColor: 'rgba(242,247,241,0.8)',
    borderRadius: 22,
    padding: 13,
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.65)',
  },
  promptTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sageDot: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.primaryTeal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sageDotText: { color: colors.white, fontSize: 14, fontWeight: '700' },
  arrowCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowText: { color: colors.mainText, fontSize: 13, fontWeight: '700' },
  promptLabel: { fontSize: 12, fontWeight: '600', color: colors.mainText, marginTop: 10 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 10 },
  chip: {
    backgroundColor: 'rgba(255,255,255,0.78)',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  chipText: { fontSize: 11.5, fontWeight: '600', color: colors.mainText },
  thread: { gap: 10, marginVertical: 10 },
  bubble: { borderRadius: 22, padding: 14, maxWidth: '92%' },
  userBubble: { alignSelf: 'flex-end', backgroundColor: colors.obsidian },
  aiBubble: { alignSelf: 'flex-start', backgroundColor: 'rgba(255,255,255,0.95)' },
  emergencyBubble: { alignSelf: 'flex-start', backgroundColor: '#FCE8E9', borderWidth: 1, borderColor: '#F3C6C9' },
  emergencyTag: { fontSize: 12, fontWeight: '700', color: '#9E2D34', marginBottom: 6 },
  bubbleText: { fontSize: 13.5, color: colors.mainText, lineHeight: 20 },
  dataCard: {
    marginTop: 10,
    backgroundColor: '#F4F7F3',
    borderRadius: 14,
    padding: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  dataTitle: { fontSize: 13, fontWeight: '700', color: colors.mainText },
  dataSub: { fontSize: 11, color: colors.secondaryText, marginTop: 2 },
  dataPrice: { fontSize: 12.5, fontWeight: '700', color: colors.primaryTealDark, marginTop: 4 },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  specBadge: { backgroundColor: colors.sageSoft, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  specBadgeText: { fontSize: 11, fontWeight: '700', color: colors.primaryTealDark },
  modelNote: { fontSize: 10, color: colors.mutedText, marginTop: 8 },
  errorBox: {
    marginTop: 12,
    backgroundColor: '#FCE8E9',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#F3C6C9',
  },
  errorText: { fontSize: 12, color: '#9E2D34', fontWeight: '600' },
  cityInput: {
    marginTop: 14,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
    fontSize: 12,
    color: colors.white,
    alignSelf: 'flex-start',
    minWidth: 190,
  },
  inputBar: {
    marginTop: 8,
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
  disclaimer: { fontSize: 10.5, color: 'rgba(255,255,255,0.78)', textAlign: 'center', marginTop: 8 },
});
