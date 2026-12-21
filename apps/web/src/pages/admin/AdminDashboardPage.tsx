import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  Bot,
  Building2,
  ClipboardCheck,
  FileSearch,
  IndianRupee,
  Pill,
  ShieldCheck,
  Stethoscope,
  Tags,
  Users,
} from 'lucide-react';
import type { IntegrationStatusItem } from '@medonly/shared-types';
import { apiRequest } from '../../services/api';
import { AdminLayout } from '../../components/layout/Layouts';
import {
  Alert,
  Badge,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  StatCard,
} from '../../components/ui';

interface AdminDashboardData {
  totalPatients: number;
  activePatients: number;
  totalAdmins: number;
  activeUsers: number;
  totalHospitals: number;
  verifiedHospitals: number;
  totalDoctors: number;
  verifiedDoctors: number;
  totalSpecialties: number;
  totalTreatments: number;
  totalTreatmentPrices: number;
  totalMedicines: number;
  totalBillsUploaded: number;
  totalBillsAnalyzed: number;
  totalBillsFailed: number;
  totalConversations: number;
  totalAiMessages: number;
  emergencyEscalations: number;
  unverifiedRecords: number;
  integrations: IntegrationStatusItem[];
  recentActivity: Array<{
    _id: string;
    action: string;
    entityType: string;
    summary: string;
    createdAt: string;
    actorId?: { fullName?: string; email?: string };
  }>;
}

interface TrendPoint {
  _id: string;
  count: number;
}

interface TrendsData {
  days: number;
  patients: TrendPoint[];
  conversations: TrendPoint[];
  bills: TrendPoint[];
}

interface DistributionsData {
  defaultLocation: string;
  currency: string;
  hospitalsByLocality: TrendPoint[];
  doctorsBySpecialty: TrendPoint[];
  billsByStatus: TrendPoint[];
  verificationBreakdown: TrendPoint[];
  pharmacyCount: number;
  notificationsCount: number;
}

