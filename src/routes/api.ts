import { createFileRoute } from "@tanstack/react-router";
import {
  getApiUsers,
  getApiProducts,
  getApiSuppliers,
  getApiSupplierProductPrices,
  getApiLatestSupplierPrice,
  getApiCashTransactions,
  getApiCustomers,
  getApiSales,
  getApiReturns,
  getApiPurchases,
  getApiAllocations,
  getApiAttendance,
  postApiSale,
  postApiAllocation,
  postApiPurchase,
  postApiCancelPurchase,
  postApiReturn,
  postApiProduct,
  postApiSupplier,
  postApiSupplierPayment,
  postApiCashTransaction,
  postApiCustomer,
  postApiAttendance,
  postApiClosing,
  postApiUser,
  getApiDutyState,
  postApiDutyEvaluate,
  postApiDutyUpdateAvailability,
  postApiDutyAccept,
  postApiDutyAllocateStock,
  postApiDutyClosing,
  getApiBackupHistory,
  getApiRestoreHistory,
  postApiBackupCreate,
  postApiBackupValidate,
  postApiBackupDryRun,
  postApiBackupImport,
  postApiClearData,
  getApiNotifications,
  getApiNotificationDevices,
  getApiNotificationPreferences,
  getApiVapidPublicKey,
  postApiNotificationRead,
  postApiNotificationReadAll,
  postApiNotificationSubscribe,
  postApiNotificationRevoke,
  postApiNotificationPreferences,
  postApiNotificationTest,
  postApiNotificationReminders,
} from "../server/api-controllers";


// Custom helper to normalize return objects into standard Response objects
async function toJsonResponse(promise: Promise<any>): Promise<Response> {
  const result = await promise;
  if (result instanceof Response) return result;
  return new Response(JSON.stringify(result), {
    headers: { "Content-Type": "application/json" },
  });
}

