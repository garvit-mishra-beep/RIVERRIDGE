import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { prisma } from '../../lib/prisma';
import { recordAuditEvent } from '../../lib/audit';

export function makeFinErr(statusCode: number, code: string, message: string) {
  return Object.assign(new Error(message), { statusCode, code });
}

const DEFAULT_COA = [
  { accountCode: '1000', name: 'Demonstration Cash Account', category: 'ASSET', normalBalance: 'DEBIT' },
  { accountCode: '1010', name: 'Demonstration Bank Account', category: 'ASSET', normalBalance: 'DEBIT' },
  { accountCode: '1020', name: 'Payment Clearing Account', category: 'ASSET', normalBalance: 'DEBIT' },
  { accountCode: '1100', name: 'COD Receivable', category: 'ASSET', normalBalance: 'DEBIT' },
  { accountCode: '1110', name: 'Customer Receivables', category: 'ASSET', normalBalance: 'DEBIT' },
  { accountCode: '1120', name: 'Wholesale Receivables', category: 'ASSET', normalBalance: 'DEBIT' },
  { accountCode: '1130', name: 'Supplier Advances', category: 'ASSET', normalBalance: 'DEBIT' },
  { accountCode: '1200', name: 'Raw Material Inventory', category: 'ASSET', normalBalance: 'DEBIT' },
  { accountCode: '1210', name: 'Work-in-Progress Inventory', category: 'ASSET', normalBalance: 'DEBIT' },
  { accountCode: '1220', name: 'Finished Goods Inventory', category: 'ASSET', normalBalance: 'DEBIT' },
  { accountCode: '2000', name: 'Supplier Payables', category: 'LIABILITY', normalBalance: 'CREDIT' },
  { accountCode: '2010', name: 'GRNI Clearing', category: 'LIABILITY', normalBalance: 'CREDIT' },
  { accountCode: '2100', name: 'Customer Advances', category: 'LIABILITY', normalBalance: 'CREDIT' },
  { accountCode: '2110', name: 'Refund Liabilities', category: 'LIABILITY', normalBalance: 'CREDIT' },
  { accountCode: '2200', name: 'Tax Payable (GST Demo)', category: 'LIABILITY', normalBalance: 'CREDIT' },
  { accountCode: '3000', name: 'Opening Capital', category: 'EQUITY', normalBalance: 'CREDIT' },
  { accountCode: '3100', name: 'Retained Earnings', category: 'EQUITY', normalBalance: 'CREDIT' },
  { accountCode: '4000', name: 'Retail Sales', category: 'INCOME', normalBalance: 'CREDIT' },
  { accountCode: '4010', name: 'Wholesale Sales', category: 'INCOME', normalBalance: 'CREDIT' },
  { accountCode: '5000', name: 'Cost of Goods Sold (COGS)', category: 'EXPENSE', normalBalance: 'DEBIT' },
  { accountCode: '5100', name: 'Sales Returns & Allowances', category: 'EXPENSE', normalBalance: 'DEBIT' },
  { accountCode: '5200', name: 'Manufacturing Cost Variances', category: 'EXPENSE', normalBalance: 'DEBIT' },
  { accountCode: '6000', name: 'Operating Expenses', category: 'EXPENSE', normalBalance: 'DEBIT' },
] as const;

export class FinanceCoreService {
  private defaultsPromise: Promise<void> | null = null;

  async ensureDefaults() {
    if (!this.defaultsPromise) {
      this.defaultsPromise = this._initDefaults().catch((err) => {
        this.defaultsPromise = null;
        throw err;
      });
    }
    return this.defaultsPromise;
  }

