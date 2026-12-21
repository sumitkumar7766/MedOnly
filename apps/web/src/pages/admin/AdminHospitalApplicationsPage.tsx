import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, CheckCircle2, FileText, ShieldAlert, XCircle } from 'lucide-react';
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
  Modal,
  PageHeader,
  Select,
} from '../../components/ui';

interface AppListItem {
  id: string;
  applicationId: string;
  status: string;
  emailVerified: boolean;
  mobileVerified: boolean;
  documentCount: number;
  representative: { fullName: string; officialEmail: string; mobileNumber: string };
  submittedAt?: string;
  hospital?: { name?: string; hospitalType?: string; city?: string; locality?: string };
}

export function AdminHospitalApplicationsPage() {
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [correctionFields, setCorrectionFields] = useState('address, documents');
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);

  const listQuery = useQuery({
    queryKey: ['admin-hospital-apps', statusFilter],
    queryFn: () =>
      apiRequest<{ items: AppListItem[] }>(
        `/admin/hospital-applications${statusFilter ? `?status=${statusFilter}` : ''}`,
      ),
  });

  const detailQuery = useQuery({
    queryKey: ['admin-hospital-app-detail', selectedId],
    enabled: Boolean(selectedId),
    queryFn: () =>
      apiRequest<{
        application: {
          id: string;
          applicationId: string;
          status: string;
          representative: { fullName: string; designation: string; officialEmail: string; mobileNumber: string };
          reviewHistory: Array<{ action: string; toStatus?: string; note?: string; createdAt: string }>;
        };
        documents: Array<{ id: string; documentType: string; originalFileName: string; reviewStatus: string }>;
      }>(`/admin/hospital-applications/${selectedId}`),
  });

  const act = useMutation({
    mutationFn: ({ action, body }: { action: 'approve' | 'reject' | 'request-correction' | 'suspend'; body?: Record<string, unknown> }) =>
      apiRequest(`/admin/hospital-applications/${selectedId}/${action}`, {
        method: 'POST',
        body: JSON.stringify(body || {}),
      }),
    onSuccess: (_d, vars) => {
      setFeedback({ tone: 'success', text: `Application action "${vars.action}" completed and audit-logged.` });
      setReason('');
      void qc.invalidateQueries({ queryKey: ['admin-hospital-apps'] });
      void qc.invalidateQueries({ queryKey: ['admin-hospital-app-detail', selectedId] });
      void qc.invalidateQueries({ queryKey: ['admin-dashboard'] });
    },
    onError: (e) => setFeedback({ tone: 'danger', text: e instanceof Error ? e.message : 'Action failed.' }),
  });

  const items = listQuery.data?.items ?? [];

  return (
    <AdminLayout>
      <PageHeader
        eyebrow="Verification Workflow"
        title="Hospital Onboarding Applications"
        subtitle="Review submitted hospital profiles and private documents before publishing verified listings."
      />
      {feedback && <div className="mb-4"><Alert tone={feedback.tone}>{feedback.text}</Alert></div>}
      <Card className="mb-5">
        <div className="max-w-xs">
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All Statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="SUBMITTED">Submitted</option>
            <option value="UNDER_REVIEW">Under Review</option>
            <option value="NEEDS_CORRECTION">Needs Correction</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
            <option value="SUSPENDED">Suspended</option>
          </Select>
        </div>
      </Card>
      {listQuery.isLoading ? (
        <LoadingState label="Loading hospital applications..." />
      ) : items.length === 0 ? (
        <EmptyState icon={<Building2 className="h-5 w-5" />} title="No hospital applications yet" description="Applications submitted from /hospital/register appear here for verification." />
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E4EBED] text-[#6B7C85]">
                <tr>
                  <th className="py-2.5 pr-3 font-semibold">Application ID</th>
                  <th className="py-2.5 pr-3 font-semibold">Hospital</th>
                  <th className="py-2.5 pr-3 font-semibold">City</th>
                  <th className="py-2.5 pr-3 font-semibold">Docs</th>
                  <th className="py-2.5 pr-3 font-semibold">Status</th>
                  <th className="py-2.5 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4EBED]">
                {items.map((a) => (
                  <tr key={a.id}>
                    <td className="py-3 pr-3 font-mono font-semibold text-[#087B70]">{a.applicationId}</td>
                    <td className="py-3 pr-3 font-semibold text-[#172B3A]">{a.hospital?.name || '—'}</td>
                    <td className="py-3 pr-3 text-[#6B7C85]">{a.hospital?.city || '—'}</td>
                    <td className="py-3 pr-3 text-[#6B7C85]">{a.documentCount}</td>
                    <td className="py-3 pr-3">
                      <Badge tone={a.status === 'APPROVED' ? 'success' : a.status === 'REJECTED' || a.status === 'SUSPENDED' ? 'danger' : 'warning'}>
                        {a.status}
                      </Badge>
                    </td>
                    <td className="py-3 text-right">
                      <Button size="sm" variant="outline" onClick={() => setSelectedId(a.id)}>Review</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal open={Boolean(selectedId)} onClose={() => setSelectedId(null)} title="Application Review">
        {detailQuery.isLoading ? (
          <LoadingState label="Loading application..." />
        ) : detailQuery.data ? (
          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-mono font-bold text-[#087B70]">{detailQuery.data.application.applicationId}</span>
              <Badge tone="info">{detailQuery.data.application.status}</Badge>
            </div>
            <div className="rounded-xl border border-[#E4EBED] p-3">
              <p className="font-semibold text-[#172B3A]">Representative</p>
              <p className="text-[#6B7C85]">
                {detailQuery.data.application.representative.fullName} ({detailQuery.data.application.representative.designation}) — {detailQuery.data.application.representative.officialEmail}
              </p>
            </div>
            <div>
              <p className="mb-1.5 font-semibold text-[#172B3A]">Uploaded Documents ({detailQuery.data.documents.length})</p>
              {detailQuery.data.documents.length === 0 ? (
                <p className="text-[#6B7C85]">No documents uploaded yet.</p>
              ) : (
                <ul className="space-y-1">
                  {detailQuery.data.documents.map((d) => (
                    <li key={d.id} className="flex items-center justify-between rounded-lg bg-[#F7FAF9] px-2.5 py-1.5">
                      <span className="inline-flex items-center gap-1.5"><FileText className="h-3.5 w-3.5" /> {d.documentType}: {d.originalFileName}</span>
                      <Badge tone="neutral">{d.reviewStatus}</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <Input label="Reason / Review Note (required for reject/correction/suspend)" value={reason} onChange={(e) => setReason(e.target.value)} />
            <Input label="Correction Fields (comma-separated)" value={correctionFields} onChange={(e) => setCorrectionFields(e.target.value)} />
            <div className="flex flex-wrap gap-2 border-t border-[#E4EBED] pt-3">
              <Button size="sm" loading={act.isPending} onClick={() => act.mutate({ action: 'approve', body: { note: reason || undefined } })}>
                <CheckCircle2 className="h-3.5 w-3.5" /> Approve & Publish
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={reason.trim().length < 5}
                onClick={() =>
                  act.mutate({
                    action: 'request-correction',
                    body: { note: reason, correctionFields: correctionFields.split(',').map((s) => s.trim()).filter(Boolean) },
                  })
                }
              >
                <ShieldAlert className="h-3.5 w-3.5" /> Request Corrections
              </Button>
              <Button size="sm" variant="danger" disabled={reason.trim().length < 5} onClick={() => act.mutate({ action: 'reject', body: { reason } })}>
                <XCircle className="h-3.5 w-3.5" /> Reject
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </AdminLayout>
  );
}
