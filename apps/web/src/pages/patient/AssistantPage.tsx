import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  Bot,
  Building2,
  Calculator,
  CalendarPlus,
  Check,
  Copy,
  FileSearch,
  MapPin,
  PhoneCall,
  Pill,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Square,
  Stethoscope,
  Trash2,
} from 'lucide-react';
import type {
  AiCostResultCard,
  AiDoctorResultCard,
  AiGuidanceBlock,
  AiHospitalResultCard,
  AiMedicineResultCard,
  AiSourceRef,
  AiStatusPayload,
  ConversationContextState,
  ConversationMessage,
  ConversationSummary,
  SafetyMetadata,
  SpecialtySuggestion,
} from '@medonly/shared-types';
import { apiRequest, streamAiChat } from '../../services/api';
import { PatientLayout } from '../../components/layout/Layouts';
import {
  Badge,
  Button,
  ErrorState,
  GlassChatBubble,
  GlassDrawer,
  formatINR,
} from '../../components/ui';
import { MarkdownMessage } from '../../components/ui/MarkdownMessage';

const PRIMARY_PROMPTS = [
  {
    icon: Building2,
    accent: 'bg-[#EAF3FF] text-[#285CA8]',
    label: 'Help me find an affordable hospital.',
    prompt: 'Help me find an affordable hospital in Indore for orthopedic care.',
  },
  {
    icon: Stethoscope,
    accent: 'bg-[#DDF8EE] text-[#087B70]',
    label: 'Which specialist should I consider?',
    prompt: 'Mujhe 2 din se pet mein pain ho raha hai. Which specialist should I consider?',
  },
  {
    icon: Calculator,
    accent: 'bg-[#F3EEFF] text-[#6448BA]',
    label: 'Estimate my treatment expenses.',
    prompt: 'Estimate treatment expenses for cataract surgery in Indore.',
  },
  {
    icon: FileSearch,
    accent: 'bg-[#FFF3E3] text-[#B36B12]',
    label: 'Explain my medical bill.',
    prompt: 'Explain my latest uploaded medical bill and highlight any items needing review.',
  },
];

const SECONDARY_PROMPTS = [
  { label: 'Compare hospitals in my city.', prompt: 'Compare hospitals in Indore.' },
  { label: 'Compare medicine prices.', prompt: 'Compare medicine prices for Paracetamol 500mg.' },
  {
    label: 'Help me prepare for a hospital visit.',
    prompt: 'Help me prepare a checklist and questions for my upcoming hospital visit.',
  },
];

interface DraftAssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  emergency?: boolean;
  safetyMetadata?: SafetyMetadata;
  guidance?: AiGuidanceBlock | null;
  suggestedSpecialties?: SpecialtySuggestion[];
  followUpQuestions?: string[];
  hospitalResults?: AiHospitalResultCard[];
  costResults?: AiCostResultCard[];
  doctorResults?: AiDoctorResultCard[];
  medicineResults?: AiMedicineResultCard[];
  sources?: AiSourceRef[];
  limitations?: string[];
  model?: string | null;
  streaming?: boolean;
  createdAt?: string;
}

function tierBadge(tier?: string) {
  if (tier === 'MORE_AFFORDABLE') return <Badge tone="success">More affordable</Badge>;
  if (tier === 'MID_RANGE') return <Badge tone="info">Mid-range</Badge>;
  if (tier === 'HIGHER_ESTIMATED_COST') return <Badge tone="warning">Higher est. cost</Badge>;
  return null;
}

