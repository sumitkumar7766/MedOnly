import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowUpRight,
  Bell,
  Bookmark,
  Bot,
  Building2,
  Calculator,
  FileSearch,
  Pill,
  Sparkles,
  Stethoscope,
  Wallet,
} from 'lucide-react';
import type {
  BillSummary,
  BudgetSummary,
  NotificationItem,
  SavedItemSummary,
} from '@medonly/shared-types';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../services/api';
import { PatientLayout } from '../../components/layout/Layouts';
import {
  Badge,
  Button,
  EmptyState,
  GlassCard,
  GlassMetricCard,
  ProgressBar,
  formatINR,
} from '../../components/ui';

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

const MODULE_LINKS = [
  {
    to: '/patient/assistant',
    title: 'AI Health Assistant',
    desc: 'Navigate symptoms, compare options, and ask in EN, HI, or Hinglish.',
    icon: Bot,
    accent: 'bg-[#DDF8EE] text-[#087B70]',
  },
  {
    to: '/patient/symptom-navigation',
    title: 'Symptom Guide',
    desc: 'Explore potentially relevant specialties with safety checks.',
    icon: Activity,
    accent: 'bg-[#EAF3FF] text-[#285CA8]',
  },
  {
    to: '/patient/hospitals',
    title: 'Find Hospitals',
    desc: 'Search by city, PIN code, specialty, or provider type.',
    icon: Building2,
    accent: 'bg-[#F3EEFF] text-[#6448BA]',
  },
  {
    to: '/patient/doctors',
    title: 'Find Doctors',
    desc: 'Browse listed doctors, qualifications, and consultation fees.',
    icon: Stethoscope,
    accent: 'bg-[#E6F7EF] text-[#1A7A50]',
  },
  {
    to: '/patient/cost-estimator',
    title: 'Cost Intelligence',
    desc: 'Estimate treatment ranges matched by city and room category.',
    icon: Calculator,
    accent: 'bg-[#FFF3E3] text-[#B36B12]',
  },
  {
    to: '/patient/medicines',
    title: 'Medicine Optimizer',
    desc: 'Compare strictly equivalent active-ingredient formulations.',
    icon: Pill,
    accent: 'bg-[#FCECF3] text-[#AE3F70]',
  },
];

