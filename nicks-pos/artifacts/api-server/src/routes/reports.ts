import { Router, type IRouter } from "express";
import { and, eq, inArray, desc, sql, type SQL, type AnyColumn } from "drizzle-orm";
import {
  db,
  ticketsTable,
  paymentsTable,
  customersTable,
  ticketItemsTable,
  salesTransactionsTable,
  salesTransactionItemsTable,
} from "@workspace/db";
import {
  GetSalesSummaryQueryParams,
  GetSalesSummaryResponse,
  GetPaymentJournalQueryParams,
  GetPaymentJournalResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Build a lower-bound (inclusive) SQL boundary for a report date input.
 * Date-only inputs (YYYY-MM-DD) resolve to the start of that day in
 * America/Toronto (DST-safe via PostgreSQL timezone data); explicit ISO
 * timestamps are used verbatim.
 */
function lowerBoundary(column: AnyColumn, value: string): SQL {
  if (DATE_ONLY.test(value)) {
    return sql`${column} >= (${value}::date AT TIME ZONE 'America/Toronto')`;
  }
  return sql`${column} >= ${new Date(value)}`;
}

/**
 * Build an upper-bound (exclusive) SQL boundary. Date-only inputs resolve to
 * the start of the NEXT day in America/Toronto so the whole business day is
 * covered; explicit ISO timestamps are treated as an inclusive instant.
 */
function upperBoundary(column: AnyColumn, value: string): SQL {
  if (DATE_ONLY.test(value)) {
    return sql`${column} < ((${value}::date + INTERVAL '1 day') AT TIME ZONE 'America/Toronto')`;
  }
  return sql`${column} <= ${new Date(value)}`;
}

router.get("/reports/sales-summary", async (req, res): Promise<void> => {
  const params = GetSalesSummaryQueryParams.safeParse(req.query);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const { dateFrom, dateTo } = params.data;

  const tickets = await db
    .select()
    .from(ticketsTable)
    .where(and(
      lowerBoundary(ticketsTable.createdAt, dateFrom),
      upperBoundary(ticketsTable.createdAt, dateTo),
    ));

  // Retail (walk-in POS) sales transactions in the same range/boundaries.
  const retailTransactions = await db
    .select()
    .from(salesTransactionsTable)
    .where(and(
      lowerBoundary(salesTransactionsTable.createdAt, dateFrom),
      upperBoundary(salesTransactionsTable.createdAt, dateTo),
    ));

  const ticketRevenue = tickets.reduce((sum, t) => sum + parseFloat(t.total ?? "0"), 0);
  const retailRevenue = retailTransactions.reduce((sum, t) => sum + parseFloat(t.total ?? "0"), 0);
  const totalRevenue = ticketRevenue + retailRevenue;

  // Transaction count includes both dry-clean tickets and retail transactions.
  const totalTickets = tickets.length + retailTransactions.length;
  const avgOrderValue = totalTickets > 0 ? totalRevenue / totalTickets : 0;

  // Ticket items for exactly the tickets in range (inArray, not a ticketId range).
  const ticketIds = tickets.map(t => t.id);
  const allItems = ticketIds.length > 0
    ? await db
        .select()
        .from(ticketItemsTable)
        .where(inArray(ticketItemsTable.ticketId, ticketIds))
    : [];

  // Retail line items belong to the retail transactions in range. Count them via
  // salesTransactionItemsTable (each row's quantity is a real line quantity).
  const retailTransactionIds = retailTransactions.map(t => t.id);
  const retailItems = retailTransactionIds.length > 0
    ? await db
        .select()
        .from(salesTransactionItemsTable)
        .where(inArray(salesTransactionItemsTable.transactionId, retailTransactionIds))
    : [];
  const retailItemCount = retailItems.reduce((sum, item) => sum + (item.quantity ?? 0), 0);

  // byServiceCode is dry-clean service revenue only — retail is intentionally excluded.
  const byServiceCode: Record<string, number> = { R: 0, A: 0, S: 0, D: 0 };
  for (const item of allItems) {
    byServiceCode[item.serviceCode] = (byServiceCode[item.serviceCode] ?? 0) + parseFloat(item.price ?? "0");
  }

  // Daily breakdown — date keys use the America/Toronto business day so a
  // transaction created late-evening local time lands on the correct calendar day.
  const dailyMap = new Map<string, { revenue: number; tickets: number }>();
  const addToDay = (createdAt: Date, revenue: number) => {
    const day = createdAt.toLocaleDateString("en-CA", { timeZone: "America/Toronto" });
    const existing = dailyMap.get(day) ?? { revenue: 0, tickets: 0 };
    dailyMap.set(day, {
      revenue: existing.revenue + revenue,
      tickets: existing.tickets + 1,
    });
  };
  for (const ticket of tickets) {
    addToDay(ticket.createdAt, parseFloat(ticket.total ?? "0"));
  }
  for (const txn of retailTransactions) {
    addToDay(txn.createdAt, parseFloat(txn.total ?? "0"));
  }

  const dailyBreakdown = Array.from(dailyMap.entries())
    .map(([date, data]) => ({ date, ...data }))
    .sort((a, b) => a.date.localeCompare(b.date));

  res.json(
    GetSalesSummaryResponse.parse({
      totalRevenue,
      totalTickets,
      totalItems: allItems.length + retailItemCount,
      avgOrderValue,
      byServiceCode,
      dailyBreakdown,
    })
  );
});

router.get("/reports/payment-journal", async (req, res): Promise<void> => {
  const params = GetPaymentJournalQueryParams.safeParse(req.query);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const { dateFrom, dateTo } = params.data;

  // Normalize a raw type/payment-method string into the frontend's method enum.
  const normalizeMethod = (raw: string): string => {
    if (/cash/i.test(raw)) return "cash";
    if (/credit\s*card|card/i.test(raw)) return "card";
    if (/check|cheque/i.test(raw)) return "check";
    return "other";
  };

  const payments = await db
    .select()
    .from(paymentsTable)
    .where(and(
      lowerBoundary(paymentsTable.createdAt, dateFrom),
      upperBoundary(paymentsTable.createdAt, dateTo),
    ))
    .orderBy(desc(paymentsTable.createdAt));

  const ticketEntries = await Promise.all(
    payments.map(async p => {
      const [ticket] = await db
        .select()
        .from(ticketsTable)
        .where(eq(ticketsTable.id, p.ticketId));

      const [customer] = ticket
        ? await db
            .select()
            .from(customersTable)
            .where(eq(customersTable.id, ticket.customerId))
        : [null];

      const rawType = p.type ?? "";

      return {
        id: p.id,
        ticketNo: ticket?.ticketNo ?? "N/A",
        customerName: customer
          ? `${customer.firstName} ${customer.lastName}`
          : "Unknown",
        amount: parseFloat(p.amount ?? "0"),
        type: p.type,
        method: normalizeMethod(rawType),
        reference: p.reference ?? null,
        createdAt: p.createdAt.toISOString(),
      };
    })
  );

  // Retail (walk-in POS) transactions in the same range/boundaries. Each is
  // normalized into a PaymentJournalEntry with a collision-safe NEGATIVE id
  // (negated transaction id) so React keys never clash with real payment ids.
  const retailTransactions = await db
    .select()
    .from(salesTransactionsTable)
    .where(and(
      lowerBoundary(salesTransactionsTable.createdAt, dateFrom),
      upperBoundary(salesTransactionsTable.createdAt, dateTo),
    ))
    .orderBy(desc(salesTransactionsTable.createdAt));

  const retailEntries = await Promise.all(
    retailTransactions.map(async txn => {
      const [customer] = txn.customerId
        ? await db
            .select()
            .from(customersTable)
            .where(eq(customersTable.id, txn.customerId))
        : [null];

      const rawMethod = txn.paymentMethod ?? "";

      return {
        id: -txn.id,
        ticketNo: `Retail #${txn.id}`,
        customerName: customer
          ? `${customer.firstName} ${customer.lastName}`
          : "Walk-in Customer",
        amount: parseFloat(txn.total ?? "0"),
        type: txn.paymentMethod ?? "",
        method: normalizeMethod(rawMethod),
        reference: null,
        createdAt: txn.createdAt.toISOString(),
      };
    })
  );

  // Merge both sources and sort by createdAt descending (most recent first).
  const entries = [...ticketEntries, ...retailEntries].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );

  res.json(GetPaymentJournalResponse.parse(entries));
});

export default router;
