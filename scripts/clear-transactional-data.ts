import { poolConnection } from "../src/db";

export async function clearTransactionalData() {
  console.log("==========================================================");
  console.log(" CLEARING TRANSACTIONAL DATA — AMMAN DISTRIBUTORS");
  console.log("==========================================================");

  if (!poolConnection) {
    console.warn("Notice: DATABASE_URL is not set. Skipped remote MySQL truncation.");
    return { success: true, count: 0 };
  }

  const connection = await poolConnection.getConnection();
  try {
    console.log("Disabling foreign key checks...");
    await connection.query("SET FOREIGN_KEY_CHECKS = 0;");

    const tablesToClear = [
      "sales",
      "sale_items",
      "payment_denominations",
      "purchase_invoices",
      "purchase_invoice_items",
      "purchase_physical_verifications",
      "allocations",
      "allocation_items",
      "stock_movements",
      "salesman_stock",
      "returns",
      "attendance",
      "daily_closings",
      "cash_transactions",
      "customer_purchase_trends",
      "notifications",
      "audit_logs",
      "daily_staff_availability",
      "temporary_duty_assignments",
      "temporary_duty_members",
      "assignment_stock_allocations",
      "assignment_audit_logs",
      "backup_history",
      "restore_history",
    ];

    for (const table of tablesToClear) {
      try {
        await connection.query(`DELETE FROM \`${table}\``);
        console.log(`✔ Cleared table: ${table}`);
      } catch (err: any) {
        console.warn(`Table ${table} could not be cleared:`, err.message);
      }
    }

    // Reset customer and supplier balances
    try {
      await connection.query("UPDATE `customers` SET `opening_outstanding` = 0");
      console.log("✔ Reset customer balances to 0");
    } catch {}

    try {
      await connection.query(
        "UPDATE `suppliers` SET `current_payable` = 0, `opening_balance` = 0, `last_purchase_date` = NULL, `last_purchase_amount` = 0"
      );
      console.log("✔ Reset supplier balances to 0");
    } catch {}

    await connection.query("SET FOREIGN_KEY_CHECKS = 1;");
    console.log("✔ Foreign key checks re-enabled.");
    console.log("==========================================================");
    console.log(" ALL TRANSACTIONAL DATA CLEARED. MASTER CATALOGS PRESERVED.");
    console.log("==========================================================");

    return { success: true, count: tablesToClear.length };
  } catch (err: any) {
    console.error("❌ Error clearing data:", err.message);
    throw err;
  } finally {
    connection.release();
  }
}

if (process.argv[1]?.includes("clear-transactional-data")) {
  clearTransactionalData().then(() => {
    process.exit(0);
  }).catch(() => {
    process.exit(1);
  });
}
