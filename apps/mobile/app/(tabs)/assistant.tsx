import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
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
  SafetyMetadata,
  SpecialtySuggestion,
  SymptomNavigationResult,
} from '@medonly/shared-types';
import { mobileApiRequest } from '../../services/api';
import { AmbientBackdrop, mColors } from '../../components/ui';

interface ChatItem {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  time: string;
  emergency?: boolean;
  specialties?: SpecialtySuggestion[];
  followUps?: string[];
}

const PROMPTS = [
  'Mujhe 3 din se ghutne me dard ho raha hai',
  'Frequent headaches for the past week',
  'Which doctor should I see for skin rash?',
];

export default function AssistantTab() {
  const router = useRouter();
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [messages, setMessages] = useState<ChatItem[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const nowTime = () =>
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const sendMessage = async (override?: string) => {
    const text = (override ?? input).trim();
    if (!text || loading) return;
    setInput('');
    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: 'user', text, time: nowTime() },
    ]);
    setLoading(true);

    try {
      const data = await mobileApiRequest<{
        conversationId: string;
        answer: string;
        suggestedSpecialties: SpecialtySuggestion[];
        followUpQuestions: string[];
        safetyMetadata: SafetyMetadata;
      }>('/ai/chat', {
        method: 'POST',
        body: JSON.stringify({ conversationId, message: text }),
      });
      setConversationId(data.conversationId);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: data.answer,
          time: nowTime(),
          emergency: data.safetyMetadata?.level === 'EMERGENCY',
          specialties: data.suggestedSpecialties,
          followUps: data.followUpQuestions,
        },
      ]);
    } catch {
      // Honest fallback to deterministic symptom navigation if LLM key is unconfigured
      try {
        const nav = await mobileApiRequest<SymptomNavigationResult>(
          '/ai/symptom-navigation',
          {
            method: 'POST',
            body: JSON.stringify({ symptoms: [text] }),
          },
        );
        const list = nav.suggestedSpecialties.map((x) => `• ${x.specialty}: ${x.reason}`).join('\n');
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: `${nav.safetyNotice ? nav.safetyNotice + '\n\n' : ''}Potentially relevant specialties (navigation only, not a diagnosis):\n${list}`,
            time: nowTime(),
            emergency: nav.safetyLevel === 'EMERGENCY',
            specialties: nav.suggestedSpecialties,
            followUps: nav.followUpQuestions,
          },
        ]);
      } catch (err) {
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: 'assistant',
            text:
              err instanceof Error
                ? err.message
                : 'AI assistant is currently unavailable. Please verify backend & AI service are running.',
            time: nowTime(),
          },
        ]);
      }
    } finally {
      setLoading(false);
    }
  };

  const firstSpec = messages
    .slice()
    .reverse()
    .find((m) => m.specialties && m.specialties.length > 0)?.specialties?.[0]?.specialty;

  return (
    <SafeAreaView style={s.safe} edges={['top']}>
      <AmbientBackdrop />
      {/* Chat Header */}
      <View style={s.header}>
        <TouchableOpacity style={s.backBtn} onPress={() => router.push('/(tabs)')}>
          <Ionicons name="arrow-back" size={20} color={mColors.ink} />
        </TouchableOpacity>
        <Image source={require('../../assets/images/ai-bot.jpg')} style={s.botAvatar} />
        <View style={{ flex: 1 }}>
          <Text style={s.title}>AI Health Assistant</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <View style={s.onlineDot} />
            <Text style={s.status}>Navigation &amp; Safety Active</Text>
          </View>
        </View>
        <TouchableOpacity
          style={s.backBtn}
          onPress={() => {
            setConversationId(undefined);
            setMessages([]);
          }}
          accessibilityLabel="New chat"
        >
          <Ionicons name="create-outline" size={18} color={mColors.ink} />
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={10}
      >
        <ScrollView contentContainerStyle={s.thread} showsVerticalScrollIndicator={false}>
          {messages.length === 0 && (
            <View style={s.welcome}>
              <Image source={require('../../assets/images/ai-bot.jpg')} style={s.welcomeBot} />
              <Text style={s.welcomeTitle}>How can I help today?</Text>
              <Text style={s.welcomeSub}>
                Ask in English or Hinglish. Emergency symptoms are checked immediately before AI
                generation.
              </Text>
              <View style={{ width: '100%', gap: 8, marginTop: 16 }}>
                {PROMPTS.map((p) => (
                  <TouchableOpacity key={p} style={s.promptBtn} onPress={() => void sendMessage(p)}>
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
                    : m.emergency
                      ? s.emergBubble
                      : s.aiBubble,
                ]}
              >
                {m.emergency && (
                  <Text style={s.emergLabel}>⚠ Emergency — Call 108 or 112 immediately</Text>
                )}
                <Text style={[s.msgText, m.emergency && { color: mColors.danger }]}>
                  {m.text}
                </Text>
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
                <Text style={s.timeText}>{m.time}</Text>
              </View>
            </View>
          ))}

          {loading && (
            <View style={s.aiWrap}>
              <Image source={require('../../assets/images/ai-bot.jpg')} style={s.miniBot} />
              <View style={[s.bubble, s.aiBubble, { flexDirection: 'row', gap: 8, alignItems: 'center' }]}>
                <ActivityIndicator size="small" color={mColors.emerald} />
                <Text style={s.msgText}>Checking guidance...</Text>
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

        {/* Bottom Composer */}
        <View style={s.composerWrap}>
          <View style={s.composer}>
            <Ionicons name="add-circle-outline" size={22} color={mColors.secondary} />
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
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: mColors.canvas },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderBottomWidth: 1,
    borderBottomColor: mColors.border,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: mColors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botAvatar: { width: 38, height: 38, borderRadius: 19 },
  title: { fontSize: 15, fontWeight: '800', color: mColors.ink },
  onlineDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: mColors.green },
  status: { fontSize: 11.5, color: mColors.secondary },
  thread: { padding: 16, paddingBottom: 20, gap: 12 },
  welcome: { alignItems: 'center', paddingTop: 18 },
  welcomeBot: { width: 84, height: 84, borderRadius: 28, marginBottom: 12 },
  welcomeTitle: { fontSize: 20, fontWeight: '800', color: mColors.ink },
  welcomeSub: { fontSize: 13, color: mColors.secondary, textAlign: 'center', marginTop: 6, lineHeight: 19 },
  promptBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: mColors.border,
    paddingHorizontal: 15,
    paddingVertical: 13,
  },
  promptText: { flex: 1, fontSize: 13, fontWeight: '600', color: mColors.ink, paddingRight: 8 },
  userWrap: { alignItems: 'flex-end' },
  aiWrap: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  miniBot: { width: 28, height: 28, borderRadius: 14, marginTop: 2 },
  bubble: { maxWidth: '84%', borderRadius: 20, paddingHorizontal: 14, paddingVertical: 11 },
  userBubble: { backgroundColor: mColors.mint, borderBottomRightRadius: 6 },
  aiBubble: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: mColors.border,
    borderTopLeftRadius: 6,
  },
  emergBubble: {
    backgroundColor: mColors.dangerBg,
    borderWidth: 1,
    borderColor: '#F3C5C5',
  },
  emergLabel: { fontSize: 12, fontWeight: '800', color: mColors.danger, marginBottom: 4 },
  msgText: { fontSize: 13.5, color: mColors.ink, lineHeight: 20 },
  specRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  specChip: {
    backgroundColor: mColors.tealLight,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  specChipText: { fontSize: 11, fontWeight: '700', color: mColors.emerald },
  timeText: { fontSize: 10, color: mColors.muted, marginTop: 5, textAlign: 'right' },
  nearbyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: mColors.borderStrong,
    padding: 13,
    marginTop: 4,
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
    paddingTop: 8,
    paddingBottom: Platform.OS === 'ios' ? 92 : 76,
    backgroundColor: 'rgba(244,251,249,0.92)',
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: mColors.border,
    paddingHorizontal: 14,
    paddingVertical: 6,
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
});
