import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { KeyRound, Search, ShieldAlert, UserCheck, Users } from 'lucide-react';
import type { PublicUser } from '@medonly/shared-types';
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

type AdminUserRow = PublicUser & { adminRole?: string };

interface UsersResponse {
  items: AdminUserRow[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

interface UserDetailResponse {
  user: AdminUserRow;
  activeSessions: number;
  privacyNotice: string;
}

export function AdminPatientsPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger'; msg: string } | null>(null);

  const query = useQuery({
    queryKey: ['admin-users', page, search, roleFilter, statusFilter],
    queryFn: () => {
      const params = new URLSearchParams({ page: String(page), limit: '20' });
      if (search.trim()) params.set('q', search.trim());
      if (roleFilter) params.set('role', roleFilter);
      if (statusFilter) params.set('status', statusFilter);
      return apiRequest<UsersResponse>(`/admin/users?${params.toString()}`);
    },
  });

  const detailQuery = useQuery({
    queryKey: ['admin-user-detail', selectedId],
    enabled: Boolean(selectedId),
    queryFn: () => apiRequest<UserDetailResponse>(`/admin/users/${selectedId}`),
  });

  const toggleStatus = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      apiRequest(`/admin/users/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive }),
      }),
    onSuccess: (_d, vars) => {
      setFeedback({
        tone: 'success',
        msg: vars.isActive ? 'Account reactivated.' : 'Account suspended and sessions revoked.',
      });
      void qc.invalidateQueries({ queryKey: ['admin-users'] });
      void qc.invalidateQueries({ queryKey: ['admin-user-detail'] });
      void qc.invalidateQueries({ queryKey: ['admin-dashboard'] });
    },
    onError: (err) => {
      setFeedback({
        tone: 'danger',
        msg: err instanceof Error ? err.message : 'Unable to update user status.',
      });
    },
  });

  const revokeSessions = useMutation({
    mutationFn: (id: string) =>
      apiRequest<{ revokedCount: number }>(`/admin/users/${id}/revoke-sessions`, {
        method: 'POST',
      }),
    onSuccess: (res) => {
      setFeedback({
        tone: 'success',
        msg: `Revoked ${res.revokedCount} active session(s).`,
      });
      void qc.invalidateQueries({ queryKey: ['admin-user-detail'] });
    },
    onError: (err) => {
      setFeedback({
        tone: 'danger',
        msg: err instanceof Error ? err.message : 'Unable to revoke sessions.',
      });
    },
  });

  const items = query.data?.items ?? [];
  const pagination = query.data?.pagination;

  return (
    <AdminLayout>
      <PageHeader
        eyebrow="Operations"
        title="Patients & Users Directory"
        subtitle="Manage account status and sessions. Phone numbers are masked and private medical records are never exposed here."
      />

      {feedback && (
        <div className="mb-4">
          <Alert tone={feedback.tone}>{feedback.msg}</Alert>
        </div>
      )}

      <Card className="mb-5">
        <div className="grid gap-3 sm:grid-cols-4">
          <div className="sm:col-span-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#899AA3]" />
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search by name or email..."
                className="pl-10"
              />
            </div>
          </div>
          <Select
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Roles</option>
            <option value="PATIENT">Patients</option>
            <option value="ADMIN">Admins</option>
          </Select>
          <Select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </Select>
        </div>
      </Card>

      {query.isLoading ? (
        <LoadingState label="Loading users..." />
      ) : query.isError ? (
        <ErrorState message={query.error instanceof Error ? query.error.message : 'Failed to load users.'} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Users className="h-5 w-5" />}
          title="No matching users"
          description="Try clearing your search or filters."
        />
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E4EBED] text-[#667780]">
                <tr>
                  <th className="py-2.5 pr-3 font-semibold">Name</th>
                  <th className="py-2.5 pr-3 font-semibold">Email</th>
                  <th className="py-2.5 pr-3 font-semibold">Phone (Masked)</th>
                  <th className="py-2.5 pr-3 font-semibold">Role</th>
                  <th className="py-2.5 pr-3 font-semibold">Status</th>
                  <th className="py-2.5 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4EBED]">
                {items.map((u) => (
                  <tr key={u.id} className="hover:bg-white/60">
                    <td className="py-3 pr-3 font-semibold text-[#172B3A]">{u.fullName}</td>
                    <td className="py-3 pr-3 text-[#667780]">{u.email}</td>
                    <td className="py-3 pr-3 font-mono text-[#667780]">{u.phone || '—'}</td>
                    <td className="py-3 pr-3">
                      <Badge tone={u.role === 'ADMIN' ? 'teal' : 'neutral'}>
                        {u.role === 'ADMIN' ? u.adminRole || 'SUPER_ADMIN' : 'PATIENT'}
                      </Badge>
                    </td>
                    <td className="py-3 pr-3">
                      <Badge tone={u.isActive ? 'success' : 'danger'} dot>
                        {u.isActive ? 'Active' : 'Suspended'}
                      </Badge>
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Button size="sm" variant="outline" onClick={() => setSelectedId(u.id)}>
                          Inspect
                        </Button>
                        <Button
                          size="sm"
                          variant={u.isActive ? 'danger' : 'secondary'}
                          loading={toggleStatus.isPending}
                          onClick={() => toggleStatus.mutate({ id: u.id, isActive: !u.isActive })}
                        >
                          {u.isActive ? 'Suspend' : 'Reactivate'}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {pagination && pagination.totalPages > 1 && (
            <div className="mt-4 flex items-center justify-between border-t border-[#E4EBED] pt-3 text-xs text-[#667780]">
              <span>
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} users)
              </span>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}

      <Modal open={Boolean(selectedId)} onClose={() => setSelectedId(null)} title="Account Inspection">
        {detailQuery.isLoading ? (
          <LoadingState label="Loading account..." />
        ) : detailQuery.data ? (
          <div className="space-y-4 text-sm">
            <Alert tone="info" title="Privacy Boundary">
              {detailQuery.data.privacyNotice}
            </Alert>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <p className="text-[#899AA3]">Full Name</p>
                <p className="font-semibold text-[#172B3A]">{detailQuery.data.user.fullName}</p>
              </div>
              <div>
                <p className="text-[#899AA3]">Email</p>
                <p className="font-semibold text-[#172B3A]">{detailQuery.data.user.email}</p>
              </div>
              <div>
                <p className="text-[#899AA3]">Phone (Masked)</p>
                <p className="font-mono font-semibold text-[#172B3A]">{detailQuery.data.user.phone || '—'}</p>
              </div>
              <div>
                <p className="text-[#899AA3]">Active Sessions</p>
                <p className="font-semibold text-[#172B3A]">{detailQuery.data.activeSessions}</p>
              </div>
              <div>
                <p className="text-[#899AA3]">City / State</p>
                <p className="font-semibold text-[#172B3A]">
                  {[detailQuery.data.user.city, detailQuery.data.user.state].filter(Boolean).join(', ') || '—'}
                </p>
              </div>
              <div>
                <p className="text-[#899AA3]">Joined</p>
                <p className="font-semibold text-[#172B3A]">
                  {new Date(detailQuery.data.user.createdAt).toLocaleDateString('en-IN')}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 border-t border-[#E4EBED] pt-4">
              <Button
                size="sm"
                variant="outline"
                loading={revokeSessions.isPending}
                onClick={() => revokeSessions.mutate(detailQuery.data.user.id)}
              >
                <KeyRound className="h-3.5 w-3.5" />
                Revoke Active Sessions
              </Button>
              <Button
                size="sm"
                variant={detailQuery.data.user.isActive ? 'danger' : 'secondary'}
                loading={toggleStatus.isPending}
                onClick={() =>
                  toggleStatus.mutate({
                    id: detailQuery.data.user.id,
                    isActive: !detailQuery.data.user.isActive,
                  })
                }
              >
                {detailQuery.data.user.isActive ? (
                  <>
                    <ShieldAlert className="h-3.5 w-3.5" /> Suspend Account
                  </>
                ) : (
                  <>
                    <UserCheck className="h-3.5 w-3.5" /> Reactivate Account
                  </>
                )}
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </AdminLayout>
  );
}
