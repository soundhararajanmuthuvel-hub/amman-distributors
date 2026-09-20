import { eventHandler, toRequest } from "h3";
import {
  getUsersService,
  createUserService,
  getProductsService,
  upsertProductService,
  getSuppliersService,
  upsertSupplierService,
  getSupplierProductPricesService,
  getLatestSupplierProductPriceService,
  getCashTransactionsService,
  recordCashTransactionService,
  recordSupplierPaymentService,
  getCustomersService,
  upsertCustomerService,
  getPurchasesService,
  getAllocationsService,
  getAttendanceService,
  markAttendanceService,
  closeDayService,
  getSalesService,
  getReturnsService,
  recordSaleService,
  allocateStockService,
  addPurchaseService,
  cancelPurchaseService,
  addReturnService,
  getCustomerDashboardService,
  getDailyDutyStateService,
  evaluateStaffAvailabilityService,
  updateStaffAvailabilityService,
  acceptTemporaryDutyService,
  allocateTemporaryDutyStockService,
  completeTemporaryDutyClosingService,
} from "./db-services";


/**
 * REST Endpoint controllers representing centralized backend APIs
 * Exposes core endpoints for Capacitor Android clients and browser fetch triggers
 */

export const getApiUsers = eventHandler(async () => {
  return await getUsersService();
});

export const getApiProducts = eventHandler(async () => {
  return await getProductsService();
});

export const getApiSuppliers = eventHandler(async () => {
  return await getSuppliersService();
});

export const getApiSupplierProductPrices = eventHandler(async (event) => {
  const reqUrl = (event as any).web?.request?.url || (event as any).node?.req?.url || "http://localhost/api/supplier-prices";
  const url = new URL(reqUrl, "http://localhost");
  const supplierId = url.searchParams.get("supplierId") || undefined;
  const productId = url.searchParams.get("productId") || undefined;
  return await getSupplierProductPricesService(supplierId, productId);
});

export const getApiLatestSupplierPrice = eventHandler(async (event) => {
  const reqUrl = (event as any).web?.request?.url || (event as any).node?.req?.url || "http://localhost/api/supplier-price/latest";
  const url = new URL(reqUrl, "http://localhost");
  const supplierId = url.searchParams.get("supplierId") || "";
  const productId = url.searchParams.get("productId") || "";
  const price = await getLatestSupplierProductPriceService(supplierId, productId);
  return { price };
});

export const getApiCashTransactions = eventHandler(async () => {
  return await getCashTransactionsService();
});

export const getApiCustomers = eventHandler(async () => {
  return await getCustomersService();
});

export const getApiPurchases = eventHandler(async () => {
  return await getPurchasesService();
});

export const getApiAllocations = eventHandler(async () => {
  return await getAllocationsService();
});

export const getApiAttendance = eventHandler(async () => {
  return await getAttendanceService();
});

export const getApiSales = eventHandler(async () => {
  return await getSalesService();
});

export const getApiReturns = eventHandler(async () => {
  return await getReturnsService();
});

export const postApiSale = eventHandler(async (event) => {
  const body = (await readBody(event)) as { userId: string; sale: any };
  return await recordSaleService(body.userId, body.sale);
});

export const postApiAllocation = eventHandler(async (event) => {
  const body = (await readBody(event)) as { userId: string; allocation: any };
  return await allocateStockService(body.userId, body.allocation);
});

export const postApiPurchase = eventHandler(async (event) => {
  const body = (await readBody(event)) as { userId: string; purchase: any };
  return await addPurchaseService(body.userId, body.purchase);
});

export const postApiCancelPurchase = eventHandler(async (event) => {
  const body = (await readBody(event)) as { userId: string; purchaseId: string; reason?: string };
  return await cancelPurchaseService(body.userId, body.purchaseId, body.reason);
});

export const postApiReturn = eventHandler(async (event) => {
  const body = (await readBody(event)) as { userId: string; return: any };
  return await addReturnService(body.userId, body.return);
});

export const postApiProduct = eventHandler(async (event) => {
  const body = (await readBody(event)) as { product: any };
  return await upsertProductService(body.product);
});

