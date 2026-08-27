import { pgTable, serial, text, numeric, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const customersTable = pgTable("customers", {
  id: serial("id").primaryKey(),
  acctNo: text("acct_no").notNull().unique(),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  phone: text("phone").notNull(),
  email: text("email"),
  address: text("address"),
  city: text("city"),
  province: text("province"),
  postalCode: text("postal_code"),
  type: text("type").notNull().default("Regular"),
  ranking: text("ranking"),
  revenue: numeric("revenue", { precision: 10, scale: 2 }).notNull().default("0"),
  storeCredit: numeric("store_credit", { precision: 10, scale: 2 }).notNull().default("0"),
  lastVisit: timestamp("last_visit", { withTimezone: true }),
  initiated: timestamp("initiated", { withTimezone: true }).notNull().defaultNow(),
  memo: text("memo"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertCustomerSchema = createInsertSchema(customersTable).omit({ id: true, createdAt: true });
export type InsertCustomer = z.infer<typeof insertCustomerSchema>;
export type DbCustomer = typeof customersTable.$inferSelect;
