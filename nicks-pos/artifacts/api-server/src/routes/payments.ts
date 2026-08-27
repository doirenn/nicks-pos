import { Router, type IRouter } from "express";
import { eq, sql } from "drizzle-orm";
import { db, paymentsTable, ticketsTable, customersTable } from "@workspace/db";
import {
  ListTicketPaymentsParams,
  ListTicketPaymentsResponse,
  CreatePaymentParams,
  CreatePaymentBody,
  CreatePaymentResponse,
  DeletePaymentParams,
  RemovePaymentParams,
  RemovePaymentBody,
} from "@workspace/api-zod";
import { outstandingBalance, paymentFitsBalance, roundMoney } from "../lib/money";

const router: IRouter = Router();

function formatPayment(p: typeof paymentsTable.$inferSelect) {
  return {
    id: p.id,
    ticketId: p.ticketId,
    amount: parseFloat(p.amount ?? "0"),
    type: p.type,
    reference: p.reference ?? null,
    createdAt: p.createdAt.toISOString(),
  };
}

router.get("/tickets/:ticketId/payments", async (req, res): Promise<void> => {
  const params = ListTicketPaymentsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const rows = await db
    .select()
    .from(paymentsTable)
    .where(eq(paymentsTable.ticketId, params.data.ticketId));

  res.json(ListTicketPaymentsResponse.parse(rows.map(formatPayment)));
});

router.post("/tickets/:ticketId/payments", async (req, res): Promise<void> => {
  const params = CreatePaymentParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = CreatePaymentBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  // Defense-in-depth: schema already enforces amount >= 0.01 and non-empty type,
  // but re-validate the numeric amount server-side before touching the DB.
  const amount = roundMoney(parsed.data.amount);
  if (!isFinite(amount) || amount < 0.01) {
    res.status(400).json({ error: "Payment amount must be at least $0.01" });
    return;
  }
  if (parsed.data.type.trim().length === 0) {
    res.status(400).json({ error: "Payment type is required" });
    return;
  }

  // ── Atomic payment: lock the ticket, validate against authoritative payment
  //    rows, insert, and recompute paid/balance from the payment rows all inside
  //    one transaction so concurrent requests cannot overpay or lose an update. ──
  const result = await db.transaction(async (tx) => {
    const [ticket] = await tx
      .select()
      .from(ticketsTable)
      .where(eq(ticketsTable.id, params.data.ticketId))
      .for("update");

    if (!ticket) return { kind: "not_found" as const };

    // Reject payments against terminal tickets.
    if (ticket.status === "void") {
      return { kind: "conflict" as const, error: "Cannot record a payment against a voided ticket." };
    }
    if (ticket.status === "closed") {
      return { kind: "conflict" as const, error: "Cannot record a payment against a closed ticket." };
    }

    // Load authoritative existing payment rows (inside the lock) and sum them.
    const existingPayments = await tx
      .select({ amount: paymentsTable.amount })
      .from(paymentsTable)
      .where(eq(paymentsTable.ticketId, ticket.id));

    const recordedPaid = roundMoney(
      existingPayments.reduce((sum, p) => sum + parseFloat(p.amount ?? "0"), 0),
    );
    const total = roundMoney(parseFloat(ticket.total ?? "0"));
    const outstanding = outstandingBalance(total, recordedPaid);

    // Reject overpayment based on ticket total minus recorded payment sum.
    if (!paymentFitsBalance(amount, outstanding)) {
      return {
        kind: "bad_request" as const,
        error: `Payment amount ($${amount.toFixed(2)}) exceeds outstanding balance ($${outstanding.toFixed(2)})`,
      };
    }

    // Insert the payment row.
    const [payment] = await tx
      .insert(paymentsTable)
      .values({
        ticketId: ticket.id,
        amount: amount.toString(),
        type: parsed.data.type,
        reference: parsed.data.reference ?? null,
      })
      .returning();

    // Recompute paid/balance from all payment rows INCLUDING the new one.
    const newPaid = roundMoney(recordedPaid + amount);
    const newBalance = Math.max(0, roundMoney(total - newPaid));
    const newStatus = newBalance <= 0.005 ? "closed" : ticket.status;

    await tx
      .update(ticketsTable)
      .set({
        paid: newPaid.toString(),
        balance: newBalance.toString(),
        status: newStatus,
        closedAt: newStatus === "closed" ? new Date() : ticket.closedAt,
        updatedAt: new Date(),
      })
      .where(eq(ticketsTable.id, ticket.id));

    return { kind: "ok" as const, payment };
  });

  if (result.kind === "not_found") {
    res.status(404).json({ error: "Ticket not found" });
    return;
  }
  if (result.kind === "bad_request") {
    res.status(400).json({ error: result.error });
    return;
  }
  if (result.kind === "conflict") {
    res.status(409).json({ error: result.error });
    return;
  }

  res.status(201).json(CreatePaymentResponse.parse(formatPayment(result.payment)));
});

