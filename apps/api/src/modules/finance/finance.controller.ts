import { Request, Response, NextFunction } from 'express';
import {
  consumeCostLayerSchema,
  createAccountSchema,
  createBudgetSchema,
  createCostLayerSchema,
  createFinancialPeriodSchema,
  createJournalEntrySchema,
  createOperatingExpenseSchema,
  reverseJournalSchema,
} from '@riverridge/validation';
import { financeCoreService } from './finance-core.service';
import { financeValuationService } from './finance-valuation.service';
import { analyticsService } from '../analytics/analytics.service';

function jsonOk(res: Response, data: unknown, status = 200) {
  const safe = JSON.parse(JSON.stringify(data, (_k, v) => (typeof v === 'bigint' ? Number(v) : v)));
  res.status(status).json({ success: true, data: safe });
}

function handleErr(err: unknown, res: Response, next: NextFunction) {
  const e = err as { statusCode?: number; code?: string; message?: string; issues?: unknown };
  if (e?.issues) {
    res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid request payload.', details: e.issues } });
    return;
  }
  if (e?.statusCode) {
    res.status(e.statusCode).json({ success: false, error: { code: e.code ?? 'FINANCE_ERROR', message: e.message ?? 'Finance error' } });
    return;
  }
  next(err);
}

export class FinanceController {
  async policies(_req: Request, res: Response, next: NextFunction) {
    try {
      jsonOk(res, await financeCoreService.listPolicies());
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async listAccounts(_req: Request, res: Response, next: NextFunction) {
    try {
      jsonOk(res, await financeCoreService.listAccounts());
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async createAccount(req: Request, res: Response, next: NextFunction) {
    try {
      const input = createAccountSchema.parse(req.body);
      jsonOk(res, await financeCoreService.createAccount(input), 201);
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async listJournals(_req: Request, res: Response, next: NextFunction) {
    try {
      jsonOk(res, await financeCoreService.listJournals());
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async createJournal(req: Request, res: Response, next: NextFunction) {
    try {
      const input = createJournalEntrySchema.parse(req.body);
      jsonOk(res, await financeCoreService.createJournalEntry(input, (req as any).worker!.id), 201);
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async postJournal(req: Request, res: Response, next: NextFunction) {
    try {
      jsonOk(res, await financeCoreService.postJournal(String(req.params.id), (req as any).worker!.id));
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async reverseJournal(req: Request, res: Response, next: NextFunction) {
    try {
      const input = reverseJournalSchema.parse(req.body);
      jsonOk(res, await financeCoreService.reverseJournal(String(req.params.id), input.reason, (req as any).worker!.id), 201);
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async statements(_req: Request, res: Response, next: NextFunction) {
    try {
      jsonOk(res, await financeCoreService.getFinancialStatements());
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async listPeriods(_req: Request, res: Response, next: NextFunction) {
    try {
      jsonOk(res, await financeCoreService.listPeriods());
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async createPeriod(req: Request, res: Response, next: NextFunction) {
    try {
      const input = createFinancialPeriodSchema.parse(req.body);
      jsonOk(res, await financeCoreService.createPeriod(input), 201);
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async closePeriod(req: Request, res: Response, next: NextFunction) {
    try {
      jsonOk(res, await financeCoreService.closePeriod(String(req.params.id), (req as any).worker!.id));
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async listExpenses(_req: Request, res: Response, next: NextFunction) {
    try {
      jsonOk(res, await financeCoreService.listExpenses());
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async createExpense(req: Request, res: Response, next: NextFunction) {
    try {
      const input = createOperatingExpenseSchema.parse(req.body);
      jsonOk(res, await financeCoreService.createExpense(input, (req as any).worker!.id), 201);
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async approveExpense(req: Request, res: Response, next: NextFunction) {
    try {
      jsonOk(res, await financeCoreService.approveAndPayExpense(String(req.params.id), (req as any).worker!.id));
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async createBudget(req: Request, res: Response, next: NextFunction) {
    try {
      const input = createBudgetSchema.parse(req.body);
      jsonOk(res, await financeCoreService.createBudget(input), 201);
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async budgetVariance(_req: Request, res: Response, next: NextFunction) {
    try {
      jsonOk(res, await financeCoreService.getBudgetVariance());
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async createCostLayer(req: Request, res: Response, next: NextFunction) {
    try {
      const input = createCostLayerSchema.parse(req.body);
      jsonOk(res, await financeValuationService.createCostLayer(input), 201);
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async consumeCostLayer(req: Request, res: Response, next: NextFunction) {
    try {
      const input = consumeCostLayerSchema.parse(req.body);
      jsonOk(res, await financeValuationService.consumeCostLayers(input));
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async valuation(_req: Request, res: Response, next: NextFunction) {
    try {
      jsonOk(res, await financeValuationService.getInventoryValuation());
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async receivables(_req: Request, res: Response, next: NextFunction) {
    try {
      jsonOk(res, await financeValuationService.getReceivablesAndAgeing());
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async payables(_req: Request, res: Response, next: NextFunction) {
    try {
      jsonOk(res, await financeValuationService.getPayablesAndAgeing());
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async profitability(_req: Request, res: Response, next: NextFunction) {
    try {
      jsonOk(res, await financeValuationService.getChannelProfitability());
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async executiveDashboard(req: Request, res: Response, next: NextFunction) {
    try {
      const perms: string[] = (req as any).worker?.permissions ?? [];
      const includeFinance = perms.includes('FINANCE_READ') || perms.includes('SYSTEM_ADMIN');
      jsonOk(res, await analyticsService.getExecutiveDashboard(includeFinance));
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async exportTrialBalance(_req: Request, res: Response, next: NextFunction) {
    try {
      const csv = await analyticsService.exportTrialBalanceCsv();
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="trial-balance.csv"');
      res.send(csv);
    } catch (err) {
      handleErr(err, res, next);
    }
  }
}

export const financeController = new FinanceController();
