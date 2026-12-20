import { useQuery } from '@tanstack/react-query';
import { Building2, FileSearch, Pill, Stethoscope, Users } from 'lucide-react';
import type { AdminOverviewStats, PublicUser } from '@medonly/shared-types';
import { apiRequest } from '../../services/api';
import { AdminLayout } from '../../components/layout/Layouts';
import { Badge, Card, LoadingState, PageHeader, StatCard } from '../../components/ui';

export function AdminDashboardPage() {
  const overview = useQuery({
    queryKey: ['admin-dashboard'],
    queryFn: () => apiRequest<AdminOverviewStats>('/admin/dashboard'),
  });

  const users = useQuery({
    queryKey: ['admin-users'],
    queryFn: () => apiRequest<{ items: PublicUser[] }>('/admin/users'),
  });

  if (overview.isLoading) {
    return (
      <AdminLayout>
        <LoadingState label="Loading platform metrics..." />
      </AdminLayout>
    );
  }

  const stats = overview.data;

  return (
    <AdminLayout>
      <PageHeader
        eyebrow="Administration"
        title="Platform Overview"
        subtitle="Live database counts, provider integration health, and registered user directory."
      />
      {stats && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <StatCard label="Patients" value={stats.totalPatients} icon={<Users className="h-5 w-5" />} />
            <StatCard label="Hospitals" value={stats.totalHospitals} hint={`${stats.verifiedHospitals} verified`} icon={<Building2 className="h-5 w-5" />} />
            <StatCard label="Doctors" value={stats.totalDoctors} icon={<Stethoscope className="h-5 w-5" />} />
            <StatCard label="Medicines" value={stats.totalMedicines} icon={<Pill className="h-5 w-5" />} />
            <StatCard label="Bills Analyzed" value={stats.totalBillsAnalyzed} icon={<FileSearch className="h-5 w-5" />} />
          </div>

          <div id="integrations" className="mt-6">
          <Card>
            <h2 className="mb-3 text-sm font-semibold text-[#172B3A]">Integration Configuration Status</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E4EBED] text-[#667780]">
                  <tr>
                    <th className="py-2.5 font-semibold">Service</th>
                    <th className="py-2.5 font-semibold">Provider</th>
                    <th className="py-2.5 font-semibold">Status</th>
                    <th className="py-2.5 font-semibold">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4EBED]">
                  {stats.integrations.map((i) => (
                    <tr key={i.name}>
                      <td className="py-2.5 font-medium text-[#172B3A]">{i.name}</td>
                      <td className="py-2.5 text-[#667780]">{i.provider}</td>
                      <td className="py-2.5">
                        <Badge tone={i.configured ? 'success' : 'warning'}>
                          {i.configured ? 'CONFIGURED' : 'NOT CONFIGURED'}
                        </Badge>
                      </td>
                      <td className="py-2.5 text-[#667780]">{i.statusMessage}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
          </div>
        </>
      )}

      <div id="users" className="mt-6">
      <Card>
        <h2 className="mb-3 text-sm font-semibold text-[#172B3A]">Registered Users</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E4EBED] text-[#667780]">
              <tr>
                <th className="py-2.5 font-semibold">Name</th>
                <th className="py-2.5 font-semibold">Email</th>
                <th className="py-2.5 font-semibold">Role</th>
                <th className="py-2.5 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4EBED]">
              {(users.data?.items ?? []).map((u) => (
                <tr key={u.id}>
                  <td className="py-2.5 font-medium text-[#172B3A]">{u.fullName}</td>
                  <td className="py-2.5 text-[#667780]">{u.email}</td>
                  <td className="py-2.5"><Badge tone={u.role === 'ADMIN' ? 'teal' : 'neutral'}>{u.role}</Badge></td>
                  <td className="py-2.5"><Badge tone={u.isActive ? 'success' : 'danger'}>{u.isActive ? 'Active' : 'Inactive'}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      </div>
    </AdminLayout>
  );
}
