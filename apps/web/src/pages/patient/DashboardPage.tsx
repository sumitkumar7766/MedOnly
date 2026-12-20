import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Activity,
  Bot,
  Building2,
  Calculator,
  FileSearch,
  Pill,
  Wallet,
} from 'lucide-react';
import type { BillSummary, BudgetSummary, SavedItemSummary } from '@medonly/shared-types';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../services/api';
import { PatientLayout } from '../../components/layout/Layouts';
import { Card, EmptyState, PageHeader, StatCard, formatINR } from '../../components/ui';

export function PatientDashboardPage() {
  const { user } = useAuth();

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

  return (
    <PatientLayout>
      <PageHeader
        title={`Welcome, ${user?.fullName || 'Patient'}`}
        subtitle="Your live MedOnly healthcare navigation and cost workspace."
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Saved Providers" value={savedCount} hint="Hospitals & doctors" icon={<Building2 className="h-5 w-5" />} />
        <StatCard label="Active Budgets" value={budgets.length} hint={`${formatINR(totalBudget)} planned`} icon={<Wallet className="h-5 w-5" />} />
        <StatCard label="Tracked Expenses" value={formatINR(totalSpent)} hint="Across active budgets" icon={<Calculator className="h-5 w-5" />} />
        <StatCard label="Uploaded Bills" value={bills.length} hint="Stored privately" icon={<FileSearch className="h-5 w-5" />} />
      </div>

      <h2 className="mt-8 mb-3 text-base font-semibold text-[#172B35]">Quick Actions</h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[
          { to: '/patient/assistant', title: 'AI Health Assistant', desc: 'Ask health navigation questions safely.', icon: Bot },
          { to: '/patient/symptom-navigation', title: 'Symptom Guide', desc: 'Find potentially relevant specialties.', icon: Activity },
          { to: '/patient/hospitals', title: 'Find Hospitals', desc: 'Search by city, specialty, or PIN code.', icon: Building2 },
          { to: '/patient/cost-estimator', title: 'Estimate Cost', desc: 'Review treatment ranges by room type.', icon: Calculator },
          { to: '/patient/bill-analyzer', title: 'Analyze a Bill', desc: 'Check math and possible duplicates.', icon: FileSearch },
          { to: '/patient/medicines', title: 'Compare Medicines', desc: 'Strict equivalence price comparisons.', icon: Pill },
        ].map((q) => {
          const Icon = q.icon;
          return (
            <Link key={q.to} to={q.to} className="group rounded-xl border border-[#E2E8F0] bg-white p-4 transition-colors hover:border-[#0D9488]">
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-[#E8F7F4] p-2 text-[#0D9488]">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#172B35] group-hover:text-[#0D9488]">{q.title}</p>
                  <p className="text-xs text-[#64748B]">{q.desc}</p>
                </div>
              </div>
            </Link>
          );
        })}
      </div>

      <div className="mt-8 grid gap-5 lg:grid-cols-2">
        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#172B35]">Recent Uploaded Bills</h2>
            <Link to="/patient/bill-analyzer" className="text-xs font-medium text-[#0D9488] hover:underline">View all</Link>
          </div>
          {bills.length === 0 ? (
            <EmptyState
              title="No bills uploaded yet"
              description="Upload a hospital bill to verify totals and flag potential discrepancies."
            />
          ) : (
            <ul className="divide-y divide-[#E2E8F0] text-sm">
              {bills.slice(0, 4).map((b) => (
                <li key={b.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-medium text-[#172B35]">{b.hospitalName || b.originalFileName}</p>
                    <p className="text-xs text-[#64748B]">{b.processingStatus.replace(/_/g, ' ')}</p>
                  </div>
                  <span className="font-semibold text-[#172B35]">{formatINR(b.printedTotal)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#172B35]">Healthcare Budgets</h2>
            <Link to="/patient/budget" className="text-xs font-medium text-[#0D9488] hover:underline">Manage</Link>
          </div>
          {budgets.length === 0 ? (
            <EmptyState
              title="No budgets created yet"
              description="Plan treatment, diagnostic, and medicine expenses privately."
            />
          ) : (
            <ul className="space-y-3 text-sm">
              {budgets.slice(0, 3).map((b) => (
                <li key={b.id} className="rounded-lg border border-[#E2E8F0] p-3">
                  <div className="flex justify-between font-medium text-[#172B35]">
                    <span>{b.budgetName}</span>
                    <span>{b.utilizationPercent}% used</span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#F1F5F9]">
                    <div
                      className="h-full bg-[#0D9488]"
                      style={{ width: `${Math.min(b.utilizationPercent, 100)}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-xs text-[#64748B]">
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
