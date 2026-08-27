import { pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

// Single-row settings table (key = 'default')
export const businessSettingsTable = pgTable("business_settings", {
  id: serial("id").primaryKey(),
  key: text("key").notNull().unique(), // e.g. 'default'
  businessName: text("business_name").notNull().default(""),
  streetAddress: text("street_address").notNull().default(""),
  city: text("city").notNull().default(""),
  province: text("province").notNull().default(""),
  postalCode: text("postal_code").notNull().default(""),
  phone: text("phone").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertBusinessSettingsSchema = createInsertSchema(businessSettingsTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertBusinessSettings = z.infer<typeof insertBusinessSettingsSchema>;
export type DbBusinessSettings = typeof businessSettingsTable.$inferSelect;
