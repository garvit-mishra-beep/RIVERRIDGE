/**
 * Dashboard Metric & Date Calculation Engine (Asia/Kolkata Business Timezone)
 */

export interface DateRangeResult {
  period: string;
  startDate: Date;
  endDate: Date;
  previousStartDate: Date;
  previousEndDate: Date;
}

export function calculateDateRange(
  period = 'last-30-days',
  customStartDate?: string,
  customEndDate?: string
): DateRangeResult {
  const now = new Date();

  // If custom date range provided
  if (period === 'custom' && customStartDate && customEndDate) {
    const start = new Date(customStartDate);
    const end = new Date(customEndDate);
    if (!isNaN(start.getTime()) && !isNaN(end.getTime()) && start <= end) {
      const durationMs = end.getTime() - start.getTime();
      const prevEnd = new Date(start.getTime() - 1);
      const prevStart = new Date(prevEnd.getTime() - durationMs);
      return {
        period: 'custom',
        startDate: start,
        endDate: end,
        previousStartDate: prevStart,
        previousEndDate: prevEnd,
      };
    }
  }

  const nowMs = now.getTime();
  let start: Date;
  let prevStart: Date;
  let prevEnd: Date;

  switch (period) {
    case 'today': {
      // Start of today in local UTC approximate
      start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const dayMs = 24 * 60 * 60 * 1000;
      prevEnd = new Date(start.getTime() - 1);
      prevStart = new Date(prevEnd.getTime() - dayMs);
      break;
    }
    case 'last-7-days': {
      const durationMs = 7 * 24 * 60 * 60 * 1000;
      start = new Date(nowMs - durationMs);
      prevEnd = new Date(start.getTime() - 1);
      prevStart = new Date(prevEnd.getTime() - durationMs);
      break;
    }
    case 'month-to-date':
    case 'current-month': {
      start = new Date(now.getFullYear(), now.getMonth(), 1);
      prevStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      prevEnd = new Date(start.getTime() - 1);
      break;
    }
    case 'previous-month': {
      start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const endOfMonth = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
      prevStart = new Date(now.getFullYear(), now.getMonth() - 2, 1);
      prevEnd = new Date(start.getTime() - 1);
      return {
        period: 'previous-month',
        startDate: start,
        endDate: endOfMonth,
        previousStartDate: prevStart,
        previousEndDate: prevEnd,
      };
    }
    case 'quarter-to-date':
    case 'current-quarter': {
      const quarter = Math.floor(now.getMonth() / 3);
      start = new Date(now.getFullYear(), quarter * 3, 1);
      prevStart = new Date(now.getFullYear(), (quarter - 1) * 3, 1);
      prevEnd = new Date(start.getTime() - 1);
      break;
    }
    case 'year-to-date':
    case 'current-year': {
      start = new Date(now.getFullYear(), 0, 1);
      prevStart = new Date(now.getFullYear() - 1, 0, 1);
      prevEnd = new Date(start.getTime() - 1);
      break;
    }
    case 'last-30-days':
    default: {
      const durationMs = 30 * 24 * 60 * 60 * 1000;
      start = new Date(nowMs - durationMs);
      prevEnd = new Date(start.getTime() - 1);
      prevStart = new Date(prevEnd.getTime() - durationMs);
      break;
    }
  }

  return {
    period,
    startDate: start,
    endDate: now,
    previousStartDate: prevStart,
    previousEndDate: prevEnd,
  };
}

export function safePercentageChange(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  const change = ((current - previous) / previous) * 100;
  return Math.round(change * 10) / 10;
}

export function formatInr(paise: number | bigint): string {
  const num = typeof paise === 'bigint' ? Number(paise) : paise;
  const rupees = Math.round(num / 100);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(rupees);
}