export function AssistantPage() {
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();

  const [activeId, setActiveId] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [city, setCity] = useState('');
  const [languageHint, setLanguageHint] = useState<'auto' | 'english' | 'hindi' | 'hinglish'>('auto');
  const [error, setError] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [selectedHospital, setSelectedHospital] = useState<AiHospitalResultCard | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [localMessages, setLocalMessages] = useState<DraftAssistantMessage[]>([]);
  const [liveContext, setLiveContext] = useState<ConversationContextState>({});
  const [lastUserPrompt, setLastUserPrompt] = useState('');

  const abortRef = useRef<AbortController | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const q = searchParams.get('q');
    if (q) setInput(q);
  }, [searchParams]);

  const statusQuery = useQuery({
    queryKey: ['ai-status'],
    queryFn: () => apiRequest<AiStatusPayload>('/ai/status'),
    staleTime: 30_000,
  });

  const convList = useQuery({
    queryKey: ['ai-conversations'],
    queryFn: () => apiRequest<{ items: ConversationSummary[] }>('/ai/conversations'),
  });

  const activeConv = useQuery({
    queryKey: ['ai-conversation', activeId],
    queryFn: () =>
      apiRequest<{ conversation: ConversationSummary; messages: ConversationMessage[] }>(
        `/ai/conversations/${activeId}`,
      ),
    enabled: Boolean(activeId) && !isStreaming,
  });

  useEffect(() => {
    if (activeConv.data && !isStreaming) {
      setLocalMessages(
        activeConv.data.messages.map((m) => ({
          id: m.id,
          role: m.role === 'user' ? 'user' : 'assistant',
          content: m.content,
          emergency: m.emergency,
          safetyMetadata: m.safetyMetadata,
          guidance: m.guidance,
          suggestedSpecialties: m.suggestedSpecialties,
          followUpQuestions: m.followUpQuestions,
          hospitalResults: m.hospitalResults,
          costResults: m.costResults,
          doctorResults: m.doctorResults,
          medicineResults: m.medicineResults,
          sources: m.sources,
          limitations: m.limitations,
          model: m.model,
          createdAt: m.createdAt,
        })),
      );
      setLiveContext(activeConv.data.conversation.contextState || {});
    }
  }, [activeConv.data, isStreaming]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [localMessages.length, isStreaming]);

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiRequest(`/ai/conversations/${id}`, { method: 'DELETE' }),
    onSuccess: (_d, deletedId) => {
      if (activeId === deletedId) {
        setActiveId(null);
        setLocalMessages([]);
        setLiveContext({});
      }
      void queryClient.invalidateQueries({ queryKey: ['ai-conversations'] });
    },
  });

  const handleNewChat = () => {
    abortRef.current?.abort();
    setIsStreaming(false);
    setActiveId(null);
    setLocalMessages([]);
    setLiveContext({});
    setError('');
  };

  const handleStop = () => {
    abortRef.current?.abort();
    setIsStreaming(false);
    setLocalMessages((prev) => prev.map((m) => (m.streaming ? { ...m, streaming: false } : m)));
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // clipboard unavailable
    }
  };

  const sendMessage = async (rawMessage: string) => {
    const trimmed = rawMessage.trim();
    if (!trimmed || isStreaming) return;

    setError('');
    setInput('');
    setLastUserPrompt(trimmed);

    const payloadMsg =
      languageHint !== 'auto' ? `${trimmed}` : trimmed;
    const nowIso = new Date().toISOString();
    const userMsgId = `tmp-u-${Date.now()}`;
    const assistantMsgId = `tmp-a-${Date.now()}`;

    setLocalMessages((prev) => [
      ...prev,
      { id: userMsgId, role: 'user', content: payloadMsg, createdAt: nowIso },
      { id: assistantMsgId, role: 'assistant', content: '', streaming: true, createdAt: nowIso },
    ]);

    const controller = new AbortController();
    abortRef.current = controller;
    setIsStreaming(true);

    let resolvedConversationId = activeId ?? undefined;

    try {
      await streamAiChat(
        {
          message: payloadMsg,
          conversationId: activeId ?? undefined,
          city: city.trim() || undefined,
        },
        {
          onMeta: (meta) => {
            if (typeof meta.conversationId === 'string') {
              resolvedConversationId = meta.conversationId;
            }
            setLocalMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId
                  ? {
                      ...m,
                      emergency: Boolean(meta.emergency),
                      safetyMetadata: meta.safetyMetadata as SafetyMetadata | undefined,
                      suggestedSpecialties: meta.suggestedSpecialties as SpecialtySuggestion[] | undefined,
                    }
                  : m,
              ),
            );
          },
          onTools: (tools) => {
            if (typeof tools.conversationId === 'string') {
              resolvedConversationId = tools.conversationId;
            }
            setLocalMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId
                  ? {
                      ...m,
                      hospitalResults: (tools.hospitalResults as AiHospitalResultCard[]) ?? [],
                      costResults: (tools.costResults as AiCostResultCard[]) ?? [],
                      doctorResults: (tools.doctorResults as AiDoctorResultCard[]) ?? [],
                      medicineResults: (tools.medicineResults as AiMedicineResultCard[]) ?? [],
                      sources: (tools.sources as AiSourceRef[]) ?? [],
                      limitations: (tools.limitations as string[]) ?? [],
                    }
                  : m,
              ),
            );
          },
          onToken: (delta) => {
            setLocalMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId ? { ...m, content: m.content + delta } : m,
              ),
            );
          },
          onDone: (done) => {
            if (typeof done.conversationId === 'string') {
              resolvedConversationId = done.conversationId;
              setActiveId(done.conversationId);
            }
            if (done.contextState) {
              setLiveContext(done.contextState as ConversationContextState);
            }
            setLocalMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId
                  ? {
                      ...m,
                      id: typeof done.messageId === 'string' ? done.messageId : m.id,
                      content: String(done.content || m.content),
                      emergency: Boolean(done.emergency),
                      safetyMetadata: done.safetyMetadata as SafetyMetadata | undefined,
                      guidance: (done.guidance as AiGuidanceBlock) ?? null,
                      suggestedSpecialties: (done.suggestedSpecialties as SpecialtySuggestion[]) ?? m.suggestedSpecialties,
                      followUpQuestions: (done.followUpQuestions as string[]) ?? [],
                      hospitalResults: (done.hospitalResults as AiHospitalResultCard[]) ?? m.hospitalResults,
                      costResults: (done.costResults as AiCostResultCard[]) ?? m.costResults,
                      doctorResults: (done.doctorResults as AiDoctorResultCard[]) ?? m.doctorResults,
                      medicineResults: (done.medicineResults as AiMedicineResultCard[]) ?? m.medicineResults,
                      sources: (done.sources as AiSourceRef[]) ?? m.sources,
                      limitations: (done.limitations as string[]) ?? m.limitations,
                      model: (done.model as string) ?? null,
                      streaming: false,
                    }
                  : m,
              ),
            );
          },
          onError: (message) => {
            setError(message);
            setLocalMessages((prev) =>
              prev.filter((m) => m.id !== assistantMsgId || m.content.trim().length > 0),
            );
          },
        },
        controller.signal,
      );
      if (resolvedConversationId) {
        setActiveId(resolvedConversationId);
        void queryClient.invalidateQueries({ queryKey: ['ai-conversations'] });
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setError(err instanceof Error ? err.message : 'Unable to reach AI assistant.');
      }
      setLocalMessages((prev) =>
        prev.map((m) => (m.id === assistantMsgId ? { ...m, streaming: false } : m)),
      );
    } finally {
      setIsStreaming(false);
      abortRef.current = null;
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const aiStatus = statusQuery.data;

  return (
    <PatientLayout>
      <div className="grid gap-4 lg:grid-cols-[270px_1fr]">
        {/* Conversation History Sidebar */}
        <aside className="glass-card flex flex-col p-4 lg:max-h-[calc(100vh-140px)]">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wider text-[#667780]">
              Conversations
            </p>
            <Button size="sm" variant="secondary" onClick={handleNewChat}>
              <Plus className="h-3.5 w-3.5" /> New
            </Button>
          </div>

          <div className="mb-3 space-y-2">
            <div className="flex items-center gap-2 rounded-2xl border border-[#172B3A]/10 bg-white/85 px-3 py-2 text-xs">
              <MapPin className="h-3.5 w-3.5 text-[#0AA58F]" />
              <input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="City (optional, e.g. Indore)"
                className="min-w-0 flex-1 bg-transparent text-[#182B35] placeholder:text-[#899AA3] focus:outline-none"
              />
            </div>

            <select
              value={languageHint}
              onChange={(e) => setLanguageHint(e.target.value as typeof languageHint)}
              aria-label="Language preference"
              className="w-full rounded-2xl border border-[#172B3A]/10 bg-white/85 px-3 py-2 text-xs font-medium text-[#182B35] focus:border-[#0AA58F] focus:outline-none"
            >
              <option value="auto">Language: Auto (EN / HI / Hinglish)</option>
              <option value="english">English</option>
              <option value="hindi">हिन्दी (Hindi)</option>
              <option value="hinglish">Hinglish</option>
            </select>
          </div>

          <div className="flex-1 space-y-1.5 overflow-y-auto">
            {(convList.data?.items ?? []).length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#CBD7DB] bg-white/40 p-4 text-center">
                <p className="text-xs font-medium text-[#667780]">No saved conversations yet.</p>
              </div>
            ) : (
              convList.data!.items.map((c) => (
                <div
                  key={c.id}
                  className={`flex items-center justify-between rounded-2xl px-3 py-2 text-xs transition-all ${
                    activeId === c.id
                      ? 'bg-[#DDF8EE] font-semibold text-[#087B70]'
                      : 'bg-white/60 text-[#182B35] hover:bg-white'
                  }`}
                >
                  <button
                    onClick={() => setActiveId(c.id)}
                    className="min-w-0 flex-1 truncate text-left cursor-pointer"
                  >
                    {c.title}
                  </button>
                  <button
                    onClick={() => deleteMutation.mutate(c.id)}
                    className="ml-2 text-[#899AA3] hover:text-[#DC2626] cursor-pointer"
                    aria-label="Delete conversation"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="mt-4 space-y-2 border-t border-[#172B3A]/6 pt-3">
            <div className="rounded-2xl bg-[#EFFAF6] p-3 text-[11px] leading-relaxed text-[#667780]">
              <p className="inline-flex items-center gap-1 font-bold text-[#087B70]">
                <ShieldCheck className="h-3.5 w-3.5" /> Guide, not a doctor
              </p>
              <p className="mt-1">
                MedOnly AI compares verified backend records and explains options. It never
                diagnoses or prescribes. Emergency? Call 112 / 108.
              </p>
            </div>
            {aiStatus && (
              <div className="flex items-center justify-between rounded-2xl border border-white bg-white/75 px-3 py-2 text-[11px]">
                <span className="font-semibold text-[#172B3A]">
                  {aiStatus.llmConfigured ? `OpenRouter • ${aiStatus.model?.split('/').pop()}` : 'OpenRouter Unconfigured'}
                </span>
                <span
                  className={`h-2 w-2 rounded-full ${
                    aiStatus.llmConfigured ? 'bg-[#39B980]' : 'bg-[#F2A34A]'
                  }`}
                  aria-hidden="true"
                />
              </div>
            )}
          </div>
        </aside>

        {/* Main Glass Conversational Workspace */}
        <section className="glass-card-strong flex min-h-[calc(100vh-140px)] flex-col overflow-hidden p-0">
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#172B3A]/6 bg-white/60 px-5 py-3.5">
            <div className="flex items-center gap-3">
              <span className="bg-teal-gradient flex h-10 w-10 items-center justify-center rounded-2xl text-white shadow-sm">
                <Bot className="h-5 w-5" />
              </span>
              <div>
                <h1 className="text-base font-bold text-[#172B3A]">MedOnly AI Healthcare Guide</h1>
                <p className="text-xs text-[#667780]">
                  Navigation &amp; cost transparency • Grounded in MedOnly backend records
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {liveContext.city && <Badge tone="info">{liveContext.city}</Badge>}
              {liveContext.specialty && <Badge tone="teal">{liveContext.specialty}</Badge>}
              {liveContext.budgetMax && (
                <Badge tone="purple">≤ {formatINR(liveContext.budgetMax)}</Badge>
              )}
              {localMessages.length > 0 && (
                <Button size="sm" variant="ghost" onClick={handleNewChat}>
                  <Plus className="h-3.5 w-3.5" /> New chat
                </Button>
              )}
            </div>
          </div>

          {/* Messages Area */}
          <div className="flex-1 space-y-4 overflow-y-auto bg-gradient-to-b from-[#F8FBFA]/40 via-[#EFFAF6]/35 to-[#F1F7FF]/40 p-5">
            {localMessages.length === 0 ? (
              <div className="mx-auto max-w-2xl py-6">
                <div className="text-center">
                  <span className="inline-flex h-14 w-14 items-center justify-center rounded-3xl bg-[#DDF8EE] text-[#087B70] shadow-xs">
                    <Sparkles className="h-7 w-7" />
                  </span>
                  <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-[#172B3A]">
                    Your healthcare journey starts here.
                  </h2>
                  <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-[#667780]">
                    Tell me what healthcare help you need. I&apos;ll help you understand your options
                    and compare available information — in English, Hindi, or Hinglish.
                  </p>
                </div>

                <div className="mt-7 grid gap-3 sm:grid-cols-2">
                  {PRIMARY_PROMPTS.map((p) => {
                    const Icon = p.icon;
                    return (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() => void sendMessage(p.prompt)}
                        className="glass-card group flex items-start justify-between gap-3 p-4 text-left transition-all hover:-translate-y-0.5 hover:border-[#0AA58F]/35 cursor-pointer"
                      >
                        <div className="flex items-start gap-3">
                          <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${p.accent}`}>
                            <Icon className="h-5 w-5" />
                          </span>
                          <p className="pt-0.5 text-sm font-semibold text-[#172B3A] group-hover:text-[#087B70]">
                            {p.label}
                          </p>
                        </div>
                        <ArrowUpRight className="h-4 w-4 shrink-0 text-[#899AA3] group-hover:text-[#0AA58F]" />
                      </button>
                    );
                  })}
                </div>

                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  {SECONDARY_PROMPTS.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => void sendMessage(p.prompt)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#172B3A]/10 bg-white/80 px-3.5 py-1.5 text-xs font-semibold text-[#182B35] hover:border-[#0AA58F]/35 hover:bg-white cursor-pointer"
                    >
                      <CalendarPlus className="h-3.5 w-3.5 text-[#0AA58F]" />
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              localMessages.map((m) => (
                <div
                  key={m.id}
                  className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <GlassChatBubble
                    role={m.role}
                    tone={
                      m.emergency || m.safetyMetadata?.level === 'EMERGENCY'
                        ? 'emergency'
                        : m.safetyMetadata?.level === 'URGENT'
                          ? 'urgent'
                          : 'default'
                    }
                  >
                    {(m.emergency || m.safetyMetadata?.level === 'EMERGENCY') && (
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#DC2626]/10 px-3 py-2 text-xs font-bold text-[#8F2424]">
                        <span className="inline-flex items-center gap-1.5">
                          <AlertTriangle className="h-4 w-4" /> Emergency Safety Alert
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <PhoneCall className="h-3.5 w-3.5" /> India: 112 / 108
                        </span>
                      </div>
                    )}

                    {m.safetyMetadata?.level === 'URGENT' && (
                      <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-[#FEF4E4] px-3 py-1 text-xs font-semibold text-[#9A6012]">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        Prompt evaluation recommended today
                      </div>
                    )}

                    {m.content ? (
                      <div className="relative">
                        <MarkdownMessage content={m.content} invert={m.role === 'user'} />
                        {m.streaming && (
                          <span className="mt-1 inline-block h-3.5 w-1.5 animate-pulse rounded-xs bg-[#0AA58F]" />
                        )}
                      </div>
                    ) : (
                      <p className="flex items-center gap-1.5 text-[#667780]">
                        Thinking...
                        <span className="inline-block h-3.5 w-1.5 animate-pulse rounded-xs bg-[#0AA58F]" />
                      </p>
                    )}

                    {(m.suggestedSpecialties ?? []).length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {m.suggestedSpecialties!.map((s) => (
                          <Badge key={s.specialty} tone={s.urgencyHint === 'EMERGENCY' ? 'danger' : 'teal'}>
                            {s.specialty}
                          </Badge>
                        ))}
                      </div>
                    )}

                    {(m.hospitalResults ?? []).length > 0 && (
                      <div className="mt-3 space-y-2">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#667780]">
                          Hospital Options (MedOnly Records)
                        </p>
                        <div className="grid gap-2 sm:grid-cols-2">
                          {m.hospitalResults!.map((h) => (
                            <button
                              key={h.id}
                              type="button"
                              onClick={() => setSelectedHospital(h)}
                              className="group rounded-2xl border border-[#172B3A]/8 bg-[#F8FBFA] p-3 text-left text-xs transition-all hover:border-[#0AA58F]/40 hover:bg-white hover:shadow-sm cursor-pointer"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <p className="font-bold text-[#172B3A] group-hover:text-[#087B70]">{h.name}</p>
                                {tierBadge(h.affordabilityTier)}
                              </div>
                              <p className="mt-0.5 text-[#667780]">
                                {h.city}, {h.state} • {h.hospitalType.replace(/_/g, ' ')}
                              </p>
                              {h.estimatedMinCost != null && h.estimatedMaxCost != null && (
                                <p className="mt-1.5 font-bold text-[#087B70] tabular-nums">
                                  Est. {formatINR(h.estimatedMinCost)} – {formatINR(h.estimatedMaxCost)}
                                </p>
                              )}
                              <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <Badge tone={h.verificationStatus === 'VERIFIED' ? 'success' : 'warning'}>
                                    {h.verificationStatus.replace(/_/g, ' ')}
                                  </Badge>
                                  {h.directionsUrl && (
                                    <a
                                      href={h.directionsUrl}
                                      target="_blank"
                                      rel="noreferrer"
                                      onClick={(e) => e.stopPropagation()}
                                      className="font-semibold text-[#087B70] hover:underline"
                                    >
                                      Directions ↗
                                    </a>
                                  )}
                                </div>
                                <span className="text-[10px] font-semibold text-[#0AA58F] group-hover:underline">
                                  View details →
                                </span>
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {(m.costResults ?? []).length > 0 && (
                      <div className="mt-3 space-y-2">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#667780]">
                          Estimated Costs (Not Guaranteed Final Bills)
                        </p>
                        {m.costResults!.map((c, idx) => (
                          <div key={`${c.treatmentName}-${idx}`} className="rounded-2xl border border-[#172B3A]/8 bg-[#F1F7FF]/80 p-3 text-xs">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-[#172B3A]">
                                {c.treatmentName} {c.hospitalName ? `• ${c.hospitalName}` : `• ${c.city}`}
                              </span>
                              {tierBadge(c.affordabilityTier)}
                            </div>
                            <p className="mt-1 text-sm font-bold text-[#087B70] tabular-nums">
                              {c.minimumCost != null && c.maximumCost != null
                                ? `${formatINR(c.minimumCost)} – ${formatINR(c.maximumCost)}`
                                : 'Pricing unavailable'}
                            </p>
                            <p className="text-[11px] text-[#667780]">
                              Room: {String(c.roomCategory).replace(/_/g, ' ')} • {c.scope.replace(/_/g, ' ')}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}

                    {(m.doctorResults ?? []).length > 0 && (
                      <div className="mt-3 grid gap-2 sm:grid-cols-2">
                        {m.doctorResults!.map((d) => (
                          <div key={d.id} className="rounded-2xl border border-[#172B3A]/8 bg-[#F6F3FF]/80 p-3 text-xs">
                            <p className="font-bold text-[#172B3A]">{d.fullName}</p>
                            <p className="font-medium text-[#6448BA]">{d.specialty}</p>
                            <p className="mt-0.5 text-[#667780]">
                              {d.city} • Fee: {formatINR(d.consultationFee)}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}

                    {(m.medicineResults ?? []).length > 0 && (
                      <div className="mt-3 space-y-1.5">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#667780]">
                          Medicine Price Comparison
                        </p>
                        {m.medicineResults!.map((med, i) => (
                          <div
                            key={`${med.brandName}-${i}`}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#172B3A]/8 bg-[#FCECF3]/50 p-2.5 text-xs"
                          >
                            <div>
                              <p className="font-bold text-[#172B3A]">{med.brandName}</p>
                              <p className="text-[#667780]">
                                {med.genericName} • {med.dosageForm} • {med.releaseType}
                              </p>
                            </div>
                            <div className="text-right">
                              <p className="font-bold text-[#087B70] tabular-nums">
                                {formatINR(med.price)} ({med.packSize} {med.packUnit})
                              </p>
                              {med.isEquivalent === false && (
                                <span className="text-[10px] font-semibold text-[#9A6012]">
                                  Not strictly equivalent
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {m.guidance && (m.guidance.nextSteps.length > 0 || (m.limitations ?? []).length > 0) && (
                      <div className="mt-3 rounded-2xl bg-[#EFFAF6] p-3 text-xs text-[#182B35]">
                        {m.guidance.nextSteps.length > 0 && (
                          <>
                            <p className="font-bold text-[#087B70]">Practical Next Steps</p>
                            <ul className="mt-1 list-disc space-y-0.5 pl-4">
                              {m.guidance.nextSteps.slice(0, 3).map((s) => (
                                <li key={s}>{s}</li>
                              ))}
                            </ul>
                          </>
                        )}
                        {(m.limitations ?? []).length > 0 && (
                          <p className="mt-2 text-[11px] text-[#667780]">
                            <strong>Limitations:</strong> {m.limitations!.join(' ')}
                          </p>
                        )}
                      </div>
                    )}

                    {m.role === 'assistant' && !m.streaming && (
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#172B3A]/8 pt-2 text-[11px] text-[#667780]">
                        <div className="flex flex-wrap items-center gap-2">
                          {m.model && <span>Model: {m.model}</span>}
                          {(m.sources ?? []).length > 0 && (
                            <span>Sources: {m.sources!.map((s) => s.name).slice(0, 2).join(', ')}</span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleCopy(m.id, m.content)}
                            className="inline-flex items-center gap-1 rounded-full bg-[#F1F5F6] px-2.5 py-1 font-semibold hover:bg-[#DDF8EE] hover:text-[#087B70] cursor-pointer"
                          >
                            {copiedId === m.id ? (
                              <>
                                <Check className="h-3 w-3" /> Copied
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" /> Copy
                              </>
                            )}
                          </button>
                          {lastUserPrompt && (
                            <button
                              type="button"
                              onClick={() => void sendMessage(lastUserPrompt)}
                              className="inline-flex items-center gap-1 rounded-full bg-[#F1F5F6] px-2.5 py-1 font-semibold hover:bg-[#DDF8EE] hover:text-[#087B70] cursor-pointer"
                            >
                              <RefreshCw className="h-3 w-3" /> Retry
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </GlassChatBubble>

                  {m.role === 'assistant' && !m.streaming && (m.followUpQuestions ?? []).length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {m.followUpQuestions!.slice(0, 2).map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => setInput(q)}
                          className="rounded-full border border-[#0AA58F]/20 bg-white/80 px-3 py-1 text-[11px] font-medium text-[#087B70] hover:bg-[#DDF8EE] cursor-pointer"
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
            {error && <ErrorState message={error} />}
            <div ref={bottomRef} />
          </div>

          {/* Composer */}
          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 border-t border-[#172B3A]/6 bg-white/80 p-3 backdrop-blur-md"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask in English, Hindi, or Hinglish..."
              className="min-w-0 flex-1 rounded-full border border-[#172B3A]/10 bg-white px-4 py-2.5 text-sm text-[#182B35] placeholder:text-[#899AA3] focus:border-[#0AA58F] focus:outline-none focus:ring-2 focus:ring-[#0AA58F]/15"
            />
            {isStreaming ? (
              <Button type="button" variant="danger" onClick={handleStop} aria-label="Stop generation">
                <Square className="h-4 w-4 fill-white" /> Stop
              </Button>
            ) : (
              <Button type="submit" disabled={!input.trim()}>
                <Send className="h-4 w-4" /> Send
              </Button>
            )}
          </form>
        </section>
      </div>

      {/* Complete Hospital Details Drawer inside Chat */}
      <GlassDrawer
        open={Boolean(selectedHospital)}
        onClose={() => setSelectedHospital(null)}
        title={selectedHospital?.name || 'Hospital Details'}
      >
        {selectedHospital && (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={selectedHospital.verificationStatus === 'VERIFIED' ? 'success' : 'warning'}>
                {selectedHospital.verificationStatus.replace(/_/g, ' ')}
              </Badge>
              <Badge tone="info">{selectedHospital.hospitalType.replace(/_/g, ' ')}</Badge>
              {selectedHospital.emergencyAvailable && <Badge tone="danger">24x7 Emergency</Badge>}
              {tierBadge(selectedHospital.affordabilityTier)}
            </div>

            {selectedHospital.estimatedMinCost != null && selectedHospital.estimatedMaxCost != null && (
              <div className="rounded-2xl border border-[#C8E7E5] bg-[#EFFAF6] p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#087B70]">
                  Estimated Cost Range
                </p>
                <p className="mt-1 text-2xl font-extrabold text-[#172B3A] tabular-nums">
                  {formatINR(selectedHospital.estimatedMinCost)} – {formatINR(selectedHospital.estimatedMaxCost)}
                </p>
                <p className="mt-1 text-xs text-[#667780]">
                  {selectedHospital.treatmentName || 'Listed procedure'}
                  {selectedHospital.roomCategory ? ` • ${selectedHospital.roomCategory.replace(/_/g, ' ')}` : ''}
                </p>
              </div>
            )}

            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#667780]">Address</p>
              <p className="mt-1 flex items-start gap-1.5 text-[#182B35]">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#0AA58F]" />
                <span>
                  {selectedHospital.address}
                  {selectedHospital.locality ? `, ${selectedHospital.locality}` : ''}, {selectedHospital.city}, {selectedHospital.state}
                </span>
              </p>
            </div>

            {selectedHospital.phone && (
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#667780]">Phone</p>
                <a
                  href={`tel:${selectedHospital.phone}`}
                  className="mt-1 inline-flex items-center gap-1.5 font-semibold text-[#087B70] hover:underline"
                >
                  <PhoneCall className="h-4 w-4" />
                  {selectedHospital.phone}
                </a>
              </div>
            )}

            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#667780]">Specialties</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {selectedHospital.specialties.length > 0 ? (
                  selectedHospital.specialties.map((s) => (
                    <Badge key={s} tone="teal">{s}</Badge>
                  ))
                ) : (
                  <span className="text-xs text-[#667780]">Not listed</span>
                )}
              </div>
            </div>

            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#667780]">Facilities</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {selectedHospital.facilities.length > 0 ? (
                  selectedHospital.facilities.map((f) => <Badge key={f}>{f}</Badge>)
                ) : (
                  <span className="text-xs text-[#667780]">Not listed</span>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-[#172B3A]/8 bg-[#F8FBFA] p-3 text-xs text-[#667780]">
              <p>
                <strong>Source:</strong> {selectedHospital.sourceName}
              </p>
              {selectedHospital.lastVerifiedAt && (
                <p className="mt-0.5">
                  <strong>Last Verified:</strong>{' '}
                  {new Date(selectedHospital.lastVerifiedAt).toLocaleDateString()}
                </p>
              )}
              {(selectedHospital.missingInformation ?? []).length > 0 && (
                <p className="mt-1.5">
                  <strong>Notes:</strong> {selectedHospital.missingInformation!.join(' • ')}
                </p>
              )}
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              <Button
                className="flex-1"
                onClick={() => {
                  const name = selectedHospital.name;
                  setSelectedHospital(null);
                  void sendMessage(`Tell me more about ${name}, its facilities, estimated costs, and what I should confirm before visiting.`);
                }}
              >
                <Sparkles className="h-4 w-4" /> Ask AI About This
              </Button>
              {selectedHospital.directionsUrl && (
                <a
                  href={selectedHospital.directionsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-1 rounded-full border border-[#172B3A]/10 bg-white px-4 py-2.5 text-sm font-semibold text-[#172B3A] hover:bg-[#EFFAF6]"
                >
                  Directions ↗
                </a>
              )}
            </div>
          </div>
        )}
      </GlassDrawer>
    </PatientLayout>
  );
}
