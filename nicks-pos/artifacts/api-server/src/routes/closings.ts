import { Router, type IRouter } from "express";
import { eq, and, gte, lte, desc, ilike, sql } from "drizzle-orm";
import { db, dayEndClosingsTable, usersTable, paymentsTable, salesTransactionsTable } from "@workspace/db";
import {
  ListClosingsQueryParams,
  ListClosingsResponse,
  CreateClosingBody,
  CreateClosingResponse,
  GetClosingParams,
  GetClosingResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

// ── Supported Canadian denominations ─────────────────────────────────────────
const VALID_BILL_DENOMINATIONS = new Set(["100", "50", "20", "10", "5", "2", "1"]);
const VALID_COIN_DENOMINATIONS = new Set(["0.25", "0.1", "0.05", "0.01"]);

// Bill and coin face values for summing countedCash
const BILL_VALUES: Record<string, number> = {
  "100": 100, "50": 50, "20": 20, "10": 10, "5": 5, "2": 2, "1": 1,
};
const COIN_VALUES: Record<string, number> = {
  "0.25": 0.25, "0.1": 0.10, "0.05": 0.05, "0.01": 0.01,
};

/**
 * Return the current business date in America/Toronto timezone as YYYY-MM-DD.
 */
function torontoBusinessDate(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "America/Toronto" });
}

/**
 * Compute countedCash from denomination counts.
 */
function computeCountedCash(
  billCounts: Record<string, number>,
  coinCounts: Record<string, number>,
): number {
  let total = 0;
  for (const [denom, count] of Object.entries(billCounts)) {
    total += (BILL_VALUES[denom] ?? 0) * count;
  }
  for (const [denom, count] of Object.entries(coinCounts)) {
    total += (COIN_VALUES[denom] ?? 0) * count;
  }
  return Math.round(total * 100) / 100;
}

