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
  getNotificationsService,
  markNotificationReadService,
  markAllNotificationsReadService,
  registerPushSubscriptionService,
  revokePushSubscriptionService,
  getUserPushDevicesService,
  getNotificationPreferencesService,
  updateNotificationPreferencesService,
  sendTestNotificationService,
  runScheduledRemindersService,
  clearTransactionalDataService,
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
    ...(body.reason ? { reason: body.reason } : {}),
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
import { requireAuth, authErrorResponse } from "./auth";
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
  try {
    const authUser = await requireAuth(event, ["superadmin", "admin"]);
    const body = (await readBody(event)) as {
      params?: Partial<Parameters<typeof createBackupService>[0]>;
    };
    const rawParams = (body?.params || body || {}) as Partial<Parameters<typeof createBackupService>[0]>;
    return await createBackupService({
      backupType: rawParams.backupType || "FULL",
      ...(rawParams.selectedModules ? { selectedModules: rawParams.selectedModules } : {}),
      includeFiles: Boolean(rawParams.includeFiles),
      ...(rawParams.password ? { password: rawParams.password } : {}),
      createdBy: authUser.id,
      ...(authUser.companyId ? { companyId: authUser.companyId } : {}),
    });
  } catch (err) {
    return authErrorResponse(err);
  }
});

export const postApiBackupValidate = eventHandler(async (event) => {
  try {
    await requireAuth(event, ["superadmin", "admin"]);
    const body = (await readBody(event)) as {
      rawContent: string;
      password?: string;
    };
    return await validateBackupService(body.rawContent, body.password);
  } catch (err) {
    return authErrorResponse(err);
  }
});

export const postApiBackupDryRun = eventHandler(async (event) => {
  try {
    const authUser = await requireAuth(event, ["superadmin", "admin"]);
    const body = (await readBody(event)) as {
      rawContent: string;
      options: Parameters<typeof dryRunImportService>[1];
    };
    return await dryRunImportService(body.rawContent, {
      ...body.options,
      ...(authUser.companyId ? { targetCompanyId: authUser.companyId } : {}),
    });
  } catch (err) {
    return authErrorResponse(err);
  }
});

export const postApiBackupImport = eventHandler(async (event) => {
  try {
    const authUser = await requireAuth(event, ["superadmin", "admin"]);
    const body = (await readBody(event)) as {
      params?: Partial<Parameters<typeof executeImportService>[0]>;
    };
    const params = (body?.params || body || {}) as Parameters<typeof executeImportService>[0];
    if (params?.mode === "FULL_RESTORE" && authUser.role !== "superadmin") {
      return new Response(
        JSON.stringify({
          error: "FULL_RESTORE_REQUIRES_SUPERADMIN",
          message: "Full database restore is restricted to superadmin.",
        }),
        { status: 403, headers: { "Content-Type": "application/json" } },
      );
    }
    return await executeImportService({
      ...params,
      performedBy: authUser.id,
      ...(authUser.companyId ? { targetCompanyId: authUser.companyId } : {}),
    });
  } catch (err) {
    return authErrorResponse(err);
  }
});

export const getApiBackupHistory = eventHandler(async (event) => {
  try {
    await requireAuth(event, ["superadmin", "admin"]);
    return await getBackupHistoryService();
  } catch (err) {
    return authErrorResponse(err);
  }
});

export const getApiRestoreHistory = eventHandler(async (event) => {
  try {
    await requireAuth(event, ["superadmin", "admin"]);
    return await getRestoreHistoryService();
  } catch (err) {
    return authErrorResponse(err);
  }
});

export const getApiBackupStatus = eventHandler(async (event) => {
  try {
    await requireAuth(event, ["superadmin", "admin"]);
    return await getBackupSystemStatusService();
  } catch (err) {
    return authErrorResponse(err);
  }
});

export const postApiClearData = eventHandler(async (event) => {
  try {
    const authUser = await requireAuth(event, ["superadmin"]);
    return await clearTransactionalDataService(authUser.role);
  } catch (err) {
    return authErrorResponse(err);
  }
});

// Notifications Controllers (strictly authenticated — never trust browser-supplied userId)
export const getApiNotifications = eventHandler(async (event) => {
  try {
    const authUser = await requireAuth(event);
    return await getNotificationsService(authUser.id);
  } catch (err) {
    return authErrorResponse(err);
  }
});