function HorizontalBarCard({
  title,
  subtitle,
  points,
  color,
}: {
  title: string;
  subtitle: string;
  points: TrendPoint[];
  color: string;
}) {
  const max = Math.max(...points.map((p) => p.count), 1);
  return (
    <Card>
      <div className="mb-3">
        <h3 className="text-sm font-bold text-[#172B3A]">{title}</h3>
        <p className="text-xs text-[#667780]">{subtitle}</p>
      </div>
      {points.length === 0 ? (
        <p className="text-xs text-[#667780]">No database records yet.</p>
      ) : (
        <div className="space-y-2.5">
          {points.slice(0, 8).map((p) => (
            <div key={p._id} className="space-y-1 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-medium text-[#172B3A]">
                  {(p._id || 'Unspecified').replace(/_/g, ' ')}
                </span>
                <span className="font-bold text-[#087B70] tabular-nums">{p.count}</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#172B3A]/8">
                <div
                  className={`h-full rounded-full ${color}`}
                  style={{ width: `${Math.max((p.count / max) * 100, 6)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

function MiniBarChart({
  title,
  subtitle,
  points,
  barColor,
}: {
  title: string;
  subtitle: string;
  points: TrendPoint[];
  barColor: string;
}) {
  const total = points.reduce((acc, p) => acc + p.count, 0);
  const max = Math.max(...points.map((p) => p.count), 1);

  return (
    <Card className="flex flex-col">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-[#172B3A]">{title}</h3>
          <p className="text-xs text-[#667780]">{subtitle}</p>
        </div>
        <span className="rounded-full bg-[#EFFAF6] px-2.5 py-0.5 text-xs font-bold text-[#087B70] tabular-nums">
          {total} total
        </span>
      </div>
      {points.length === 0 ? (
        <div className="flex h-28 items-center justify-center rounded-2xl border border-dashed border-[#E4EBED] text-xs text-[#667780]">
          No activity recorded in this window
        </div>
      ) : (
        <div className="mt-auto flex h-28 items-end gap-1.5 pt-2">
          {points.map((p) => {
            const pct = Math.max((p.count / max) * 100, 10);
            return (
              <div
                key={p._id}
                className="group flex flex-1 flex-col items-center gap-1"
                title={`${p._id}: ${p.count}`}
              >
                <div className="relative flex w-full flex-1 items-end justify-center">
                  <div
                    className={`w-full max-w-[26px] rounded-t-lg transition-all ${barColor}`}
                    style={{ height: `${pct}%` }}
                  />
                </div>
                <span className="text-[9px] font-medium text-[#899AA3] tabular-nums">
                  {p._id.slice(5)}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

export function AdminDashboardPage() {
  const overview = useQuery({
    queryKey: ['admin-dashboard'],
    queryFn: () => apiRequest<AdminDashboardData>('/admin/dashboard'),
  });

  const trends = useQuery({
    queryKey: ['admin-trends', 14],
    queryFn: () => apiRequest<TrendsData>('/admin/analytics/trends?days=14'),
  });

  const distributions = useQuery({
    queryKey: ['admin-distributions'],
    queryFn: () => apiRequest<DistributionsData>('/admin/analytics/distributions'),
  });

  if (overview.isLoading) {
    return (
      <AdminLayout>
        <LoadingState label="Loading platform metrics..." />
      </AdminLayout>
    );
  }

  if (overview.isError) {
    return (
      <AdminLayout>
        <ErrorState
          message={
            overview.error instanceof Error
              ? overview.error.message
              : 'Failed to load admin dashboard.'
          }
        />
      </AdminLayout>
    );
  }

  const stats = overview.data!;

  return (
    <AdminLayout>
      <PageHeader
        eyebrow="Administration • Bhopal, Madhya Pradesh"
        title="Platform Overview & Health"
        subtitle="Live MongoDB-derived KPIs, Bhopal locality analytics, 14-day trends, provider health, and audit activity."
        action={
          stats.unverifiedRecords > 0 ? (
            <Link
              to="/admin/verification"
              className="inline-flex items-center gap-2 rounded-full bg-[#FEF4E4] px-4 py-2 text-xs font-semibold text-[#9A6012] border border-[#F2A34A]/30 hover:bg-[#FDE9C7]"
            >
              <ClipboardCheck className="h-3.5 w-3.5" />
              {stats.unverifiedRecords} pending review
            </Link>
          ) : undefined
        }
      />

      <div className="mb-5">
        <Alert tone="warning" title="DEMO DATA — Bhopal, Madhya Pradesh (INR)">
          Synthetic illustrative information. Not real healthcare provider or pricing information. All counts and charts below are aggregated live from MongoDB.
        </Alert>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Patients"
          value={stats.totalPatients}
          hint={`${stats.activePatients} active • ${stats.totalAdmins} admin(s)`}
          icon={<Users className="h-5 w-5" />}
        />
        <StatCard
          label="Hospitals"
          value={stats.totalHospitals}
          hint={`${stats.verifiedHospitals} verified / published`}
          icon={<Building2 className="h-5 w-5" />}
        />
        <StatCard
          label="Doctors"
          value={stats.totalDoctors}
          hint={`${stats.verifiedDoctors} verified`}
          icon={<Stethoscope className="h-5 w-5" />}
        />
        <StatCard
          label="AI Conversations"
          value={stats.totalConversations}
          hint={`${stats.totalAiMessages} responses • ${stats.emergencyEscalations} emergency flags`}
          icon={<Bot className="h-5 w-5" />}
        />
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Specialties"
          value={stats.totalSpecialties}
          icon={<Tags className="h-5 w-5" />}
        />
        <StatCard
          label="Treatments & Pricing"
          value={stats.totalTreatments}
          hint={`${stats.totalTreatmentPrices} price records`}
          icon={<IndianRupee className="h-5 w-5" />}
        />
        <StatCard
          label="Medicines"
          value={stats.totalMedicines}
          icon={<Pill className="h-5 w-5" />}
        />
        <StatCard
          label="Bill Jobs"
          value={stats.totalBillsUploaded}
          hint={`${stats.totalBillsAnalyzed} analyzed • ${stats.totalBillsFailed} failed`}
          icon={<FileSearch className="h-5 w-5" />}
        />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <MiniBarChart
          title="Patient Registrations"
          subtitle="Last 14 days"
          points={trends.data?.patients ?? []}
          barColor="bg-gradient-to-t from-[#087B70] to-[#0AA58F]"
        />
        <MiniBarChart
          title="AI Assistant Sessions"
          subtitle="Last 14 days"
          points={trends.data?.conversations ?? []}
          barColor="bg-gradient-to-t from-[#3B7BE3] to-[#6DA6FF]"
        />
        <MiniBarChart
          title="Bills Uploaded"
          subtitle="Last 14 days"
          points={trends.data?.bills ?? []}
          barColor="bg-gradient-to-t from-[#7A5FD3] to-[#A68FF0]"
        />
      </div>

      {distributions.data && (
        <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <HorizontalBarCard
            title="Bhopal Hospitals by Locality"
            subtitle="Live directory distribution"
            points={distributions.data.hospitalsByLocality}
            color="bg-gradient-to-r from-[#087B70] to-[#0AA58F]"
          />
          <HorizontalBarCard
            title="Doctors by Specialty"
            subtitle="Live clinician distribution"
            points={distributions.data.doctorsBySpecialty}
            color="bg-gradient-to-r from-[#3B7BE3] to-[#6DA6FF]"
          />
          <HorizontalBarCard
            title="Bill Analysis Status"
            subtitle="OCR & review pipeline"
            points={distributions.data.billsByStatus}
            color="bg-gradient-to-r from-[#7A5FD3] to-[#A68FF0]"
          />
          <HorizontalBarCard
            title="Verification Status"
            subtitle={`${distributions.data.pharmacyCount} demo pharmacies • ${distributions.data.notificationsCount} notifications`}
            points={distributions.data.verificationBreakdown}
            color="bg-gradient-to-r from-[#E5993B] to-[#F2A34A]"
          />
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#172B3A]">
              <Activity className="h-4 w-4 text-[#0AA58F]" />
              System & Integration Health
            </h2>
            <Badge tone="info" dot>
              Live Checks
            </Badge>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E4EBED] text-[#667780]">
                <tr>
                  <th className="py-2.5 pr-3 font-semibold">Service</th>
                  <th className="py-2.5 pr-3 font-semibold">Provider</th>
                  <th className="py-2.5 pr-3 font-semibold">Status</th>
                  <th className="py-2.5 font-semibold">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4EBED]">
                {stats.integrations.map((i) => (
                  <tr key={i.name}>
                    <td className="py-2.5 pr-3 font-semibold text-[#172B3A]">{i.name}</td>
                    <td className="py-2.5 pr-3 text-[#667780]">{i.provider}</td>
                    <td className="py-2.5 pr-3">
                      <Badge tone={i.configured ? 'success' : 'warning'} dot>
                        {i.configured ? 'CONFIGURED' : 'NOT SET'}
                      </Badge>
                    </td>
                    <td className="py-2.5 text-[#667780]">{i.statusMessage}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#172B3A]">
              <ShieldCheck className="h-4 w-4 text-[#0AA58F]" />
              Recent Admin Activity
            </h2>
            <Link to="/admin/audit-logs" className="text-xs font-semibold text-[#0AA58F] hover:underline">
              View all
            </Link>
          </div>
          {stats.recentActivity.length === 0 ? (
            <EmptyState
              icon={<AlertTriangle className="h-5 w-5" />}
              title="No audit events yet"
              description="Administrative actions like verifications, broadcasts, and account updates appear here automatically."
            />
          ) : (
            <ul className="divide-y divide-[#E4EBED]">
              {stats.recentActivity.map((log) => (
                <li key={log._id} className="py-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#172B3A]">{log.action}</span>
                    <span className="text-[11px] text-[#899AA3]">
                      {new Date(log.createdAt).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                      })}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[#667780]">{log.summary}</p>
                  <p className="mt-0.5 text-[11px] text-[#899AA3]">
                    {log.actorId?.fullName || log.actorId?.email || 'Admin'}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </AdminLayout>
  );
}
