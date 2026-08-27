import { Router, type IRouter } from "express";
import { eq, inArray } from "drizzle-orm";
import { db, salesItemsTable, salesTransactionsTable, salesTransactionItemsTable } from "@workspace/db";
import {
  ListSalesItemsQueryParams,
  ListSalesItemsResponse,
  CreateSalesItemBody,
  CreateSalesItemResponse,
  UpdateSalesItemParams,
  UpdateSalesItemBody,
  UpdateSalesItemResponse,
  CreateSalesTransactionBody,
  CreateSalesTransactionResponse,
} from "@workspace/api-zod";
import { requireManager } from "../middlewares/auth";

const router: IRouter = Router();

router.get("/sales-items", async (req, res): Promise<void> => {
  const params = ListSalesItemsQueryParams.safeParse(req.query);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const { category } = params.data;

  const rows = category
    ? await db
        .select()
        .from(salesItemsTable)
        .where(eq(salesItemsTable.category, category))
    : await db.select().from(salesItemsTable).orderBy(salesItemsTable.category, salesItemsTable.name);

  res.json(
    ListSalesItemsResponse.parse(
      rows.map(r => ({
        id: r.id,
        name: r.name,
        category: r.category,
        price: parseFloat(r.price ?? "0"),
        stock: r.stock,
      }))
    )
  );
});

// Manager-only: create/modify catalog items
router.post("/sales-items", requireManager, async (req, res): Promise<void> => {
  const parsed = CreateSalesItemBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  if (!Number.isInteger(parsed.data.stock)) {
    res.status(400).json({ error: "Stock must be a non-negative whole number." });
    return;
  }

  const [item] = await db
    .insert(salesItemsTable)
    .values({
      ...parsed.data,
      name: parsed.data.name.trim(),
      category: parsed.data.category.trim(),
      price: parsed.data.price.toString(),
    })
    .returning();

  res.status(201).json(
    CreateSalesItemResponse.parse({
      id: item.id,
      name: item.name,
      category: item.category,
      price: parseFloat(item.price ?? "0"),
      stock: item.stock,
    })
  );
});

