import { pgTable, serial, text, numeric, timestamp, integer, boolean, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const ticketsTable = pgTable("tickets", {
  id: serial("id").primaryKey(),
  ticketNo: text("ticket_no").notNull().unique(),
  customerId: integer("customer_id").notNull(),
  status: text("status").notNull().default("open"), // open | ready | closed
  rackNo: text("rack_no"),
  technicianLocation: text("technician_location"),
  readyDate: text("ready_date"), // stored as MM/DD/YYYY string
  pieces: integer("pieces").notNull().default(1),
  subtotal: numeric("subtotal", { precision: 10, scale: 2 }).notNull().default("0"),
  discount: numeric("discount", { precision: 10, scale: 2 }).notNull().default("0"),
  tax: numeric("tax", { precision: 10, scale: 2 }).notNull().default("0"),
  total: numeric("total", { precision: 10, scale: 2 }).notNull().default("0"),
  paid: numeric("paid", { precision: 10, scale: 2 }).notNull().default("0"),
  balance: numeric("balance", { precision: 10, scale: 2 }).notNull().default("0"),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  originalStatus: text("original_status"),
  editedBy: text("edited_by"),
  closedAt: timestamp("closed_at", { withTimezone: true }),
});

export const ticketItemsTable = pgTable("ticket_items", {
  id: serial("id").primaryKey(),
  ticketId: integer("ticket_id").notNull(),
  serviceCode: text("service_code").notNull(), // R | A | S | D
  description: text("description").notNull(),
  color: text("color"),
  material: text("material"),
  brand: text("brand"),
  price: numeric("price", { precision: 10, scale: 2 }).notNull(),
});

export const ticketEditsTable = pgTable("ticket_edits", {
  id: serial("id").primaryKey(),
  ticketId: integer("ticket_id").notNull(),
  editedBy: text("edited_by").notNull(),
  editedAt: timestamp("edited_at", { withTimezone: true }).notNull().defaultNow(),
  originalStatus: text("original_status").notNull(),
  newStatus: text("new_status").notNull(),
  beforeValues: jsonb("before_values").notNull(),
  afterValues: jsonb("after_values").notNull(),
});

export const insertTicketSchema = createInsertSchema(ticketsTable).omit({ id: true, createdAt: true });
export const insertTicketItemSchema = createInsertSchema(ticketItemsTable).omit({ id: true });
export type InsertTicket = z.infer<typeof insertTicketSchema>;
export type InsertTicketItem = z.infer<typeof insertTicketItemSchema>;
export type DbTicket = typeof ticketsTable.$inferSelect;
export type DbTicketItem = typeof ticketItemsTable.$inferSelect;
