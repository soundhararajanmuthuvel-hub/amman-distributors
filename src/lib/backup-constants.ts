export const APP_VERSION = "2.4.0";
export const CURRENT_SCHEMA_VERSION = "1.0";
export const DEFAULT_COMPANY_ID = "amman_distributors";
export const DEFAULT_COMPANY_NAME = "Amman Distributors";

/**
 * All business tables in the exact dependency order for clean import & restore
 */
export const BACKUP_MODULE_ORDER = [
  "company",
  "users",
  "products",
  "suppliers",
  "supplierProductPrices",
  "customers",
  "customerProductPrices",
  "routes",
  "routeCustomers",
  "attendance",
  "purchaseInvoices",
  "purchaseInvoiceItems",
  "purchasePhysicalVerifications",
  "allocations",
  "allocationItems",
  "stockMovements",
  "salesmanStock",
  "sales",
  "saleItems",
  "returns",
  "paymentDenominations",
  "dailyClosings",
  "cashTransactions",
  "customerPurchaseTrends",
  "notifications",
  "dailyStaffAvailability",
  "temporaryDutyAssignments",
  "temporaryDutyMembers",
  "assignmentStockAllocations",
  "assignmentAuditLogs",
  "auditLogs",
] as const;

export type BackupModuleName = (typeof BACKUP_MODULE_ORDER)[number];

export const BACKUP_TABLE_CATALOG = [
  { module: "company", table: "company", label: "Company Profile" },
  { module: "users", table: "users", label: "User Accounts & Staff" },
  { module: "products", table: "products", label: "Products Master" },
  { module: "suppliers", table: "suppliers", label: "Suppliers & Dairy Partners" },
  { module: "supplierProductPrices", table: "supplier_product_prices", label: "Supplier Purchase Price History" },
  { module: "customers", table: "customers", label: "Customers & Retail Shops" },
  { module: "customerProductPrices", table: "customer_product_prices", label: "Customer Custom Prices" },
  { module: "routes", table: "routes", label: "Delivery Routes" },
  { module: "routeCustomers", table: "route_customers", label: "Route Customer Mappings" },
  { module: "attendance", table: "attendance", label: "Daily Attendance" },
  { module: "purchaseInvoices", table: "purchase_invoices", label: "Purchase Invoices" },
  { module: "purchaseInvoiceItems", table: "purchase_invoice_items", label: "Purchase Invoice Items" },
  { module: "purchasePhysicalVerifications", table: "purchase_physical_verifications", label: "Physical Count Verifications" },
  { module: "allocations", table: "allocations", label: "Van Stock Allocations" },
  { module: "allocationItems", table: "allocation_items", label: "Allocation Items" },
  { module: "stockMovements", table: "stock_movements", label: "Stock Ledger & Movements" },
  { module: "salesmanStock", table: "salesman_stock", label: "Salesman Van Stock" },
  { module: "sales", table: "sales", label: "Sales Transactions" },
  { module: "saleItems", table: "sale_items", label: "Sale Items" },
  { module: "returns", table: "returns", label: "Sales Returns & Damage" },
  { module: "paymentDenominations", table: "payment_denominations", label: "Cash Denominations" },
  { module: "dailyClosings", table: "daily_closings", label: "Daily Shift Closings" },
  { module: "cashTransactions", table: "cash_transactions", label: "Cash Ledger & Transactions" },
  { module: "customerPurchaseTrends", table: "customer_purchase_trends", label: "Customer Purchase Trends" },
  { module: "notifications", table: "notifications", label: "System Notifications" },
  { module: "dailyStaffAvailability", table: "daily_staff_availability", label: "Daily Staff Availability" },
  { module: "temporaryDutyAssignments", table: "temporary_duty_assignments", label: "Temporary Duty Assignments" },
  { module: "temporaryDutyMembers", table: "temporary_duty_members", label: "Temporary Duty Members" },
  { module: "assignmentStockAllocations", table: "assignment_stock_allocations", label: "Duty Stock Allocations" },
  { module: "assignmentAuditLogs", table: "assignment_audit_logs", label: "Duty Audit Logs" },
  { module: "auditLogs", table: "audit_logs", label: "System Audit Logs" },
] as const;

export const MODULE_DEPENDENCIES: Record<string, string[]> = {
  products: ["suppliers"],
  customers: ["users"],
  customerProductPrices: ["customers", "products"],
  supplierProductPrices: ["suppliers", "products"],
  routes: ["users"],
  routeCustomers: ["routes", "customers"],
  purchaseInvoices: ["suppliers"],
  purchaseInvoiceItems: ["purchaseInvoices", "products"],
  purchasePhysicalVerifications: ["purchaseInvoices", "products"],
  allocations: ["users"],
  allocationItems: ["allocations", "products"],
  stockMovements: ["products", "users"],
  salesmanStock: ["users", "products"],
  sales: ["customers", "users"],
  saleItems: ["sales", "products"],
  paymentDenominations: ["sales"],
  returns: ["sales", "products", "customers", "users"],
  dailyClosings: ["users"],
  temporaryDutyAssignments: ["users"],
  temporaryDutyMembers: ["temporaryDutyAssignments", "users"],
  assignmentStockAllocations: ["temporaryDutyAssignments", "allocations"],
  assignmentAuditLogs: ["temporaryDutyAssignments", "users"],
};

/**
 * Given a list of selected modules, returns all required dependencies
 */
export function resolveModuleDependencies(selectedModules: string[]): {
  resolved: string[];
  added: string[];
} {
  const resolvedSet = new Set<string>(selectedModules);
  const addedSet = new Set<string>();

  let changed = true;
  while (changed) {
    changed = false;
    for (const mod of Array.from(resolvedSet)) {
      const deps = MODULE_DEPENDENCIES[mod] || [];
      for (const dep of deps) {
        if (!resolvedSet.has(dep)) {
          resolvedSet.add(dep);
          addedSet.add(dep);
          changed = true;
        }
      }
    }
  }

  const resolved = BACKUP_MODULE_ORDER.filter((m) => resolvedSet.has(m));
  return { resolved, added: Array.from(addedSet) };
}
