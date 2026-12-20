import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  CalendarPlus,
  FileText,
  FolderOpen,
  MessageSquareText,
  MoreVertical,
  Plus,
  Send,
  Trash2,
} from 'lucide-react';
import type { ConversationMessage, ConversationSummary, SpecialtySuggestion } from '@medonly/shared-types';
import { apiRequest } from '../../services/api';
import { PatientLayout } from '../../components/layout/Layouts';
import { Badge, ErrorState } from '../../components/ui';

const PROMPT_CARDS = [
  {
    icon: MessageSquareText,
    label: 'How can I consult a doctor online?',
    prompt: 'How can I consult a doctor online and what specialty should I choose?',
  },
  {
    icon: FileText,
    label: 'How do I manage my appointments?',
    prompt: 'How do I prepare for and manage my upcoming medical appointments?',
  },
  {
    icon: CalendarPlus,
    label: 'How do I check doctor availability?',
    prompt: 'What questions should I ask when checking doctor availability and fees?',
  },
  {
    icon: FolderOpen,
    label: 'Where can I view my medical records?',
    prompt: 'Explain what a Complete Blood Count (CBC) report checks and how to organize medical records.',
  },
];

export function AssistantPage() {
  const [params] = useSearchParams();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [input, setInput] = useState(params.get('q') || '');
  const [error, setError] = useState('');
  const [showHistory, setShowHistory] = useState(false);

  useEffect(() => {
    const q = searchParams.get('q');
    if (q) setInput(q);
  }, [searchParams]);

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
    enabled: Boolean(activeId),
  });

  const sendMutation = useMutation({
    mutationFn: (message: string) =>
      apiRequest<{
        conversationId: string;
        answer: string;
        suggestedSpecialties: SpecialtySuggestion[];
      }>('/ai/chat', {
        method: 'POST',
        body: JSON.stringify({ conversationId: activeId ?? undefined, message }),
      }),
    onSuccess: (data) => {
      setError('');
      setInput('');
      setActiveId(data.conversationId);
      void queryClient.invalidateQueries({ queryKey: ['ai-conversations'] });
      void queryClient.invalidateQueries({ queryKey: ['ai-conversation', data.conversationId] });
    },
    onError: (err) => {
      setError(err instanceof Error ? err.message : 'AI assistant request failed.');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiRequest(`/ai/conversations/${id}`, { method: 'DELETE' }),
    onSuccess: (_d, deletedId) => {
      if (activeId === deletedId) setActiveId(null);
      void queryClient.invalidateQueries({ queryKey: ['ai-conversations'] });
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    sendMutation.mutate(input.trim());
  };

  const messages = activeConv.data?.messages ?? [];

  return (
    <PatientLayout fullBleed>
      <div className="grid gap-4 lg:grid-cols-[1fr_270px]">
        {/* Main AI Assistant Panel matching Screen 2 */}
        <div className="sage-ai-gradient relative flex min-h-[calc(100vh-140px)] flex-col overflow-hidden rounded-[34px] border border-white/60 p-5 shadow-[0_24px_48px_-20px_rgba(45,66,46,0.38)] sm:p-7">
          {/* Top circular translucent buttons */}
          <div className="relative z-10 flex items-center justify-between">
            <button
              type="button"
              onClick={() => (activeId ? setActiveId(null) : navigate('/patient/dashboard'))}
              aria-label="Back"
              className="flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-white/18 text-white backdrop-blur-md hover:bg-white/30 transition-colors cursor-pointer"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-2">
              {activeId && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveId(null);
                    setError('');
                  }}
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
            <div className="relative z-20 mt-3 rounded-2xl border border-white/60 bg-white/90 p-3 backdrop-blur-lg lg:hidden">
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

          {/* Body: Hero Orb & 2x2 Frosted Prompt Grid when idle, Chat Thread when active */}
          <div className="relative z-10 flex flex-1 flex-col justify-between pt-5">
            {messages.length === 0 ? (
              <>
                <div className="mx-auto w-full max-w-xl text-left">
                  <h1 className="text-[32px] font-semibold leading-tight tracking-tight text-white sm:text-[38px]">
                    How can I help you?
                  </h1>
                  <p className="mt-2 max-w-md text-sm leading-relaxed text-white/85">
                    Get instant insights powered by AI - simple, fast, reliable. Navigation support
                    only, not a diagnosis. Emergency? Call 108 or 112.
                  </p>
                </div>

                {/* Centerpiece Glossy 3D Sage Glass Torus Orb */}
                <div className="my-5 flex items-center justify-center">
                  <div className="relative flex h-56 w-56 items-center justify-center sm:h-64 sm:w-64">
                    <div className="absolute inset-3 rounded-full bg-white/20 blur-2xl" />
                    <img
                      src="/images/ai-orb.jpg"
                      alt="AI Health Assistant orb"
                      className="animate-orb-float relative z-10 h-full w-full rounded-full object-cover shadow-[0_18px_40px_-16px_rgba(40,60,40,0.35)]"
                      style={{
                        maskImage: 'radial-gradient(circle, black 64%, transparent 98%)',
                        WebkitMaskImage: 'radial-gradient(circle, black 64%, transparent 98%)',
                      }}
                    />
                  </div>
                </div>

                {/* 2x2 Frosted Quick Prompt Cards matching Screen 2 */}
                <div className="mx-auto grid w-full max-w-xl grid-cols-2 gap-3 pb-4">
                  {PROMPT_CARDS.map((card) => {
                    const Icon = card.icon;
                    return (
                      <button
                        key={card.label}
                        type="button"
                        onClick={() => setInput(card.prompt)}
                        className="glass-prompt-card group flex min-h-[124px] flex-col justify-between rounded-[24px] p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:bg-white/85 cursor-pointer"
                      >
                        <div className="flex w-full items-start justify-between">
                          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#6E8967] text-white shadow-xs">
                            <Icon className="h-[18px] w-[18px]" />
                          </span>
                          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#141B16] shadow-xs transition-transform group-hover:scale-105">
                            <ArrowUpRight className="h-4 w-4" />
                          </span>
                        </div>
                        <p className="mt-4 text-[13px] font-semibold leading-snug text-[#141B16] sm:text-sm">
                          {card.label}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col space-y-3.5 overflow-y-auto pb-5">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-[22px] px-4 py-3 text-sm shadow-sm ${
                        m.role === 'user'
                          ? 'bg-[#0B0D0C] text-white'
                          : m.safetyMetadata?.level === 'EMERGENCY'
                            ? 'border border-[#F3C6C9] bg-[#FCE8E9] text-[#9E2D34]'
                            : 'glass-surface text-[#141B16]'
                      }`}
                    >
                      {m.safetyMetadata?.level === 'EMERGENCY' && (
                        <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold">
                          <AlertTriangle className="h-4 w-4" />
                          Emergency Guidance
                        </div>
                      )}
                      <p className="whitespace-pre-wrap leading-relaxed">{m.content}</p>
                      {(m.suggestedSpecialties ?? []).length > 0 && (
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {m.suggestedSpecialties!.map((s) => (
                            <Badge key={s.specialty} tone="sage">
                              {s.specialty}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {error && (
              <div className="mx-auto mb-3 w-full max-w-xl">
                <ErrorState message={error} />
              </div>
            )}

            {/* Solid Black Bottom Pill Input Bar matching Screen 2 */}
            <form
              onSubmit={handleSubmit}
              className="mx-auto flex w-full max-w-xl items-center gap-2 rounded-full bg-[#0B0D0C] py-2 pl-5 pr-2.5 shadow-[0_14px_30px_-10px_rgba(11,13,12,0.55)]"
            >
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask anything..."
                className="min-w-0 flex-1 bg-transparent py-2 text-sm text-white placeholder:text-white/55 focus:outline-none"
              />
              <button
                type="submit"
                disabled={sendMutation.isPending}
                aria-label="Send message"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/12 text-white hover:bg-white/25 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <Send className="h-[18px] w-[18px]" />
              </button>
            </form>
          </div>
        </div>

        {/* Desktop Conversation History Rail */}
        <aside className="glass-surface hidden flex-col rounded-[28px] p-4 shadow-xs lg:flex">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wider text-[#5F6B62]">History</p>
            <button
              type="button"
              onClick={() => {
                setActiveId(null);
                setError('');
              }}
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
                Start a chat on the left for specialty navigation.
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
                      : 'bg-white/70 text-[#141B16] hover:bg-white'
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

          <div className="mt-auto pt-4">
            <div className="rounded-2xl bg-[#EFF3EE] p-3 text-[11px] leading-relaxed text-[#5F6B62]">
              <p className="font-bold text-[#3F553B]">Safety Notice</p>
              <p className="mt-1">
                Emergency symptoms trigger immediate safety alerts. Live replies require an LLM key
                on the AI service.
              </p>
            </div>
          </div>
        </aside>
      </div>
    </PatientLayout>
  );
}
