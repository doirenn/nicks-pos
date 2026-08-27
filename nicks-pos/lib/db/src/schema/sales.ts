import { pgTable, serial, integer, numeric, text, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const salesItemsTable = pgTable("sales_items", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  category: text("category").notNull(),
  price: numeric("price", { precision: 10, scale: 2 }).notNull(),
  stock: integer("stock").notNull().default(0),
});

export const salesTransactionsTable = pgTable("sales_transactions", {
  id: serial("id").primaryKey(),
  customerId: integer("customer_id"),
  subtotal: numeric("subtotal", { precision: 10, scale: 2 }).notNull(),
  tax: numeric("tax", { precision: 10, scale: 2 }).notNull(),
  total: numeric("total", { precision: 10, scale: 2 }).notNull(),
  paymentMethod: text("payment_method").notNull(),
  receipt: boolean("receipt").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const salesTransactionItemsTable = pgTable("sales_transaction_items", {
  id: serial("id").primaryKey(),
  transactionId: integer("transaction_id").notNull(),
  salesItemId: integer("sales_item_id"),
  name: text("name").notNull(),
  quantity: integer("quantity").notNull(),
  unitPrice: numeric("unit_price", { precision: 10, scale: 2 }).notNull(),
});

export const insertSalesItemSchema = createInsertSchema(salesItemsTable).omit({ id: true });
export const insertSalesTransactionSchema = createInsertSchema(salesTransactionsTable).omit({ id: true, createdAt: true });
export const insertSalesTransactionItemSchema = createInsertSchema(salesTransactionItemsTable).omit({ id: true });

export type InsertSalesItem = z.infer<typeof insertSalesItemSchema>;
export type InsertSalesTransaction = z.infer<typeof insertSalesTransactionSchema>;
export type DbSalesItem = typeof salesItemsTable.$inferSelect;
export type DbSalesTransaction = typeof salesTransactionsTable.$inferSelect;
export type DbSalesTransactionItem = typeof salesTransactionItemsTable.$inferSelect;