export const postApiSupplier = eventHandler(async (event) => {
  const body = (await readBody(event)) as { supplier: any };
  return await upsertSupplierService(body.supplier);
});

export const postApiSupplierPayment = eventHandler(async (event) => {
  const body = (await readBody(event)) as { userId: string; payment: any };
  return await recordSupplierPaymentService(body.userId, body.payment);
});

export const postApiCashTransaction = eventHandler(async (event) => {
  const body = (await readBody(event)) as { transaction: any };
  return await recordCashTransactionService(body.transaction);
});

export const postApiCustomer = eventHandler(async (event) => {
  const body = (await readBody(event)) as { customer: any };
  return await upsertCustomerService(body.customer);
});

export const postApiAttendance = eventHandler(async (event) => {
  const body = (await readBody(event)) as { userId: string; date: string; checkInTime: string };
  return await markAttendanceService(body.userId, body.date, body.checkInTime);
});

export const postApiClosing = eventHandler(async (event) => {
  const body = (await readBody(event)) as { userId: string; date: string; checkOutTime: string };
  return await closeDayService(body.userId, body.date, body.checkOutTime);
});

export const postApiUser = eventHandler(async (event) => {
  const body = (await readBody(event)) as {
    id: string;
    name: string;
    phone: string;
    email: string | null;
    role: "admin" | "supervisor" | "salesman";
  };
  return await createUserService(body.id, body.name, body.phone, body.email, body.role);
});

export const getApiDutyState = eventHandler(async (event) => {
  const reqUrl =
    (event as any).web?.request?.url ||
    (event as any).node?.req?.url ||
    "http://localhost/api/duty-state";
  const url = new URL(reqUrl, "http://localhost");
  const date = url.searchParams.get("date") || new Date().toISOString().slice(0, 10);
  return await getDailyDutyStateService(date);
});

export const postApiDutyEvaluate = eventHandler(async (event) => {
  const body = (await readBody(event)) as { date: string; userId?: string };
  return await evaluateStaffAvailabilityService(
    body.date || new Date().toISOString().slice(0, 10),
    body.userId || "system"
  );
});

export const postApiDutyUpdateAvailability = eventHandler(async (event) => {
  const body = (await readBody(event)) as {
    userId: string;
    date: string;
    attendanceStatus: any;
    leaveStatus: any;
    reason?: string;
    performedBy?: string;
  };
  return await updateStaffAvailabilityService({
    userId: body.userId,
    businessDate: body.date || new Date().toISOString().slice(0, 10),
    attendanceStatus: body.attendanceStatus,
    leaveStatus: body.leaveStatus,
    reason: body.reason,
    performedBy: body.performedBy || body.userId || "admin",
  });
});

export const postApiDutyAccept = eventHandler(async (event) => {
  const body = (await readBody(event)) as {
    assignmentId: string;
    userId: string;
    userRole: string;
  };
  return await acceptTemporaryDutyService({
    assignmentId: body.assignmentId,
    userId: body.userId,
    userRole: body.userRole,
  });
});

export const postApiDutyAllocateStock = eventHandler(async (event) => {
  const body = (await readBody(event)) as {
    assignmentId: string;
    userId: string;
    date: string;
    items: { productId: string; qty: number }[];
  };
  return await allocateTemporaryDutyStockService({
    assignmentId: body.assignmentId,
    userId: body.userId,
    businessDate: body.date || new Date().toISOString().slice(0, 10),
    items: body.items,
  });
});

export const postApiDutyClosing = eventHandler(async (event) => {
  const body = (await readBody(event)) as {
    assignmentId: string;
    userId: string;
  };
  return await completeTemporaryDutyClosingService({
    assignmentId: body.assignmentId,
    userId: body.userId,
  });
});

// --- Backup & Restore REST API Controllers ---
import {
  createBackupService,
  validateBackupService,
  dryRunImportService,
  executeImportService,
  getBackupHistoryService,
  getRestoreHistoryService,
  getBackupSystemStatusService,
} from "./backup-service";

