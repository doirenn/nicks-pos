import { check, integer, numeric, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";

export const suppliesTable = pgTable("supplies", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  category: text("category").notNull(),
  quantity: numeric("quantity", { precision: 12, scale: 3 }).notNull().default("0"),
  unit: text("unit").notNull(),
  reorderLevel: numeric("reorder_level", { precision: 12, scale: 3 }).notNull().default("0"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
});

export const supplyActivityTable = pgTable(
  "supply_activity",
  {
    id: serial("id").primaryKey(),
    supplyId: integer("supply_id")
      .notNull()
      .references(() => suppliesTable.id, { onDelete: "cascade" }),
    eventType: text("event_type").notNull(),
    quantityBefore: numeric("quantity_before", { precision: 12, scale: 3 }).notNull(),
    quantityAfter: numeric("quantity_after", { precision: 12, scale: 3 }).notNull(),
    quantityChange: numeric("quantity_change", { precision: 13, scale: 3 }).notNull(),
    userId: integer("user_id").references(() => usersTable.id, { onDelete: "set null" }),
    userName: text("user_name"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check(
      "supply_activity_event_type_check",
      sql`${table.eventType} in ('initial_stock', 'delivery', 'manual_adjustment')`,
    ),
  ],
);

export const insertSupplySchema = createInsertSchema(suppliesTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  deletedAt: true,
});

export type InsertSupply = z.infer<typeof insertSupplySchema>;
export type DbSupply = typeof suppliesTable.$inferSelect;