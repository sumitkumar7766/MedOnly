import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileText, Plus, Settings, ShieldCheck, UserCog } from 'lucide-react';
import { apiRequest } from '../../services/api';
import { AdminLayout } from '../../components/layout/Layouts';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  LoadingState,
  Modal,
  PageHeader,
  Select,
} from '../../components/ui';

// ============================================================================
// 1. ADMINISTRATORS & ROLES (Super Admin Only)
// ============================================================================
interface AdminsResponse {
  roles: Record<string, string[]>;
  items: Array<{ id: string; fullName: string; email: string; adminRole: string; isActive: boolean }>;
}

export function AdminAdministratorsPage() {
  const qc = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger'; msg: string } | null>(null);
  const [form, setForm] = useState({ fullName: '', email: '', password: '', adminRole: 'DATA_MANAGER' });

  const query = useQuery({
    queryKey: ['admin-administrators'],
    queryFn: () => apiRequest<AdminsResponse>('/admin/administrators'),
  });

  const createMutation = useMutation({
    mutationFn: () => apiRequest('/admin/administrators', { method: 'POST', body: JSON.stringify(form) }),
    onSuccess: () => {
      setModalOpen(false);
      setForm({ fullName: '', email: '', password: '', adminRole: 'DATA_MANAGER' });
      setFeedback({ tone: 'success', msg: 'Administrator provisioned and audit-logged.' });
      void qc.invalidateQueries({ queryKey: ['admin-administrators'] });
    },
    onError: (err) => setFeedback({ tone: 'danger', msg: err instanceof Error ? err.message : 'Provisioning failed.' }),
  });

  return (
    <AdminLayout>
      <PageHeader
        eyebrow="Governance"
        title="Administrators & RBAC Roles"
        subtitle="Provision scoped administrator accounts. Only Super Admins can access this module."
        action={<Button onClick={() => setModalOpen(true)}><Plus className="h-4 w-4" /> Provision Admin</Button>}
      />
      {feedback && <div className="mb-4"><Alert tone={feedback.tone}>{feedback.msg}</Alert></div>}
      {query.isLoading ? (
        <LoadingState label="Loading administrators..." />
      ) : query.isError ? (
        <ErrorState message={query.error instanceof Error ? query.error.message : 'Access denied or failed to load.'} />
      ) : (
        <div className="space-y-6">
          <Card>
            <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#172B3A]">
              <UserCog className="h-4 w-4 text-[#0AA58F]" /> Active Administrators
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E4EBED] text-[#667780]">
                  <tr>
                    <th className="py-2.5 pr-3 font-semibold">Name</th>
                    <th className="py-2.5 pr-3 font-semibold">Email</th>
                    <th className="py-2.5 pr-3 font-semibold">Sub-Role</th>
                    <th className="py-2.5 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4EBED]">
                  {query.data!.items.map((a) => (
                    <tr key={a.id}>
                      <td className="py-3 pr-3 font-semibold text-[#172B3A]">{a.fullName}</td>
                      <td className="py-3 pr-3 text-[#667780]">{a.email}</td>
                      <td className="py-3 pr-3"><Badge tone="teal">{a.adminRole}</Badge></td>
                      <td className="py-3"><Badge tone={a.isActive ? 'success' : 'danger'}>{a.isActive ? 'Active' : 'Suspended'}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <Card>
            <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#172B3A]">
              <ShieldCheck className="h-4 w-4 text-[#0AA58F]" /> Role Permission Matrix
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {Object.entries(query.data!.roles).map(([role, perms]) => (
                <div key={role} className="rounded-2xl border border-[#E4EBED] bg-white/60 p-3">
                  <p className="text-xs font-bold text-[#172B3A]">{role}</p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {perms.map((p) => (
                      <Badge key={p} tone="neutral">{p}</Badge>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Provision Administrator">
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); createMutation.mutate(); }}>
          <Input label="Full Name" required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
          <Input label="Email" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <Input label="Temporary Password (min 10 chars)" type="password" required minLength={10} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          <Select label="Role" value={form.adminRole} onChange={(e) => setForm({ ...form, adminRole: e.target.value })}>
            <option value="OPERATIONS_ADMIN">Operations Admin</option>
            <option value="DATA_MANAGER">Healthcare Data Manager</option>
            <option value="BILLING_ADMIN">Billing & Analysis Admin</option>
            <option value="CONTENT_MANAGER">Content Manager</option>
            <option value="ANALYST">Analyst (Read Only)</option>
            <option value="SUPER_ADMIN">Super Admin</option>
          </Select>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" loading={createMutation.isPending}>Provision</Button>
          </div>
        </form>
      </Modal>
    </AdminLayout>
  );
}

// ============================================================================
// 2. IMMUTABLE AUDIT LOGS
// ============================================================================
interface AuditLogRow {
  id: string;
  action: string;
  entityType: string;
  summary: string;
  createdAt: string;
  actorId?: { fullName?: string; email?: string; adminRole?: string };
}

export function AdminAuditLogsPage() {
  const [actionFilter, setActionFilter] = useState('');
  const [entityFilter, setEntityFilter] = useState('');

  const query = useQuery({
    queryKey: ['admin-audit-logs', actionFilter, entityFilter],
    queryFn: () => {
      const p = new URLSearchParams();
      if (actionFilter.trim()) p.set('action', actionFilter.trim());
      if (entityFilter) p.set('entityType', entityFilter);
      return apiRequest<{ items: AuditLogRow[] }>(`/admin/audit-logs?${p.toString()}`);
    },
  });

  const items = query.data?.items ?? [];

  return (
    <AdminLayout>
      <PageHeader
        eyebrow="Governance"
        title="Immutable Audit Logs"
        subtitle="Chronological trail of all administrative mutations, verifications, and security actions."
      />
      <Card className="mb-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <Input value={actionFilter} onChange={(e) => setActionFilter(e.target.value)} placeholder="Filter by action (e.g., VERIFY, SUSPEND)..." />
          <Select value={entityFilter} onChange={(e) => setEntityFilter(e.target.value)}>
            <option value="">All Entities</option>
            <option value="User">User</option>
            <option value="Hospital">Hospital</option>
            <option value="Doctor">Doctor</option>
            <option value="Treatment">Treatment</option>
            <option value="TreatmentCostRecord">Pricing</option>
            <option value="MedicineProduct">Medicine</option>
            <option value="MedicalBill">Medical Bill</option>
            <option value="Notification">Notification</option>
            <option value="PlatformSetting">Platform Setting</option>
          </Select>
        </div>
      </Card>
      {query.isLoading ? (
        <LoadingState label="Loading audit logs..." />
      ) : query.isError ? (
        <ErrorState message={query.error instanceof Error ? query.error.message : 'Unable to load audit logs.'} />
      ) : items.length === 0 ? (
        <EmptyState icon={<FileText className="h-5 w-5" />} title="No matching audit records" description="Audit entries appear automatically after admin operations." />
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E4EBED] text-[#667780]">
                <tr>
                  <th className="py-2.5 pr-3 font-semibold">Time</th>
                  <th className="py-2.5 pr-3 font-semibold">Actor</th>
                  <th className="py-2.5 pr-3 font-semibold">Action</th>
                  <th className="py-2.5 pr-3 font-semibold">Entity</th>
                  <th className="py-2.5 font-semibold">Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4EBED]">
                {items.map((l) => (
                  <tr key={l.id}>
                    <td className="py-3 pr-3 whitespace-nowrap text-[#667780]">
                      {new Date(l.createdAt).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' })}
                    </td>
                    <td className="py-3 pr-3 text-[#172B3A]">{l.actorId?.email || 'System'}</td>
                    <td className="py-3 pr-3"><Badge tone="info">{l.action}</Badge></td>
                    <td className="py-3 pr-3 text-[#667780]">{l.entityType}</td>
                    <td className="py-3 text-[#172B3A]">{l.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </AdminLayout>
  );
}

// ============================================================================
// 3. PLATFORM SETTINGS (Super Admin Only — Zero Raw Secrets)
// ============================================================================
interface SettingsDoc {
  brandName: string;
  tagline: string;
  maintenanceMode: boolean;
  dataRetentionDays: number;
  sessionMaxMinutes: number;
  featureFlags: {
    aiAssistant: boolean;
    billAnalyzer: boolean;
    medicineOptimizer: boolean;
    costEstimator: boolean;
    hospitalDiscovery: boolean;
  };
}

export function AdminSettingsPage() {
  const qc = useQueryClient();
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger'; msg: string } | null>(null);
  const [form, setForm] = useState<SettingsDoc | null>(null);

  const query = useQuery({
    queryKey: ['admin-settings'],
    queryFn: () => apiRequest<{ settings: SettingsDoc }>('/admin/settings'),
  });

  useEffect(() => {
    if (query.data?.settings && !form) {
      setForm(query.data.settings);
    }
  }, [query.data, form]);

  const saveMutation = useMutation({
    mutationFn: (payload: SettingsDoc) =>
      apiRequest<{ settings: SettingsDoc }>('/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    onSuccess: (res) => {
      setForm(res.settings);
      setFeedback({ tone: 'success', msg: 'Platform settings saved and audit-logged.' });
      void qc.invalidateQueries({ queryKey: ['admin-settings'] });
    },
    onError: (err) => setFeedback({ tone: 'danger', msg: err instanceof Error ? err.message : 'Save failed.' }),
  });

  return (
    <AdminLayout>
      <PageHeader
        eyebrow="Governance"
        title="Platform Settings"
        subtitle="Manage non-secret runtime toggles, retention policies, and branding. API keys live strictly in environment variables."
      />
      {feedback && <div className="mb-4"><Alert tone={feedback.tone}>{feedback.msg}</Alert></div>}
      {query.isLoading || !form ? (
        query.isError ? (
          <ErrorState message={query.error instanceof Error ? query.error.message : 'Access denied.'} />
        ) : (
          <LoadingState label="Loading settings..." />
        )
      ) : (
        <Card>
          <form
            className="space-y-5"
            onSubmit={(e) => {
              e.preventDefault();
              saveMutation.mutate(form);
            }}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Brand Name" value={form.brandName} onChange={(e) => setForm({ ...form, brandName: e.target.value })} />
              <Input label="Tagline" value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} />
              <Input
                label="Data Retention (Days)"
                type="number"
                min={30}
                max={3650}
                value={form.dataRetentionDays}
                onChange={(e) => setForm({ ...form, dataRetentionDays: Number(e.target.value) })}
              />
              <Input
                label="Max Session Access Window (Minutes)"
                type="number"
                min={5}
                max={120}
                value={form.sessionMaxMinutes}
                onChange={(e) => setForm({ ...form, sessionMaxMinutes: Number(e.target.value) })}
              />
            </div>

            <div className="border-t border-[#E4EBED] pt-4">
              <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#172B3A]">
                <Settings className="h-4 w-4 text-[#0AA58F]" /> Feature Flags
              </h3>
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 text-xs">
                {(Object.keys(form.featureFlags) as Array<keyof SettingsDoc['featureFlags']>).map((key) => (
                  <label key={key} className="flex items-center gap-2.5 rounded-2xl border border-[#E4EBED] bg-white/70 px-3.5 py-2.5 font-semibold text-[#172B3A]">
                    <input
                      type="checkbox"
                      checked={form.featureFlags[key]}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          featureFlags: { ...form.featureFlags, [key]: e.target.checked },
                        })
                      }
                    />
                    {key.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase())}
                  </label>
                ))}
              </div>
            </div>

            <div className="border-t border-[#E4EBED] pt-4">
              <label className="flex items-center gap-2.5 text-sm font-semibold text-[#DC2626]">
                <input
                  type="checkbox"
                  checked={form.maintenanceMode}
                  onChange={(e) => setForm({ ...form, maintenanceMode: e.target.checked })}
                />
                Maintenance Mode (pause non-admin traffic)
              </label>
            </div>

            <div className="flex justify-end pt-2">
              <Button type="submit" loading={saveMutation.isPending}>Save Settings</Button>
            </div>
          </form>
        </Card>
      )}
    </AdminLayout>
  );
}
