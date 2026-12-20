import http from "http";
import { URL } from "url";
import { closeDbPool } from "../src/db";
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
  addReturnService,
  getCustomerDashboardService,
  getDailyDutyStateService,
  evaluateStaffAvailabilityService,
  updateStaffAvailabilityService,
  acceptTemporaryDutyService,
  allocateTemporaryDutyStockService,
  completeTemporaryDutyClosingService,
  clearTransactionalDataService,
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
} from "../src/server/db-services";
import {
  createBackupService,
  validateBackupService,
  dryRunImportService,
  executeImportService,
  getBackupHistoryService,
  getRestoreHistoryService,
  getBackupSystemStatusService,
} from "../src/server/backup-service";
import {
  requireAuth,
  getAuthenticatedUser,
  loginWithPassword,
  logoutFromRequest,
  AuthError,
} from "../src/server/auth";


const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 10000;
const HOST = "0.0.0.0";
const CLIENT_URL = process.env.CLIENT_URL || "";
const ALLOWED_ORIGINS = [
  CLIENT_URL,
  "http://localhost:8080",
  "http://localhost:3000",
  "http://localhost:5173",
].filter(Boolean);

function setCorsHeaders(req: http.IncomingMessage, res: http.ServerResponse) {
  const origin = req.headers.origin;
  if (origin && (ALLOWED_ORIGINS.includes(origin) || process.env.NODE_ENV !== "production")) {
    res.setHeader("Access-Control-Allow-Origin", origin);
  } else if (!process.env.NODE_ENV || process.env.NODE_ENV === "development") {
    res.setHeader("Access-Control-Allow-Origin", origin || "*");
  }
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Requested-With");
  res.setHeader("Access-Control-Allow-Credentials", "true");
}

async function parseJsonBody(req: http.IncomingMessage): Promise<any> {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk.toString();
    });
    req.on("end", () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (err) {
        reject(new Error("Invalid JSON body"));
      }
    });
    req.on("error", (err) => reject(err));
  });
}

function sendJson(res: http.ServerResponse, statusCode: number, data: any) {
  res.writeHead(statusCode, { "Content-Type": "application/json" });
  res.end(JSON.stringify(data));
}

