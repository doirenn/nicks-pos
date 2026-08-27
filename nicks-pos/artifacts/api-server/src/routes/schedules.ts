import { Router, type IRouter } from "express";
import { eq, and, desc } from "drizzle-orm";
import { db, schedulesTable, customersTable } from "@workspace/db";
import {
  ListSchedulesQueryParams,
  ListSchedulesResponse,
  CreateScheduleBody,
  CreateScheduleResponse,
  UpdateScheduleParams,
  UpdateScheduleBody,
  UpdateScheduleResponse,
  DeleteScheduleParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

async function formatSchedule(s: typeof schedulesTable.$inferSelect) {
  let customerName: string | null = null;
  if (s.customerId) {
    const [customer] = await db
      .select()
      .from(customersTable)
      .where(eq(customersTable.id, s.customerId));
    customerName = customer ? `${customer.firstName} ${customer.lastName}` : null;
  }
  return {
    id: s.id,
    customerId: s.customerId ?? null,
    customerName,
    scheduledDate: s.scheduledDate,
    scheduledTime: s.scheduledTime,
    note: s.note ?? null,
    createdAt: s.createdAt.toISOString(),
  };
}

router.get("/schedules", async (req, res): Promise<void> => {
  const params = ListSchedulesQueryParams.safeParse(req.query);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const { date } = params.data;

  const rows = date
    ? await db
        .select()
        .from(schedulesTable)
        .where(eq(schedulesTable.scheduledDate, date))
        .orderBy(schedulesTable.scheduledTime)
    : await db
        .select()
        .from(schedulesTable)
        .orderBy(desc(schedulesTable.scheduledDate), schedulesTable.scheduledTime);

  const formatted = await Promise.all(rows.map(formatSchedule));
  res.json(ListSchedulesResponse.parse(formatted));
});

router.post("/schedules", async (req, res): Promise<void> => {
  const parsed = CreateScheduleBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [schedule] = await db
    .insert(schedulesTable)
    .values({
      customerId: parsed.data.customerId ?? null,
      scheduledDate: parsed.data.scheduledDate,
      scheduledTime: parsed.data.scheduledTime,
      note: parsed.data.note ?? null,
    })
    .returning();

  res.status(201).json(CreateScheduleResponse.parse(await formatSchedule(schedule)));
});

router.patch("/schedules/:id", async (req, res): Promise<void> => {
  const params = UpdateScheduleParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateScheduleBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [schedule] = await db
    .update(schedulesTable)
    .set(parsed.data)
    .where(eq(schedulesTable.id, params.data.id))
    .returning();

  if (!schedule) {
    res.status(404).json({ error: "Schedule not found" });
    return;
  }

  res.json(UpdateScheduleResponse.parse(await formatSchedule(schedule)));
});

router.delete("/schedules/:id", async (req, res): Promise<void> => {
  const params = DeleteScheduleParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [schedule] = await db
    .delete(schedulesTable)
    .where(eq(schedulesTable.id, params.data.id))
    .returning();

  if (!schedule) {
    res.status(404).json({ error: "Schedule not found" });
    return;
  }

  res.sendStatus(204);
});

export default router;
