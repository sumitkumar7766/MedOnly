import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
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
import type {
  ConversationMessage,
  ConversationSummary,
  SpecialtySuggestion,
} from '@medonly/shared-types';
import {
  checkBackendHealth,
  mobileApiRequest,
  type BackendHealthStatus,
} from '../../services/api';
import { AmbientBackdrop, formatINR, mColors } from '../../components/ui';

interface AiHospitalCard {
  id: string;
  name: string;
  city: string;
  hospitalType: string;
  verificationStatus?: string;
  estimatedMinCost?: number | null;
  estimatedMaxCost?: number | null;
}

interface AiCostCard {
  treatmentName: string;
  city: string;
  roomCategory: string;
  minimumCost?: number | null;
  maximumCost?: number | null;
}

interface AiDoctorCard {
  id: string;
  fullName: string;
  specialty: string;
  city: string;
}

interface AiChatResponse {
  conversationId: string;
  messageId?: string;
  content?: string;
  answer: string;
  emergency?: boolean;
  safetyMetadata?: { level?: string };
  suggestedSpecialties?: SpecialtySuggestion[];
  followUpQuestions?: string[];
  hospitalResults?: AiHospitalCard[];
  costResults?: AiCostCard[];
  doctorResults?: AiDoctorCard[];
  model?: string | null;
}

interface ChatBubbleItem {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  time: string;
  emergency?: boolean;
  specialties?: SpecialtySuggestion[];
  followUps?: string[];
  hospitalResults?: AiHospitalCard[];
  costResults?: AiCostCard[];
  doctorResults?: AiDoctorCard[];
  model?: string | null;
  error?: boolean;
}

const PROMPTS = [
  'Mujhe 3 din se ghutne me dard ho raha hai, kis doctor se milna chahiye?',
  'Find affordable hospitals in Indore',
  'Estimate cataract surgery cost in Indore',
  'Which doctor should I see for frequent headaches?',
];

