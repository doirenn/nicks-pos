export type BusinessMonth = { year: number; month: number };

export const BUSINESS_TIME_ZONE = 'America/Toronto';

const businessMonthFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: BUSINESS_TIME_ZONE, year: 'numeric', month: 'numeric',
});
const businessDateFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: BUSINESS_TIME_ZONE, year: 'numeric', month: 'numeric', day: 'numeric',
  hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23',
});
const monthLabelFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: 'UTC', month: 'long', year: 'numeric',
});

function formatterParts(formatter: Intl.DateTimeFormat, date: Date) {
  return Object.fromEntries(
    formatter.formatToParts(date)
      .filter(part => part.type !== 'literal')
      .map(part => [part.type, part.value])
  );
}

export function businessMonth(date: Date): BusinessMonth {
  const parts = formatterParts(businessMonthFormatter, date);
  return { year: Number(parts.year), month: Number(parts.month) - 1 };
}

export function businessMonthLabel({ year, month }: BusinessMonth) {
  return monthLabelFormatter.format(new Date(Date.UTC(year, month, 1)));
}

function torontoMidnightUtc({ year, month }: BusinessMonth): Date {
  const utcMidnight = Date.UTC(year, month, 1);
  const observed = formatterParts(businessDateFormatter, new Date(utcMidnight));
  const observedAsUtc = Date.UTC(
    Number(observed.year), Number(observed.month) - 1, Number(observed.day),
    Number(observed.hour), Number(observed.minute), Number(observed.second)
  );
  return new Date(utcMidnight - (observedAsUtc - utcMidnight));
}

/** Returns exact UTC timestamps for the selected Toronto calendar month. */
export function torontoMonthBoundaries(month: BusinessMonth) {
  const nextMonth: BusinessMonth = month.month === 11
    ? { year: month.year + 1, month: 0 }
    : { year: month.year, month: month.month + 1 };
  const start = torontoMidnightUtc(month);
  const end = new Date(torontoMidnightUtc(nextMonth).getTime() - 1);
  return { start, end };
}

export function torontoDateOnly(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: BUSINESS_TIME_ZONE }).format(date);
}

export function currentTorontoStatementDates(now = new Date()) {
  const month = businessMonth(now);
  const { start, end } = torontoMonthBoundaries(month);
  const nextMonth: BusinessMonth = month.month === 11
    ? { year: month.year + 1, month: 0 }
    : { year: month.year, month: month.month + 1 };
  const dueDate = `${nextMonth.year}-${String(nextMonth.month + 1).padStart(2, '0')}-15`;
  return {
    startDate: torontoDateOnly(start),
    endDate: torontoDateOnly(end),
    dueDate,
  };
}