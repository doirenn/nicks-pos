import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, businessSettingsTable } from "@workspace/db";
import {
  GetBusinessSettingsResponse,
  UpsertBusinessSettingsBody,
  UpsertBusinessSettingsResponse,
} from "@workspace/api-zod";
import { requireManager } from "../middlewares/auth";

const SETTINGS_KEY = "default";

const router: IRouter = Router();

function formatSettings(row: typeof businessSettingsTable.$inferSelect) {
  return {
    businessName: row.businessName,
    streetAddress: row.streetAddress,
    city: row.city,
    province: row.province,
    postalCode: row.postalCode,
    phone: row.phone,
  };
}

router.get("/settings/business", async (req, res): Promise<void> => {
  const [row] = await db
    .select()
    .from(businessSettingsTable)
    .where(eq(businessSettingsTable.key, SETTINGS_KEY));

  if (!row) {
    // Return empty defaults
    res.json(GetBusinessSettingsResponse.parse({
      businessName: "",
      streetAddress: "",
      city: "",
      province: "",
      postalCode: "",
      phone: "",
    }));
    return;
  }

  res.json(GetBusinessSettingsResponse.parse(formatSettings(row)));
});

router.put("/settings/business", requireManager, async (req, res): Promise<void> => {
  const parsed = UpsertBusinessSettingsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const data = parsed.data;

  const [row] = await db
    .insert(businessSettingsTable)
    .values({
      key: SETTINGS_KEY,
      businessName: data.businessName,
      streetAddress: data.streetAddress,
      city: data.city,
      province: data.province,
      postalCode: data.postalCode,
      phone: data.phone,
    })
    .onConflictDoUpdate({
      target: businessSettingsTable.key,
      set: {
        businessName: data.businessName,
        streetAddress: data.streetAddress,
        city: data.city,
        province: data.province,
        postalCode: data.postalCode,
        phone: data.phone,
      },
    })
    .returning();

  res.json(UpsertBusinessSettingsResponse.parse(formatSettings(row)));
});

export default router;
