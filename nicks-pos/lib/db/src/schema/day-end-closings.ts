import { pgTable, serial, integer, numeric, text, date, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";

// Denomination counts: { [value: string]: number }
export const dayEndClosingsTable = pgTable("day_end_closings", {
  id: serial("id").primaryKey(),
  businessDate: date("business_date", { mode: "string" }).notNull().unique(),
  openingBalance: numeric("opening_balance", { precision: 10, scale: 2 }).notNull(),
  billCounts: jsonb("bill_counts").notNull().$type<Record<string, number>>(),
  coinCounts: jsonb("coin_counts").notNull().$type<Record<string, number>>(),
  countedCash: numeric("counted_cash", { precision: 10, scale: 2 }).notNull(),
  countedCheck: numeric("counted_check", { precision: 10, scale: 2 }).notNull(),
  expectedCash: numeric("expected_cash", { precision: 10, scale: 2 }).notNull(),
  cashVariance: numeric("cash_variance", { precision: 10, scale: 2 }).notNull(),
  notes: text("notes").notNull().default(""),
  managerId: integer("manager_id").references(() => usersTable.id, { onDelete: "set null" }),
  clerkId: integer("clerk_id").references(() => usersTable.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertDayEndClosingSchema = createInsertSchema(dayEndClosingsTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertDayEndClosing = z.infer<typeof insertDayEndClosingSchema>;
export type DbDayEndClosing = typeof dayEndClosingsTable.$inferSelect;
