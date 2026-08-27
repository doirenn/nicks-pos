import { Router, type IRouter } from "express";
import { eq, and, ilike, gte, lte, gt, isNotNull, inArray, desc } from "drizzle-orm";
import { db, ticketsTable, ticketItemsTable, ticketEditsTable, customersTable, usersTable, paymentsTable } from "@workspace/db";
import {
  ListTicketsQueryParams,
  ListTicketsResponse,
  CreateTicketBody,
  CreateTicketResponse,
  GetTicketParams,
  GetTicketResponse,
  UpdateTicketParams,
  UpdateTicketBody,
  UpdateTicketResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

function parseDateBoundary(value: string, endOfDay = false): Date | null {
  // Existing callers send YYYY-MM-DD, while timezone-sensitive reports send an
  // explicit ISO timestamp. Supporting both keeps date-only filters stable and
  // lets reports define their business-day boundaries precisely.
  const input = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? `${value}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}Z`
    : value;
  const parsed = new Date(input);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

function auditSnapshot(ticket: typeof ticketsTable.$inferSelect) {
  return {
    status: ticket.status,
    rackNo: ticket.rackNo ?? null,
    technicianLocation: ticket.technicianLocation ?? null,
    readyDate: ticket.readyDate ?? null,
    pieces: ticket.pieces,
    discount: ticket.discount ?? "0",
    notes: ticket.notes ?? null,
    closedAt: ticket.closedAt?.toISOString() ?? null,
  };
}

async function buildTicket(ticket: typeof ticketsTable.$inferSelect) {
  const items = await db
    .select()
    .from(ticketItemsTable)
    .where(eq(ticketItemsTable.ticketId, ticket.id));

  const [customer] = await db
    .select()
    .from(customersTable)
    .where(eq(customersTable.id, ticket.customerId));

  const editHistory = await db
    .select()
    .from(ticketEditsTable)
    .where(eq(ticketEditsTable.ticketId, ticket.id))
    .orderBy(desc(ticketEditsTable.editedAt));

  return {
    id: ticket.id,
    ticketNo: ticket.ticketNo,
    customerId: ticket.customerId,
    status: ticket.status,
    rackNo: ticket.rackNo ?? null,
    technicianLocation: ticket.technicianLocation ?? null,
    readyDate: ticket.readyDate ?? null,
    pieces: ticket.pieces,
    subtotal: parseFloat(ticket.subtotal ?? "0"),
    discount: parseFloat(ticket.discount ?? "0"),
    tax: parseFloat(ticket.tax ?? "0"),
    total: parseFloat(ticket.total ?? "0"),
    paid: parseFloat(ticket.paid ?? "0"),
    balance: parseFloat(ticket.balance ?? "0"),
    notes: ticket.notes ?? null,
    createdAt: ticket.createdAt.toISOString(),
    updatedAt: ticket.updatedAt.toISOString(),
    originalStatus: ticket.originalStatus ?? null,
    editedBy: ticket.editedBy ?? null,
    closedAt: ticket.closedAt ? ticket.closedAt.toISOString() : null,
    editHistory: editHistory.map(edit => ({
      id: edit.id,
      ticketId: edit.ticketId,
      editedBy: edit.editedBy,
      editedAt: edit.editedAt.toISOString(),
      originalStatus: edit.originalStatus,
      newStatus: edit.newStatus,
    })),
    items: items.map(item => ({
      id: item.id,
      ticketId: item.ticketId,
      serviceCode: item.serviceCode,
      description: item.description,
      color: item.color ?? null,
      material: item.material ?? null,
      brand: item.brand ?? null,
      price: parseFloat(item.price ?? "0"),
    })),
    customer: customer ? {
      id: customer.id,
      acctNo: customer.acctNo,
      firstName: customer.firstName,
      lastName: customer.lastName,
      phone: customer.phone,
      email: customer.email ?? null,
      address: customer.address ?? null,
      city: customer.city ?? null,
      province: customer.province ?? null,
      postalCode: customer.postalCode ?? null,
      type: customer.type,
      ranking: customer.ranking ?? null,
      revenue: parseFloat(customer.revenue ?? "0"),
      storeCredit: parseFloat(customer.storeCredit ?? "0"),
      lastVisit: customer.lastVisit ? customer.lastVisit.toLocaleDateString("en-US") : null,
      initiated: customer.initiated ? customer.initiated.toLocaleDateString("en-US") : null,
      memo: customer.memo ?? null,
    } : null,
  };
}

router.get("/tickets", async (req, res): Promise<void> => {
  const params = ListTicketsQueryParams.safeParse(req.query);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const { status, customerId, ticketNo, dateFrom, dateTo, today, editedOnly } = params.data;

  const conditions = [];

  if (status) conditions.push(eq(ticketsTable.status, status));
  if (customerId) conditions.push(eq(ticketsTable.customerId, customerId));
  if (ticketNo) conditions.push(ilike(ticketsTable.ticketNo, `%${ticketNo}%`));

  if (!editedOnly) {
    if (dateFrom) {
      const from = parseDateBoundary(dateFrom);
      if (!from) {
        res.status(400).json({ error: "dateFrom must be a valid date or ISO timestamp" });
        return;
      }
      conditions.push(gte(ticketsTable.createdAt, from));
    }

    if (dateTo) {
      const to = parseDateBoundary(dateTo, true);
      if (!to) {
        res.status(400).json({ error: "dateTo must be a valid date or ISO timestamp" });
        return;
      }
      conditions.push(lte(ticketsTable.createdAt, to));
    }

    if (today) {
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);
      const todayEnd = new Date();
      todayEnd.setHours(23, 59, 59, 999);
      conditions.push(gte(ticketsTable.createdAt, todayStart));
      conditions.push(lte(ticketsTable.createdAt, todayEnd));
    }
  }

  if (editedOnly) {
    const from = dateFrom ? parseDateBoundary(dateFrom) : undefined;
    const to = dateTo ? parseDateBoundary(dateTo, true) : undefined;
    if ((dateFrom && !from) || (dateTo && !to)) {
      res.status(400).json({ error: "Edited ticket dates must be valid ISO date strings" });
      return;
    }

    const editConditions = [];
    if (from) editConditions.push(gte(ticketEditsTable.editedAt, from));
    if (to) editConditions.push(lte(ticketEditsTable.editedAt, to));
    const editedTicketRows = await db
      .select({ ticketId: ticketEditsTable.ticketId })
      .from(ticketEditsTable)
      .where(editConditions.length > 0 ? and(...editConditions) : undefined);
    const editedTicketIds = [...new Set(editedTicketRows.map(row => row.ticketId))];
    if (editedTicketIds.length === 0) {
      res.json(ListTicketsResponse.parse([]));
      return;
    }

    conditions.push(gt(ticketsTable.updatedAt, ticketsTable.createdAt));
    conditions.push(isNotNull(ticketsTable.originalStatus));
    conditions.push(isNotNull(ticketsTable.editedBy));
    conditions.push(inArray(ticketsTable.id, editedTicketIds));
  }

  const query = conditions.length > 0
    ? db.select().from(ticketsTable).where(and(...conditions))
    : db.select().from(ticketsTable);
  // Reports with a complete time window may retrieve their whole range.
  // Browsing and unbounded manager searches remain capped.
  const rows = dateFrom && dateTo
    ? await query.orderBy(desc(editedOnly ? ticketsTable.updatedAt : ticketsTable.createdAt))
    : await query.orderBy(desc(editedOnly ? ticketsTable.updatedAt : ticketsTable.createdAt)).limit(100);

  const tickets = await Promise.all(rows.map(buildTicket));
  res.json(ListTicketsResponse.parse(tickets));
});

router.post("/tickets", async (req, res): Promise<void> => {
  const parsed = CreateTicketBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { items, customerId, technicianLocation, readyDate, pieces, notes, discount: discountInput } = parsed.data;

  // Generate ticket number
  const count = await db.$count(ticketsTable);
  const ticketNo = `NSR-${(100001 + count).toString().padStart(6, "0")}`;

  // Compute totals (discount applied before tax)
  const subtotal = roundMoney(items.reduce((sum, item) => sum + item.price, 0));
  const rawDiscount = discountInput ?? 0;
  if (rawDiscount < 0 || !isFinite(rawDiscount)) {
    res.status(400).json({ error: "Discount must be a non-negative finite number" });
    return;
  }
  const discount = roundMoney(Math.min(rawDiscount, subtotal));
  const discountedSubtotal = subtotal - discount;
  const tax = roundMoney(discountedSubtotal * 0.13);
  const total = roundMoney(discountedSubtotal + tax);

  const [ticket] = await db
    .insert(ticketsTable)
    .values({
      ticketNo,
      customerId,
      status: "open",
      technicianLocation: technicianLocation ?? null,
      readyDate: readyDate ?? null,
      pieces,
      notes: notes ?? null,
      subtotal: subtotal.toString(),
      discount: discount.toString(),
      tax: tax.toString(),
      total: total.toString(),
      paid: "0",
      balance: total.toString(),
    })
    .returning();

  // Insert items
  if (items.length > 0) {
    await db.insert(ticketItemsTable).values(
      items.map(item => ({
        ticketId: ticket.id,
        serviceCode: item.serviceCode,
        description: item.description,
        color: item.color ?? null,
        material: item.material ?? null,
        brand: item.brand ?? null,
        price: item.price.toString(),
      }))
    );
  }

  // Update customer last visit and revenue
  const [customer] = await db
    .select()
    .from(customersTable)
    .where(eq(customersTable.id, customerId));

  if (customer) {
    const newRevenue = parseFloat(customer.revenue ?? "0") + total;
    await db
      .update(customersTable)
      .set({ lastVisit: new Date(), revenue: newRevenue.toString() })
      .where(eq(customersTable.id, customerId));
  }

  const result = await buildTicket(ticket);
  res.status(201).json(CreateTicketResponse.parse(result));
});

router.get("/tickets/:id", async (req, res): Promise<void> => {
  const params = GetTicketParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [ticket] = await db
    .select()
    .from(ticketsTable)
    .where(eq(ticketsTable.id, params.data.id));

  if (!ticket) {
    res.status(404).json({ error: "Ticket not found" });
    return;
  }

  res.json(GetTicketResponse.parse(await buildTicket(ticket)));
});

router.patch("/tickets/:id", async (req, res): Promise<void> => {
  const params = UpdateTicketParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateTicketBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const isManager = req.session?.role === "Manager";

  const [editor] = req.session?.userId
    ? await db.select().from(usersTable).where(eq(usersTable.id, req.session.userId))
    : [undefined];

  const result = await db.transaction(async (tx) => {
    const [existingTicket] = await tx
      .select()
      .from(ticketsTable)
      .where(eq(ticketsTable.id, params.data.id))
      .for("update");
    if (!existingTicket) return { kind: "not_found" as const };

    const currentStatus = existingTicket.status;
    const newStatus = parsed.data.status;

    // ── Terminal ticket lifecycle: a CLOSED ticket is locked. ────────────────
    // The ONLY permitted change is a manager-only closed -> ready reversal
    // (which clears closedAt). Every other update/transition — including
    // closed -> open, closed -> void, and no-status metadata edits — is
    // rejected.
    if (currentStatus === "closed") {
      const isReadyReversal = newStatus === "ready";
      if (!isReadyReversal) {
        return {
          kind: "conflict" as const,
          error:
            "This ticket is closed. Only a manager may reopen it (Ready) before making other changes.",
        };
      }
      if (!isManager) {
        return {
          kind: "forbidden" as const,
          error: "Only managers can reopen a closed ticket.",
        };
      }
      // Manager-only closed -> ready reversal is allowed; fall through.
    }

    // ── Transition rule enforcement (non-closed source states) ───────────────
    if (newStatus && newStatus !== currentStatus) {
      // void tickets cannot transition out
      if (currentStatus === "void") {
        return {
          kind: "forbidden" as const,
          error: "Voided tickets cannot be modified.",
        };
      }

      // void requires manager + no recorded payment rows (authoritative)
      if (newStatus === "void") {
        if (!isManager) {
          return {
            kind: "forbidden" as const,
            error: "Only managers can void tickets.",
          };
        }
        const paymentRows = await tx
          .select({ amount: paymentsTable.amount })
          .from(paymentsTable)
          .where(eq(paymentsTable.ticketId, existingTicket.id));
        const recordedPaymentTotal = roundMoney(
          paymentRows.reduce(
            (sum, payment) => sum + parseFloat(payment.amount ?? "0"),
            0,
          ),
        );
        if (paymentRows.length > 0 || recordedPaymentTotal > 0.005) {
          return {
            kind: "conflict" as const,
            error: `Cannot void ticket with recorded payments ($${recordedPaymentTotal.toFixed(2)} paid).`,
          };
        }
      }

      // closing requires recorded payments to equal the ticket total within a
      // cent tolerance. We aggregate the ACTUAL payment rows in the locked
      // transaction rather than trusting tickets.balance. Zero-total tickets
      // may close with no payments.
      if (newStatus === "closed") {
        const total = roundMoney(parseFloat(existingTicket.total ?? "0"));
        const paymentRows = await tx
          .select({ amount: paymentsTable.amount })
          .from(paymentsTable)
          .where(eq(paymentsTable.ticketId, existingTicket.id));
        const recordedPaymentTotal = roundMoney(
          paymentRows.reduce(
            (sum, payment) => sum + parseFloat(payment.amount ?? "0"),
            0,
          ),
        );
        const outstanding = roundMoney(total - recordedPaymentTotal);
        if (Math.abs(outstanding) > 0.005) {
          return {
            kind: "conflict" as const,
            error: `Cannot close ticket: recorded payments ($${recordedPaymentTotal.toFixed(2)}) must equal the ticket total ($${total.toFixed(2)}). Outstanding: $${outstanding.toFixed(2)}.`,
          };
        }
      }
    }

    const requestedCustomerId = Number((req.body as { customerId?: unknown }).customerId);
    const isTransfer =
      Number.isInteger(requestedCustomerId) &&
      requestedCustomerId > 0 &&
      requestedCustomerId !== existingTicket.customerId;

    if (isTransfer) {
      if (existingTicket.status === "void" || existingTicket.status === "closed") {
        return {
          kind: "conflict" as const,
          error: "Only open or ready tickets can be transferred to another customer.",
        };
      }
      const [destination] = await tx
        .select({ id: customersTable.id })
        .from(customersTable)
        .where(eq(customersTable.id, requestedCustomerId));
      if (!destination) {
        return {
          kind: "conflict" as const,
          error: "Destination customer was not found.",
        };
      }
    }

    const updateData: Record<string, unknown> = {
      ...parsed.data,
      updatedAt: new Date(),
      originalStatus: currentStatus,
      editedBy: editor?.name ?? "Unknown staff member",
      ...(isTransfer ? { customerId: requestedCustomerId } : {}),
    };

    if (isTransfer) {
      const stamp = `Transferred ${new Date().toISOString().slice(0, 10)} from customer #${existingTicket.customerId} to #${requestedCustomerId}.`;
      const prior = typeof parsed.data.notes === "string" ? parsed.data.notes : existingTicket.notes;
      updateData.notes = [prior, stamp].filter(Boolean).join("\n");
    }

    if (parsed.data.discount !== undefined) {
      const items = await tx
        .select({ price: ticketItemsTable.price })
        .from(ticketItemsTable)
        .where(eq(ticketItemsTable.ticketId, existingTicket.id));
      const subtotal = roundMoney(items.reduce((sum, item) => sum + parseFloat(item.price ?? "0"), 0));
      const discount = roundMoney(Math.min(parsed.data.discount, subtotal));
      const discountedSubtotal = subtotal - discount;
      const tax = roundMoney(discountedSubtotal * 0.13);
      const total = roundMoney(discountedSubtotal + tax);
      const paid = parseFloat(existingTicket.paid ?? "0");
      const balance = Math.max(0, roundMoney(total - paid));

      Object.assign(updateData, {
        subtotal: subtotal.toString(),
        discount: discount.toString(),
        tax: tax.toString(),
        total: total.toString(),
        balance: balance.toString(),
      });
    }

    // Server-authoritative closedAt management
    if (newStatus === "closed" && currentStatus !== "closed") {
      updateData.closedAt = new Date();
    }
    // closed -> ready clears closedAt (manager already verified above)
    if (currentStatus === "closed" && newStatus === "ready") {
      updateData.closedAt = null;
    }

    // Never allow client to set closedAt directly (it was removed from TicketUpdate spec)
    delete updateData.closedAt_client; // safety: the field is not in the schema anymore

    const [updatedTicket] = await tx
      .update(ticketsTable)
      .set(updateData)
      .where(eq(ticketsTable.id, params.data.id))
      .returning();

    await tx.insert(ticketEditsTable).values({
      ticketId: updatedTicket.id,
      editedBy: editor?.name ?? "Unknown staff member",
      originalStatus: currentStatus,
      newStatus: updatedTicket.status,
      beforeValues: auditSnapshot(existingTicket),
      afterValues: auditSnapshot(updatedTicket),
    });

    return { kind: "ok" as const, ticket: updatedTicket };
  });

  if (result.kind === "not_found") {
    res.status(404).json({ error: "Ticket not found" });
    return;
  }

  if (result.kind === "forbidden") {
    res.status(403).json({ error: result.error });
    return;
  }

  if (result.kind === "conflict") {
    res.status(409).json({ error: result.error });
    return;
  }

  res.json(UpdateTicketResponse.parse(await buildTicket(result.ticket)));
});

export default router;
