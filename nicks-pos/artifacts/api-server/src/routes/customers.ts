import { Router, type IRouter } from "express";
import { eq, ilike, or, desc } from "drizzle-orm";
import { db, customersTable } from "@workspace/db";
import {
  ListCustomersQueryParams,
  ListCustomersResponse,
  CreateCustomerBody,
  CreateCustomerResponse,
  GetCustomerParams,
  GetCustomerResponse,
  UpdateCustomerParams,
  UpdateCustomerBody,
  UpdateCustomerResponse,
  ListRecentCustomersResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

function formatCustomer(c: typeof customersTable.$inferSelect) {
  return {
    id: c.id,
    acctNo: c.acctNo,
    firstName: c.firstName,
    lastName: c.lastName,
    phone: c.phone,
    email: c.email ?? null,
    address: c.address ?? null,
    city: c.city ?? null,
    province: c.province ?? null,
    postalCode: c.postalCode ?? null,
    type: c.type,
    ranking: c.ranking ?? null,
    revenue: parseFloat(c.revenue ?? "0"),
    storeCredit: parseFloat(c.storeCredit ?? "0"),
    lastVisit: c.lastVisit ? c.lastVisit.toLocaleDateString("en-US") : null,
    initiated: c.initiated ? c.initiated.toLocaleDateString("en-US") : null,
    memo: c.memo ?? null,
  };
}

router.get("/customers/recent", async (_req, res): Promise<void> => {
  const rows = await db
    .select()
    .from(customersTable)
    .orderBy(desc(customersTable.lastVisit))
    .limit(20);
  res.json(ListRecentCustomersResponse.parse(rows.map(formatCustomer)));
});

router.get("/customers", async (req, res): Promise<void> => {
  const params = ListCustomersQueryParams.safeParse(req.query);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const { q, limit } = params.data;

  let query = db.select().from(customersTable);

  const rows = q
    ? await db
        .select()
        .from(customersTable)
        .where(
          or(
            ilike(customersTable.firstName, `%${q}%`),
            ilike(customersTable.lastName, `%${q}%`),
            ilike(customersTable.phone, `%${q}%`),
            ilike(customersTable.acctNo, `%${q}%`)
          )
        )
        .limit(limit ?? 50)
    : await query;

  res.json(ListCustomersResponse.parse(rows.map(formatCustomer)));
});

router.get("/customers/:id", async (req, res): Promise<void> => {
  const params = GetCustomerParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [customer] = await db
    .select()
    .from(customersTable)
    .where(eq(customersTable.id, params.data.id));

  if (!customer) {
    res.status(404).json({ error: "Customer not found" });
    return;
  }

  res.json(GetCustomerResponse.parse(formatCustomer(customer)));
});

router.post("/customers", async (req, res): Promise<void> => {
  const parsed = CreateCustomerBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const count = await db.$count(customersTable);
  const acctNo = (10001 + count).toString();

  const [customer] = await db
    .insert(customersTable)
    .values({
      ...parsed.data,
      acctNo,
      initiated: new Date(),
      lastVisit: new Date(),
    })
    .returning();

  res.status(201).json(CreateCustomerResponse.parse(formatCustomer(customer)));
});

router.patch("/customers/:id", async (req, res): Promise<void> => {
  const params = UpdateCustomerParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateCustomerBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [customer] = await db
    .update(customersTable)
    .set({ ...parsed.data, lastVisit: new Date() })
    .where(eq(customersTable.id, params.data.id))
    .returning();

  if (!customer) {
    res.status(404).json({ error: "Customer not found" });
    return;
  }

  res.json(UpdateCustomerResponse.parse(formatCustomer(customer)));
});

export default router;