export default function AssistantTab() {
  const router = useRouter();
  const scrollRef = useRef<{ scrollToEnd: (opts?: { animated?: boolean }) => void } | null>(null);
  const [health, setHealth] = useState<BackendHealthStatus | null>(null);
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [messages, setMessages] = useState<ChatBubbleItem[]>([]);
  const [input, setInput] = useState('');
  const [city, setCity] = useState('');
  const [loading, setLoading] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [baseLayoutHeight, setBaseLayoutHeight] = useState(0);
  const [currentLayoutHeight, setCurrentLayoutHeight] = useState(0);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, (e) => {
      setKeyboardHeight(e.endCoordinates.height);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  // Avoid double-offset on Android devices where adjustResize already shrank the container
  const androidShrunk =
    Platform.OS === 'android' &&
    baseLayoutHeight > 0 &&
    currentLayoutHeight > 0 &&
    baseLayoutHeight - currentLayoutHeight > 80;
  const androidKeyboardOffset =
    Platform.OS === 'android' && keyboardHeight > 0 && !androidShrunk
      ? keyboardHeight
      : 0;

  const nowTime = () =>
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const loadHealthAndHistory = async () => {
    const [h, convs] = await Promise.all([
      checkBackendHealth(),
      mobileApiRequest<{ items: ConversationSummary[] }>('/ai/conversations').catch(() => ({
        items: [],
      })),
    ]);
    setHealth(h);
    setConversations(convs.items);
  };

  useEffect(() => {
    void loadHealthAndHistory();
  }, []);

  const openConversation = async (id: string) => {
    setHistoryOpen(false);
    try {
      const data = await mobileApiRequest<{
        conversation: ConversationSummary;
        messages: ConversationMessage[];
      }>(`/ai/conversations/${id}`);
      setConversationId(id);
      setMessages(
        data.messages.map((m) => {
          const extra = m as ConversationMessage & {
            emergency?: boolean;
            hospitalResults?: AiHospitalCard[];
            costResults?: AiCostCard[];
            doctorResults?: AiDoctorCard[];
            model?: string | null;
          };
          return {
            id: m.id,
            role: m.role === 'user' ? 'user' : 'assistant',
            text: m.content,
            time: new Date(m.createdAt).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            }),
            emergency: extra.emergency || m.safetyMetadata?.level === 'EMERGENCY',
            specialties: m.suggestedSpecialties,
            followUps: m.followUpQuestions,
            hospitalResults: extra.hospitalResults,
            costResults: extra.costResults,
            doctorResults: extra.doctorResults,
            model: extra.model,
          };
        }),
      );
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: false }), 80);
    } catch (err) {
      Alert.alert('Unable to load chat', err instanceof Error ? err.message : 'Try again.');
    }
  };

  const deleteConversation = async (id: string) => {
    try {
      await mobileApiRequest(`/ai/conversations/${id}`, { method: 'DELETE' });
      if (conversationId === id) {
        setConversationId(undefined);
        setMessages([]);
      }
      setConversations((prev) => prev.filter((c) => c.id !== id));
    } catch {
      Alert.alert('Delete failed', 'Could not delete conversation.');
    }
  };

  const sendMessage = async (override?: string) => {
    const text = (override ?? input).trim();
    if (!text || loading) return;
    setInput('');
    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: 'user', text, time: nowTime() },
    ]);
    setLoading(true);
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);

    try {
      const data = await mobileApiRequest<AiChatResponse>('/ai/chat', {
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
          text: data.content || data.answer,
          time: nowTime(),
          emergency: data.emergency || data.safetyMetadata?.level === 'EMERGENCY',
          specialties: data.suggestedSpecialties,
          followUps: data.followUpQuestions,
          hospitalResults: data.hospitalResults,
          costResults: data.costResults,
          doctorResults: data.doctorResults,
          model: data.model,
        },
      ]);
      void loadHealthAndHistory();
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text:
            err instanceof Error
              ? err.message
              : 'Unable to reach AI assistant. Check backend status and try again.',
          time: nowTime(),
          error: true,
        },
      ]);
    } finally {
      setLoading(false);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 120);
    }
  };

  const firstSpec = messages
    .slice()
    .reverse()
    .find((m) => m.specialties && m.specialties.length > 0)?.specialties?.[0]?.specialty;

  const statusText = !health
    ? 'Checking connection...'
    : !health.online
      ? 'Backend offline'
      : health.aiConfigured
        ? `Live AI · ${health.aiProvider}`
        : 'Safety & Navigation mode';

  return (
    <SafeAreaView style={s.safe} edges={['top']}>
      <AmbientBackdrop />
      {/* Chat Header */}
      <View style={s.header}>
        <TouchableOpacity style={s.iconBtn} onPress={() => router.push('/(tabs)')}>
          <Ionicons name="arrow-back" size={20} color={mColors.ink} />
        </TouchableOpacity>
        <Image source={require('../../assets/images/ai-bot.jpg')} style={s.botAvatar} />
        <View style={{ flex: 1 }}>
          <Text style={s.title}>AI Health Assistant</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <View
              style={[
                s.statusDot,
                {
                  backgroundColor: !health?.online
                    ? mColors.danger
                    : health.aiConfigured
                      ? mColors.green
                      : mColors.amber,
                },
              ]}
            />
            <Text style={s.status}>{statusText}</Text>
          </View>
        </View>
        <TouchableOpacity
          style={s.iconBtn}
          onPress={() => setHistoryOpen(true)}
          accessibilityLabel="Conversation history"
        >
          <Ionicons name="time-outline" size={20} color={mColors.ink} />
        </TouchableOpacity>
        <TouchableOpacity
          style={s.iconBtn}
          onPress={() => {
            setConversationId(undefined);
            setMessages([]);
          }}
          accessibilityLabel="New chat"
        >
          <Ionicons name="create-outline" size={19} color={mColors.ink} />
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
        onLayout={(e) => {
          const h = e.nativeEvent.layout.height;
          setCurrentLayoutHeight(h);
          if (keyboardHeight === 0 && h > baseLayoutHeight) {
            setBaseLayoutHeight(h);
          }
        }}
      >
        <ScrollView
          ref={scrollRef as never}
          contentContainerStyle={s.thread}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {messages.length === 0 && (
            <View style={s.welcome}>
              <Image source={require('../../assets/images/ai-bot.jpg')} style={s.welcomeBot} />
              <Text style={s.welcomeTitle}>How can I help today?</Text>
              <Text style={s.welcomeSub}>
                Powered by MedOnly&apos;s live backend &amp; OpenRouter AI with real MongoDB
                hospital, cost, and safety lookup. Ask in English, Hindi, or Hinglish.
              </Text>
              <View style={{ width: '100%', gap: 8, marginTop: 16 }}>
                {PROMPTS.map((p) => (
                  <TouchableOpacity
                    key={p}
                    style={s.promptBtn}
                    onPress={() => void sendMessage(p)}
                  >
                    <Text style={s.promptText}>{p}</Text>
                    <Ionicons name="arrow-forward" size={15} color={mColors.emerald} />
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

          {messages.map((m) => (
            <View key={m.id} style={m.role === 'user' ? s.userWrap : s.aiWrap}>
              {m.role === 'assistant' && (
                <Image source={require('../../assets/images/ai-bot.jpg')} style={s.miniBot} />
              )}
              <View
                style={[
                  s.bubble,
                  m.role === 'user'
                    ? s.userBubble
                    : m.emergency || m.error
                      ? s.emergBubble
                      : s.aiBubble,
                ]}
              >
                {m.emergency && (
                  <Text style={s.emergLabel}>⚠ Emergency — Call 108 or 112 immediately</Text>
                )}
                <Text style={[s.msgText, (m.emergency || m.error) && { color: mColors.danger }]}>
                  {m.text}
                </Text>

                {/* Live Hospital Cards from AI Tools */}
                {(m.hospitalResults ?? []).map((h) => (
                  <TouchableOpacity
                    key={h.id}
                    style={s.dataCard}
                    onPress={() => router.push(`/hospitals/${h.id}` as never)}
                  >
                    <Text style={s.dataTitle}>{h.name}</Text>
                    <Text style={s.dataSub}>
                      {h.city} • {h.hospitalType.replace(/_/g, ' ')} • {h.verificationStatus}
                    </Text>
                    {h.estimatedMinCost != null && h.estimatedMaxCost != null && (
                      <Text style={s.dataPrice}>
                        Est. {formatINR(h.estimatedMinCost)} – {formatINR(h.estimatedMaxCost)}
                      </Text>
                    )}
                  </TouchableOpacity>
                ))}

                {/* Live Cost Cards from AI Tools */}
                {(m.costResults ?? []).map((c, idx) => (
                  <View key={`${c.treatmentName}-${idx}`} style={s.dataCard}>
                    <Text style={s.dataTitle}>{c.treatmentName}</Text>
                    <Text style={s.dataSub}>
                      {c.city} • {String(c.roomCategory).replace(/_/g, ' ')}
                    </Text>
                    <Text style={s.dataPrice}>
                      {c.minimumCost != null && c.maximumCost != null
                        ? `${formatINR(c.minimumCost)} – ${formatINR(c.maximumCost)}`
                        : 'Pricing unavailable'}
                    </Text>
                  </View>
                ))}

                {/* Live Doctor Cards */}
                {(m.doctorResults ?? []).map((d) => (
                  <View key={d.id} style={s.dataCard}>
                    <Text style={s.dataTitle}>{d.fullName}</Text>
                    <Text style={s.dataSub}>
                      {d.specialty} • {d.city}
                    </Text>
                  </View>
                ))}

                {/* Specialty Navigation Chips */}
                {(m.specialties ?? []).length > 0 && (
                  <View style={s.specRow}>
                    {m.specialties!.map((sp) => (
                      <TouchableOpacity
                        key={sp.specialty}
                        style={s.specChip}
                        onPress={() =>
                          router.push(
                            `/(tabs)/discover?tab=doctors&specialty=${encodeURIComponent(sp.specialty)}` as never,
                          )
                        }
                      >
                        <Text style={s.specChipText}>{sp.specialty}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}

                {/* Follow-up Quick Replies */}
                {(m.followUps ?? []).length > 0 && (
                  <View style={{ marginTop: 8, gap: 5 }}>
                    {m.followUps!.slice(0, 2).map((q) => (
                      <TouchableOpacity
                        key={q}
                        style={s.followChip}
                        onPress={() => void sendMessage(q)}
                      >
                        <Text style={s.followText}>↳ {q}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}

                <View style={s.metaFooter}>
                  <Text style={s.timeText}>
                    {m.model ? `${m.model.split('/').pop()} · ` : ''}
                    {m.time}
                  </Text>
                </View>
              </View>
            </View>
          ))}

          {loading && (
            <View style={s.aiWrap}>
              <Image source={require('../../assets/images/ai-bot.jpg')} style={s.miniBot} />
              <View style={[s.bubble, s.aiBubble, { flexDirection: 'row', gap: 8, alignItems: 'center' }]}>
                <ActivityIndicator size="small" color={mColors.emerald} />
                <Text style={s.msgText}>Thinking with live MedOnly AI...</Text>
              </View>
            </View>
          )}

          {firstSpec && (
            <TouchableOpacity
              style={s.nearbyCard}
              onPress={() =>
                router.push(
                  `/(tabs)/discover?specialty=${encodeURIComponent(firstSpec)}` as never,
                )
              }
            >
              <View style={s.nearbyIcon}>
                <Ionicons name="business" size={18} color={mColors.emerald} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.nearbyTitle}>Nearby {firstSpec} Hospitals</Text>
                <Text style={s.nearbySub}>Explore matching hospitals in Explore</Text>
              </View>
              <Ionicons name="arrow-forward" size={18} color={mColors.emerald} />
            </TouchableOpacity>
          )}
        </ScrollView>

        {/* Optional City Chip + Composer */}
        <View
          style={[
            s.composerWrap,
            keyboardHeight > 0
              ? {
                  paddingBottom: 10,
                  marginBottom: androidKeyboardOffset,
                }
              : {
                  paddingBottom: Platform.OS === 'ios' ? 92 : 76,
                },
          ]}
        >
          <View style={s.cityRow}>
            <Ionicons name="location-outline" size={13} color={mColors.emerald} />
            <TextInput
              value={city}
              onChangeText={setCity}
              placeholder="City filter (optional, e.g. Indore)"
              placeholderTextColor={mColors.muted}
              style={s.cityInput}
            />
          </View>
          <View style={s.composer}>
            <TextInput
              value={input}
              onChangeText={setInput}
              placeholder="Type a message..."
              placeholderTextColor={mColors.muted}
              style={s.composerInput}
              onSubmitEditing={() => void sendMessage()}
            />
            <TouchableOpacity
              style={s.sendCircle}
              onPress={() => void sendMessage()}
              disabled={loading}
            >
              <Ionicons name="send" size={16} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>

      {/* Conversation History Modal */}
      <Modal visible={historyOpen} transparent animationType="slide" onRequestClose={() => setHistoryOpen(false)}>
        <View style={s.modalOverlay}>
          <View style={s.modalSheet}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <Text style={s.modalTitle}>Chat History</Text>
              <TouchableOpacity onPress={() => setHistoryOpen(false)}>
                <Ionicons name="close" size={24} color={mColors.ink} />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 340 }}>
              {conversations.length === 0 ? (
                <Text style={{ fontSize: 13, color: mColors.secondary }}>No saved conversations yet.</Text>
              ) : (
                conversations.map((c) => (
                  <View key={c.id} style={s.histRow}>
                    <TouchableOpacity style={{ flex: 1 }} onPress={() => void openConversation(c.id)}>
                      <Text style={s.histTitle} numberOfLines={1}>{c.title}</Text>
                      <Text style={s.histDate}>
                        {new Date(c.lastMessageAt).toLocaleDateString()}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => void deleteConversation(c.id)}>
                      <Ionicons name="trash-outline" size={18} color={mColors.danger} />
                    </TouchableOpacity>
                  </View>
                ))
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: mColors.canvas },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderBottomWidth: 1,
    borderBottomColor: mColors.border,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: mColors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botAvatar: { width: 38, height: 38, borderRadius: 19 },
  title: { fontSize: 15, fontWeight: '800', color: mColors.ink },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  status: { fontSize: 11, color: mColors.secondary },
  thread: { padding: 16, paddingBottom: 16, gap: 12 },
  welcome: { alignItems: 'center', paddingTop: 14 },
  welcomeBot: { width: 84, height: 84, borderRadius: 28, marginBottom: 12 },
  welcomeTitle: { fontSize: 20, fontWeight: '800', color: mColors.ink },
  welcomeSub: { fontSize: 12.5, color: mColors.secondary, textAlign: 'center', marginTop: 6, lineHeight: 19 },
  promptBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: mColors.border,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  promptText: { flex: 1, fontSize: 13, fontWeight: '600', color: mColors.ink, paddingRight: 8 },
  userWrap: { alignItems: 'flex-end' },
  aiWrap: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  miniBot: { width: 28, height: 28, borderRadius: 14, marginTop: 2 },
  bubble: { maxWidth: '85%', borderRadius: 20, paddingHorizontal: 14, paddingVertical: 11 },
  userBubble: { backgroundColor: mColors.mint, borderBottomRightRadius: 6 },
  aiBubble: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: mColors.border, borderTopLeftRadius: 6 },
  emergBubble: { backgroundColor: mColors.dangerBg, borderWidth: 1, borderColor: '#F3C5C5' },
  emergLabel: { fontSize: 12, fontWeight: '800', color: mColors.danger, marginBottom: 4 },
  msgText: { fontSize: 13.5, color: mColors.ink, lineHeight: 20 },
  dataCard: {
    marginTop: 8,
    backgroundColor: mColors.canvas,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: mColors.border,
    padding: 10,
  },
  dataTitle: { fontSize: 13, fontWeight: '700', color: mColors.ink },
  dataSub: { fontSize: 11, color: mColors.secondary, marginTop: 2 },
  dataPrice: { fontSize: 12.5, fontWeight: '800', color: mColors.emerald, marginTop: 4 },
  specRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  specChip: { backgroundColor: mColors.tealLight, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  specChipText: { fontSize: 11, fontWeight: '700', color: mColors.emerald },
  followChip: {
    backgroundColor: mColors.mintSoft,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  followText: { fontSize: 11.5, color: mColors.emeraldDark, fontWeight: '600' },
  metaFooter: { marginTop: 6, alignItems: 'flex-end' },
  timeText: { fontSize: 10, color: mColors.muted },
  nearbyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: mColors.borderStrong,
    padding: 13,
  },
  nearbyIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: mColors.tealLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nearbyTitle: { fontSize: 13.5, fontWeight: '700', color: mColors.ink },
  nearbySub: { fontSize: 11.5, color: mColors.secondary },
  composerWrap: {
    paddingHorizontal: 14,
    paddingTop: 6,
    backgroundColor: 'rgba(244,251,249,0.98)',
    borderTopWidth: 1,
    borderTopColor: mColors.border,
  },
  cityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    marginBottom: 4,
  },
  cityInput: { flex: 1, fontSize: 12, color: mColors.ink, paddingVertical: 2 },
  composer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: mColors.border,
    paddingHorizontal: 16,
    paddingVertical: 5,
  },
  composerInput: { flex: 1, fontSize: 14, color: mColors.ink, paddingVertical: 8 },
  sendCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: mColors.emerald,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(18,38,46,0.4)', justifyContent: 'flex-end' },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 20,
    paddingBottom: 34,
  },
  modalTitle: { fontSize: 18, fontWeight: '800', color: mColors.ink },
  histRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: mColors.border,
  },
  histTitle: { fontSize: 14, fontWeight: '700', color: mColors.ink },
  histDate: { fontSize: 11.5, color: mColors.secondary, marginTop: 2 },
});
