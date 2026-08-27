import { Router, type IRouter } from "express";
import { and, asc, desc, eq, isNull } from "drizzle-orm";
import { db, suppliesTable, supplyActivityTable, usersTable } from "@workspace/db";
import {
  CreateSupplyBody,
  CreateSupplyResponse,
  DeleteSupplyParams,
  ListSupplyHistoryParams,
  ListSupplyHistoryResponse,
  ListSuppliesResponse,
  ReceiveSupplyBody,
  ReceiveSupplyParams,
  ReceiveSupplyResponse,
  UpdateSupplyBody,
  UpdateSupplyParams,
  UpdateSupplyResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();
const MAX_SUPPLY_AMOUNT = 999_999_999.999;

function formatQuantity(quantity: number): string {
  return quantity.toFixed(3);
}

function formatSupply(supply: typeof suppliesTable.$inferSelect) {
  return {
    id: supply.id,
    name: supply.name,
    category: supply.category,
    quantity: parseFloat(supply.quantity),
    unit: supply.unit,
    reorderLevel: parseFloat(supply.reorderLevel),
    createdAt: supply.createdAt.toISOString(),
    updatedAt: supply.updatedAt.toISOString(),
  };
}

function formatSupplyActivity(activity: typeof supplyActivityTable.$inferSelect) {
  return {
    id: activity.id,
    supplyId: activity.supplyId,
    eventType: activity.eventType as "initial_stock" | "delivery" | "manual_adjustment",
    quantityBefore: parseFloat(activity.quantityBefore),
    quantityAfter: parseFloat(activity.quantityAfter),
    quantityChange: parseFloat(activity.quantityChange),
    userId: activity.userId,
    userName: activity.userName,
    createdAt: activity.createdAt.toISOString(),
  };
}

async function getCurrentStaff(userId: number) {
  const [user] = await db
    .select({ id: usersTable.id, name: usersTable.name })
    .from(usersTable)
    .where(eq(usersTable.id, userId));

  return {
    userId: user?.id ?? null,
    userName: user?.name ?? null,
  };
}

router.get("/supplies", async (_req, res): Promise<void> => {
  const supplies = await db
    .select()
    .from(suppliesTable)
    .where(isNull(suppliesTable.deletedAt))
    .orderBy(asc(suppliesTable.name));
  res.json(ListSuppliesResponse.parse(supplies.map(formatSupply)));
});

router.post("/supplies", async (req, res): Promise<void> => {
  const body = CreateSupplyBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const staff = await getCurrentStaff(req.session.userId!);
  const supply = await db.transaction(async (tx) => {
    const [createdSupply] = await tx
      .insert(suppliesTable)
      .values({
        ...body.data,
        quantity: formatQuantity(body.data.quantity),
        reorderLevel: formatQuantity(body.data.reorderLevel),
      })
      .returning();

    await tx.insert(supplyActivityTable).values({
      supplyId: createdSupply.id,
      eventType: "initial_stock",
      quantityBefore: "0",
      quantityAfter: formatQuantity(body.data.quantity),
      quantityChange: formatQuantity(body.data.quantity),
      userId: staff.userId,
      userName: staff.userName,
    });

    return createdSupply;
  });

  res.status(201).json(CreateSupplyResponse.parse(formatSupply(supply)));
});

router.get("/supplies/:id/history", async (req, res): Promise<void> => {
  const params = ListSupplyHistoryParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [supply] = await db
    .select({ id: suppliesTable.id })
    .from(suppliesTable)
    .where(eq(suppliesTable.id, params.data.id));
  if (!supply) {
    res.status(404).json({ error: "Supply not found" });
    return;
  }

  const activity = await db
    .select()
    .from(supplyActivityTable)
    .where(eq(supplyActivityTable.supplyId, params.data.id))
    .orderBy(desc(supplyActivityTable.createdAt), desc(supplyActivityTable.id));

  res.json(ListSupplyHistoryResponse.parse(activity.map(formatSupplyActivity)));
});

router.patch("/supplies/:id", async (req, res): Promise<void> => {
  const params = UpdateSupplyParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = UpdateSupplyBody.safeParse(req.body);
  if (!body.success || Object.keys(body.data).length === 0) {
    res.status(400).json({ error: body.success ? "Provide at least one field to update" : body.error.message });
    return;
  }

  const { quantity, reorderLevel, ...otherUpdates } = body.data;
  const updateValues = {
    ...otherUpdates,
    ...(quantity !== undefined ? { quantity: formatQuantity(quantity) } : {}),
    ...(reorderLevel !== undefined ? { reorderLevel: formatQuantity(reorderLevel) } : {}),
  };

  const staff = quantity === undefined ? null : await getCurrentStaff(req.session.userId!);
  const supply = await db.transaction(async (tx) => {
    const [existingSupply] = await tx
      .select()
      .from(suppliesTable)
      .where(and(eq(suppliesTable.id, params.data.id), isNull(suppliesTable.deletedAt)))
      .for("update");
    if (!existingSupply) {
      return null;
    }

    const [updatedSupply] = await tx
      .update(suppliesTable)
      .set(updateValues)
      .where(eq(suppliesTable.id, params.data.id))
      .returning();

    const quantityBefore = parseFloat(existingSupply.quantity);
    const quantityAfter = parseFloat(updatedSupply.quantity);
    if (quantity !== undefined && quantityBefore !== quantityAfter) {
      await tx.insert(supplyActivityTable).values({
        supplyId: updatedSupply.id,
        eventType: "manual_adjustment",
        quantityBefore: formatQuantity(quantityBefore),
        quantityAfter: formatQuantity(quantityAfter),
        quantityChange: formatQuantity(quantityAfter - quantityBefore),
        userId: staff?.userId ?? null,
        userName: staff?.userName ?? null,
      });
    }

    return updatedSupply;
  });

  if (!supply) {
    res.status(404).json({ error: "Supply not found" });
    return;
  }

  res.json(UpdateSupplyResponse.parse(formatSupply(supply)));
});

router.post("/supplies/:id/receive", async (req, res): Promise<void> => {
  const params = ReceiveSupplyParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = ReceiveSupplyBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const staff = await getCurrentStaff(req.session.userId!);
  const result = await db.transaction(async (tx) => {
    const [existingSupply] = await tx
      .select()
      .from(suppliesTable)
      .where(and(eq(suppliesTable.id, params.data.id), isNull(suppliesTable.deletedAt)))
      .for("update");
    if (!existingSupply) {
      return { kind: "not_found" as const };
    }

    const quantityBefore = parseFloat(existingSupply.quantity);
    const quantityAfter = Number((quantityBefore + body.data.amount).toFixed(3));
    if (quantityAfter > MAX_SUPPLY_AMOUNT) {
      return { kind: "maximum_exceeded" as const };
    }

    const [updatedSupply] = await tx
      .update(suppliesTable)
      .set({
        quantity: formatQuantity(quantityAfter),
        updatedAt: new Date(),
      })
      .where(eq(suppliesTable.id, params.data.id))
      .returning();

    await tx.insert(supplyActivityTable).values({
      supplyId: updatedSupply.id,
      eventType: "delivery",
      quantityBefore: formatQuantity(quantityBefore),
      quantityAfter: formatQuantity(quantityAfter),
      quantityChange: formatQuantity(body.data.amount),
      userId: staff.userId,
      userName: staff.userName,
    });

    return { kind: "success" as const, supply: updatedSupply };
  });

  if (result.kind === "not_found") {
    res.status(404).json({ error: "Supply not found" });
    return;
  }
  if (result.kind === "maximum_exceeded") {
    res.status(400).json({ error: "Receiving this delivery would exceed the maximum stock level" });
    return;
  }

  res.json(ReceiveSupplyResponse.parse(formatSupply(result.supply)));
});

router.delete("/supplies/:id", async (req, res): Promise<void> => {
  const params = DeleteSupplyParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [supply] = await db
    .update(suppliesTable)
    .set({ deletedAt: new Date() })
    .where(and(eq(suppliesTable.id, params.data.id), isNull(suppliesTable.deletedAt)))
    .returning();

  if (!supply) {
    res.status(404).json({ error: "Supply not found" });
    return;
  }

  res.sendStatus(204);
});

export default router;