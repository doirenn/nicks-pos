import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, usersTable } from "@workspace/db";
import { LoginBody, LoginResponse } from "@workspace/api-zod";

const router: IRouter = Router();

router.post("/auth/login", async (req, res): Promise<void> => {
  const parsed = LoginBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const {
    userId,
    pin,
    verificationOnly = false,
    requireManager = false,
  } = parsed.data;

  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, userId));

  if (!user) {
    res.status(401).json({ error: "User not found" });
    return;
  }

  if (user.pin !== pin) {
    res.status(401).json({ error: "Invalid PIN" });
    return;
  }

  if (requireManager && user.role.toLowerCase() !== "manager") {
    res.status(403).json({ error: "Manager access required" });
    return;
  }

  if (!verificationOnly) {
    req.session.userId = user.id;
    req.session.role = user.role;
  }

  res.json(LoginResponse.parse({ id: user.id, name: user.name, role: user.role }));
});

// Returns the currently authenticated user — used by the POS on page load
// to restore session state without re-entering a PIN.
router.get("/auth/me", async (req, res): Promise<void> => {
  if (!req.session?.userId) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }

  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, req.session.userId));

  if (!user) {
    req.session.destroy(() => {});
    res.status(401).json({ error: "User not found" });
    return;
  }

  res.json(LoginResponse.parse({ id: user.id, name: user.name, role: user.role }));
});

/**
 * Pre-login PIN change — no active session required.
 * The caller must supply the target user's current PIN as proof of identity.
 * Only the PIN itself can be changed via this endpoint (not name or role).
 */
router.post("/auth/change-pin", async (req, res): Promise<void> => {
  const { userId, currentPin, newPin } = req.body as {
    userId?: unknown;
    currentPin?: unknown;
    newPin?: unknown;
  };

  if (
    typeof userId !== "number" ||
    typeof currentPin !== "string" ||
    typeof newPin !== "string"
  ) {
    res.status(400).json({ error: "userId (number), currentPin, and newPin are required" });
    return;
  }

  if (newPin.length < 4) {
    res.status(400).json({ error: "New PIN must be at least 4 digits" });
    return;
  }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId));
  if (!user) {
    res.status(401).json({ error: "User not found" });
    return;
  }

  if (user.pin !== currentPin) {
    res.status(401).json({ error: "Current PIN is incorrect" });
    return;
  }

  await db
    .update(usersTable)
    .set({ pin: newPin })
    .where(eq(usersTable.id, userId));

  res.status(204).send();
});

router.post("/auth/logout", (req, res): void => {
  req.session.destroy(() => {
    res.status(204).send();
  });
});

export default router;