export const getApiNotificationDevices = eventHandler(async (event) => {
  try {
    const authUser = await requireAuth(event);
    return await getUserPushDevicesService(authUser.id);
  } catch (err) {
    return authErrorResponse(err);
  }
});

export const getApiNotificationPreferences = eventHandler(async (event) => {
  try {
    const authUser = await requireAuth(event);
    return await getNotificationPreferencesService(authUser.id);
  } catch (err) {
    return authErrorResponse(err);
  }
});

export const getApiVapidPublicKey = eventHandler(async () => {
  const publicKey = process.env["VAPID_PUBLIC_KEY"] || process.env["VITE_VAPID_PUBLIC_KEY"] || "";
  return { publicKey };
});

export const postApiNotificationRead = eventHandler(async (event) => {
  try {
    const authUser = await requireAuth(event);
    const body = await readBody(event);
    return await markNotificationReadService(body.notificationId, authUser.id);
  } catch (err) {
    return authErrorResponse(err);
  }
});

export const postApiNotificationReadAll = eventHandler(async (event) => {
  try {
    const authUser = await requireAuth(event);
    return await markAllNotificationsReadService(authUser.id);
  } catch (err) {
    return authErrorResponse(err);
  }
});

export const postApiNotificationSubscribe = eventHandler(async (event) => {
  try {
    const authUser = await requireAuth(event);
    const body = await readBody(event);
    return await registerPushSubscriptionService({ ...body, userId: authUser.id });
  } catch (err) {
    return authErrorResponse(err);
  }
});

export const postApiNotificationRevoke = eventHandler(async (event) => {
  try {
    const authUser = await requireAuth(event);
    const body = await readBody(event);
    return await revokePushSubscriptionService({ ...body, userId: authUser.id });
  } catch (err) {
    return authErrorResponse(err);
  }
});

export const postApiNotificationPreferences = eventHandler(async (event) => {
  try {
    const authUser = await requireAuth(event);
    const body = await readBody(event);
    return await updateNotificationPreferencesService(authUser.id, body.preferences || {});
  } catch (err) {
    return authErrorResponse(err);
  }
});

export const postApiNotificationTest = eventHandler(async (event) => {
  try {
    const authUser = await requireAuth(event);
    return await sendTestNotificationService(authUser.id);
  } catch (err) {
    return authErrorResponse(err);
  }
});

export const postApiNotificationReminders = eventHandler(async (event) => {
  const body = await readBody(event).catch(() => ({}));
  const reqUrl = (event as any).web?.request?.url || (event as any).node?.req?.url || "http://localhost/api/notifications/cron/reminders";
  const url = new URL(reqUrl, "http://localhost");
  const secret = body.secret || url.searchParams.get("secret") || undefined;
  return await runScheduledRemindersService(secret);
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
      } else if (path === "/api/notifications") {
        const userId = url.searchParams.get("userId") || "admin";
        result = await getNotificationsService(userId);
      } else if (path === "/api/notifications/devices") {
        const userId = url.searchParams.get("userId") || "admin";
        result = await getUserPushDevicesService(userId);
      } else if (path === "/api/notifications/preferences") {
        const userId = url.searchParams.get("userId") || "admin";
        result = await getNotificationPreferencesService(userId);
      } else if (path === "/api/notifications/vapid-public-key") {
        const publicKey = process.env["VAPID_PUBLIC_KEY"] || process.env["VITE_VAPID_PUBLIC_KEY"] || "";
        result = { publicKey };
      } else if (path === "/api/notifications/cron/reminders") {
        const secret = url.searchParams.get("secret") || undefined;
        result = await runScheduledRemindersService(secret);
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
      else if (path === "/api/notifications/read") result = await postApiNotificationRead(fakeEvent as any);
      else if (path === "/api/notifications/read-all") result = await postApiNotificationReadAll(fakeEvent as any);
      else if (path === "/api/notifications/subscribe") result = await postApiNotificationSubscribe(fakeEvent as any);
      else if (path === "/api/notifications/revoke") result = await postApiNotificationRevoke(fakeEvent as any);
      else if (path === "/api/notifications/preferences") result = await postApiNotificationPreferences(fakeEvent as any);
      else if (path === "/api/notifications/test") result = await postApiNotificationTest(fakeEvent as any);
      else if (path === "/api/notifications/cron/reminders") result = await postApiNotificationReminders(fakeEvent as any);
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

