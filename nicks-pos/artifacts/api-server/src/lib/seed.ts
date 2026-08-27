import { db, usersTable } from "@workspace/db";
import { logger } from "./logger";

/**
 * Default PIN for all seeded staff (2000).
 * Staff can change it from the login screen at any time.
 */
const DEFAULT_PIN = "2000";

const STAFF: Array<{ name: string; role: string }> = [
  { name: "David Goel", role: "Manager"  },
  { name: "Sam",        role: "Employee" },
  { name: "Kamal",      role: "Employee" },
];

export async function seedUsers(): Promise<void> {
  const existing = await db.select().from(usersTable);
  const byName = new Map(existing.map((u) => [u.name, u]));

  for (const staff of STAFF) {
    const row = byName.get(staff.name);

    if (!row) {
      await db.insert(usersTable).values({
        name: staff.name,
        role: staff.role,
        pin: DEFAULT_PIN,
      });
      logger.info({ name: staff.name }, "Seeded new user with default PIN");
    } else {
      logger.info({ name: staff.name }, "User exists, PIN unchanged");
    }
  }
}
