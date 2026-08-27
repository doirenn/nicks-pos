import { Router, type IRouter } from "express";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { ListUsersResponse, CreateUserResponse, UpdateUserResponse } from "@workspace/api-zod";
import { requireAuth, requireManager } from "../middlewares/auth";

const router: IRouter = Router();

// Public — login screen needs the user list to display names
router.get("/users", async (_req, res): Promise<void> => {
  const users = await db.select().from(usersTable).orderBy(usersTable.id);
  res.json(
    ListUsersResponse.parse(users.map((u) => ({ id: u.id, name: u.name, role: u.role })))
  );
});

// Manager-only: create a new user
router.post("/users", requireManager, async (req, res): Promise<void> => {
  const { name, role, pin } = req.body as { name: string; role: string; pin: string };
  if (!name || !pin || !role) {
    res.status(400).json({ error: "name, role, and pin are required" });
    return;
  }
  if (pin.length < 4) {
    res.status(400).json({ error: "PIN must be at least 4 digits" });
    return;
  }
  const [user] = await db.insert(usersTable).values({ name, role, pin }).returning();
  res.status(201).json(CreateUserResponse.parse({ id: user.id, name: user.name, role: user.role }));
});

/**
 * Self-service profile/PIN update (any authenticated user for their own record)
 * or cross-user update (managers only).
 * Role changes always require manager.
 * PIN changes always require the current PIN.
 */
router.patch("/users/:id", requireAuth, async (req, res): Promise<void> => {
  const id = parseInt(req.params.id as string, 10);
  const isSelf = req.session.userId === id;
  const isManager = req.session.role === "Manager";

  // Non-managers can only edit their own record
  if (!isSelf && !isManager) {
    res.status(403).json({ error: "You can only update your own profile" });
    return;
  }

  const { name, role, pin, currentPin } = req.body as {
    name?: string;
    role?: string;
    pin?: string;
    currentPin?: string;
  };

  const [existing] = await db.select().from(usersTable).where(eq(usersTable.id, id));
  if (!existing) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  // Role changes require manager regardless of self vs other
  if (role !== undefined && !isManager) {
    res.status(403).json({ error: "Manager access required to change roles" });
    return;
  }

  // PIN change: always require the account's current PIN as verification
  if (pin !== undefined && pin !== "") {
    if (!currentPin || currentPin === "") {
      res.status(400).json({ error: "Current PIN is required to change PIN" });
      return;
    }
    if (existing.pin !== currentPin) {
      res.status(401).json({ error: "Current PIN is incorrect" });
      return;
    }
    if (pin.length < 4) {
      res.status(400).json({ error: "New PIN must be at least 4 digits" });
      return;
    }
  }

  const updates: Partial<{ name: string; role: string; pin: string }> = {};
  if (name !== undefined) updates.name = name;
  if (role !== undefined) updates.role = role;
  if (pin !== undefined && pin !== "") updates.pin = pin;

  const [updated] = await db
    .update(usersTable)
    .set(updates)
    .where(eq(usersTable.id, id))
    .returning();

  res.json(UpdateUserResponse.parse({ id: updated.id, name: updated.name, role: updated.role }));
});

// Manager-only: delete a user
router.delete("/users/:id", requireManager, async (req, res): Promise<void> => {
  const id = parseInt(req.params.id as string, 10);
  await db.delete(usersTable).where(eq(usersTable.id, id));
  res.status(204).send();
});

export default router;
