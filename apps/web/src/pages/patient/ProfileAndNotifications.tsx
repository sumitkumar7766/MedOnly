import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck } from 'lucide-react';
import type { NotificationItem, SavedItemSummary } from '@medonly/shared-types';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../services/api';
import { PatientLayout } from '../../components/layout/Layouts';
import { Button, Card, EmptyState, ErrorState, Input, PageHeader } from '../../components/ui';

export function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const qc = useQueryClient();
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [city, setCity] = useState(user?.city || '');
  const [stateName, setStateName] = useState(user?.state || '');
  const [savedMsg, setSavedMsg] = useState('');
  const [error, setError] = useState('');

  const savedQuery = useQuery({
    queryKey: ['saved-items'],
    queryFn: () => apiRequest<{ items: SavedItemSummary[] }>('/users/me/saved-items'),
  });

  const updateMutation = useMutation({
    mutationFn: () =>
      apiRequest('/users/me', {
        method: 'PATCH',
        body: JSON.stringify({ fullName, phone, city, state: stateName }),
      }),
    onSuccess: async () => {
      setError('');
      setSavedMsg('Profile updated.');
      await refreshUser();
    },
    onError: (err) => setError(err instanceof Error ? err.message : 'Update failed.'),
  });

  const removeSaved = useMutation({
    mutationFn: (id: string) => apiRequest(`/users/me/saved-items/${id}`, { method: 'DELETE' }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['saved-items'] }),
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSavedMsg('');
    updateMutation.mutate();
  };

  return (
    <PatientLayout>
      <PageHeader title="Patient Profile" subtitle="Manage your contact details and saved healthcare providers." />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <h2 className="mb-4 text-sm font-semibold text-[#172B3A]">Personal Information</h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && <ErrorState message={error} />}
            {savedMsg && <p className="rounded-2xl bg-[#E6F7EF] p-2.5 text-xs font-medium text-[#1A7A50]">{savedMsg}</p>}
            <Input label="Full Name" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
            <Input label="Email" value={user?.email || ''} disabled />
            <Input label="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
            <div className="grid gap-3 sm:grid-cols-2">
              <Input label="City" value={city} onChange={(e) => setCity(e.target.value)} />
              <Input label="State" value={stateName} onChange={(e) => setStateName(e.target.value)} />
            </div>
            <Button type="submit" loading={updateMutation.isPending}>Save Changes</Button>
          </form>
        </Card>

        <Card>
          <h2 className="mb-4 text-sm font-semibold text-[#172B3A]">Saved Hospitals, Doctors & Medicines</h2>
          {(savedQuery.data?.items ?? []).length === 0 ? (
            <EmptyState title="No saved items" description="Bookmark hospitals, doctors, or medicines during discovery to keep them here." />
          ) : (
            <ul className="divide-y divide-[#E4EBED] text-sm">
              {savedQuery.data!.items.map((s) => (
                <li key={s.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-medium text-[#172B3A]">
                      {s.hospital?.name || s.doctor?.fullName || s.medicine?.brandName || 'Saved record'}
                    </p>
                    <p className="text-xs text-[#667780]">{s.itemType}</p>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => removeSaved.mutate(s.id)}>Remove</Button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </PatientLayout>
  );
}

export function NotificationsPage() {
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ['notifications'],
    queryFn: () => apiRequest<{ items: NotificationItem[] }>('/notifications'),
  });

  const markAll = useMutation({
    mutationFn: () => apiRequest('/notifications/read-all', { method: 'POST' }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const items = query.data?.items ?? [];

  return (
    <PatientLayout>
      <PageHeader
        title="Notifications"
        subtitle="Account, security, budget, and bill processing updates."
        action={
          <Button variant="outline" size="sm" onClick={() => markAll.mutate()}>
            <CheckCheck className="h-4 w-4" /> Mark all read
          </Button>
        }
      />
      {items.length === 0 ? (
        <EmptyState title="All caught up" description="You have no notifications right now." />
      ) : (
        <div className="space-y-2.5">
          {items.map((n) => (
            <Card key={n.id} className={n.isRead ? 'opacity-75' : 'border-[#0AA58F]/40'}>
              <div className="flex items-start gap-3">
                <Bell className="mt-0.5 h-4 w-4 text-[#0AA58F]" />
                <div>
                  <p className="text-sm font-semibold text-[#172B3A]">{n.title}</p>
                  <p className="mt-0.5 text-xs text-[#667780]">{n.message}</p>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </PatientLayout>
  );
}
