import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  Bot,
  CheckCircle2,
  ClipboardCheck,
  FileSearch,
  RefreshCw,
  Send,
  ShieldAlert,
} from 'lucide-react';
import { apiRequest } from '../../services/api';
import { AdminLayout } from '../../components/layout/Layouts';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  LoadingState,
  PageHeader,
  Select,
  StatCard,
} from '../../components/ui';

// ============================================================================
// 1. VERIFICATION QUEUE
// ============================================================================
interface VerificationQueueData {
  hospitals: Array<{ id: string; name: string; city: string; status: string }>;
  doctors: Array<{ id: string; name: string; specialty: string; status: string }>;
  pricing: Array<{ id: string; label: string; range: string; status: string }>;
  medicines: Array<{ id: string; name: string; generic: string; status: string }>;
}

export function AdminVerificationQueuePage() {
  const qc = useQueryClient();
  const [msg, setMsg] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ['admin-verification-queue'],
    queryFn: () => apiRequest<VerificationQueueData>('/admin/verification-queue'),
  });

  const verify = useMutation({
    mutationFn: ({ url }: { url: string }) =>
      apiRequest(url, { method: 'POST', body: JSON.stringify({ status: 'VERIFIED' }) }),
    onSuccess: () => {
      setMsg('Record marked as VERIFIED and logged to audit trail.');
      void qc.invalidateQueries({ queryKey: ['admin-verification-queue'] });
      void qc.invalidateQueries({ queryKey: ['admin-dashboard'] });
    },
  });

  const data = query.data;
  const totalPending =
    (data?.hospitals.length ?? 0) +
    (data?.doctors.length ?? 0) +
    (data?.pricing.length ?? 0) +
    (data?.medicines.length ?? 0);

  return (
    <AdminLayout>
      <PageHeader
        eyebrow="Operations"
        title="Data Verification Queue"
        subtitle="Review unverified and illustrative records before publishing them as verified."
      />
      {msg && <div className="mb-4"><Alert tone="success">{msg}</Alert></div>}
      {query.isLoading ? (
        <LoadingState label="Loading pending queue..." />
      ) : totalPending === 0 ? (
        <EmptyState
          icon={<CheckCircle2 className="h-6 w-6" />}
          title="All caught up"
          description="No hospitals, doctors, pricing records, or medicines are waiting for verification."
        />
      ) : (
        <div className="space-y-5">
          {data!.hospitals.length > 0 && (
            <Card>
              <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#172B3A]">
                <ClipboardCheck className="h-4 w-4 text-[#0AA58F]" /> Hospitals ({data!.hospitals.length})
              </h2>
              <ul className="divide-y divide-[#E4EBED] text-xs">
                {data!.hospitals.map((h) => (
                  <li key={h.id} className="flex items-center justify-between py-2.5">
                    <div>
                      <p className="font-semibold text-[#172B3A]">{h.name}</p>
                      <p className="text-[#667780]">{h.city} • {h.status}</p>
                    </div>
                    <Button size="sm" variant="secondary" onClick={() => verify.mutate({ url: `/admin/hospitals/${h.id}/verify` })}>
                      Verify
                    </Button>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {data!.doctors.length > 0 && (
            <Card>
              <h2 className="mb-3 text-sm font-bold text-[#172B3A]">Doctors ({data!.doctors.length})</h2>
              <ul className="divide-y divide-[#E4EBED] text-xs">
                {data!.doctors.map((d) => (
                  <li key={d.id} className="flex items-center justify-between py-2.5">
                    <div>
                      <p className="font-semibold text-[#172B3A]">{d.name}</p>
                      <p className="text-[#667780]">{d.specialty} • {d.status}</p>
                    </div>
                    <Button size="sm" variant="secondary" onClick={() => verify.mutate({ url: `/admin/doctors/${d.id}/verify` })}>
                      Verify
                    </Button>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {data!.pricing.length > 0 && (
            <Card>
              <h2 className="mb-3 text-sm font-bold text-[#172B3A]">Pricing Records ({data!.pricing.length})</h2>
              <ul className="divide-y divide-[#E4EBED] text-xs">
                {data!.pricing.map((p) => (
                  <li key={p.id} className="flex items-center justify-between py-2.5">
                    <div>
                      <p className="font-semibold text-[#172B3A]">{p.label}</p>
                      <p className="text-[#667780]">{p.range} • {p.status}</p>
                    </div>
                    <Button size="sm" variant="secondary" onClick={() => verify.mutate({ url: `/admin/pricing/${p.id}/approve` })}>
                      Approve
                    </Button>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {data!.medicines.length > 0 && (
            <Card>
              <h2 className="mb-3 text-sm font-bold text-[#172B3A]">Medicines ({data!.medicines.length})</h2>
              <ul className="divide-y divide-[#E4EBED] text-xs">
                {data!.medicines.map((m) => (
                  <li key={m.id} className="flex items-center justify-between py-2.5">
                    <div>
                      <p className="font-semibold text-[#172B3A]">{m.name}</p>
                      <p className="text-[#667780]">{m.generic} • {m.status}</p>
                    </div>
                    <Badge tone="warning">{m.status}</Badge>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      )}
    </AdminLayout>
  );
}

// ============================================================================
// 2. BILL ANALYSIS JOB MONITORING (Metadata Only)
// ============================================================================
interface BillJobsData {
  summary: { total: number; completed: number; failed: number; pending: number; ocrProvider: string; ocrConfigured: boolean };
  items: Array<{ id: string; fileType: string; fileSize: number; processingStatus: string; ocrProviderUsed: string | null; processingError: string | null; updatedAt: string }>;
  privacyNotice: string;
}

export function AdminBillJobsPage() {
  const qc = useQueryClient();
  const [feedback, setFeedback] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ['admin-bill-jobs'],
    queryFn: () => apiRequest<BillJobsData>('/admin/bills/jobs'),
  });

  const retryMutation = useMutation({
    mutationFn: (id: string) => apiRequest(`/admin/bills/jobs/${id}/retry`, { method: 'POST' }),
    onSuccess: () => {
      setFeedback('Failed job re-queued safely.');
      void qc.invalidateQueries({ queryKey: ['admin-bill-jobs'] });
    },
  });

  const data = query.data;

  return (
    <AdminLayout>
      <PageHeader
        eyebrow="Operations & AI"
        title="Bill Analysis Job Monitoring"
        subtitle="Track OCR and analysis pipeline health without exposing private patient bill documents."
      />
      {data && <div className="mb-4"><Alert tone="info" title="Privacy Boundary">{data.privacyNotice}</Alert></div>}
      {feedback && <div className="mb-4"><Alert tone="success">{feedback}</Alert></div>}
      {query.isLoading ? (
        <LoadingState label="Loading bill jobs..." />
      ) : data ? (
        <>
          <div className="mb-5 grid gap-4 sm:grid-cols-4">
            <StatCard label="Total Jobs" value={data.summary.total} />
            <StatCard label="Completed" value={data.summary.completed} />
            <StatCard label="Pending" value={data.summary.pending} />
            <StatCard label="Failed" value={data.summary.failed} hint={`OCR: ${data.summary.ocrConfigured ? data.summary.ocrProvider : 'Not configured'}`} />
          </div>
          {data.items.length === 0 ? (
            <EmptyState icon={<FileSearch className="h-5 w-5" />} title="No bill jobs yet" description="Uploaded bill processing jobs appear here as metadata." />
          ) : (
            <Card>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E4EBED] text-[#667780]">
                    <tr>
                      <th className="py-2.5 pr-3 font-semibold">Job ID</th>
                      <th className="py-2.5 pr-3 font-semibold">File</th>
                      <th className="py-2.5 pr-3 font-semibold">Status</th>
                      <th className="py-2.5 pr-3 font-semibold">Error</th>
                      <th className="py-2.5 text-right font-semibold">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4EBED]">
                    {data.items.map((j) => (
                      <tr key={j.id}>
                        <td className="py-3 pr-3 font-mono text-[#172B3A]">{j.id.slice(-8)}</td>
                        <td className="py-3 pr-3 text-[#667780]">{j.fileType} • {Math.round(j.fileSize / 1024)} KB</td>
                        <td className="py-3 pr-3">
                          <Badge tone={j.processingStatus === 'ANALYSIS_COMPLETED' ? 'success' : j.processingStatus === 'FAILED' ? 'danger' : 'info'}>
                            {j.processingStatus}
                          </Badge>
                        </td>
                        <td className="py-3 pr-3 text-[#DC2626]">{j.processingError || '—'}</td>
                        <td className="py-3 text-right">
                          {j.processingStatus === 'FAILED' && (
                            <Button size="sm" variant="secondary" loading={retryMutation.isPending} onClick={() => retryMutation.mutate(j.id)}>
                              <RefreshCw className="h-3.5 w-3.5" /> Retry
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </>
      ) : null}
    </AdminLayout>
  );
}

// ============================================================================
// 3. AI ASSISTANT MONITORING (Aggregate Only, Secrets Masked)
// ============================================================================
interface AiMonitoringData {
  provider: { name: string; configured: boolean; model: string | null; fallbackModel: string | null; apiKeyStatus: string };
  totals: { conversations: number; userMessages: number; assistantMessages: number; emergencyEscalations: number };
  privacyNotice: string;
}

export function AdminAiMonitoringPage() {
  const query = useQuery({
    queryKey: ['admin-ai-monitoring'],
    queryFn: () => apiRequest<AiMonitoringData>('/admin/ai/monitoring'),
  });

  const data = query.data;

  return (
    <AdminLayout>
      <PageHeader
        eyebrow="Operations & AI"
        title="AI Assistant Monitoring"
        subtitle="Aggregate usage statistics, safety escalation counts, and masked LLM provider configuration."
      />
      {query.isLoading ? (
        <LoadingState label="Loading AI metrics..." />
      ) : data ? (
        <div className="space-y-5">
          <Alert tone="info" title="Privacy Boundary">{data.privacyNotice}</Alert>
          <div className="grid gap-4 sm:grid-cols-4">
            <StatCard label="Conversations" value={data.totals.conversations} icon={<Bot className="h-5 w-5" />} />
            <StatCard label="User Messages" value={data.totals.userMessages} />
            <StatCard label="AI Responses" value={data.totals.assistantMessages} />
            <StatCard label="Emergency Flags" value={data.totals.emergencyEscalations} icon={<ShieldAlert className="h-5 w-5 text-[#DC2626]" />} />
          </div>
          <Card>
            <h2 className="mb-3 text-sm font-bold text-[#172B3A]">Provider Configuration (Masked)</h2>
            <div className="grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
              <div><p className="text-[#899AA3]">Provider</p><p className="font-semibold text-[#172B3A]">{data.provider.name}</p></div>
              <div><p className="text-[#899AA3]">Primary Model</p><p className="font-mono font-semibold text-[#172B3A]">{data.provider.model || '—'}</p></div>
              <div><p className="text-[#899AA3]">Fallback Model</p><p className="font-mono font-semibold text-[#172B3A]">{data.provider.fallbackModel || '—'}</p></div>
              <div>
                <p className="text-[#899AA3]">API Key Status</p>
                <Badge tone={data.provider.configured ? 'success' : 'warning'} dot>{data.provider.apiKeyStatus}</Badge>
              </div>
            </div>
          </Card>
        </div>
      ) : null}
    </AdminLayout>
  );
}

// ============================================================================
// 4. NOTIFICATIONS BROADCAST CMS
// ============================================================================
interface AdminNotification {
  id: string;
  title: string;
  message: string;
  category: string;
  createdAt: string;
}

export function AdminNotificationsPage() {
  const qc = useQueryClient();
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [category, setCategory] = useState('SYSTEM');
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger'; msg: string } | null>(null);

  const query = useQuery({
    queryKey: ['admin-notifications'],
    queryFn: () => apiRequest<{ items: AdminNotification[] }>('/admin/notifications'),
  });

  const sendMutation = useMutation({
    mutationFn: () =>
      apiRequest<{ recipientCount: number }>('/admin/notifications/send', {
        method: 'POST',
        body: JSON.stringify({ title, message, category, target: 'ALL_PATIENTS' }),
      }),
    onSuccess: (res) => {
      setTitle('');
      setMessage('');
      setFeedback({ tone: 'success', msg: `Broadcast delivered to ${res.recipientCount} active patient(s).` });
      void qc.invalidateQueries({ queryKey: ['admin-notifications'] });
    },
    onError: (err) => setFeedback({ tone: 'danger', msg: err instanceof Error ? err.message : 'Broadcast failed.' }),
  });

  return (
    <AdminLayout>
      <PageHeader
        eyebrow="Operations & AI"
        title="Notifications Broadcast"
        subtitle="Send platform announcements and operational alerts to all active patient accounts."
      />
      {feedback && <div className="mb-4"><Alert tone={feedback.tone}>{feedback.msg}</Alert></div>}
      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#172B3A]">
            <Send className="h-4 w-4 text-[#0AA58F]" /> Send Broadcast
          </h2>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); sendMutation.mutate(); }}>
            <Input label="Title" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Scheduled maintenance notice" />
            <Select label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="SYSTEM">System</option>
              <option value="SECURITY">Security</option>
              <option value="ACCOUNT">Account</option>
              <option value="BUDGET">Budget</option>
            </Select>
            <div className="space-y-1.5">
              <label className="block text-sm font-semibold text-[#182B35]">Message</label>
              <textarea
                required
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Write a clear message for patients..."
                className="w-full rounded-2xl border border-[#172B3A]/10 bg-white/80 px-4 py-2.5 text-sm text-[#182B35] focus:border-[#0AA58F] focus:outline-none focus:ring-2 focus:ring-[#0AA58F]/15"
              />
            </div>
            <Button type="submit" loading={sendMutation.isPending} className="w-full">
              Broadcast to All Patients
            </Button>
          </form>
        </Card>

        <Card className="lg:col-span-3">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#172B3A]">
            <Bell className="h-4 w-4 text-[#0AA58F]" /> Recent Dispatches
          </h2>
          {query.isLoading ? (
            <LoadingState label="Loading notifications..." />
          ) : (query.data?.items ?? []).length === 0 ? (
            <EmptyState title="No notifications yet" description="Broadcasts sent from this console appear here." />
          ) : (
            <ul className="divide-y divide-[#E4EBED] text-xs">
              {(query.data?.items ?? []).slice(0, 20).map((n) => (
                <li key={n.id} className="py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#172B3A]">{n.title}</span>
                    <Badge tone="neutral">{n.category}</Badge>
                  </div>
                  <p className="mt-0.5 text-[#667780]">{n.message}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </AdminLayout>
  );
}