  private async _initDefaults() {
    await prisma.financePolicy.createMany({
      data: [
        {
          policyCode: 'DEMO_INR_FIFO',
          baseCurrency: 'INR',
          fiscalYearStartMonth: 4,
          revenueRecognitionRule: 'DISPATCH_OR_DELIVERY',
          inventoryValuationRule: 'FIFO',
          taxPolicyNote: 'Provisional local demonstration tax policy (INR paise). Not certified for statutory GST filing.',
          isProvisionalDemo: true,
        },
      ],
      skipDuplicates: true,
    });

    await prisma.account.createMany({
      data: DEFAULT_COA.map((a) => ({ ...a })),
      skipDuplicates: true,
    });

    const defaultCentres = [
      { code: 'CC-CUT', name: 'Cutting Department', department: 'Production' },
      { code: 'CC-SEW', name: 'Sewing & Assembly', department: 'Production' },
      { code: 'CC-WMS', name: 'Warehouse & Fulfilment', department: 'Logistics' },
      { code: 'CC-RET', name: 'Retail Commerce', department: 'Commerce' },
      { code: 'CC-WHL', name: 'Wholesale B2B', department: 'Commerce' },
      { code: 'CC-ADM', name: 'Administration & Finance', department: 'Administration' },
    ];
    await prisma.costCentre.createMany({ data: defaultCentres, skipDuplicates: true });

    await prisma.financialPeriod.createMany({
      data: [
        {
          periodCode: 'FY2026-27-OPEN',
          fiscalYear: 'FY2026-27',
          startDate: new Date('2026-04-01T00:00:00.000Z'),
          endDate: new Date('2027-03-31T23:59:59.999Z'),
          status: 'OPEN',
        },
      ],
      skipDuplicates: true,
    });
  }

  async listPolicies() {
    await this.ensureDefaults();
    return prisma.financePolicy.findMany({ orderBy: { policyCode: 'asc' } });
  }

  async listAccounts() {
    await this.ensureDefaults();
    return prisma.account.findMany({ orderBy: { accountCode: 'asc' } });
  }

  async createAccount(data: {
    accountCode: string;
    name: string;
    category: string;
    normalBalance: string;
    parentAccountId?: string | null;
    isSummaryOnly: boolean;
    description?: string | null;
  }) {
    if (data.parentAccountId) {
      const parent = await prisma.account.findUnique({ where: { id: data.parentAccountId } });
      if (!parent) throw makeFinErr(404, 'PARENT_ACCOUNT_NOT_FOUND', 'Parent account not found.');
    }
    return prisma.account.create({ data });
  }

