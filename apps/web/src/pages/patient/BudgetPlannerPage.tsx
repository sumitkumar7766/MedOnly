import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2, Wallet } from 'lucide-react';
import type { BudgetExpenseCategory, BudgetSummary } from '@medonly/shared-types';
import { apiRequest } from '../../services/api';
import { PatientLayout } from '../../components/layout/Layouts';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  PageHeader,
  ProgressBar,
  Select,
  formatINR,
} from '../../components/ui';

export function BudgetPlannerPage() {
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [plannedAmount, setPlannedAmount] = useState('');
  const [expTitle, setExpTitle] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expCategory, setExpCategory] = useState<BudgetExpenseCategory>('CONSULTATION');
  const [activeBudgetId, setActiveBudgetId] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ['budgets'],
    queryFn: () => apiRequest<{ items: BudgetSummary[] }>('/budgets'),
  });

  const createBudget = useMutation({
    mutationFn: () =>
      apiRequest('/budgets', {
        method: 'POST',
        body: JSON.stringify({ budgetName: name, plannedAmount: Number(plannedAmount) }),
      }),
    onSuccess: () => {
      setName('');
      setPlannedAmount('');
      void qc.invalidateQueries({ queryKey: ['budgets'] });
    },
  });

  const addExpense = useMutation({
    mutationFn: (budgetId: string) =>
      apiRequest(`/budgets/${budgetId}/expenses`, {
        method: 'POST',
        body: JSON.stringify({
          category: expCategory,
          title: expTitle,
          plannedAmount: Number(expAmount),
          actualAmount: Number(expAmount),
          status: 'PAID',
        }),
      }),
    onSuccess: () => {
      setExpTitle('');
      setExpAmount('');
      void qc.invalidateQueries({ queryKey: ['budgets'] });
    },
  });

  const deleteBudget = useMutation({
    mutationFn: (id: string) => apiRequest(`/budgets/${id}`, { method: 'DELETE' }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['budgets'] }),
  });

  const budgets = query.data?.items ?? [];

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || Number(plannedAmount) < 0) return;
    createBudget.mutate();
  };

  return (
    <PatientLayout>
      <PageHeader
        eyebrow="Financial Planning"
        title="Healthcare Budget Planner"
        subtitle="Track planned versus actual consultations, diagnostics, and treatment costs privately."
      />
      <Card className="mb-6">
        <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-[1fr_200px_auto] sm:items-end">
          <Input label="Budget Name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g., Family Annual Checkups" required />
          <Input label="Planned Amount (â‚¹)" type="number" min="0" value={plannedAmount} onChange={(e) => setPlannedAmount(e.target.value)} required />
          <Button type="submit" loading={createBudget.isPending}><Plus className="h-4 w-4" /> Create</Button>
        </form>
      </Card>

      {budgets.length === 0 ? (
        <EmptyState
          icon={<Wallet className="h-5 w-5" />}
          title="No healthcare budgets yet"
          description="Create your first budget above to keep track of medical expenses."
        />
      ) : (
        <div className="space-y-4">
          {budgets.map((b) => (
            <Card key={b.id} className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-[#172B3A]">{b.budgetName}</h3>
                  <p className="text-xs text-[#667780]">
                    Spent {formatINR(b.totalActualExpenses)} of {formatINR(b.plannedAmount)} â€¢ Remaining {formatINR(b.remainingBudget)}
                  </p>
                </div>
                <button
                  onClick={() => deleteBudget.mutate(b.id)}
                  className="text-[#899AA3] hover:text-[#DC2626] cursor-pointer"
                  aria-label="Delete budget"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-[#EFFAF6]">
                <div className="h-full bg-[#0AA58F]" style={{ width: `${Math.min(b.utilizationPercent, 100)}%` }} />
              </div>

              {b.expenses.length > 0 && (
                <ul className="divide-y divide-[#E4EBED] text-sm">
                  {b.expenses.map((e) => (
                    <li key={e.id} className="flex justify-between py-2">
                      <span>{e.title} <span className="text-xs text-[#667780]">({e.category})</span></span>
                      <span className="font-medium">{formatINR(e.actualAmount)}</span>
                    </li>
                  ))}
                </ul>
              )}

              {activeBudgetId === b.id ? (
                <div className="grid gap-2 border-t border-[#E4EBED] pt-3 sm:grid-cols-4">
                  <input value={expTitle} onChange={(e) => setExpTitle(e.target.value)} placeholder="Expense title" className="rounded-2xl border border-[#172B3A]/10 px-3 py-2 text-sm" />
                  <select value={expCategory} onChange={(e) => setExpCategory(e.target.value as BudgetExpenseCategory)} className="rounded-2xl border border-[#172B3A]/10 bg-white px-3 py-2 text-sm">
                    <option value="CONSULTATION">Consultation</option>
                    <option value="DIAGNOSTICS">Diagnostics</option>
                    <option value="TREATMENT">Treatment</option>
                    <option value="HOSPITALIZATION">Hospitalization</option>
                    <option value="MEDICINES">Medicines</option>
                    <option value="OTHER">Other</option>
                  </select>
                  <input type="number" min="0" value={expAmount} onChange={(e) => setExpAmount(e.target.value)} placeholder="Amount (â‚¹)" className="rounded-2xl border border-[#172B3A]/10 px-3 py-2 text-sm" />
                  <Button size="sm" onClick={() => addExpense.mutate(b.id)} loading={addExpense.isPending}>Add Expense</Button>
                </div>
              ) : (
                <Button variant="secondary" size="sm" onClick={() => setActiveBudgetId(b.id)}>
                  <Plus className="h-4 w-4" /> Add Expense
                </Button>
              )}
            </Card>
          ))}
        </div>
      )}
    </PatientLayout>
  );
}