const server = http.createServer(async (req, res) => {
  const start = Date.now();
  setCorsHeaders(req, res);

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  const parsedUrl = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  const pathname = parsedUrl.pathname;
  const method = req.method || "GET";

  console.log(`[${new Date().toISOString()}] ${method} ${pathname}`);

  try {
    // 1. Health Check
    if (pathname === "/health" || pathname === "/api/health") {
      return sendJson(res, 200, {
        status: "ok",
        uptime: process.uptime(),
        timestamp: new Date().toISOString(),
        database: process.env.DATABASE_URL ? "configured (Aiven SSL)" : "missing",
      });
    }

    // 1b. Auth Me
    if (method === "GET" && pathname === "/api/auth/me") {
      const user = await getAuthenticatedUser(req);
      return sendJson(res, 200, { user });
    }

    // 2. GET API Handlers
    if (method === "GET") {
      if (pathname === "/api/users") {
        const users = await getUsersService();
        return sendJson(res, 200, users);
      }
      if (pathname === "/api/products") {
        const products = await getProductsService();
        return sendJson(res, 200, products);
      }
      if (pathname === "/api/suppliers") {
        const suppliers = await getSuppliersService();
        return sendJson(res, 200, suppliers);
      }
      if (pathname === "/api/supplier-prices") {
        const supplierId = parsedUrl.searchParams.get("supplierId") || undefined;
        const productId = parsedUrl.searchParams.get("productId") || undefined;
        const prices = await getSupplierProductPricesService(supplierId, productId);
        return sendJson(res, 200, prices);
      }
      if (pathname === "/api/supplier-price/latest") {
        const supplierId = parsedUrl.searchParams.get("supplierId") || "";
        const productId = parsedUrl.searchParams.get("productId") || "";
        const price = await getLatestSupplierProductPriceService(supplierId, productId);
        return sendJson(res, 200, { price });
      }
      if (pathname === "/api/cash-transactions") {
        const transactions = await getCashTransactionsService();
        return sendJson(res, 200, transactions);
      }
      if (pathname === "/api/customers") {
        const customers = await getCustomersService();
        return sendJson(res, 200, customers);
      }
      if (pathname === "/api/purchases") {
        const purchases = await getPurchasesService();
        return sendJson(res, 200, purchases);
      }
      if (pathname === "/api/allocations") {
        const allocations = await getAllocationsService();
        return sendJson(res, 200, allocations);
      }
      if (pathname === "/api/attendance") {
        const attendance = await getAttendanceService();
        return sendJson(res, 200, attendance);
      }
      if (pathname === "/api/sales") {
        const sales = await getSalesService();
        return sendJson(res, 200, sales);
      }
      if (pathname === "/api/returns") {
        const returns = await getReturnsService();
        return sendJson(res, 200, returns);
      }
      if (pathname.startsWith("/api/customer-dashboard/")) {
        const customerId = pathname.replace("/api/customer-dashboard/", "");
        const dashboard = await getCustomerDashboardService(customerId);
        return sendJson(res, 200, dashboard);
      }
      if (pathname === "/api/duty-state") {
        const date = parsedUrl.searchParams.get("date") || new Date().toISOString().slice(0, 10);
        const state = await getDailyDutyStateService(date);
        return sendJson(res, 200, state);
      }
      if (pathname === "/api/backup/status" || pathname === "/api/backups/status") {
        await requireAuth(req, ["superadmin", "admin"]);
        const status = await getBackupSystemStatusService();
        return sendJson(res, 200, status);
      }
      if (pathname === "/api/backup/history" || pathname === "/api/backups/history") {
        await requireAuth(req, ["superadmin", "admin"]);
        const history = await getBackupHistoryService();
        return sendJson(res, 200, history);
      }
      if (pathname === "/api/backup/restore-history" || pathname === "/api/backups/restore-history") {
        await requireAuth(req, ["superadmin", "admin"]);
        const history = await getRestoreHistoryService();
        return sendJson(res, 200, history);
      }
      if (pathname === "/api/notifications") {
        const authUser = await requireAuth(req);
        const notifs = await getNotificationsService(authUser.id);
        return sendJson(res, 200, notifs);
      }
      if (pathname === "/api/notifications/devices") {
        const authUser = await requireAuth(req);
        const devices = await getUserPushDevicesService(authUser.id);
        return sendJson(res, 200, devices);
      }
      if (pathname === "/api/notifications/preferences") {
        const authUser = await requireAuth(req);
        const prefs = await getNotificationPreferencesService(authUser.id);
        return sendJson(res, 200, prefs);
      }
      if (pathname === "/api/notifications/vapid-public-key") {
        const publicKey = process.env.VAPID_PUBLIC_KEY || process.env.VITE_VAPID_PUBLIC_KEY || "";
        return sendJson(res, 200, { publicKey });
      }
      if (pathname === "/api/notifications/cron/reminders") {
        const secret = parsedUrl.searchParams.get("secret") || undefined;
        const result = await runScheduledRemindersService(secret);
        return sendJson(res, 200, result);
      }
    }

    // 3. POST API Handlers
    if (method === "POST") {
      const body = await parseJsonBody(req);

      // Auth Endpoints
      if (pathname === "/api/auth/login") {
        const clientKey =
          (typeof req.headers["x-forwarded-for"] === "string"
            ? req.headers["x-forwarded-for"].split(",")[0]?.trim()
            : undefined) ||
          req.socket?.remoteAddress ||
          "unknown";
        const { token, user, setCookie } = await loginWithPassword({
          identifier: body.identifier || body.email || body.phone || body.username || "",
          password: body.password || "",
          clientKey,
        });
        res.setHeader("Set-Cookie", setCookie);
        return sendJson(res, 200, { user, token });
      }
      if (pathname === "/api/auth/logout") {
        const { clearCookie } = logoutFromRequest(req);
        res.setHeader("Set-Cookie", clearCookie);
        return sendJson(res, 200, { success: true });
      }

      if (pathname === "/api/duty/evaluate") {
        const result = await evaluateStaffAvailabilityService(
          body.date || new Date().toISOString().slice(0, 10),
          body.userId || "system"
        );
        return sendJson(res, 200, result);
      }
      if (pathname === "/api/duty/update-availability") {
        const result = await updateStaffAvailabilityService({
          userId: body.userId,
          businessDate: body.date || new Date().toISOString().slice(0, 10),
          attendanceStatus: body.attendanceStatus,
          leaveStatus: body.leaveStatus,
          reason: body.reason,
          performedBy: body.performedBy || body.userId || "admin",
        });
        return sendJson(res, 200, result);
      }
      if (pathname === "/api/duty/accept") {
        const result = await acceptTemporaryDutyService({
          assignmentId: body.assignmentId,
          userId: body.userId,
          userRole: body.userRole,
        });
        return sendJson(res, 200, result);
      }
      if (pathname === "/api/duty/allocate-stock") {
        const result = await allocateTemporaryDutyStockService({
          assignmentId: body.assignmentId,
          userId: body.userId,
          businessDate: body.date || new Date().toISOString().slice(0, 10),
          items: body.items,
        });
        return sendJson(res, 200, result);
      }
      if (pathname === "/api/duty/closing") {
        const result = await completeTemporaryDutyClosingService({
          assignmentId: body.assignmentId,
          userId: body.userId,
        });
        return sendJson(res, 200, result);
      }

      // Backup & Data Migration Endpoints (strict server-side auth & RBAC)
      if (pathname === "/api/backup/create" || pathname === "/api/backups/create") {
        const authUser = await requireAuth(req, ["superadmin", "admin"]);
        const rawParams = body.params || body || {};
        const result = await createBackupService({
          backupType: rawParams.backupType || "FULL",
          ...(rawParams.selectedModules ? { selectedModules: rawParams.selectedModules } : {}),
          includeFiles: Boolean(rawParams.includeFiles),
          ...(rawParams.password ? { password: rawParams.password } : {}),
          createdBy: authUser.id,
          ...(authUser.companyId ? { companyId: authUser.companyId } : {}),
        });
        return sendJson(res, 200, result);
      }
      if (pathname === "/api/backup/validate" || pathname === "/api/backups/validate") {
        await requireAuth(req, ["superadmin", "admin"]);
        const result = await validateBackupService(body.rawContent, body.password);
        return sendJson(res, 200, result);
      }
      if (pathname === "/api/backup/dry-run" || pathname === "/api/backups/dry-run" || pathname === "/api/backup/preview" || pathname === "/api/backups/preview") {
        const authUser = await requireAuth(req, ["superadmin", "admin"]);
        const result = await dryRunImportService(body.rawContent, {
          ...body.options,
          ...(authUser.companyId ? { targetCompanyId: authUser.companyId } : {}),
        });
        return sendJson(res, 200, result);
      }
      if (pathname === "/api/backup/import" || pathname === "/api/backups/import" || pathname === "/api/backup/restore" || pathname === "/api/backups/restore") {
        const authUser = await requireAuth(req, ["superadmin", "admin"]);
        const params = body.params || body;
        if (params?.mode === "FULL_RESTORE" && authUser.role !== "superadmin") {
          return sendJson(res, 403, { error: "FULL_RESTORE_REQUIRES_SUPERADMIN" });
        }
        const result = await executeImportService({
          ...params,
          performedBy: authUser.id,
          ...(authUser.companyId ? { targetCompanyId: authUser.companyId } : {}),
        });
        return sendJson(res, 200, result);
      }
      if (pathname === "/api/admin/clear-data" || pathname === "/api/clear-data") {
        const authUser = await requireAuth(req, ["superadmin"]);
        const result = await clearTransactionalDataService(authUser.role);
        return sendJson(res, 200, result);
      }


      if (pathname === "/api/sale") {
        const result = await recordSaleService(body.userId || "admin", body.sale);
        return sendJson(res, 200, result);
      }
      if (pathname === "/api/allocation") {
        const result = await allocateStockService(body.userId || "admin", body.allocation);
        return sendJson(res, 200, result);
      }
      if (pathname === "/api/purchase") {
        const result = await addPurchaseService(body.userId || "admin", body.purchase);
        return sendJson(res, 200, result);
      }
      if (pathname === "/api/return") {
        const result = await addReturnService(body.userId || "admin", body.return);
        return sendJson(res, 200, result);
      }
      if (pathname === "/api/product") {
        const result = await upsertProductService(body.product);
        return sendJson(res, 200, { success: true, result });
      }
      if (pathname === "/api/supplier") {
        const result = await upsertSupplierService(body.supplier);
        return sendJson(res, 200, { success: true, result });
      }
      if (pathname === "/api/supplier-payment") {
        const result = await recordSupplierPaymentService(body.userId || "admin", body.payment);
        return sendJson(res, 200, result);
      }
      if (pathname === "/api/cash-transaction") {
        const result = await recordCashTransactionService(body.transaction);
        return sendJson(res, 200, result);
      }
      if (pathname === "/api/customer") {
        const result = await upsertCustomerService(body.customer);
        return sendJson(res, 200, { success: true, result });
      }
      if (pathname === "/api/attendance") {
        const result = await markAttendanceService(body.userId, body.date, body.checkInTime);
        return sendJson(res, 200, result);
      }
      if (pathname === "/api/closing") {
        const result = await closeDayService(body.userId, body.date, body.checkOutTime);
        return sendJson(res, 200, result);
      }
      if (pathname === "/api/user") {
        const result = await createUserService(body.id, body.name, body.phone, body.email || null, body.role);
        return sendJson(res, 200, { success: true, result });
      }
      if (pathname === "/api/notifications/read") {
        const authUser = await requireAuth(req);
        const result = await markNotificationReadService(body.notificationId, authUser.id);
        return sendJson(res, 200, result);
      }
      if (pathname === "/api/notifications/read-all") {
        const authUser = await requireAuth(req);
        const result = await markAllNotificationsReadService(authUser.id);
        return sendJson(res, 200, result);
      }
      if (pathname === "/api/notifications/subscribe") {
        const authUser = await requireAuth(req);
        const result = await registerPushSubscriptionService({ ...body, userId: authUser.id });
        return sendJson(res, 200, result);
      }
      if (pathname === "/api/notifications/revoke") {
        const authUser = await requireAuth(req);
        const result = await revokePushSubscriptionService({ ...body, userId: authUser.id });
        return sendJson(res, 200, result);
      }
      if (pathname === "/api/notifications/preferences") {
        const authUser = await requireAuth(req);
        const result = await updateNotificationPreferencesService(authUser.id, body.preferences || {});
        return sendJson(res, 200, result);
      }
      if (pathname === "/api/notifications/test") {
        const authUser = await requireAuth(req);
        const result = await sendTestNotificationService(authUser.id);
        return sendJson(res, 200, result);
      }
      if (pathname === "/api/notifications/cron/reminders") {
        const secret = body.secret || parsedUrl.searchParams.get("secret") || undefined;
        const result = await runScheduledRemindersService(secret);
        return sendJson(res, 200, result);
      }
    }

    // 404 Not Found
    return sendJson(res, 404, { error: "Route not found", path: pathname });
  } catch (err: any) {
    if (err instanceof AuthError) {
      return sendJson(res, err.statusCode, { error: err.code, message: err.message });
    }
    console.error(`[API Error] ${method} ${pathname}:`, err);
    return sendJson(res, 500, { error: err.message || "Internal server error" });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`=========================================`);
  console.log(` AMMAN DISTRIBUTORS RENDER BACKEND`);
  console.log(` Listening on http://${HOST}:${PORT}`);
  console.log(` Allowed Origins: ${ALLOWED_ORIGINS.join(", ") || "*"}`);
  console.log(` Health Check: http://${HOST}:${PORT}/health`);
  console.log(`=========================================`);
});

// Graceful Shutdown
async function handleShutdown(signal: string) {
  console.log(`\n[Render] Received ${signal}. Starting graceful shutdown...`);
  server.close(async () => {
    console.log("[Render] HTTP Server stopped accepting connections.");
    await closeDbPool();
    console.log("[Render] Graceful shutdown complete. Exiting.");
    process.exit(0);
  });

  setTimeout(() => {
    console.error("[Render] Forcefully terminating after timeout.");
    process.exit(1);
  }, 10000);
}

process.on("SIGTERM", () => handleShutdown("SIGTERM"));
process.on("SIGINT", () => handleShutdown("SIGINT"));