export const postApiBackupCreate = eventHandler(async (event) => {
  const body = (await readBody(event)) as {
    params: Parameters<typeof createBackupService>[0];
    userRole: string;
  };
  if (body.userRole === "salesman" || body.userRole === "supervisor") {
    return new Response(JSON.stringify({ error: "UNAUTHORIZED_ROLE" }), { status: 403 });
  }
  return await createBackupService(body.params);
});

export const postApiBackupValidate = eventHandler(async (event) => {
  const body = (await readBody(event)) as {
    rawContent: string;
    password?: string;
    userRole: string;
  };
  if (body.userRole === "salesman") {
    return new Response(JSON.stringify({ error: "UNAUTHORIZED_ROLE" }), { status: 403 });
  }
  return await validateBackupService(body.rawContent, body.password);
});

export const postApiBackupDryRun = eventHandler(async (event) => {
  const body = (await readBody(event)) as {
    rawContent: string;
    options: Parameters<typeof dryRunImportService>[1];
    userRole: string;
  };
  if (body.userRole === "salesman" || body.userRole === "supervisor") {
    return new Response(JSON.stringify({ error: "UNAUTHORIZED_ROLE" }), { status: 403 });
  }
  return await dryRunImportService(body.rawContent, body.options);
});

export const postApiBackupImport = eventHandler(async (event) => {
  const body = (await readBody(event)) as {
    params: Parameters<typeof executeImportService>[0];
    userRole: string;
  };
  if (body.userRole === "salesman" || body.userRole === "supervisor") {
    return new Response(JSON.stringify({ error: "UNAUTHORIZED_ROLE" }), { status: 403 });
  }
  if (body.params?.mode === "FULL_RESTORE" && body.userRole !== "superadmin" && body.userRole !== "admin") {
    return new Response(JSON.stringify({ error: "FULL_RESTORE_REQUIRES_SUPERADMIN" }), { status: 403 });
  }
  return await executeImportService(body.params);
});

export const getApiBackupHistory = eventHandler(async () => {
  return await getBackupHistoryService();
});

export const getApiRestoreHistory = eventHandler(async () => {
  return await getRestoreHistoryService();
});

export const getApiBackupStatus = eventHandler(async () => {
  return await getBackupSystemStatusService();
});

export const postApiClearData = eventHandler(async (event) => {
  const body = (await readBody(event)) as { userRole?: string };
  const role = body?.userRole || "admin";
  if (role === "salesman" || role === "supervisor") {
    return new Response(JSON.stringify({ error: "UNAUTHORIZED_ROLE" }), { status: 403 });
  }
  return await clearTransactionalDataService(role);
});

// Helper function to read request JSON body cleanly inside Nitro event handlers
async function readBody(event: any): Promise<any> {
  if (event.web?.request) {
    return await event.web.request.json();
  }
  const webReq = toRequest(event);
  return await webReq.json();
}

/**
 * Universal API Request Handler
 * Intercepts /api/* requests on Vercel, Nitro, or any web-standard Fetch environment.
 */