// Manager-only: update stock and other fields
router.patch("/sales-items/:id", requireManager, async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = UpdateSalesItemParams.safeParse({ id: parseInt(rawId, 10) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateSalesItemBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  // Reject non-integer values explicitly (multipleOf:1 in spec, belt-and-suspenders here)
  if (!Number.isInteger(parsed.data.stock)) {
    res.status(400).json({ error: "Stock must be a whole number (integer)." });
    return;
  }

  const [item] = await db
    .update(salesItemsTable)
    .set({ stock: parsed.data.stock })
    .where(eq(salesItemsTable.id, params.data.id))
    .returning();

  if (!item) {
    res.status(404).json({ error: "Sales item not found" });
    return;
  }

  res.json(
    UpdateSalesItemResponse.parse({
      id: item.id,
      name: item.name,
      category: item.category,
      price: parseFloat(item.price ?? "0"),
      stock: item.stock,
    })
  );
});

router.post("/sales-transactions", async (req, res): Promise<void> => {
  const parsed = CreateSalesTransactionBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { items, customerId, paymentMethod, receipt, taxable } = parsed.data;

  // Validate legacy (non-catalog) lines: require non-empty name and unitPrice >= 0
  for (const item of items) {
    if (item.salesItemId == null) {
      if (!item.name || item.name.trim().length === 0) {
        res.status(400).json({ error: "Non-catalog line items require a non-empty name." });
        return;
      }
      if (item.unitPrice == null || item.unitPrice < 0) {
        res.status(400).json({ error: "Non-catalog line items require a unitPrice >= 0." });
        return;
      }
    }
  }

  // Collect unique salesItem IDs that need stock validation
  const salesItemIdSet = new Set(
    items.filter(i => i.salesItemId != null).map(i => i.salesItemId as number)
  );
  const salesItemIds = Array.from(salesItemIdSet);

  // Aggregate requested quantity per salesItemId to prevent oversell via duplicate IDs
  const requestedQtyMap = new Map<number, number>();
  for (const item of items) {
    if (item.salesItemId == null) continue;
    requestedQtyMap.set(item.salesItemId, (requestedQtyMap.get(item.salesItemId) ?? 0) + item.quantity);
  }

  const result = await db.transaction(async (tx) => {
    // ── Lock and validate stock for all referenced sales items ────────────
    // Build map: id → DB row (for canonical name/price and stock)
    const dbItemMap = new Map<number, { id: number; name: string; price: string; stock: number }>();

    if (salesItemIds.length > 0) {
      const locked = await tx
        .select()
        .from(salesItemsTable)
        .where(inArray(salesItemsTable.id, salesItemIds))
        .for("update");

      for (const row of locked) {
        dbItemMap.set(row.id, row);
      }

      // Validate aggregate quantities
      for (const [id, requestedQty] of requestedQtyMap.entries()) {
        const row = dbItemMap.get(id);
        if (!row) {
          return { kind: "not_found" as const, itemId: id };
        }
        if (row.stock < requestedQty) {
          return {
            kind: "insufficient_stock" as const,
            name: row.name,
            available: row.stock,
            requested: requestedQty,
          };
        }
      }

      // Decrement stock once per unique salesItemId
      for (const [id, requestedQty] of requestedQtyMap.entries()) {
        const row = dbItemMap.get(id)!;
        await tx
          .update(salesItemsTable)
          .set({ stock: row.stock - requestedQty })
          .where(eq(salesItemsTable.id, id));
      }
    }

    // ── Build canonical line data ─────────────────────────────────────────
    // For lines with salesItemId, use DB name/price. For legacy lines without
    // salesItemId, use client-supplied name/unitPrice (already validated above).
    const canonicalLines = items.map(item => {
      if (item.salesItemId != null) {
        const row = dbItemMap.get(item.salesItemId)!;
        return {
          salesItemId: item.salesItemId,
          name: row.name,
          quantity: item.quantity,
          unitPrice: parseFloat(row.price ?? "0"),
        };
      }
      // Legacy / non-catalogued line: validated non-empty name and unitPrice >= 0
      return {
        salesItemId: null as null,
        name: item.name!,
        quantity: item.quantity,
        unitPrice: item.unitPrice!,
      };
    });

    // ── Compute totals from canonical lines ───────────────────────────────
    const subtotal = canonicalLines.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0);
    const subtotalRounded = Math.round(subtotal * 100) / 100;
    const tax = taxable ? Math.round(subtotalRounded * 0.13 * 100) / 100 : 0;
    const total = Math.round((subtotalRounded + tax) * 100) / 100;

    const [transaction] = await tx
      .insert(salesTransactionsTable)
      .values({
        customerId: customerId ?? null,
        subtotal: subtotalRounded.toString(),
        tax: tax.toString(),
        total: total.toString(),
        paymentMethod,
        receipt,
      })
      .returning();

    if (canonicalLines.length > 0) {
      await tx.insert(salesTransactionItemsTable).values(
        canonicalLines.map(line => ({
          transactionId: transaction.id,
          salesItemId: line.salesItemId,
          name: line.name,
          quantity: line.quantity,
          unitPrice: line.unitPrice.toString(),
        }))
      );
    }

    return { kind: "ok" as const, transaction };
  });

  if (result.kind === "not_found") {
    res.status(409).json({ error: `Sales item #${result.itemId} not found` });
    return;
  }

  if (result.kind === "insufficient_stock") {
    res.status(409).json({
      error: `Insufficient stock for "${result.name}": ${result.available} available, ${result.requested} requested`,
    });
    return;
  }

  const { transaction } = result;

  res.status(201).json(
    CreateSalesTransactionResponse.parse({
      id: transaction.id,
      customerId: transaction.customerId ?? null,
      subtotal: parseFloat(transaction.subtotal ?? "0"),
      tax: parseFloat(transaction.tax ?? "0"),
      total: parseFloat(transaction.total ?? "0"),
      paymentMethod: transaction.paymentMethod,
      receipt: transaction.receipt,
      createdAt: transaction.createdAt.toISOString(),
    })
  );
});

export default router;
