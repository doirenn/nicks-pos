import { Router, type IRouter } from "express";
import { eq, desc } from "drizzle-orm";
import { db, messagesTable, usersTable } from "@workspace/db";
import {
  ListMessagesResponse,
  CreateMessageBody,
  CreateMessageResponse,
  GetMessageParams,
  GetMessageResponse,
  UpdateMessageParams,
  UpdateMessageBody,
  UpdateMessageResponse,
  DeleteMessageParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

async function formatMessage(m: typeof messagesTable.$inferSelect) {
  let senderName: string | null = null;
  if (m.senderId) {
    const [user] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, m.senderId));
    senderName = user?.name ?? null;
  }
  return {
    id: m.id,
    senderId: m.senderId ?? null,
    senderName,
    title: m.title,
    body: m.body,
    read: m.read,
    createdAt: m.createdAt.toISOString(),
  };
}

router.get("/messages", async (_req, res): Promise<void> => {
  const rows = await db
    .select()
    .from(messagesTable)
    .orderBy(desc(messagesTable.createdAt));
  const formatted = await Promise.all(rows.map(formatMessage));
  res.json(ListMessagesResponse.parse(formatted));
});

router.post("/messages", async (req, res): Promise<void> => {
  const parsed = CreateMessageBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [msg] = await db
    .insert(messagesTable)
    .values({
      senderId: parsed.data.senderId ?? null,
      title: parsed.data.title,
      body: parsed.data.body,
    })
    .returning();

  res.status(201).json(CreateMessageResponse.parse(await formatMessage(msg)));
});

router.get("/messages/:id", async (req, res): Promise<void> => {
  const params = GetMessageParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [msg] = await db
    .select()
    .from(messagesTable)
    .where(eq(messagesTable.id, params.data.id));

  if (!msg) {
    res.status(404).json({ error: "Message not found" });
    return;
  }

  res.json(GetMessageResponse.parse(await formatMessage(msg)));
});

router.patch("/messages/:id", async (req, res): Promise<void> => {
  const params = UpdateMessageParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateMessageBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [msg] = await db
    .update(messagesTable)
    .set(parsed.data)
    .where(eq(messagesTable.id, params.data.id))
    .returning();

  if (!msg) {
    res.status(404).json({ error: "Message not found" });
    return;
  }

  res.json(UpdateMessageResponse.parse(await formatMessage(msg)));
});

router.delete("/messages/:id", async (req, res): Promise<void> => {
  const params = DeleteMessageParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [msg] = await db
    .delete(messagesTable)
    .where(eq(messagesTable.id, params.data.id))
    .returning();

  if (!msg) {
    res.status(404).json({ error: "Message not found" });
    return;
  }

  res.sendStatus(204);
});

export default router;