export async function handleApiRequest(request: Request): Promise<Response | null> {
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method;

  if (!path.startsWith("/api/")) {
    return null;
  }

  const corsHeaders: Record<string, string> = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Requested-With",
  };

  if (method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  try {
    const fakeEvent = { web: { request } };
    let result: any = null;

    if (method === "GET") {
      if (path === "/api/backup/status" || path === "/api/backups/status") result = await getBackupSystemStatusService();
      else if (path === "/api/backup/history" || path === "/api/backups/history") result = await getBackupHistoryService();
      else if (path === "/api/backup/restore-history" || path === "/api/backups/restore-history") result = await getRestoreHistoryService();
      else if (path === "/api/users") result = await getUsersService();
      else if (path === "/api/products") result = await getProductsService();
      else if (path === "/api/suppliers") result = await getSuppliersService();
      else if (path === "/api/supplier-prices") {
        const supplierId = url.searchParams.get("supplierId") || undefined;
        const productId = url.searchParams.get("productId") || undefined;
        result = await getSupplierProductPricesService(supplierId, productId);
      } else if (path === "/api/supplier-price/latest") {
        const supplierId = url.searchParams.get("supplierId") || "";
        const productId = url.searchParams.get("productId") || "";
        const price = await getLatestSupplierProductPriceService(supplierId, productId);
        result = { price };
      } else if (path === "/api/cash-transactions") result = await getCashTransactionsService();
      else if (path === "/api/customers") result = await getCustomersService();
      else if (path === "/api/sales") result = await getSalesService();
      else if (path === "/api/returns") result = await getReturnsService();
      else if (path === "/api/purchases") result = await getPurchasesService();
      else if (path === "/api/allocations") result = await getAllocationsService();
      else if (path === "/api/attendance") result = await getAttendanceService();
      else if (path === "/api/duty-state") {
        const date = url.searchParams.get("date") || new Date().toISOString().slice(0, 10);
        result = await getDailyDutyStateService(date);
      } else {
        return new Response(JSON.stringify({ error: "API_ROUTE_NOT_FOUND", path }), {
          status: 404,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        });
      }
    } else if (method === "POST") {
      if (path === "/api/backup/create" || path === "/api/backups/create") result = await postApiBackupCreate(fakeEvent as any);
      else if (path === "/api/backup/validate" || path === "/api/backups/validate") result = await postApiBackupValidate(fakeEvent as any);
      else if (path === "/api/backup/dry-run" || path === "/api/backups/dry-run" || path === "/api/backup/preview") result = await postApiBackupDryRun(fakeEvent as any);
      else if (path === "/api/backup/import" || path === "/api/backups/import" || path === "/api/backup/restore") result = await postApiBackupImport(fakeEvent as any);
      else if (path === "/api/admin/clear-data" || path === "/api/clear-data") result = await postApiClearData(fakeEvent as any);
      else if (path === "/api/duty/evaluate") result = await postApiDutyEvaluate(fakeEvent as any);
      else if (path === "/api/duty/update-availability") result = await postApiDutyUpdateAvailability(fakeEvent as any);
      else if (path === "/api/duty/accept") result = await postApiDutyAccept(fakeEvent as any);
      else if (path === "/api/duty/allocate-stock") result = await postApiDutyAllocateStock(fakeEvent as any);
      else if (path === "/api/duty/closing") result = await postApiDutyClosing(fakeEvent as any);
      else if (path === "/api/sale") result = await postApiSale(fakeEvent as any);
      else if (path === "/api/allocation") result = await postApiAllocation(fakeEvent as any);
      else if (path === "/api/purchase/cancel") result = await postApiCancelPurchase(fakeEvent as any);
      else if (path === "/api/purchase") result = await postApiPurchase(fakeEvent as any);
      else if (path === "/api/return") result = await postApiReturn(fakeEvent as any);
      else if (path === "/api/product" || path === "/api/products") result = await postApiProduct(fakeEvent as any);
      else if (path === "/api/supplier" || path === "/api/suppliers") result = await postApiSupplier(fakeEvent as any);
      else if (path === "/api/supplier-payment") result = await postApiSupplierPayment(fakeEvent as any);
      else if (path === "/api/cash-transaction") result = await postApiCashTransaction(fakeEvent as any);
      else if (path === "/api/customer" || path === "/api/customers") result = await postApiCustomer(fakeEvent as any);
      else if (path === "/api/attendance") result = await postApiAttendance(fakeEvent as any);
      else if (path === "/api/closing") result = await postApiClosing(fakeEvent as any);
      else if (path === "/api/user" || path === "/api/users") result = await postApiUser(fakeEvent as any);
      else {
        return new Response(JSON.stringify({ error: "API_ROUTE_NOT_FOUND", path }), {
          status: 404,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        });
      }
    }

    if (result instanceof Response) {
      for (const [k, v] of Object.entries(corsHeaders)) {
        result.headers.set(k, v);
      }
      return result;
    }

    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  } catch (err: any) {
    console.error(`[API Error] ${method} ${path}:`, err);
    return new Response(JSON.stringify({ error: err.message || "Internal server error" }), {
      status: 500,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  }
}