  async createJournalEntry(
    data: {
      periodId: string;
      transactionDate: string;
      sourceType: string;
      sourceId: string;
      eventType: string;
      sourceEventKey?: string | null;
      description: string;
      autoPost: boolean;
      lines: Array<{
        accountId: string;
        costCentreId?: string | null;
        description?: string | null;
        debitPaise: number;
        creditPaise: number;
      }>;
    },
    workerId: string
  ) {
    return prisma.$transaction(async (tx) => {
      if (data.sourceEventKey) {
        const existing = await tx.journalEntry.findUnique({
          where: { sourceEventKey: data.sourceEventKey },
          include: { lines: true },
        });
        if (existing) return this.serializeJournal(existing);
      }

      const periodRows = await tx.$queryRaw<Array<{ id: string; status: string }>>`
        SELECT id, status FROM financial_periods WHERE id = ${data.periodId} FOR UPDATE
      `;
      const period = periodRows[0];
      if (!period) throw makeFinErr(404, 'PERIOD_NOT_FOUND', 'Financial period not found.');
      if (period.status === 'CLOSED') {
        throw makeFinErr(409, 'PERIOD_CLOSED', 'Cannot create or post journal entries into a CLOSED financial period.');
      }

      let totalDebit = 0n;
      let totalCredit = 0n;
      for (const l of data.lines) {
        if (l.debitPaise < 0 || l.creditPaise < 0) {
          throw makeFinErr(400, 'NEGATIVE_JOURNAL_AMOUNT', 'Debit and credit amounts must be non-negative.');
        }
        if ((l.debitPaise > 0 && l.creditPaise > 0) || (l.debitPaise === 0 && l.creditPaise === 0)) {
          throw makeFinErr(400, 'INVALID_JOURNAL_LINE', 'Each journal line must have either a positive debit or a positive credit.');
        }
        const acc = await tx.account.findUnique({ where: { id: l.accountId } });
        if (!acc || !acc.isActive || acc.isSummaryOnly) {
          throw makeFinErr(400, 'INVALID_ACCOUNT', `Account ${l.accountId} is invalid, inactive, or summary-only.`);
        }
        totalDebit += BigInt(l.debitPaise);
        totalCredit += BigInt(l.creditPaise);
      }

      if (totalDebit !== totalCredit || totalDebit <= 0n) {
        throw makeFinErr(400, 'UNBALANCED_JOURNAL', `Journal is unbalanced: debits (${totalDebit}) != credits (${totalCredit}).`);
      }

      const entry = await tx.journalEntry.create({
        data: {
          journalNumber: `JRN-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 4).toUpperCase()}`,
          periodId: period.id,
          transactionDate: new Date(data.transactionDate),
          sourceType: data.sourceType,
          sourceId: data.sourceId,
          eventType: data.eventType,
          sourceEventKey: data.sourceEventKey ?? null,
          description: data.description,
          status: data.autoPost ? 'POSTED' : 'DRAFT',
          totalDebitPaise: totalDebit,
          totalCreditPaise: totalCredit,
          createdByWorkerId: workerId,
          approvedByWorkerId: data.autoPost ? workerId : null,
          postedAt: data.autoPost ? new Date() : null,
          lines: {
            create: data.lines.map((l) => ({
              accountId: l.accountId,
              costCentreId: l.costCentreId ?? null,
              description: l.description ?? null,
              debitPaise: BigInt(l.debitPaise),
              creditPaise: BigInt(l.creditPaise),
            })),
          },
        },
        include: { lines: true },
      });

      if (data.autoPost) {
        await recordAuditEvent({
          actorType: 'WORKER',
          actorId: workerId,
          action: 'JOURNAL_POSTED',
          resourceType: 'JournalEntry',
          resourceId: entry.id,
        });
      }

      return this.serializeJournal(entry);
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  }

  async postJournal(journalId: string, workerId: string) {
    return prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<Array<{ id: string; status: string; period_id: string; total_debit_paise: bigint; total_credit_paise: bigint }>>`
        SELECT id, status, period_id, total_debit_paise, total_credit_paise FROM journal_entries WHERE id = ${journalId} FOR UPDATE
      `;
      const j = rows[0];
      if (!j) throw makeFinErr(404, 'JOURNAL_NOT_FOUND', 'Journal entry not found.');
      if (j.status === 'POSTED') return this.serializeJournal(await tx.journalEntry.findUniqueOrThrow({ where: { id: j.id }, include: { lines: true } }));
      if (j.status === 'CANCELLED' || j.status === 'REVERSED') {
        throw makeFinErr(409, 'INVALID_JOURNAL_STATE', `Cannot post journal in ${j.status} state.`);
      }

      const period = await tx.financialPeriod.findUniqueOrThrow({ where: { id: j.period_id } });
      if (period.status === 'CLOSED') {
        throw makeFinErr(409, 'PERIOD_CLOSED', 'Cannot post into a CLOSED financial period.');
      }
      if (j.total_debit_paise !== j.total_credit_paise) {
        throw makeFinErr(400, 'UNBALANCED_JOURNAL', 'Cannot post unbalanced journal.');
      }

      const updated = await tx.journalEntry.update({
        where: { id: j.id },
        data: { status: 'POSTED', approvedByWorkerId: workerId, postedAt: new Date() },
        include: { lines: true },
      });
      return this.serializeJournal(updated);
    });
  }

