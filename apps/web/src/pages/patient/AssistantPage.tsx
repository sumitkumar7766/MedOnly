import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  Building2,
  Calculator,
  CalendarPlus,
  Check,
  Copy,
  FileSearch,
  MapPin,
  MoreVertical,
  PhoneCall,
  Pill,
  Plus,
  RefreshCw,
  Send,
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
import { Badge, ErrorState, formatINR } from '../../components/ui';

const PRIMARY_PROMPTS = [
  {
    icon: Building2,
    label: 'Help me find an affordable hospital.',
    prompt: 'Help me find an affordable hospital in Indore for orthopedic care.',
  },
  {
    icon: Stethoscope,
    label: 'Which specialist should I consider?',
    prompt: 'Mujhe 2 din se pet mein pain ho raha hai. Which specialist should I consider?',
  },
  {
    icon: Calculator,
    label: 'Estimate my treatment expenses.',
    prompt: 'Estimate treatment expenses for cataract surgery in Indore.',
  },
  {
    icon: FileSearch,
    label: 'Explain my medical bill.',
    prompt: 'Explain my latest uploaded medical bill and highlight any flagged items.',
  },
];

const SECONDARY_PROMPTS = [
  { icon: Building2, label: 'Compare hospitals in my city.', prompt: 'Compare hospitals in Indore.' },
  { icon: Pill, label: 'Compare medicine prices.', prompt: 'Compare medicine prices for Paracetamol 500mg.' },
  {
    icon: CalendarPlus,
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
}

function tierBadge(tier?: string) {
  if (tier === 'MORE_AFFORDABLE') return <Badge tone="success">More affordable</Badge>;
  if (tier === 'MID_RANGE') return <Badge tone="sage">Mid-range</Badge>;
  if (tier === 'HIGHER_ESTIMATED_COST') return <Badge tone="warning">Higher est. cost</Badge>;
  return null;
}

export function AssistantPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [activeId, setActiveId] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [city, setCity] = useState('');
  const [error, setError] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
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
      setTimeout(() => setCopiedId(null), 1800);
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

    const userMsgId = `tmp-u-${Date.now()}`;
    const assistantMsgId = `tmp-a-${Date.now()}`;
    setLocalMessages((prev) => [
      ...prev,
      { id: userMsgId, role: 'user', content: trimmed },
      { id: assistantMsgId, role: 'assistant', content: '', streaming: true },
    ]);

    const controller = new AbortController();
    abortRef.current = controller;
    setIsStreaming(true);

    let resolvedConversationId = activeId ?? undefined;

    try {
      await streamAiChat(
        {
          message: trimmed,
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
            setLocalMessages((prev) => prev.filter((m) => m.id !== assistantMsgId || m.content.trim().length > 0));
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
    <PatientLayout fullBleed>
      <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
        {/* Main AI Assistant Panel */}
        <div className="sage-ai-gradient relative flex min-h-[calc(100vh-140px)] flex-col overflow-hidden rounded-[34px] border border-white/60 p-5 shadow-[0_24px_48px_-20px_rgba(45,66,46,0.38)] sm:p-7">
          {/* Top Bar */}
          <div className="relative z-10 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => (localMessages.length > 0 ? handleNewChat() : navigate('/patient/dashboard'))}
              aria-label="Back"
              className="flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-white/18 text-white backdrop-blur-md hover:bg-white/30 transition-colors cursor-pointer"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>

            <div className="flex flex-wrap items-center justify-end gap-2">
              {aiStatus && (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold backdrop-blur-md ${
                    aiStatus.llmConfigured
                      ? 'border-white/30 bg-white/18 text-white'
                      : 'border-[#F0D59E]/60 bg-[#FCF6E9]/90 text-[#8F5B10]'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      aiStatus.llmConfigured ? 'bg-[#D7F5D3]' : 'bg-[#B9781A]'
                    }`}
                  />
                  {aiStatus.llmConfigured
                    ? `OpenRouter • ${aiStatus.model?.split('/').pop() || 'Ready'}`
                    : 'OpenRouter Key Not Configured'}
                </span>
              )}
              {localMessages.length > 0 && (
                <button
                  type="button"
                  onClick={handleNewChat}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/18 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur-md hover:bg-white/30 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  New Chat
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowHistory((v) => !v)}
                aria-label="Conversation options"
                className="flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-white/18 text-white backdrop-blur-md hover:bg-white/30 transition-colors cursor-pointer lg:hidden"
              >
                <MoreVertical className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Mobile History Drawer */}
          {showHistory && (
            <div className="relative z-20 mt-3 rounded-2xl border border-white/60 bg-white/95 p-3 backdrop-blur-lg lg:hidden">
              <p className="mb-2 px-1 text-[11px] font-bold uppercase tracking-wider text-[#5F6B62]">
                Conversation History
              </p>
              {(convList.data?.items ?? []).length === 0 ? (
                <p className="px-1 py-2 text-xs text-[#5F6B62]">No saved conversations yet.</p>
              ) : (
                <ul className="space-y-1">
                  {convList.data!.items.map((c) => (
                    <li
                      key={c.id}
                      className="flex items-center justify-between rounded-xl px-2.5 py-1.5 text-xs hover:bg-[#E4ECE2]"
                    >
                      <button
                        onClick={() => {
                          setActiveId(c.id);
                          setShowHistory(false);
                        }}
                        className="truncate text-left font-medium text-[#141B16] cursor-pointer"
                      >
                        {c.title}
                      </button>
                      <button
                        onClick={() => deleteMutation.mutate(c.id)}
                        className="ml-2 text-[#8A958D] hover:text-[#C9444B] cursor-pointer"
                        aria-label="Delete conversation"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* Active Context Memory Pills */}
          {(liveContext.city || liveContext.specialty || liveContext.treatment || liveContext.budgetMax) && (
            <div className="relative z-10 mt-3 flex flex-wrap gap-1.5">
              {liveContext.city && (
                <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-sm">
                  <MapPin className="h-3 w-3" /> {liveContext.city}
                </span>
              )}
              {liveContext.specialty && (
                <span className="rounded-full bg-white/20 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-sm">
                  {liveContext.specialty}
                </span>
              )}
              {liveContext.treatment && (
                <span className="rounded-full bg-white/20 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-sm">
                  {liveContext.treatment}
                </span>
              )}
              {liveContext.budgetMax && (
                <span className="rounded-full bg-white/20 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-sm">
                  Budget ≤ {formatINR(liveContext.budgetMax)}
                </span>
              )}
            </div>
          )}

          {/* Body */}
          <div className="relative z-10 flex flex-1 flex-col justify-between pt-4">
            {localMessages.length === 0 ? (
              <>
                <div className="mx-auto w-full max-w-2xl text-left">
                  <h1 className="text-[30px] font-semibold leading-tight tracking-tight text-white sm:text-[36px]">
                    Your healthcare journey starts here.
                  </h1>
                  <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/85">
                    Tell me what healthcare help you need. I&apos;ll help you understand your options
                    and compare available information — in English, Hindi, or Hinglish.
                  </p>
                </div>

                {/* Centerpiece 3D Sage Glass Torus Orb */}
                <div className="my-4 flex items-center justify-center">
                  <div className="relative flex h-44 w-44 items-center justify-center sm:h-52 sm:w-52">
                    <div className="absolute inset-3 rounded-full bg-white/20 blur-2xl" />
                    <img
                      src="/images/ai-orb.jpg"
                      alt="MedOnly AI Health Guide orb"
                      className="animate-orb-float relative z-10 h-full w-full rounded-full object-cover shadow-[0_18px_40px_-16px_rgba(40,60,40,0.35)]"
                      style={{
                        maskImage: 'radial-gradient(circle, black 64%, transparent 98%)',
                        WebkitMaskImage: 'radial-gradient(circle, black 64%, transparent 98%)',
                      }}
                    />
                  </div>
                </div>

                {/* 2x2 Frosted Prompt Cards */}
                <div className="mx-auto grid w-full max-w-2xl grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {PRIMARY_PROMPTS.map((card) => {
                    const Icon = card.icon;
                    return (
                      <button
                        key={card.label}
                        type="button"
                        onClick={() => void sendMessage(card.prompt)}
                        className="glass-prompt-card group flex min-h-[104px] flex-col justify-between rounded-[24px] p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:bg-white/88 cursor-pointer"
                      >
                        <div className="flex w-full items-start justify-between">
                          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#6E8967] text-white shadow-xs">
                            <Icon className="h-[17px] w-[17px]" />
                          </span>
                          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#141B16] shadow-xs transition-transform group-hover:scale-105">
                            <ArrowUpRight className="h-4 w-4" />
                          </span>
                        </div>
                        <p className="mt-3 text-[13px] font-semibold leading-snug text-[#141B16]">
                          {card.label}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {/* Additional 3 suggested prompts */}
                <div className="mx-auto mt-3 flex w-full max-w-2xl flex-wrap gap-2 pb-4">
                  {SECONDARY_PROMPTS.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => void sendMessage(p.prompt)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/50 bg-white/75 px-3.5 py-1.5 text-xs font-semibold text-[#141B16] backdrop-blur-sm hover:bg-white cursor-pointer"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col space-y-4 overflow-y-auto pb-5">
                {localMessages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`w-fit max-w-[92%] rounded-[24px] px-4 py-3.5 text-sm shadow-sm sm:max-w-[85%] ${
                        m.role === 'user'
                          ? 'bg-[#0B0D0C] text-white'
                          : m.emergency || m.safetyMetadata?.level === 'EMERGENCY'
                            ? 'border border-[#F3C6C9] bg-[#FCE8E9] text-[#9E2D34]'
                            : 'bg-white/94 text-[#141B16] backdrop-blur-md'
                      }`}
                    >
                      {(m.emergency || m.safetyMetadata?.level === 'EMERGENCY') && (
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#9E2D34]/10 px-3 py-2 text-xs font-bold text-[#9E2D34]">
                          <span className="inline-flex items-center gap-1.5">
                            <AlertTriangle className="h-4 w-4" />
                            Emergency Safety Alert
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <PhoneCall className="h-3.5 w-3.5" /> Call 112 / 108 (India)
                          </span>
                        </div>
                      )}

                      {m.safetyMetadata?.level === 'URGENT' && (
                        <div className="mb-2 flex items-center gap-1.5 rounded-xl bg-[#FCF6E9] px-3 py-1.5 text-xs font-semibold text-[#8F5B10]">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Prompt doctor evaluation recommended today.
                        </div>
                      )}

                      <p className="whitespace-pre-wrap leading-relaxed">
                        {m.content || (m.streaming ? 'Thinking...' : '')}
                        {m.streaming && (
                          <span className="ml-1 inline-block h-3.5 w-1.5 animate-pulse rounded-sm bg-[#6E8967]" />
                        )}
                      </p>

                      {/* Suggested Specialties */}
                      {(m.suggestedSpecialties ?? []).length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {m.suggestedSpecialties!.map((s) => (
                            <Badge key={s.specialty} tone={s.urgencyHint === 'EMERGENCY' ? 'danger' : 'sage'}>
                              {s.specialty}
                            </Badge>
                          ))}
                        </div>
                      )}

                      {/* Hospital Cards */}
                      {(m.hospitalResults ?? []).length > 0 && (
                        <div className="mt-3 space-y-2">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-[#5F6B62]">
                            Hospital Options (MedOnly Records)
                          </p>
                          <div className="grid gap-2 sm:grid-cols-2">
                            {m.hospitalResults!.map((h) => (
                              <div
                                key={h.id}
                                className="rounded-2xl border border-[#DCE4DA] bg-[#F5F8F4] p-3 text-xs"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <p className="font-bold text-[#141B16]">{h.name}</p>
                                  {tierBadge(h.affordabilityTier)}
                                </div>
                                <p className="mt-0.5 text-[#5F6B62]">
                                  {h.city}, {h.state} • {h.hospitalType.replace(/_/g, ' ')}
                                </p>
                                {h.estimatedMinCost != null && h.estimatedMaxCost != null && (
                                  <p className="mt-1.5 font-semibold text-[#556E4F]">
                                    Est. {formatINR(h.estimatedMinCost)} – {formatINR(h.estimatedMaxCost)}
                                    {h.treatmentName ? ` (${h.treatmentName})` : ''}
                                  </p>
                                )}
                                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                                  <Badge tone={h.verificationStatus === 'VERIFIED' ? 'success' : 'warning'}>
                                    {h.verificationStatus.replace(/_/g, ' ')}
                                  </Badge>
                                  {h.directionsUrl && (
                                    <a
                                      href={h.directionsUrl}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="font-semibold text-[#556E4F] hover:underline"
                                    >
                                      Directions ↗
                                    </a>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Cost Comparison Cards */}
                      {(m.costResults ?? []).length > 0 && (
                        <div className="mt-3 space-y-2">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-[#5F6B62]">
                            Cost Estimates (Not Guaranteed Final Bills)
                          </p>
                          <div className="grid gap-2">
                            {m.costResults!.map((c, idx) => (
                              <div
                                key={`${c.treatmentName}-${idx}`}
                                className="rounded-2xl border border-[#DCE4DA] bg-[#F5F8F4] p-3 text-xs"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-bold text-[#141B16]">
                                    {c.treatmentName} {c.hospitalName ? `• ${c.hospitalName}` : `• ${c.city}`}
                                  </span>
                                  {tierBadge(c.affordabilityTier)}
                                </div>
                                <p className="mt-1 text-sm font-bold text-[#556E4F]">
                                  {c.minimumCost != null && c.maximumCost != null
                                    ? `${formatINR(c.minimumCost)} – ${formatINR(c.maximumCost)}`
                                    : 'Pricing unavailable'}
                                </p>
                                <p className="text-[11px] text-[#5F6B62]">
                                  Room: {String(c.roomCategory).replace(/_/g, ' ')} • Scope: {c.scope.replace(/_/g, ' ')}
                                </p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Doctor Cards */}
                      {(m.doctorResults ?? []).length > 0 && (
                        <div className="mt-3 grid gap-2 sm:grid-cols-2">
                          {m.doctorResults!.map((d) => (
                            <div
                              key={d.id}
                              className="rounded-2xl border border-[#DCE4DA] bg-[#F5F8F4] p-3 text-xs"
                            >
                              <p className="font-bold text-[#141B16]">{d.fullName}</p>
                              <p className="text-[#556E4F]">{d.specialty}</p>
                              <p className="mt-1 text-[#5F6B62]">
                                {d.city} • Fee: {formatINR(d.consultationFee)}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Medicine Cards */}
                      {(m.medicineResults ?? []).length > 0 && (
                        <div className="mt-3 space-y-1.5">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-[#5F6B62]">
                            Medicine Catalog Comparison
                          </p>
                          {m.medicineResults!.map((med, i) => (
                            <div
                              key={`${med.brandName}-${i}`}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#DCE4DA] bg-[#F5F8F4] p-2.5 text-xs"
                            >
                              <div>
                                <p className="font-bold text-[#141B16]">{med.brandName}</p>
                                <p className="text-[#5F6B62]">
                                  {med.genericName} • {med.dosageForm} • {med.releaseType}
                                </p>
                              </div>
                              <div className="text-right">
                                <p className="font-bold text-[#556E4F]">
                                  {formatINR(med.price)} ({med.packSize} {med.packUnit})
                                </p>
                                {med.isEquivalent === false && (
                                  <span className="text-[10px] font-semibold text-[#8F5B10]">
                                    Not strictly equivalent
                                  </span>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Structured Guidance */}
                      {m.guidance && (m.guidance.nextSteps.length > 0 || m.guidance.considerations.length > 0) && (
                        <div className="mt-3 rounded-2xl bg-[#EFF3EE] p-3 text-xs text-[#3C463E]">
                          {m.guidance.nextSteps.length > 0 && (
                            <>
                              <p className="font-bold text-[#141B16]">Suggested Next Steps</p>
                              <ul className="mt-1 list-disc space-y-0.5 pl-4">
                                {m.guidance.nextSteps.slice(0, 3).map((step) => (
                                  <li key={step}>{step}</li>
                                ))}
                              </ul>
                            </>
                          )}
                          {(m.limitations ?? []).length > 0 && (
                            <p className="mt-2 text-[11px] text-[#5F6B62]">
                              <strong>Limitations:</strong> {m.limitations!.join(' ')}
                            </p>
                          )}
                        </div>
                      )}

                      {/* Sources + Model + Actions */}
                      {m.role === 'assistant' && !m.streaming && (
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#E4ECE2] pt-2 text-[11px] text-[#5F6B62]">
                          <div className="flex flex-wrap items-center gap-2">
                            {m.model && <span className="font-medium">Model: {m.model}</span>}
                            {(m.sources ?? []).length > 0 && (
                              <span>
                                Sources: {m.sources!.map((s) => s.name).slice(0, 2).join(', ')}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => void handleCopy(m.id, m.content)}
                              className="inline-flex items-center gap-1 rounded-full bg-[#EFF3EE] px-2.5 py-1 font-semibold hover:bg-[#DCE6D9] cursor-pointer"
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
                                className="inline-flex items-center gap-1 rounded-full bg-[#EFF3EE] px-2.5 py-1 font-semibold hover:bg-[#DCE6D9] cursor-pointer"
                              >
                                <RefreshCw className="h-3 w-3" /> Retry
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Follow-up Question Chips */}
                    {m.role === 'assistant' && !m.streaming && (m.followUpQuestions ?? []).length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {m.followUpQuestions!.slice(0, 2).map((q) => (
                          <button
                            key={q}
                            type="button"
                            onClick={() => setInput(q)}
                            className="rounded-full border border-white/40 bg-white/75 px-3 py-1 text-[11px] font-medium text-[#141B16] hover:bg-white cursor-pointer"
                          >
                            {q}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
                <div ref={bottomRef} />
              </div>
            )}

            {error && (
              <div className="mx-auto mb-3 w-full max-w-2xl">
                <ErrorState message={error} />
              </div>
            )}

            {/* City hint + Solid Black Input Bar */}
            <div className="mx-auto w-full max-w-2xl space-y-2">
              <div className="flex items-center gap-2">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-white/22 px-3 py-1 text-xs text-white backdrop-blur-sm">
                  <MapPin className="h-3.5 w-3.5" />
                  <input
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="City (optional, e.g. Indore)"
                    className="w-40 bg-transparent text-xs text-white placeholder:text-white/70 focus:outline-none"
                  />
                </div>
                <span className="text-[11px] text-white/75">
                  Guide only — final decisions stay with you &amp; your doctor.
                </span>
              </div>

              <form
                onSubmit={handleSubmit}
                className="flex items-center gap-2 rounded-full bg-[#0B0D0C] py-2 pl-5 pr-2.5 shadow-[0_14px_30px_-10px_rgba(11,13,12,0.55)]"
              >
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask in English, Hindi, or Hinglish..."
                  className="min-w-0 flex-1 bg-transparent py-2 text-sm text-white placeholder:text-white/55 focus:outline-none"
                />
                {isStreaming ? (
                  <button
                    type="button"
                    onClick={handleStop}
                    aria-label="Stop generation"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/20 text-white hover:bg-white/30 cursor-pointer"
                  >
                    <Square className="h-4 w-4 fill-white" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={!input.trim()}
                    aria-label="Send message"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/14 text-white hover:bg-white/25 disabled:opacity-45 transition-colors cursor-pointer"
                  >
                    <Send className="h-[18px] w-[18px]" />
                  </button>
                )}
              </form>
            </div>
          </div>
        </div>

        {/* Desktop Conversation History Rail */}
        <aside className="glass-surface hidden flex-col rounded-[28px] p-4 shadow-xs lg:flex">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wider text-[#5F6B62]">History</p>
            <button
              type="button"
              onClick={handleNewChat}
              className="inline-flex items-center gap-1 rounded-full bg-[#DCE6D9] px-2.5 py-1 text-[11px] font-semibold text-[#3F553B] hover:bg-[#CEDCCE] cursor-pointer"
            >
              <Plus className="h-3 w-3" />
              New
            </button>
          </div>

          {(convList.data?.items ?? []).length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#C5D1C2] p-4 text-center">
              <p className="text-xs font-medium text-[#5F6B62]">No saved conversations yet.</p>
              <p className="mt-1 text-[11px] text-[#8A958D]">
                Start a chat on the left to compare hospitals, costs, bills, or medicines.
              </p>
            </div>
          ) : (
            <ul className="space-y-1.5 overflow-y-auto">
              {convList.data!.items.map((c) => (
                <li
                  key={c.id}
                  className={`flex items-center justify-between rounded-2xl px-3 py-2.5 text-xs transition-colors ${
                    activeId === c.id
                      ? 'bg-[#6E8967] text-white'
                      : 'bg-white/75 text-[#141B16] hover:bg-white'
                  }`}
                >
                  <button
                    onClick={() => setActiveId(c.id)}
                    className="min-w-0 flex-1 truncate text-left font-semibold cursor-pointer"
                  >
                    {c.title}
                  </button>
                  <button
                    onClick={() => deleteMutation.mutate(c.id)}
                    className={`ml-2 cursor-pointer ${
                      activeId === c.id
                        ? 'text-white/75 hover:text-white'
                        : 'text-[#8A958D] hover:text-[#C9444B]'
                    }`}
                    aria-label="Delete conversation"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-auto space-y-2.5 pt-4">
            <div className="rounded-2xl bg-[#EFF3EE] p-3 text-[11px] leading-relaxed text-[#5F6B62]">
              <p className="font-bold text-[#3F553B]">AI Safety &amp; Autonomy</p>
              <p className="mt-1">
                MedOnly AI guides, explains, and compares verified backend records. It never
                diagnoses, prescribes, or chooses on your behalf. Emergency? Call 112 / 108.
              </p>
            </div>
            {aiStatus && (
              <div className="rounded-2xl border border-[#DCE4DA] bg-white/80 p-3 text-[11px] text-[#5F6B62]">
                <p className="font-bold text-[#141B16]">Provider Status</p>
                <p className="mt-0.5">
                  Provider: <strong className="uppercase">{aiStatus.provider}</strong>
                </p>
                <p className="truncate">
                  Model: {aiStatus.llmConfigured ? aiStatus.model : 'Not configured'}
                </p>
                <p className="mt-1 text-[10px] text-[#8A958D]">
                  {aiStatus.toolsEnabled.length} approved backend tools enabled
                </p>
              </div>
            )}
          </div>
        </aside>
      </div>
    </PatientLayout>
  );
}
