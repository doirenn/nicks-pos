import { Router, type IRouter } from "express";
import { eq, desc } from "drizzle-orm";
import { db, pettyCashTable, usersTable } from "@workspace/db";
import {
  ListPettyCashQueryParams,
  ListPettyCashResponse,
  CreatePettyCashBody,
  CreatePettyCashResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

async function formatPettyCash(p: typeof pettyCashTable.$inferSelect) {
  let userName: string | null = null;
  if (p.userId) {
    const [user] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, p.userId));
    userName = user?.name ?? null;
  }
  return {
    id: p.id,
    description: p.description,
    amount: parseFloat(p.amount ?? "0"),
    userId: p.userId ?? null,
    userName,
    createdAt: p.createdAt.toISOString(),
  };
}

router.get("/petty-cash", async (req, res): Promise<void> => {
  const params = ListPettyCashQueryParams.safeParse(req.query);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const rows = await db
    .select()
    .from(pettyCashTable)
    .orderBy(desc(pettyCashTable.createdAt));

  const formatted = await Promise.all(rows.map(formatPettyCash));
  res.json(ListPettyCashResponse.parse(formatted));
});

router.post("/petty-cash", async (req, res): Promise<void> => {
  const parsed = CreatePettyCashBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [entry] = await db
    .insert(pettyCashTable)
    .values({
      description: parsed.data.description,
      amount: parsed.data.amount.toString(),
      userId: parsed.data.userId ?? null,
    })
    .returning();

  res.status(201).json(CreatePettyCashResponse.parse(await formatPettyCash(entry)));
});

export default router;
