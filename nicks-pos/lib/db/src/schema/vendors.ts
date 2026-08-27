import { pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const vendorsTable = pgTable("vendors", {
  id:         serial("id").primaryKey(),
  name:       text("name").notNull(),
  contact:    text("contact"),
  phone:      text("phone"),
  email:      text("email"),
  address:    text("address"),
  city:       text("city"),
  province:   text("province"),
  postalCode: text("postal_code"),
  notes:      text("notes"),
  createdAt:  timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertVendorSchema = createInsertSchema(vendorsTable).omit({ id: true, createdAt: true });
export type InsertVendor = z.infer<typeof insertVendorSchema>;
export type DbVendor = typeof vendorsTable.$inferSelect;
