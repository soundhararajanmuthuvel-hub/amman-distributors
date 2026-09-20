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