  async reverseJournal(journalId: string, reason: string, workerId: string) {
    return prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<Array<{ id: string; status: string; period_id: string; journal_number: string }>>`
        SELECT id, status, period_id, journal_number FROM journal_entries WHERE id = ${journalId} FOR UPDATE
      `;
      const j = rows[0];
      if (!j) throw makeFinErr(404, 'JOURNAL_NOT_FOUND', 'Journal entry not found.');
      if (j.status !== 'POSTED') {
        throw makeFinErr(409, 'JOURNAL_NOT_POSTED', 'Only POSTED journals can be reversed; posted history is immutable.');
      }

      const orig = await tx.journalEntry.findUniqueOrThrow({ where: { id: j.id }, include: { lines: true } });
      const reversal = await tx.journalEntry.create({
        data: {
          journalNumber: `REV-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 4).toUpperCase()}`,
          periodId: orig.periodId,
          transactionDate: new Date(),
          sourceType: 'JournalReversal',
          sourceId: orig.id,
          eventType: 'JOURNAL_REVERSAL',
          sourceEventKey: `REV:${orig.id}`,
          description: `Reversal of ${orig.journalNumber}: ${reason}`,
          status: 'POSTED',
          totalDebitPaise: orig.totalCreditPaise,
          totalCreditPaise: orig.totalDebitPaise,
          reversalOfJournalId: orig.id,
          createdByWorkerId: workerId,
          approvedByWorkerId: workerId,
          postedAt: new Date(),
          lines: {
            create: orig.lines.map((l) => ({
              accountId: l.accountId,
              costCentreId: l.costCentreId,
              description: `Reversal: ${l.description ?? ''}`,
              debitPaise: l.creditPaise,
              creditPaise: l.debitPaise,
            })),
          },
        },
        include: { lines: true },
      });

      await tx.journalEntry.update({ where: { id: orig.id }, data: { status: 'REVERSED' } });
      return this.serializeJournal(reversal);
    });
  }

  async listJournals() {
    const items = await prisma.journalEntry.findMany({
      orderBy: { createdAt: 'desc' },
      take: 80,
      include: { lines: { include: { account: { select: { accountCode: true, name: true } } } } },
    });
    return items.map((j) => this.serializeJournal(j));
  }

  async getTrialBalance() {
    await this.ensureDefaults();
    const accounts = await prisma.account.findMany({ orderBy: { accountCode: 'asc' } });
    const sums = await prisma.journalLine.groupBy({
      by: ['accountId'],
      where: { journal: { status: { in: ['POSTED', 'REVERSED'] } } },
      _sum: { debitPaise: true, creditPaise: true },
    });
    const map = new Map(sums.map((s) => [s.accountId, { d: Number(s._sum.debitPaise ?? 0n), c: Number(s._sum.creditPaise ?? 0n) }]));

    let totalDebit = 0;
    let totalCredit = 0;
    const rows = accounts.map((a) => {
      const m = map.get(a.id) ?? { d: 0, c: 0 };
      const net = m.d - m.c;
      const closingDebit = net > 0 ? net : 0;
      const closingCredit = net < 0 ? -net : 0;
      totalDebit += closingDebit;
      totalCredit += closingCredit;
      return {
        accountId: a.id,
        accountCode: a.accountCode,
        name: a.name,
        category: a.category,
        periodDebitPaise: m.d,
        periodCreditPaise: m.c,
        closingDebitPaise: closingDebit,
        closingCreditPaise: closingCredit,
      };
    });

    return { rows, totalDebitPaise: totalDebit, totalCreditPaise: totalCredit, isBalanced: totalDebit === totalCredit };
  }

  async getFinancialStatements() {
    const tb = await this.getTrialBalance();
    const income = tb.rows.filter((r) => r.category === 'INCOME').reduce((s, r) => s + (r.periodCreditPaise - r.periodDebitPaise), 0);
    const cogs = tb.rows.filter((r) => r.accountCode === '5000').reduce((s, r) => s + (r.periodDebitPaise - r.periodCreditPaise), 0);
    const expenses = tb.rows
      .filter((r) => r.category === 'EXPENSE' && r.accountCode !== '5000')
      .reduce((s, r) => s + (r.periodDebitPaise - r.periodCreditPaise), 0);
    const grossProfit = income - cogs;
    const netProfit = grossProfit - expenses;

    const assets = tb.rows.filter((r) => r.category === 'ASSET').reduce((s, r) => s + (r.periodDebitPaise - r.periodCreditPaise), 0);
    const liabilities = tb.rows.filter((r) => r.category === 'LIABILITY').reduce((s, r) => s + (r.periodCreditPaise - r.periodDebitPaise), 0);
    const equityBase = tb.rows.filter((r) => r.category === 'EQUITY').reduce((s, r) => s + (r.periodCreditPaise - r.periodDebitPaise), 0);
    const totalEquity = equityBase + netProfit;

    const cashBalance = tb.rows
      .filter((r) => r.accountCode === '1000' || r.accountCode === '1010')
      .reduce((s, r) => s + (r.periodDebitPaise - r.periodCreditPaise), 0);

    return {
      profitAndLoss: {
        recognisedRevenuePaise: income,
        cogsPaise: cogs,
        grossProfitPaise: grossProfit,
        grossMarginPercent: income > 0 ? Math.round((grossProfit / income) * 10000) / 100 : 0,
        operatingExpensesPaise: expenses,
        netProfitPaise: netProfit,
      },
      balanceSheet: {
        totalAssetsPaise: assets,
        totalLiabilitiesPaise: liabilities,
        openingAndRetainedEquityPaise: equityBase,
        currentPeriodProfitPaise: netProfit,
        totalEquityPaise: totalEquity,
        isBalanced: assets === liabilities + totalEquity,
      },
      cashFlow: {
        closingCashPaise: cashBalance,
      },
      trialBalance: tb,
    };
  }

  async listPeriods() {
    await this.ensureDefaults();
    return prisma.financialPeriod.findMany({ orderBy: { startDate: 'desc' } });
  }

  async createPeriod(data: { periodCode: string; fiscalYear: string; startDate: string; endDate: string }) {
    const start = new Date(data.startDate);
    const end = new Date(data.endDate);
    if (end <= start) throw makeFinErr(400, 'INVALID_PERIOD_DATES', 'Period end date must be after start date.');
    return prisma.financialPeriod.create({
      data: { periodCode: data.periodCode, fiscalYear: data.fiscalYear, startDate: start, endDate: end, status: 'OPEN' },
    });
  }

  async closePeriod(periodId: string, workerId: string) {
    return prisma.$transaction(async (tx) => {
      const pRows = await tx.$queryRaw<Array<{ id: string; status: string }>>`
        SELECT id, status FROM financial_periods WHERE id = ${periodId} FOR UPDATE
      `;
      const p = pRows[0];
      if (!p) throw makeFinErr(404, 'PERIOD_NOT_FOUND', 'Financial period not found.');
      if (p.status === 'CLOSED') return tx.financialPeriod.findUniqueOrThrow({ where: { id: p.id } });

      const drafts = await tx.journalEntry.count({ where: { periodId: p.id, status: 'DRAFT' } });
      if (drafts > 0) {
        throw makeFinErr(409, 'DRAFT_JOURNALS_REMAIN', `Cannot close period while ${drafts} DRAFT journals remain.`);
      }

      return tx.financialPeriod.update({
        where: { id: p.id },
        data: { status: 'CLOSED', closedByWorkerId: workerId, closedAt: new Date() },
      });
    });
  }

  async createExpense(data: any, workerId: string) {
    const existing = await prisma.operatingExpense.findUnique({ where: { idempotencyKey: data.idempotencyKey } });
    if (existing) return { ...existing, amountPaise: Number(existing.amountPaise), taxPaise: Number(existing.taxPaise) };

    const exp = await prisma.operatingExpense.create({
      data: {
        expenseNumber: `EXP-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 4).toUpperCase()}`,
        expenseDate: new Date(data.expenseDate),
        category: data.category,
        costCentreId: data.costCentreId ?? null,
        amountPaise: BigInt(data.amountPaise),
        taxPaise: BigInt(data.taxPaise ?? 0),
        payee: data.payee,
        description: data.description,
        status: 'DRAFT',
        createdByWorkerId: workerId,
        idempotencyKey: data.idempotencyKey,
      },
    });
    return { ...exp, amountPaise: Number(exp.amountPaise), taxPaise: Number(exp.taxPaise) };
  }

  async approveAndPayExpense(expenseId: string, workerId: string) {
    await this.ensureDefaults();
    return prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<Array<any>>`
        SELECT * FROM operating_expenses WHERE id = ${expenseId} FOR UPDATE
      `;
      const exp = rows[0];
      if (!exp) throw makeFinErr(404, 'EXPENSE_NOT_FOUND', 'Operating expense not found.');
      if (exp.status === 'PAID') return { ...exp, amountPaise: Number(exp.amount_paise), taxPaise: Number(exp.tax_paise) };

      const period = await tx.financialPeriod.findFirst({ where: { status: 'OPEN' }, orderBy: { startDate: 'desc' } });
      if (!period) throw makeFinErr(409, 'NO_OPEN_PERIOD', 'No open financial period available.');

      const expAcc = await tx.account.findUniqueOrThrow({ where: { accountCode: '6000' } });
      const cashAcc = await tx.account.findUniqueOrThrow({ where: { accountCode: '1000' } });
      const total = BigInt(exp.amount_paise) + BigInt(exp.tax_paise);

      const j = await tx.journalEntry.create({
        data: {
          journalNumber: `JRN-EXP-${Date.now().toString(36).toUpperCase()}`,
          periodId: period.id,
          transactionDate: new Date(exp.expense_date),
          sourceType: 'OperatingExpense',
          sourceId: exp.id,
          eventType: 'EXPENSE_PAID',
          sourceEventKey: `EXP:${exp.id}:PAID`,
          description: `Operating expense ${exp.expense_number}: ${exp.description}`,
          status: 'POSTED',
          totalDebitPaise: total,
          totalCreditPaise: total,
          createdByWorkerId: workerId,
          approvedByWorkerId: workerId,
          postedAt: new Date(),
          lines: {
            create: [
              { accountId: expAcc.id, costCentreId: exp.cost_centre_id, debitPaise: total, creditPaise: 0n, description: exp.category },
              { accountId: cashAcc.id, debitPaise: 0n, creditPaise: total, description: `Paid to ${exp.payee}` },
            ],
          },
        },
      });

      const updated = await tx.operatingExpense.update({
        where: { id: exp.id },
        data: { status: 'PAID', approvedByWorkerId: workerId, journalId: j.id },
      });
      return { ...updated, amountPaise: Number(updated.amountPaise), taxPaise: Number(updated.taxPaise) };
    });
  }

  async listExpenses() {
    const items = await prisma.operatingExpense.findMany({ orderBy: { createdAt: 'desc' }, take: 60 });
    return items.map((e) => ({ ...e, amountPaise: Number(e.amountPaise), taxPaise: Number(e.taxPaise) }));
  }

  async createBudget(data: any) {
    const b = await prisma.budget.create({
      data: {
        budgetCode: data.budgetCode,
        periodId: data.periodId,
        costCentreId: data.costCentreId ?? null,
        category: data.category,
        metricType: data.metricType,
        amountPaise: BigInt(data.amountPaise),
      },
    });
    return { ...b, amountPaise: Number(b.amountPaise) };
  }

  async getBudgetVariance() {
    const budgets = await prisma.budget.findMany({ include: { period: true, costCentre: true } });
    const expenses = await prisma.operatingExpense.groupBy({
      by: ['category'],
      where: { status: 'PAID' },
      _sum: { amountPaise: true },
    });
    const expMap = new Map(expenses.map((e) => [e.category, Number(e._sum.amountPaise ?? 0n)]));

    return budgets.map((b) => {
      const actual = b.metricType === 'EXPENSE_LIMIT' ? expMap.get(b.category) ?? 0 : 0;
      const target = Number(b.amountPaise);
      const variance = actual - target;
      const isFavourable = b.metricType === 'REVENUE_TARGET' ? variance >= 0 : variance <= 0;
      return {
        ...b,
        amountPaise: target,
        actualPaise: actual,
        variancePaise: variance,
        isFavourable,
      };
    });
  }

  async postBusinessEvent(params: {
    sourceEventKey: string;
    sourceType: string;
    sourceId: string;
    eventType: string;
    description: string;
    workerId?: string | null;
    lines: Array<{
      accountCode: string;
      debitPaise: number | bigint;
      creditPaise: number | bigint;
      description?: string;
    }>;
  }) {
    await this.ensureDefaults();

    return prisma.$transaction(async (tx) => {
      const existing = await tx.journalEntry.findUnique({
        where: { sourceEventKey: params.sourceEventKey },
        include: { lines: true },
      });
      if (existing) return this.serializeJournal(existing);

      const period = await tx.financialPeriod.findFirst({
        where: { status: 'OPEN' },
        orderBy: { startDate: 'desc' },
      });
      if (!period) {
        throw makeFinErr(409, 'NO_OPEN_PERIOD', 'No OPEN financial period available for automated event posting.');
      }

      let totalDebit = 0n;
      let totalCredit = 0n;
      const resolvedLines: Array<{
        accountId: string;
        description: string | null;
        debitPaise: bigint;
        creditPaise: bigint;
      }> = [];

      for (const l of params.lines) {
        const d = BigInt(l.debitPaise);
        const c = BigInt(l.creditPaise);
        if (d < 0n || c < 0n || (d > 0n && c > 0n) || (d === 0n && c === 0n)) {
          throw makeFinErr(400, 'INVALID_JOURNAL_LINE', 'Each automated journal line must have either positive debit or credit.');
        }
        const acc = await tx.account.findUnique({ where: { accountCode: l.accountCode } });
        if (!acc || !acc.isActive || acc.isSummaryOnly) {
          throw makeFinErr(400, 'INVALID_ACCOUNT', `Account code ${l.accountCode} not found or inactive.`);
        }
        totalDebit += d;
        totalCredit += c;
        resolvedLines.push({
          accountId: acc.id,
          description: l.description ?? null,
          debitPaise: d,
          creditPaise: c,
        });
      }

      if (totalDebit === 0n || totalDebit !== totalCredit) {
        throw makeFinErr(400, 'UNBALANCED_JOURNAL', 'Automated journal entry debits must equal credits and be positive.');
      }

      const j = await tx.journalEntry.create({
        data: {
          journalNumber: `JE-AUTO-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 4).toUpperCase()}`,
          periodId: period.id,
          transactionDate: new Date(),
          sourceType: params.sourceType,
          sourceId: params.sourceId,
          eventType: params.eventType,
          sourceEventKey: params.sourceEventKey,
          description: params.description,
          status: 'POSTED',
          totalDebitPaise: totalDebit,
          totalCreditPaise: totalCredit,
          postedAt: new Date(),
          createdByWorkerId: params.workerId ?? null,
          approvedByWorkerId: params.workerId ?? null,
          lines: { create: resolvedLines },
        },
        include: { lines: true },
      });

      return this.serializeJournal(j);
    });
  }

  private serializeJournal(j: any) {
    return {
      ...j,
      totalDebitPaise: Number(j.totalDebitPaise),
      totalCreditPaise: Number(j.totalCreditPaise),
      lines: (j.lines ?? []).map((l: any) => ({
        ...l,
        debitPaise: Number(l.debitPaise),
        creditPaise: Number(l.creditPaise),
      })),
    };
  }
}

export const financeCoreService = new FinanceCoreService();
