import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middleware/authenticate';
import { validate } from '../../middleware/validate';
import { BudgetModel, type IBudget } from '../../models/Budget.model';
import { AppError, sendSuccess } from '../../utils/apiResponse';

const router = Router();
router.use(authenticate);

const expenseCategoryEnum = z.enum([
  'CONSULTATION',
  'DIAGNOSTICS',
  'TREATMENT',
  'HOSPITALIZATION',
  'MEDICINES',
  'FOLLOW_UP',
  'OTHER',
]);

const createBudgetSchema = z.object({
  budgetName: z.string().trim().min(2).max(140),
  plannedAmount: z.number().min(0).max(100_000_000),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

const updateBudgetSchema = z.object({
  budgetName: z.string().trim().min(2).max(140).optional(),
  plannedAmount: z.number().min(0).max(100_000_000).optional(),
  status: z.enum(['ACTIVE', 'COMPLETED', 'ARCHIVED']).optional(),
});

const addExpenseSchema = z.object({
  category: expenseCategoryEnum,
  title: z.string().trim().min(1).max(140),
  plannedAmount: z.number().min(0).max(100_000_000),
  actualAmount: z.number().min(0).max(100_000_000).default(0),
  status: z.enum(['PLANNED', 'PAID', 'CANCELLED']).default('PLANNED'),
  notes: z.string().max(400).optional(),
  expenseDate: z.string().optional(),
});

const updateExpenseSchema = addExpenseSchema.partial();

function serializeBudget(b: IBudget) {
  const activeExpenses = b.expenses.filter((e) => e.status !== 'CANCELLED');
  const totalPlannedExpenses = activeExpenses.reduce((sum, e) => sum + e.plannedAmount, 0);
  const totalActualExpenses = activeExpenses.reduce((sum, e) => sum + e.actualAmount, 0);
  const remainingBudget = Math.round((b.plannedAmount - totalActualExpenses) * 100) / 100;
  const utilizationPercent =
    b.plannedAmount > 0 ? Math.round((totalActualExpenses / b.plannedAmount) * 1000) / 10 : 0;

  return {
    id: b._id.toString(),
    budgetName: b.budgetName,
    currency: b.currency,
    plannedAmount: b.plannedAmount,
    actualAmount: totalActualExpenses,
    totalPlannedExpenses,
    totalActualExpenses,
    remainingBudget,
    utilizationPercent,
    startDate: b.startDate.toISOString(),
    endDate: b.endDate?.toISOString(),
    status: b.status,
    expenses: b.expenses.map((e) => ({
      id: e._id.toString(),
      category: e.category,
      title: e.title,
      plannedAmount: e.plannedAmount,
      actualAmount: e.actualAmount,
      status: e.status,
      notes: e.notes,
      expenseDate: e.expenseDate.toISOString(),
    })),
    createdAt: b.createdAt.toISOString(),
    updatedAt: b.updatedAt.toISOString(),
  };
}

router.post('/', validate({ body: createBudgetSchema }), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const budget = await BudgetModel.create({
      userId: req.user!.id,
      budgetName: req.body.budgetName,
      plannedAmount: req.body.plannedAmount,
      startDate: req.body.startDate ? new Date(req.body.startDate) : new Date(),
      endDate: req.body.endDate ? new Date(req.body.endDate) : undefined,
    });
    sendSuccess(res, 201, 'Healthcare budget created.', serializeBudget(budget));
  } catch (err) {
    next(err);
  }
});

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const budgets = await BudgetModel.find({ userId: req.user!.id }).sort({ createdAt: -1 });
    sendSuccess(res, 200, 'Budgets retrieved.', {
      items: budgets.map(serializeBudget),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const budget = await BudgetModel.findOne({ _id: req.params.id, userId: req.user!.id });
    if (!budget) throw new AppError(404, 'Budget not found.');
    sendSuccess(res, 200, 'Budget retrieved.', serializeBudget(budget));
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', validate({ body: updateBudgetSchema }), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const budget = await BudgetModel.findOneAndUpdate(
      { _id: req.params.id, userId: req.user!.id },
      { $set: req.body },
      { new: true },
    );
    if (!budget) throw new AppError(404, 'Budget not found.');
    sendSuccess(res, 200, 'Budget updated.', serializeBudget(budget));
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const deleted = await BudgetModel.findOneAndDelete({ _id: req.params.id, userId: req.user!.id });
    if (!deleted) throw new AppError(404, 'Budget not found.');
    sendSuccess(res, 200, 'Budget deleted.');
  } catch (err) {
    next(err);
  }
});

router.post('/:id/expenses', validate({ body: addExpenseSchema }), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const budget = await BudgetModel.findOne({ _id: req.params.id, userId: req.user!.id });
    if (!budget) throw new AppError(404, 'Budget not found.');

    budget.expenses.push({
      category: req.body.category,
      title: req.body.title,
      plannedAmount: req.body.plannedAmount,
      actualAmount: req.body.actualAmount,
      status: req.body.status,
      notes: req.body.notes,
      expenseDate: req.body.expenseDate ? new Date(req.body.expenseDate) : new Date(),
    } as never);
    budget.actualAmount = budget.expenses
      .filter((e) => e.status !== 'CANCELLED')
      .reduce((sum, e) => sum + e.actualAmount, 0);
    await budget.save();

    sendSuccess(res, 201, 'Expense added.', serializeBudget(budget));
  } catch (err) {
    next(err);
  }
});

router.patch(
  '/:id/expenses/:expenseId',
  validate({ body: updateExpenseSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const budget = await BudgetModel.findOne({ _id: req.params.id, userId: req.user!.id });
      if (!budget) throw new AppError(404, 'Budget not found.');
      const exp = budget.expenses.id(String(req.params.expenseId));
      if (!exp) throw new AppError(404, 'Expense not found.');

      Object.assign(exp, req.body);
      budget.actualAmount = budget.expenses
        .filter((e) => e.status !== 'CANCELLED')
        .reduce((sum, e) => sum + e.actualAmount, 0);
      await budget.save();

      sendSuccess(res, 200, 'Expense updated.', serializeBudget(budget));
    } catch (err) {
      next(err);
    }
  },
);

router.delete('/:id/expenses/:expenseId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const budget = await BudgetModel.findOne({ _id: req.params.id, userId: req.user!.id });
    if (!budget) throw new AppError(404, 'Budget not found.');
    const exp = budget.expenses.id(String(req.params.expenseId));
    if (!exp) throw new AppError(404, 'Expense not found.');

    exp.deleteOne();
    budget.actualAmount = budget.expenses
      .filter((e) => e.status !== 'CANCELLED')
      .reduce((sum, e) => sum + e.actualAmount, 0);
    await budget.save();

    sendSuccess(res, 200, 'Expense deleted.', serializeBudget(budget));
  } catch (err) {
    next(err);
  }
});

export const budgetsRouter = router;
