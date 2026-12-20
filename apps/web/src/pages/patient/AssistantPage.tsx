import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Bot, Plus, Send, Trash2 } from 'lucide-react';
import type { ConversationMessage, ConversationSummary, SpecialtySuggestion } from '@medonly/shared-types';
import { apiRequest } from '../../services/api';
import { PatientLayout } from '../../components/layout/Layouts';
import { Badge, Button, Card, ErrorState, PageHeader } from '../../components/ui';

const SUGGESTED_PROMPTS = [
  'What specialty should I consult for frequent headaches?',
  'Explain what a Complete Blood Count (CBC) test checks.',
  'What questions should I ask my doctor before cataract surgery?',
];

export function AssistantPage() {
  const queryClient = useQueryClient();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [error, setError] = useState('');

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
    <PatientLayout>
      <PageHeader
        title="AI Healthcare Assistant"
        subtitle="Healthcare navigation & terminology support — not a medical diagnosis. Emergency? Call 108 or 112."
        action={
          <Button variant="secondary" size="sm" onClick={() => { setActiveId(null); setError(''); }}>
            <Plus className="h-4 w-4" />
            New Chat
          </Button>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
        <Card className="p-3">
          <p className="mb-2 px-2 text-xs font-semibold uppercase tracking-wide text-[#64748B]">
            Conversation History
          </p>
          {(convList.data?.items ?? []).length === 0 ? (
            <p className="px-2 py-4 text-xs text-[#64748B]">No saved conversations yet.</p>
          ) : (
            <ul className="space-y-1">
              {convList.data!.items.map((c) => (
                <li
                  key={c.id}
                  className={`flex items-center justify-between rounded-lg px-2.5 py-2 text-xs ${
                    activeId === c.id ? 'bg-[#E8F7F4] text-[#0F766E]' : 'text-[#172B35] hover:bg-[#F8FAFC]'
                  }`}
                >
                  <button
                    onClick={() => setActiveId(c.id)}
                    className="min-w-0 flex-1 truncate text-left font-medium cursor-pointer"
                  >
                    {c.title}
                  </button>
                  <button
                    onClick={() => deleteMutation.mutate(c.id)}
                    className="ml-2 text-[#94A3B8] hover:text-[#DC2626] cursor-pointer"
                    aria-label="Delete conversation"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="flex min-h-[480px] flex-col p-0">
          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            {messages.length === 0 && (
              <div className="space-y-4 py-6">
                <div className="flex items-start gap-3">
                  <div className="rounded-lg bg-[#E8F7F4] p-2 text-[#0D9488]">
                    <Bot className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-[#172B35]">
                      How can I help you navigate healthcare today?
                    </p>
                    <p className="mt-1 text-xs text-[#64748B]">
                      Ask in English or Hinglish. Emergency symptoms are flagged immediately by a
                      deterministic safety check. Live chat requires an LLM provider key on the AI
                      service.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {SUGGESTED_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => setInput(prompt)}
                      className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs text-[#172B35] hover:border-[#0D9488] cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m) => (
              <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[85%] rounded-xl px-4 py-3 text-sm ${
                    m.role === 'user'
                      ? 'bg-[#0D9488] text-white'
                      : m.safetyMetadata?.level === 'EMERGENCY'
                        ? 'border border-[#FCA5A5] bg-[#FEF2F2] text-[#991B1B]'
                        : 'border border-[#E2E8F0] bg-[#F8FAFC] text-[#172B35]'
                  }`}
                >
                  {m.safetyMetadata?.level === 'EMERGENCY' && (
                    <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold">
                      <AlertTriangle className="h-4 w-4" />
                      Emergency Guidance
                    </div>
                  )}
                  <p className="whitespace-pre-wrap">{m.content}</p>
                  {(m.suggestedSpecialties ?? []).length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {m.suggestedSpecialties!.map((s) => (
                        <Badge key={s.specialty} tone="teal">{s.specialty}</Badge>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {error && <ErrorState message={error} />}
          </div>

          <form onSubmit={handleSubmit} className="flex gap-2 border-t border-[#E2E8F0] p-3">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Describe your question or symptoms (English or Hinglish)..."
              className="flex-1 rounded-lg border border-[#E2E8F0] px-3.5 py-2.5 text-sm focus:border-[#0D9488] focus:outline-none"
            />
            <Button type="submit" loading={sendMutation.isPending}>
              <Send className="h-4 w-4" />
              Send
            </Button>
          </form>
        </Card>
      </div>
    </PatientLayout>
  );
}
