import { Router } from 'express';
import { requirePermission, requireWorkerAuth } from '../../middleware/auth';
import { financeController } from './finance.controller';

export function createFinanceRouter(): Router {
  const router = Router();
  router.use(requireWorkerAuth);

  // Policies, COA & Journals
  router.get('/policies', requirePermission('FINANCE_READ'), financeController.policies);
  router.get('/accounts', requirePermission('FINANCE_READ'), financeController.listAccounts);
  router.post('/accounts', requirePermission('FINANCE_WRITE'), financeController.createAccount);
  router.get('/journals', requirePermission('FINANCE_READ'), financeController.listJournals);
  router.post('/journals', requirePermission('FINANCE_WRITE'), financeController.createJournal);
  router.post('/journals/:id/post', requirePermission('FINANCE_POST'), financeController.postJournal);
  router.post('/journals/:id/reverse', requirePermission('FINANCE_POST'), financeController.reverseJournal);

  // Financial Statements & Periods
  router.get('/statements', requirePermission('FINANCE_READ'), financeController.statements);
  router.get('/periods', requirePermission('FINANCE_READ'), financeController.listPeriods);
  router.post('/periods', requirePermission('FINANCE_WRITE'), financeController.createPeriod);
  router.post('/periods/:id/close', requirePermission('FINANCE_PERIOD_CLOSE'), financeController.closePeriod);

  // Operating Expenses & Budgets
  router.get('/expenses', requirePermission('FINANCE_READ'), financeController.listExpenses);
  router.post('/expenses', requirePermission('FINANCE_WRITE'), financeController.createExpense);
  router.post('/expenses/:id/approve', requirePermission('FINANCE_APPROVE'), financeController.approveExpense);
  router.post('/budgets', requirePermission('FINANCE_WRITE'), financeController.createBudget);
  router.get('/budgets/variance', requirePermission('FINANCE_READ'), financeController.budgetVariance);

  // Valuation, Cost Layers, AR/AP & Profitability
  router.get('/valuation', requirePermission('FINANCE_READ'), financeController.valuation);
  router.post('/cost-layers', requirePermission('FINANCE_WRITE'), financeController.createCostLayer);
  router.post('/cost-layers/consume', requirePermission('FINANCE_WRITE'), financeController.consumeCostLayer);
  router.get('/receivables', requirePermission('FINANCE_READ'), financeController.receivables);
  router.get('/payables', requirePermission('FINANCE_READ'), financeController.payables);
  router.get('/profitability', requirePermission('FINANCE_READ'), financeController.profitability);

  // Analytics & Formula-Safe CSV Export
  router.get('/analytics/executive', requirePermission('ANALYTICS_READ'), financeController.executiveDashboard);
  router.get('/export/trial-balance.csv', requirePermission('FINANCE_EXPORT'), financeController.exportTrialBalance);

  return router;
}
