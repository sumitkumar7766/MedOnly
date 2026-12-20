import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowUpRight,
  Bell,
  Building2,
  Calculator,
  Clock,
  FileSearch,
  Heart,
  Mic,
  Moon,
  Pill,
  Sparkles,
  Wallet,
} from 'lucide-react';
import type { BillSummary, BudgetSummary, SavedItemSummary } from '@medonly/shared-types';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../services/api';
import { PatientLayout } from '../../components/layout/Layouts';
import { Button, Card, EcgSparkline, EmptyState, formatINR } from '../../components/ui';

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good Morning,';
  if (hour < 17) return 'Good Afternoon,';
  return 'Good Evening,';
}

export function PatientDashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [askQuery, setAskQuery] = useState('');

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

  const savedCount = savedQuery.data?.items.length ?? 0;
  const budgets = budgetsQuery.data?.items ?? [];
  const bills = billsQuery.data?.items ?? [];
  const totalBudget = budgets.reduce((sum, b) => sum + b.plannedAmount, 0);
  const totalSpent = budgets.reduce((sum, b) => sum + b.totalActualExpenses, 0);

  const handleAskSubmit = (e: FormEvent) => {
    e.preventDefault();
    const q = askQuery.trim();
    navigate(q ? `/patient/assistant?q=${encodeURIComponent(q)}` : '/patient/assistant');
  };

  return (
    <PatientLayout>
      {/* Top Greeting Header matching Screen 1 */}
      <div className="mb-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <img
            src="/images/user-avatar.jpg"
            alt={user?.fullName || 'Patient'}
            className="h-12 w-12 rounded-full object-cover ring-2 ring-white shadow-sm"
          />
          <div>
            <p className="text-lg font-bold leading-tight tracking-tight text-[#141B16]">
              {getGreeting()}
            </p>
            <p className="text-sm font-medium text-[#5F6B62]">
              {user?.fullName || 'Olivia Reed'}
            </p>
          </div>
        </div>
        <Link
          to="/patient/notifications"
          aria-label="View notifications"
          className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-[#141B16] shadow-[0_8px_20px_-10px_rgba(20,27,22,0.22)] hover:bg-[#EFF3EE] transition-colors"
        >
          <Bell className="h-[19px] w-[19px]" />
        </Link>
      </div>

      {/* Ask Anything AI Pill Bar + Solid Black Mic Button */}
      <form
        onSubmit={handleAskSubmit}
        className="mb-6 flex items-center gap-2 rounded-full border border-white/80 bg-white/90 py-1.5 pl-4 pr-1.5 shadow-[0_12px_28px_-16px_rgba(30,45,32,0.2)] backdrop-blur-md"
      >
        <Sparkles className="h-[18px] w-[18px] shrink-0 text-[#5C7556]" />
        <input
          value={askQuery}
          onChange={(e) => setAskQuery(e.target.value)}
          placeholder="Ask anything about your health"
          className="min-w-0 flex-1 bg-transparent py-2 text-sm text-[#141B16] placeholder:text-[#5F6B62] focus:outline-none"
        />
        <button
          type="button"
          onClick={() => navigate('/patient/assistant')}
          aria-label="Open AI voice assistant"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0B0D0C] text-white shadow-sm transition-transform hover:scale-105 cursor-pointer"
        >
          <Mic className="h-[18px] w-[18px]" />
        </button>
      </form>

      {/* Main 2-column Desktop Showcase matching Screen 1 */}
      <div className="grid gap-6 lg:grid-cols-[1.08fr_0.92fr]">
        {/* Left column: Today's Overview */}
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-bold tracking-tight text-[#141B16]">
              Today&apos;s Overview
            </h2>
            <span className="rounded-full bg-[#FBF1DF] px-2.5 py-0.5 text-[10px] font-semibold text-[#8F5B10]">
              Illustrative Vitals
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            {/* Heart Rate Card */}
            <div className="flex flex-col justify-between rounded-[26px] border border-white/80 bg-white/95 p-4 shadow-[0_14px_30px_-18px_rgba(32,48,34,0.2)]">
              <div className="flex items-start gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FDE8EC] text-[#E94E66]">
                  <Heart className="h-[18px] w-[18px] fill-[#E94E66]" />
                </span>
                <div>
                  <p className="text-sm font-bold leading-tight text-[#141B16]">Heart rate</p>
                  <p className="text-xs font-medium text-[#5F6B62]">Normal</p>
                </div>
              </div>
              <div className="mt-4 flex items-end gap-2">
                <div className="min-w-0 flex-1 rounded-2xl bg-[#EEF2ED] px-2 py-2.5">
                  <EcgSparkline className="h-11 w-full" />
                </div>
                <div className="flex h-[64px] w-[52px] shrink-0 flex-col items-center justify-center rounded-2xl bg-[#6E8967] text-white shadow-[0_8px_18px_-8px_rgba(92,117,86,0.75)]">
                  <span className="text-lg font-bold leading-none">76</span>
                  <span className="mt-0.5 text-[10px] font-medium text-white/85">bpm</span>
                </div>
              </div>
            </div>

            {/* Sleep Quality Card */}
            <div className="sage-sleep-gradient flex flex-col justify-between rounded-[26px] border border-white/80 p-4 shadow-[0_14px_30px_-18px_rgba(32,48,34,0.2)]">
              <div className="flex items-start gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#6E8967] shadow-xs">
                  <Moon className="h-[18px] w-[18px] fill-[#7A9673]" />
                </span>
                <div>
                  <p className="text-sm font-bold leading-tight text-[#141B16]">Sleep Quality</p>
                  <p className="text-xs font-medium text-[#5F6B62]">Good</p>
                </div>
              </div>
              <div className="mt-6">
                <p className="text-[28px] font-bold leading-none tracking-tight text-[#141B16]">
                  7h 24m
                </p>
                <p className="mt-1.5 text-[11px] font-medium text-[#556E4F]">Deep cycle: 2h 10m</p>
              </div>
            </div>
          </div>

          {/* Medications Reminder Card */}
          <Link
            to="/patient/medicines"
            className="sage-meds-gradient group relative mt-3.5 flex min-h-[104px] items-center overflow-hidden rounded-[26px] border border-white/80 p-4 shadow-[0_14px_30px_-18px_rgba(32,48,68,0.2)] transition-transform hover:-translate-y-0.5"
          >
            <img
              src="/images/med-pills.jpg"
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute right-0 top-0 h-full w-3/4 object-cover object-right opacity-90"
            />
            <div className="relative z-10 flex flex-col gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-[#496E91] shadow-xs">
                  <Pill className="h-[18px] w-[18px]" />
                </span>
                <p className="text-sm font-bold text-[#141B16]">Medications Reminder</p>
              </div>
              <p className="text-xs font-semibold text-[#3C4B5A]">
                Paracetamol – 10:00 AM
              </p>
            </div>
          </Link>
        </section>

        {/* Right column: Upcoming Appointment Card matching Screen 1 */}
        <section className="flex flex-col">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-bold tracking-tight text-[#141B16]">
              Upcoming Appointment
            </h2>
            <Link
              to="/patient/doctors"
              className="text-xs font-semibold text-[#556E4F] hover:underline"
            >
              Browse doctors
            </Link>
          </div>

          <div className="relative flex min-h-[258px] flex-1 items-stretch justify-between overflow-hidden rounded-[28px] border border-white/80 bg-white/95 p-5 shadow-[0_16px_34px_-18px_rgba(32,48,34,0.22)]">
            {/* Soft sage glow behind doctor portrait */}
            <div className="pointer-events-none absolute -bottom-10 -right-8 h-56 w-56 rounded-full bg-[#DCE6D9]/75 blur-2xl" />

            <div className="relative z-10 flex flex-col justify-between pr-2">
              <div>
                <p className="text-xs font-semibold text-[#5F6B62]">Cardiology</p>
                <h3 className="mt-1 text-2xl font-bold tracking-tight text-[#141B16]">
                  Dr. Sarah Lee
                </h3>
                <p className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#3D4840]">
                  <Clock className="h-3.5 w-3.5 text-[#5F6B62]" />
                  Tomorrow, 4:30 PM
                </p>
              </div>

              <div className="mt-6">
                <span className="inline-flex rounded-full bg-[#EEF2ED] px-3.5 py-2 text-xs font-semibold text-[#3D4840]">
                  Video Consultation
                </span>
              </div>
            </div>

            <div className="relative z-10 flex w-[150px] shrink-0 items-end justify-end sm:w-[175px]">
              <img
                src="/images/doctor-cardiology.jpg"
                alt="Dr. Sarah Lee"
                className="h-[235px] w-full object-contain object-bottom mix-blend-multiply"
              />
              <Link
                to="/patient/doctors"
                aria-label="Open appointment details"
                className="absolute bottom-0 right-0 flex h-11 w-11 items-center justify-center rounded-full bg-[#0B0D0C] text-white shadow-[0_10px_20px_-6px_rgba(11,13,12,0.55)] transition-transform hover:scale-105"
              >
                <ArrowUpRight className="h-5 w-5" />
              </Link>
            </div>
          </div>
        </section>
      </div>

      {/* Live MedOnly Workspace Stats */}
      <div className="mt-8 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-[24px] border border-white/80 bg-white/85 p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#5F6B62]">Saved Providers</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#DCE6D9] text-[#556E4F]">
              <Building2 className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-[#141B16]">{savedCount}</p>
          <p className="text-xs text-[#8A958D]">Hospitals &amp; doctors</p>
        </div>

        <div className="rounded-[24px] border border-white/80 bg-white/85 p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#5F6B62]">Active Budgets</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#DCE6D9] text-[#556E4F]">
              <Wallet className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-[#141B16]">{budgets.length}</p>
          <p className="text-xs text-[#8A958D]">{formatINR(totalBudget)} planned</p>
        </div>

        <div className="rounded-[24px] border border-white/80 bg-white/85 p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#5F6B62]">Tracked Expenses</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#DCE6D9] text-[#556E4F]">
              <Calculator className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-[#141B16]">{formatINR(totalSpent)}</p>
          <p className="text-xs text-[#8A958D]">Across active budgets</p>
        </div>

        <div className="rounded-[24px] border border-white/80 bg-white/85 p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#5F6B62]">Uploaded Bills</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#DCE6D9] text-[#556E4F]">
              <FileSearch className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-[#141B16]">{bills.length}</p>
          <p className="text-xs text-[#8A958D]">Stored privately</p>
        </div>
      </div>

      {/* Quick Actions */}
      <h2 className="mt-8 mb-3 text-base font-bold tracking-tight text-[#141B16]">Quick Actions</h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[
          { to: '/patient/assistant', title: 'AI Health Assistant', desc: 'Ask health navigation questions safely.', icon: Sparkles },
          { to: '/patient/symptom-navigation', title: 'Symptom Guide', desc: 'Find potentially relevant specialties.', icon: Activity },
          { to: '/patient/hospitals', title: 'Find Hospitals', desc: 'Search by city, specialty, or PIN code.', icon: Building2 },
          { to: '/patient/cost-estimator', title: 'Estimate Cost', desc: 'Review treatment ranges by room type.', icon: Calculator },
          { to: '/patient/bill-analyzer', title: 'Analyze a Bill', desc: 'Check math and possible duplicates.', icon: FileSearch },
          { to: '/patient/medicines', title: 'Compare Medicines', desc: 'Strict equivalence price comparisons.', icon: Pill },
        ].map((q) => {
          const Icon = q.icon;
          return (
            <Link
              key={q.to}
              to={q.to}
              className="group flex items-center justify-between rounded-[22px] border border-white/80 bg-white/85 p-4 shadow-xs transition-all hover:-translate-y-0.5 hover:bg-white hover:border-[#8AA383]/60"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#E4ECE2] text-[#556E4F]">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-[#141B16] group-hover:text-[#556E4F]">
                    {q.title}
                  </p>
                  <p className="text-xs text-[#5F6B62]">{q.desc}</p>
                </div>
              </div>
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EFF3EE] text-[#141B16] group-hover:bg-[#0B0D0C] group-hover:text-white transition-colors">
                <ArrowUpRight className="h-4 w-4" />
              </span>
            </Link>
          );
        })}
      </div>

      {/* Live Recent Bills & Budgets */}
      <div className="mt-8 grid gap-5 lg:grid-cols-2">
        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#141B16]">Recent Uploaded Bills</h2>
            <Link to="/patient/bill-analyzer" className="text-xs font-semibold text-[#556E4F] hover:underline">
              View all
            </Link>
          </div>
          {bills.length === 0 ? (
            <EmptyState
              icon={<FileSearch className="h-5 w-5" />}
              title="No bills uploaded yet"
              description="Upload a hospital bill to verify totals and review potential discrepancies."
              action={<Link to="/patient/bill-analyzer"><Button size="sm" variant="secondary">Upload Bill</Button></Link>}
            />
          ) : (
            <ul className="divide-y divide-[#DCE4DA] text-sm">
              {bills.slice(0, 4).map((b) => (
                <li key={b.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-semibold text-[#141B16]">{b.hospitalName || b.originalFileName}</p>
                    <p className="text-xs text-[#5F6B62]">{b.processingStatus.replace(/_/g, ' ')}</p>
                  </div>
                  <span className="font-bold text-[#141B16]">{formatINR(b.printedTotal)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#141B16]">Healthcare Budgets</h2>
            <Link to="/patient/budget" className="text-xs font-semibold text-[#556E4F] hover:underline">
              Manage
            </Link>
          </div>
          {budgets.length === 0 ? (
            <EmptyState
              icon={<Wallet className="h-5 w-5" />}
              title="No budgets created yet"
              description="Organize planned consultations, diagnostics, and treatment costs privately."
              action={<Link to="/patient/budget"><Button size="sm" variant="secondary">Create Budget</Button></Link>}
            />
          ) : (
            <ul className="space-y-3 text-sm">
              {budgets.slice(0, 3).map((b) => (
                <li key={b.id} className="rounded-2xl border border-[#DCE4DA] bg-[#F5F8F4] p-3.5">
                  <div className="flex justify-between font-semibold text-[#141B16]">
                    <span>{b.budgetName}</span>
                    <span className="text-[#556E4F]">{b.utilizationPercent}% used</span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#DCE6D9]">
                    <div
                      className="h-full rounded-full bg-[#6E8967]"
                      style={{ width: `${Math.min(b.utilizationPercent, 100)}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-xs text-[#5F6B62]">
                    {formatINR(b.totalActualExpenses)} spent of {formatINR(b.plannedAmount)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </PatientLayout>
  );
}