export function PatientDashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');

  const savedQuery = useQuery({
    queryKey: ['saved-items'],
    queryFn: () => apiRequest<{ items: SavedItemSummary[] }>('/users/me/saved-items'),
  });
  const budgetsQuery = useQuery({
    queryKey: ['budgets'],
    queryFn: () => apiRequest<{ items: BudgetSummary[] }>('/budgets'),
  });
  const billsQuery = useQuery({
    queryKey: ['bills'],
    queryFn: () => apiRequest<{ items: BillSummary[] }>('/bills'),
  });
  const notifQuery = useQuery({
    queryKey: ['notifications'],
    queryFn: () => apiRequest<{ items: NotificationItem[] }>('/notifications'),
  });

  const savedItems = savedQuery.data?.items ?? [];
  const savedHospitals = savedItems.filter((s) => s.itemType === 'HOSPITAL');
  const savedDoctors = savedItems.filter((s) => s.itemType === 'DOCTOR');
  const budgets = budgetsQuery.data?.items ?? [];
  const bills = billsQuery.data?.items ?? [];
  const notifications = notifQuery.data?.items ?? [];
  const totalBudget = budgets.reduce((sum, b) => sum + b.plannedAmount, 0);
  const totalSpent = budgets.reduce((sum, b) => sum + b.totalActualExpenses, 0);

  const handleQuickSearch = (e: FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    navigate(q ? `/patient/assistant?q=${encodeURIComponent(q)}` : '/patient/assistant');
  };

  return (
    <PatientLayout>
      {/* Greeting Hero Banner */}
      <div className="glass-card-strong mb-6 overflow-hidden p-6 sm:p-7">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <Badge tone="teal" dot className="mb-2.5">
              Live MedOnly Workspace
            </Badge>
            <h1 className="text-2xl font-extrabold tracking-tight text-[#172B3A] sm:text-3xl">
              {getGreeting()},{' '}
              <span className="text-gradient-teal">{user?.fullName || 'Patient'}</span>
            </h1>
            <p className="mt-1.5 max-w-xl text-sm text-[#667780]">
              All metrics below come directly from your saved providers, uploaded bills, budgets,
              and notifications — never fabricated figures.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link to="/patient/assistant">
              <Button size="md">
                <Sparkles className="h-4 w-4" />
                Ask AI Guide
              </Button>
            </Link>
            <Link to="/patient/bill-analyzer">
              <Button variant="outline" size="md">
                <FileSearch className="h-4 w-4" />
                Analyze Bill
              </Button>
            </Link>
          </div>
        </div>

        <form onSubmit={handleQuickSearch} className="mt-5 flex flex-col gap-2 sm:flex-row">
          <div className="flex flex-1 items-center gap-2.5 rounded-full border border-[#172B3A]/10 bg-white/90 px-4 py-2.5 focus-within:border-[#0AA58F] focus-within:ring-2 focus-within:ring-[#0AA58F]/15">
            <Sparkles className="h-4 w-4 shrink-0 text-[#0AA58F]" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Ask AI Guide or search hospitals, costs, medicines..."
              className="min-w-0 flex-1 bg-transparent text-sm text-[#182B35] placeholder:text-[#899AA3] focus:outline-none"
            />
          </div>
          <Button type="submit" variant="secondary" size="md" className="shrink-0">
            Ask AI <ArrowUpRight className="h-4 w-4" />
          </Button>
        </form>
      </div>

      {/* Live API Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <GlassMetricCard
          label="Saved Providers"
          value={savedItems.length}
          hint={`${savedHospitals.length} hospitals • ${savedDoctors.length} doctors`}
          icon={<Bookmark className="h-5 w-5" />}
          accentClass="bg-[#DDF8EE] text-[#087B70]"
        />
        <GlassMetricCard
          label="Active Budgets"
          value={budgets.length}
          hint={`${formatINR(totalBudget)} planned`}
          icon={<Wallet className="h-5 w-5" />}
          accentClass="bg-[#EAF3FF] text-[#285CA8]"
        />
        <GlassMetricCard
          label="Tracked Expenses"
          value={formatINR(totalSpent)}
          hint="Across active budgets"
          icon={<Calculator className="h-5 w-5" />}
          accentClass="bg-[#F3EEFF] text-[#6448BA]"
        />
        <GlassMetricCard
          label="Uploaded Bills"
          value={bills.length}
          hint="Private document storage"
          icon={<FileSearch className="h-5 w-5" />}
          accentClass="bg-[#FFF3E3] text-[#B36B12]"
        />
      </div>

      {/* Platform Modules */}
      <div className="mt-8 mb-3 flex items-center justify-between">
        <h2 className="text-lg font-bold text-[#172B3A]">Healthcare Modules</h2>
        <Link to="/patient/compare" className="text-xs font-semibold text-[#087B70] hover:underline">
          Compare hospitals →
        </Link>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {MODULE_LINKS.map((m) => {
          const Icon = m.icon;
          return (
            <Link
              key={m.to}
              to={m.to}
              className="glass-card group flex flex-col justify-between p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0AA58F]/35 hover:shadow-[0_18px_40px_-16px_rgba(8,123,112,0.16)]"
            >
              <div>
                <div className="flex items-start justify-between">
                  <span className={`inline-flex h-11 w-11 items-center justify-center rounded-2xl ${m.accent}`}>
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/80 text-[#667780] transition-colors group-hover:bg-[#DDF8EE] group-hover:text-[#087B70]">
                    <ArrowUpRight className="h-4 w-4" />
                  </span>
                </div>
                <h3 className="mt-4 text-base font-bold text-[#172B3A] group-hover:text-[#087B70]">
                  {m.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#667780]">{m.desc}</p>
              </div>
            </Link>
          );
        })}
      </div>

      {/* Bills, Budgets, Saved & Activity */}
      <div className="mt-8 grid gap-5 lg:grid-cols-2">
        <GlassCard>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#172B3A]">Recent Uploaded Bills</h2>
            <Link to="/patient/bill-analyzer" className="text-xs font-semibold text-[#087B70] hover:underline">
              View all
            </Link>
          </div>
          {bills.length === 0 ? (
            <EmptyState
              icon={<FileSearch className="h-5 w-5" />}
              title="No bills uploaded yet"
              description="Upload a hospital bill to verify totals and flag items needing review."
              action={
                <Link to="/patient/bill-analyzer">
                  <Button size="sm" variant="secondary">Upload Bill</Button>
                </Link>
              }
            />
          ) : (
            <ul className="divide-y divide-[#172B3A]/6 text-sm">
              {bills.slice(0, 4).map((b) => (
                <li key={b.id} className="flex items-center justify-between py-2.5">
                  <div className="min-w-0 pr-3">
                    <p className="truncate font-semibold text-[#172B3A]">
                      {b.hospitalName || b.originalFileName}
                    </p>
                    <p className="text-xs text-[#667780]">
                      {b.processingStatus.replace(/_/g, ' ')}
                    </p>
                  </div>
                  <span className="font-bold text-[#172B3A] tabular-nums">
                    {formatINR(b.printedTotal)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </GlassCard>

        <GlassCard>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#172B3A]">Healthcare Budgets</h2>
            <Link to="/patient/budget" className="text-xs font-semibold text-[#087B70] hover:underline">
              Manage
            </Link>
          </div>
          {budgets.length === 0 ? (
            <EmptyState
              icon={<Wallet className="h-5 w-5" />}
              title="No budgets created yet"
              description="Plan consultations, diagnostics, and treatment expenses privately."
              action={
                <Link to="/patient/budget">
                  <Button size="sm" variant="secondary">Create Budget</Button>
                </Link>
              }
            />
          ) : (
            <ul className="space-y-3 text-sm">
              {budgets.slice(0, 3).map((b) => (
                <li key={b.id} className="rounded-2xl border border-white bg-[#F8FBFA]/90 p-3.5">
                  <div className="mb-2 flex justify-between font-semibold text-[#172B3A]">
                    <span>{b.budgetName}</span>
                    <span className="text-[#087B70] tabular-nums">{b.utilizationPercent}% used</span>
                  </div>
                  <ProgressBar
                    value={b.utilizationPercent}
                    tone={b.utilizationPercent > 95 ? 'danger' : b.utilizationPercent > 75 ? 'warning' : 'teal'}
                  />
                  <p className="mt-1.5 text-xs text-[#667780] tabular-nums">
                    {formatINR(b.totalActualExpenses)} spent of {formatINR(b.plannedAmount)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </GlassCard>

        <GlassCard>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#172B3A]">Saved Hospitals &amp; Doctors</h2>
            <Link to="/patient/profile" className="text-xs font-semibold text-[#087B70] hover:underline">
              Manage
            </Link>
          </div>
          {savedItems.length === 0 ? (
            <EmptyState
              icon={<Bookmark className="h-5 w-5" />}
              title="No saved providers yet"
              description="Bookmark hospitals or doctors during discovery to compare them quickly."
              action={
                <Link to="/patient/hospitals">
                  <Button size="sm" variant="secondary">Explore Hospitals</Button>
                </Link>
              }
            />
          ) : (
            <ul className="divide-y divide-[#172B3A]/6 text-sm">
              {savedItems.slice(0, 4).map((s) => (
                <li key={s.id} className="flex items-center justify-between py-2.5">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#172B3A]">
                      {s.hospital?.name || s.doctor?.fullName || 'Saved provider'}
                    </p>
                    <p className="text-xs text-[#667780]">
                      {s.hospital?.city || s.doctor?.specialty || s.itemType}
                    </p>
                  </div>
                  <Badge tone={s.itemType === 'HOSPITAL' ? 'info' : 'purple'}>{s.itemType}</Badge>
                </li>
              ))}
            </ul>
          )}
        </GlassCard>

        <GlassCard>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#172B3A]">Recent Notifications</h2>
            <Link to="/patient/notifications" className="text-xs font-semibold text-[#087B70] hover:underline">
              View all
            </Link>
          </div>
          {notifications.length === 0 ? (
            <EmptyState
              icon={<Bell className="h-5 w-5" />}
              title="All caught up"
              description="No new alerts right now. Budget and bill updates appear here."
            />
          ) : (
            <ul className="space-y-2.5 text-sm">
              {notifications.slice(0, 4).map((n) => (
                <li
                  key={n.id}
                  className={`rounded-2xl border p-3 ${
                    n.isRead ? 'border-white bg-[#F8FBFA]/70 opacity-75' : 'border-[#0AA58F]/25 bg-[#EFFAF6]/80'
                  }`}
                >
                  <p className="text-xs font-bold text-[#172B3A]">{n.title}</p>
                  <p className="mt-0.5 text-xs text-[#667780]">{n.message}</p>
                </li>
              ))}
            </ul>
          )}
        </GlassCard>
      </div>
    </PatientLayout>
  );
}