type PaymentRemovalResult =
  | { kind: "ok" }
  | { kind: "not_found" }
  | { kind: "conflict"; error: string };

async function deletePaymentById(
  paymentId: number,
  toStoreCredit: boolean,
): Promise<PaymentRemovalResult> {
  return db.transaction(async (tx) => {
    // Locate the owning ticket, then serialize all payment mutations for that
    // ticket on the same row lock used by payment creation.
    const [candidate] = await tx
      .select({ ticketId: paymentsTable.ticketId })
      .from(paymentsTable)
      .where(eq(paymentsTable.id, paymentId));
    if (!candidate) return { kind: "not_found" as const };

    const [ticket] = await tx
      .select()
      .from(ticketsTable)
      .where(eq(ticketsTable.id, candidate.ticketId))
      .for("update");
    if (!ticket) return { kind: "not_found" as const };
    if (ticket.status === "closed") {
      return {
        kind: "conflict" as const,
        error: "A manager must reopen this closed ticket to Ready before a payment can be removed.",
      };
    }
    if (ticket.status === "void") {
      return {
        kind: "conflict" as const,
        error: "Payments cannot be removed from a voided ticket.",
      };
    }

    // Re-read after acquiring the ticket lock so a concurrent removal cannot
    // be applied twice.
    const [payment] = await tx
      .select()
      .from(paymentsTable)
      .where(eq(paymentsTable.id, paymentId))
      .for("update");
    if (!payment) return { kind: "not_found" as const };

    await tx.delete(paymentsTable).where(eq(paymentsTable.id, paymentId));

    const remainingPayments = await tx
      .select({ amount: paymentsTable.amount })
      .from(paymentsTable)
      .where(eq(paymentsTable.ticketId, ticket.id));
    const newPaid = roundMoney(
      remainingPayments.reduce((sum, row) => sum + parseFloat(row.amount ?? "0"), 0),
    );
    const total = roundMoney(parseFloat(ticket.total ?? "0"));
    const newBalance = Math.max(0, roundMoney(total - newPaid));

    await tx
      .update(ticketsTable)
      .set({
        paid: newPaid.toString(),
        balance: newBalance.toString(),
        status: ticket.status,
        closedAt: ticket.closedAt,
        updatedAt: new Date(),
      })
      .where(eq(ticketsTable.id, ticket.id));

    if (toStoreCredit) {
      await tx
        .update(customersTable)
        .set({
          storeCredit: sql`${customersTable.storeCredit} + ${payment.amount ?? "0"}`,
        })
        .where(eq(customersTable.id, ticket.customerId));
    }

    return { kind: "ok" as const };
  });
}

router.post("/payments/:id/delete", async (req, res): Promise<void> => {
  const params = RemovePaymentParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = RemovePaymentBody.safeParse(req.body ?? {});
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const result = await deletePaymentById(params.data.id, !!body.data.storeCredit);
  if (result.kind === "not_found") {
    res.status(404).json({ error: "Payment not found" });
    return;
  }
  if (result.kind === "conflict") {
    res.status(409).json({ error: result.error });
    return;
  }
  res.sendStatus(204);
});

router.delete("/payments/:id", async (req, res): Promise<void> => {
  const params = DeletePaymentParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const result = await deletePaymentById(params.data.id, false);
  if (result.kind === "not_found") {
    res.status(404).json({ error: "Payment not found" });
    return;
  }
  if (result.kind === "conflict") {
    res.status(409).json({ error: result.error });
    return;
  }
  res.sendStatus(204);
});

export default router;