async function formatClosing(row: typeof dayEndClosingsTable.$inferSelect) {
  let managerName: string | null = null;
  let clerkName: string | null = null;

  if (row.managerId) {
    const [mgr] = await db.select().from(usersTable).where(eq(usersTable.id, row.managerId));
    managerName = mgr?.name ?? null;
  }
  if (row.clerkId) {
    const [clk] = await db.select().from(usersTable).where(eq(usersTable.id, row.clerkId));
    clerkName = clk?.name ?? null;
  }

  return {
    id: row.id,
    businessDate: row.businessDate,
    openingBalance: parseFloat(row.openingBalance ?? "0"),
    billCounts: (row.billCounts ?? {}) as Record<string, number>,
    coinCounts: (row.coinCounts ?? {}) as Record<string, number>,
    countedCash: parseFloat(row.countedCash ?? "0"),
    countedCheck: parseFloat(row.countedCheck ?? "0"),
    expectedCash: parseFloat(row.expectedCash ?? "0"),
    cashVariance: parseFloat(row.cashVariance ?? "0"),
    notes: row.notes ?? "",
    managerId: row.managerId ?? null,
    managerName,
    clerkId: row.clerkId ?? null,
    clerkName,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

router.get("/closings", async (req, res): Promise<void> => {
  const params = ListClosingsQueryParams.safeParse(req.query);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const conditions = [];
  if (params.data.dateFrom) conditions.push(gte(dayEndClosingsTable.businessDate, params.data.dateFrom));
  if (params.data.dateTo) conditions.push(lte(dayEndClosingsTable.businessDate, params.data.dateTo));

  const rows = await db
    .select()
    .from(dayEndClosingsTable)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(dayEndClosingsTable.businessDate));

  const formatted = await Promise.all(rows.map(formatClosing));
  res.json(ListClosingsResponse.parse(formatted));
});

router.post("/closings", async (req, res): Promise<void> => {
  // Clerk is the currently authenticated session user
  const clerkId = req.session?.userId;
  if (!clerkId) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }

  const parsed = CreateClosingBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { managerId, managerPin, businessDate, openingBalance, billCounts, coinCounts, countedCheck, notes } = parsed.data;

  // ── Validate: only allow closing for the current business date in America/Toronto ──
  const currentBusinessDate = torontoBusinessDate();
  if (businessDate !== currentBusinessDate) {
    res.status(400).json({
      error: `Day-end closing can only be submitted for today's business date (${currentBusinessDate} in America/Toronto). Received: ${businessDate}.`,
    });
    return;
  }

  // ── Validate denomination keys are from the supported Canadian set ──────────
  for (const key of Object.keys(billCounts)) {
    if (!VALID_BILL_DENOMINATIONS.has(key)) {
      res.status(400).json({ error: `Unsupported bill denomination: ${key}. Supported: ${[...VALID_BILL_DENOMINATIONS].join(", ")}.` });
      return;
    }
  }
  for (const key of Object.keys(coinCounts)) {
    if (!VALID_COIN_DENOMINATIONS.has(key)) {
      res.status(400).json({ error: `Unsupported coin denomination: ${key}. Supported: ${[...VALID_COIN_DENOMINATIONS].join(", ")}.` });
      return;
    }
  }

  // ── Validate counts are non-negative integers ─────────────────────────────
  for (const [denom, count] of [...Object.entries(billCounts), ...Object.entries(coinCounts)]) {
    if (!Number.isInteger(count) || count < 0) {
      res.status(400).json({ error: `Denomination count for ${denom} must be a non-negative integer.` });
      return;
    }
  }

  // ── Server-side manager PIN verification — never trust the client ─────────
  const [manager] = await db.select().from(usersTable).where(eq(usersTable.id, managerId));

  if (!manager) {
    res.status(403).json({ error: "Manager not found." });
    return;
  }
  if (manager.role.toLowerCase() !== "manager") {
    res.status(403).json({ error: "The selected user is not a manager." });
    return;
  }
  if (manager.pin !== managerPin) {
    res.status(403).json({ error: "Incorrect manager PIN." });
    return;
  }

  // ── Server derives countedCash from denomination counts ───────────────────
  const countedCash = computeCountedCash(billCounts as Record<string, number>, coinCounts as Record<string, number>);

  // PostgreSQL performs the Toronto-to-UTC conversion so daylight-saving
  // transitions are handled by timezone data rather than a fixed offset.
  // These exact DST-safe boundaries are shared with the sales-transaction query
  // below (and the reports endpoints) so every consumer uses one business-day
  // definition.
  const dayStart = sql`(${businessDate}::date AT TIME ZONE 'America/Toronto')`;
  const dayEnd = sql`((${businessDate}::date + INTERVAL '1 day') AT TIME ZONE 'America/Toronto')`;

  const cashPaymentRows = await db
    .select({ amount: paymentsTable.amount })
    .from(paymentsTable)
    .where(
      and(
        ilike(paymentsTable.type, "%cash%"),
        sql`${paymentsTable.createdAt} >= ${dayStart}`,
        sql`${paymentsTable.createdAt} < ${dayEnd}`,
      )
    );

  const cashPaymentsTotal = cashPaymentRows.reduce(
    (sum, p) => sum + parseFloat(p.amount ?? "0"),
    0,
  );

  // Cash retail sales from the POS sales-transactions table for the same
  // America/Toronto business day (paymentMethod matched case-insensitively).
  const cashSalesRows = await db
    .select({ total: salesTransactionsTable.total })
    .from(salesTransactionsTable)
    .where(
      and(
        ilike(salesTransactionsTable.paymentMethod, "%cash%"),
        sql`${salesTransactionsTable.createdAt} >= ${dayStart}`,
        sql`${salesTransactionsTable.createdAt} < ${dayEnd}`,
      )
    );

  const cashSalesTotal = cashSalesRows.reduce(
    (sum, s) => sum + parseFloat(s.total ?? "0"),
    0,
  );

  const cashInflowRounded = Math.round((cashPaymentsTotal + cashSalesTotal) * 100) / 100;

  // ── Server derives expectedCash and variance ──────────────────────────────
  const expectedCash = Math.round((openingBalance + cashInflowRounded) * 100) / 100;
  const cashVariance = Math.round((countedCash - expectedCash) * 100) / 100;

  // ── Race-safe insert: unique constraint on businessDate + onConflictDoNothing ─
  const [row] = await db
    .insert(dayEndClosingsTable)
    .values({
      businessDate,
      openingBalance: openingBalance.toString(),
      billCounts: billCounts as Record<string, number>,
      coinCounts: coinCounts as Record<string, number>,
      countedCash: countedCash.toString(),
      countedCheck: countedCheck.toString(),
      expectedCash: expectedCash.toString(),
      cashVariance: cashVariance.toString(),
      notes: notes ?? "",
      managerId,
      clerkId,
    })
    .onConflictDoNothing()
    .returning();

  // If onConflictDoNothing silently skipped the insert, a record already exists
  if (!row) {
    res.status(409).json({ error: `A day-end closing already exists for ${businessDate}.` });
    return;
  }

  res.status(201).json(CreateClosingResponse.parse(await formatClosing(row)));
});

router.get("/closings/:businessDate", async (req, res): Promise<void> => {
  const params = GetClosingParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [row] = await db
    .select()
    .from(dayEndClosingsTable)
    .where(eq(dayEndClosingsTable.businessDate, params.data.businessDate));

  if (!row) {
    res.status(404).json({ error: "No closing record found for this date." });
    return;
  }

  res.json(GetClosingResponse.parse(await formatClosing(row)));
});

export default router;
