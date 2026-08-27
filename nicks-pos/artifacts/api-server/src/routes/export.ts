import { Router, type IRouter } from "express";
import { db, customersTable } from "@workspace/db";
import { logger } from "../lib/logger";
import { requireManager } from "../middlewares/auth";

const router: IRouter = Router();

/** Escape a CSV cell value.
 *  - Normalizes embedded newlines to a space so that exported rows are always
 *    single physical lines — ensuring round-trip compatibility with the
 *    line-splitting import parser.
 *  - Prefixes formula-triggering characters (=, +, -, @, tab) with an
 *    apostrophe so spreadsheet software treats the cell as text, not a formula.
 *  - Quotes the cell if it contains a comma or double-quote.
 */
function csvCell(value: string | null | undefined): string {
  let s = value == null ? "" : String(value);
  // Normalize all newline variants to a space to keep each record one physical line
  s = s.replace(/\r\n|\r|\n/g, " ");
  // Strip leading whitespace before checking for formula chars
  const trimmed = s.trimStart();
  if (trimmed.length > 0 && "=+-@\t".includes(trimmed[0]!)) {
    s = "'" + s;
  }
  if (s.includes(",") || s.includes('"')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function csvRow(cells: (string | null | undefined)[]): string {
  return cells.map(csvCell).join(",");
}

/**
 * GET /api/export/customers
 * Returns all customer records as a CSV file download. Manager-only.
 */
router.get("/export/customers", requireManager, async (_req, res): Promise<void> => {
  try {
    const rows = await db.select().from(customersTable);

    const headers = [
      "firstName",
      "lastName",
      "phone",
      "email",
      "address",
      "city",
      "province",
      "postalCode",
      "type",
      "ranking",
      "memo",
      "acctNo",
      "storeCredit",
    ];

    const lines: string[] = [headers.join(",")];

    for (const c of rows) {
      lines.push(
        csvRow([
          c.firstName,
          c.lastName,
          c.phone,
          c.email,
          c.address,
          c.city,
          c.province,
          c.postalCode,
          c.type,
          c.ranking,
          c.memo,
          c.acctNo,
          c.storeCredit,
        ])
      );
    }

    const csv = lines.join("\r\n");

    logger.info({ count: rows.length }, "CSV customer export completed");

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="customers-${new Date().toISOString().slice(0, 10)}.csv"`
    );
    res.send(csv);
  } catch (err) {
    logger.error({ err }, "CSV customer export failed");
    res.status(500).json({ error: "Export failed" });
  }
});

export default router;
