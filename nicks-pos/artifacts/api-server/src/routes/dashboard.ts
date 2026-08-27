import { Router, type IRouter } from "express";
import { eq, and, gte, lte, desc } from "drizzle-orm";
import { db, ticketsTable, customersTable } from "@workspace/db";
import { GetDashboardResponse } from "@workspace/api-zod";
import { ticketItemsTable } from "@workspace/db";

const router: IRouter = Router();

router.get("/dashboard", async (_req, res): Promise<void> => {
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayEnd = new Date();
  todayEnd.setHours(23, 59, 59, 999);

  const [todayTickets, openTickets, readyTickets, totalCustomers, recentRows] =
    await Promise.all([
      db
        .select()
        .from(ticketsTable)
        .where(
          and(
            gte(ticketsTable.createdAt, todayStart),
            lte(ticketsTable.createdAt, todayEnd)
          )
        ),
      db
        .select()
        .from(ticketsTable)
        .where(eq(ticketsTable.status, "open")),
      db
        .select()
        .from(ticketsTable)
        .where(eq(ticketsTable.status, "ready")),
      db.$count(customersTable),
      db
        .select()
        .from(ticketsTable)
        .orderBy(desc(ticketsTable.createdAt))
        .limit(10),
    ]);

  const todayRevenue = todayTickets.reduce(
    (sum, t) => sum + parseFloat(t.total ?? "0"),
    0
  );

  const recentTicketsWithDetails = await Promise.all(
    recentRows.map(async ticket => {
      const items = await db
        .select()
        .from(ticketItemsTable)
        .where(eq(ticketItemsTable.ticketId, ticket.id));

      const [customer] = await db
        .select()
        .from(customersTable)
        .where(eq(customersTable.id, ticket.customerId));

      return {
        id: ticket.id,
        ticketNo: ticket.ticketNo,
        customerId: ticket.customerId,
        status: ticket.status,
        rackNo: ticket.rackNo ?? null,
        technicianLocation: ticket.technicianLocation ?? null,
        readyDate: ticket.readyDate ?? null,
        pieces: ticket.pieces,
        subtotal: parseFloat(ticket.subtotal ?? "0"),
         discount: parseFloat(ticket.discount ?? "0"),
        tax: parseFloat(ticket.tax ?? "0"),
        total: parseFloat(ticket.total ?? "0"),
        paid: parseFloat(ticket.paid ?? "0"),
        balance: parseFloat(ticket.balance ?? "0"),
        notes: ticket.notes ?? null,
        createdAt: ticket.createdAt.toISOString(),
         updatedAt: ticket.updatedAt.toISOString(),
         originalStatus: ticket.originalStatus ?? null,
         editedBy: ticket.editedBy ?? null,
        closedAt: ticket.closedAt ? ticket.closedAt.toISOString() : null,
        items: items.map(item => ({
          id: item.id,
          ticketId: item.ticketId,
          serviceCode: item.serviceCode,
          description: item.description,
          color: item.color ?? null,
          material: item.material ?? null,
          brand: item.brand ?? null,
          price: parseFloat(item.price ?? "0"),
        })),
        customer: customer
          ? {
              id: customer.id,
              acctNo: customer.acctNo,
              firstName: customer.firstName,
              lastName: customer.lastName,
              phone: customer.phone,
              email: customer.email ?? null,
              address: customer.address ?? null,
              city: customer.city ?? null,
              province: customer.province ?? null,
              postalCode: customer.postalCode ?? null,
              type: customer.type,
              ranking: customer.ranking ?? null,
              revenue: parseFloat(customer.revenue ?? "0"),
              lastVisit: customer.lastVisit
                ? customer.lastVisit.toLocaleDateString("en-US")
                : null,
              initiated: customer.initiated
                ? customer.initiated.toLocaleDateString("en-US")
                : null,
              memo: customer.memo ?? null,
            }
          : null,
      };
    })
  );

  res.json(
    GetDashboardResponse.parse({
      todayRevenue,
      todayTickets: todayTickets.length,
      openTickets: openTickets.length,
      readyTickets: readyTickets.length,
      totalCustomers,
      recentTickets: recentTicketsWithDetails,
    })
  );
});

export default router;