// TanStack Start API Routes acting as REST controllers
export const APIRoute = createFileRoute("/api" as any)({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) => {
        const url = new URL(request.url);
        const path = url.pathname;

        const fakeEvent = { web: { request } } as any;

        // Simple mock router mapping for standard GET APIs
        if (path.endsWith("/users")) return await toJsonResponse(getApiUsers(fakeEvent));
        if (path.endsWith("/products")) return await toJsonResponse(getApiProducts(fakeEvent));
        if (path.endsWith("/suppliers")) return await toJsonResponse(getApiSuppliers(fakeEvent));
        if (path.endsWith("/supplier-prices")) return await toJsonResponse(getApiSupplierProductPrices(fakeEvent));
        if (path.endsWith("/supplier-price/latest")) return await toJsonResponse(getApiLatestSupplierPrice(fakeEvent));
        if (path.endsWith("/cash-transactions")) return await toJsonResponse(getApiCashTransactions(fakeEvent));
        if (path.endsWith("/customers")) return await toJsonResponse(getApiCustomers(fakeEvent));
        if (path.endsWith("/sales")) return await toJsonResponse(getApiSales(fakeEvent));
        if (path.endsWith("/returns")) return await toJsonResponse(getApiReturns(fakeEvent));
        if (path.endsWith("/purchases")) return await toJsonResponse(getApiPurchases(fakeEvent));
        if (path.endsWith("/allocations")) return await toJsonResponse(getApiAllocations(fakeEvent));
        if (path.endsWith("/attendance")) return await toJsonResponse(getApiAttendance(fakeEvent));
        if (path.endsWith("/duty-state")) return await toJsonResponse(getApiDutyState(fakeEvent));
        if (path.endsWith("/backup/history") || path.endsWith("/backups/history")) return await toJsonResponse(getApiBackupHistory(fakeEvent));
        if (path.endsWith("/backup/restore-history") || path.endsWith("/backups/restore-history")) return await toJsonResponse(getApiRestoreHistory(fakeEvent));
        if (path.endsWith("/notifications/devices")) return await toJsonResponse(getApiNotificationDevices(fakeEvent));
        if (path.endsWith("/notifications/preferences")) return await toJsonResponse(getApiNotificationPreferences(fakeEvent));
        if (path.endsWith("/notifications/vapid-public-key")) return await toJsonResponse(getApiVapidPublicKey(fakeEvent));
        if (path.endsWith("/notifications/cron/reminders")) return await toJsonResponse(postApiNotificationReminders(fakeEvent));
        if (path.endsWith("/notifications")) return await toJsonResponse(getApiNotifications(fakeEvent));

        return new Response(JSON.stringify({ error: "API_ROUTE_NOT_FOUND" }), { status: 404 });
      },
      POST: async ({ request }: { request: Request }) => {
        const url = new URL(request.url);
        const path = url.pathname;

        // Direct mapping to POST controller event handlers
        const fakeEvent = { web: { request } };
        
        // Backup & Import APIs
        if (path.endsWith("/backup/create") || path.endsWith("/backups/create")) return await toJsonResponse(postApiBackupCreate(fakeEvent as any));
        if (path.endsWith("/backup/validate") || path.endsWith("/backups/validate")) return await toJsonResponse(postApiBackupValidate(fakeEvent as any));
        if (path.endsWith("/backup/dry-run") || path.endsWith("/backups/dry-run") || path.endsWith("/backup/preview") || path.endsWith("/backups/preview")) return await toJsonResponse(postApiBackupDryRun(fakeEvent as any));
        if (path.endsWith("/backup/import") || path.endsWith("/backups/import") || path.endsWith("/backup/restore") || path.endsWith("/backups/restore")) return await toJsonResponse(postApiBackupImport(fakeEvent as any));
        if (path.endsWith("/admin/clear-data") || path.endsWith("/clear-data")) return await toJsonResponse(postApiClearData(fakeEvent as any));

        if (path.endsWith("/duty/evaluate")) return await toJsonResponse(postApiDutyEvaluate(fakeEvent as any));
        if (path.endsWith("/duty/update-availability")) return await toJsonResponse(postApiDutyUpdateAvailability(fakeEvent as any));
        if (path.endsWith("/duty/accept")) return await toJsonResponse(postApiDutyAccept(fakeEvent as any));
        if (path.endsWith("/duty/allocate-stock")) return await toJsonResponse(postApiDutyAllocateStock(fakeEvent as any));
        if (path.endsWith("/duty/closing")) return await toJsonResponse(postApiDutyClosing(fakeEvent as any));

        if (path.endsWith("/sale")) return await toJsonResponse(postApiSale(fakeEvent as any));

        if (path.endsWith("/allocation")) return await toJsonResponse(postApiAllocation(fakeEvent as any));
        if (path.endsWith("/purchase/cancel")) return await toJsonResponse(postApiCancelPurchase(fakeEvent as any));
        if (path.endsWith("/purchase")) return await toJsonResponse(postApiPurchase(fakeEvent as any));
        if (path.endsWith("/return")) return await toJsonResponse(postApiReturn(fakeEvent as any));
        if (path.endsWith("/product") || path.endsWith("/products")) return await toJsonResponse(postApiProduct(fakeEvent as any));
        if (path.endsWith("/supplier") || path.endsWith("/suppliers")) return await toJsonResponse(postApiSupplier(fakeEvent as any));
        if (path.endsWith("/supplier-payment")) return await toJsonResponse(postApiSupplierPayment(fakeEvent as any));
        if (path.endsWith("/cash-transaction")) return await toJsonResponse(postApiCashTransaction(fakeEvent as any));
        if (path.endsWith("/customer") || path.endsWith("/customers")) return await toJsonResponse(postApiCustomer(fakeEvent as any));
        if (path.endsWith("/attendance")) return await toJsonResponse(postApiAttendance(fakeEvent as any));
        if (path.endsWith("/closing")) return await toJsonResponse(postApiClosing(fakeEvent as any));
        if (path.endsWith("/user") || path.endsWith("/users")) return await toJsonResponse(postApiUser(fakeEvent as any));
        if (path.endsWith("/notifications/read-all")) return await toJsonResponse(postApiNotificationReadAll(fakeEvent as any));
        if (path.endsWith("/notifications/read")) return await toJsonResponse(postApiNotificationRead(fakeEvent as any));
        if (path.endsWith("/notifications/subscribe")) return await toJsonResponse(postApiNotificationSubscribe(fakeEvent as any));
        if (path.endsWith("/notifications/revoke")) return await toJsonResponse(postApiNotificationRevoke(fakeEvent as any));
        if (path.endsWith("/notifications/preferences")) return await toJsonResponse(postApiNotificationPreferences(fakeEvent as any));
        if (path.endsWith("/notifications/test")) return await toJsonResponse(postApiNotificationTest(fakeEvent as any));
        if (path.endsWith("/notifications/cron/reminders")) return await toJsonResponse(postApiNotificationReminders(fakeEvent as any));

        return new Response(JSON.stringify({ error: "API_ROUTE_NOT_FOUND" }), { status: 404 });
      }
    }
  }
} as any);
