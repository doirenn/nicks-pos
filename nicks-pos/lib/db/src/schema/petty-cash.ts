import { pgTable, serial, integer, numeric, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const pettyCashTable = pgTable("petty_cash", {
  id: serial("id").primaryKey(),
  description: text("description").notNull(),
  amount: numeric("amount", { precision: 10, scale: 2 }).notNull(),
  userId: integer("user_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertPettyCashSchema = createInsertSchema(pettyCashTable).omit({ id: true, createdAt: true });
export type InsertPettyCash = z.infer<typeof insertPettyCashSchema>;
export type DbPettyCash = typeof pettyCashTable.$inferSelect;
