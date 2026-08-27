import { Router, type IRouter } from "express";
import { db, customersTable, vendorsTable } from "@workspace/db";
import { logger } from "../lib/logger";
import { ilike, or } from "drizzle-orm";

const router: IRouter = Router();

interface CustomerRow {
  firstName: string;
  lastName: string;
  phone: string;
  email?: string;
  address?: string;
  city?: string;
  province?: string;
  postalCode?: string;
  type?: string;
  ranking?: string;
  memo?: string;
}

interface VendorRow {
  name: string;
  contact?: string;
  phone?: string;
  email?: string;
  address?: string;
  city?: string;
  province?: string;
  postalCode?: string;
  notes?: string;
}

/**
 * POST /api/import/customers
 * Accepts a JSON array of customer rows parsed from CSV on the client.
 * Deduplicates by phone number. Auto-assigns account numbers.
 * Returns { inserted, skipped, errors }.
 */
router.post("/import/customers", async (req, res): Promise<void> => {
  const rows = req.body as unknown;

  if (!Array.isArray(rows) || rows.length === 0) {
    res.status(400).json({ error: "Body must be a non-empty array of customer rows" });
    return;
  }

  if (rows.length > 5000) {
    res.status(400).json({ error: "Maximum 5,000 rows per import" });
    return;
  }

  let inserted = 0;
  let skipped = 0;
  const errors: string[] = [];

  // Get base count once so acctNo increments correctly across the batch
  const baseCount = await db.$count(customersTable);
  let offset = 0;

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i] as CustomerRow;

    if (!row.firstName?.trim() || !row.lastName?.trim() || !row.phone?.trim()) {
      errors.push(`Row ${i + 1}: firstName, lastName, and phone are required`);
      continue;
    }

    try {
      // Deduplicate by phone (case-insensitive)
      const existing = await db
        .select({ id: customersTable.id })
        .from(customersTable)
        .where(ilike(customersTable.phone, row.phone.trim()))
        .limit(1);

      if (existing.length > 0) {
        skipped++;
        continue;
      }

      const acctNo = (10001 + baseCount + offset).toString();
      offset++;

      await db.insert(customersTable).values({
        acctNo,
        firstName: row.firstName.trim(),
        lastName:  row.lastName.trim(),
        phone:     row.phone.trim(),
        email:      row.email?.trim()      || null,
        address:    row.address?.trim()    || null,
        city:       row.city?.trim()       || null,
        province:   row.province?.trim()   || null,
        postalCode: row.postalCode?.trim() || null,
        type:       row.type?.trim()       || "Regular",
        ranking:    row.ranking?.trim()    || null,
        memo:       row.memo?.trim()       || null,
        initiated:  new Date(),
        lastVisit:  new Date(),
      });

      inserted++;
    } catch (err) {
      errors.push(`Row ${i + 1}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  logger.info({ inserted, skipped, errorCount: errors.length }, "CSV customer import completed");
  res.json({ inserted, skipped, errors: errors.slice(0, 50) }); // cap error list
});

/**
 * POST /api/import/vendors
 * Accepts a JSON array of vendor rows parsed from CSV on the client.
 * Deduplicates by phone (when present) or name.
 * Returns { inserted, skipped, errors }.
 */
router.post("/import/vendors", async (req, res): Promise<void> => {
  const rows = req.body as unknown;

  if (!Array.isArray(rows) || rows.length === 0) {
    res.status(400).json({ error: "Body must be a non-empty array of vendor rows" });
    return;
  }

  if (rows.length > 5000) {
    res.status(400).json({ error: "Maximum 5,000 rows per import" });
    return;
  }

  let inserted = 0;
  let skipped = 0;
  const errors: string[] = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i] as VendorRow;

    if (!row.name?.trim()) {
      errors.push(`Row ${i + 1}: name is required`);
      continue;
    }

    try {
      // Deduplicate by phone (when provided) or name
      const phoneVal = row.phone?.trim();
      const nameVal  = row.name.trim();

      const conditions = phoneVal
        ? or(ilike(vendorsTable.name, nameVal), ilike(vendorsTable.phone, phoneVal))
        : ilike(vendorsTable.name, nameVal);

      const existing = await db
        .select({ id: vendorsTable.id })
        .from(vendorsTable)
        .where(conditions)
        .limit(1);

      if (existing.length > 0) {
        skipped++;
        continue;
      }

      await db.insert(vendorsTable).values({
        name:       nameVal,
        contact:    row.contact?.trim()    || null,
        phone:      phoneVal               || null,
        email:      row.email?.trim()      || null,
        address:    row.address?.trim()    || null,
        city:       row.city?.trim()       || null,
        province:   row.province?.trim()   || null,
        postalCode: row.postalCode?.trim() || null,
        notes:      row.notes?.trim()      || null,
      });

      inserted++;
    } catch (err) {
      errors.push(`Row ${i + 1}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  logger.info({ inserted, skipped, errorCount: errors.length }, "CSV vendor import completed");
  res.json({ inserted, skipped, errors: errors.slice(0, 50) });
});

export default router;
