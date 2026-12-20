import webpush from "web-push";
import { db } from "../db";
import {
  notifications,
  pushSubscriptions,
  notificationPreferences,
  users,
  attendance,
  temporaryDutyAssignments,
  temporaryDutyMembers,
  salesmanStock,
} from "../db/schema";
import { eq, and, sql, desc, isNull, inArray } from "drizzle-orm";

let webPushInitialized = false;

export function initWebPush(): boolean {
  if (webPushInitialized) return true;

  const publicKey = process.env["VAPID_PUBLIC_KEY"] || process.env["VITE_VAPID_PUBLIC_KEY"];
  const privateKey = process.env["VAPID_PRIVATE_KEY"];
  const subject = process.env["VAPID_SUBJECT"] || "mailto:admin@ammandistributors.com";

  if (!publicKey || !privateKey) {
    console.warn("[WebPush] VAPID keys not fully configured in environment.");
    return false;
  }

  try {
    webpush.setVapidDetails(subject, publicKey, privateKey);
    webPushInitialized = true;
    console.log("[WebPush] VAPID successfully initialized with subject:", subject);
    return true;
  } catch (err: any) {
    console.error("[WebPush] Initialization error:", err.message);
    return false;
  }
}

// Default notification preferences categories
export const DEFAULT_NOTIFICATION_CATEGORIES = {
  sales: true,
  collections: true,
  stock: true,
  purchase: true,
  attendance: true,
  leave: true,
  duty: true,
  returns: true,
  closing: true,
  security: true,
};

export type NotificationCategory = keyof typeof DEFAULT_NOTIFICATION_CATEGORIES;

export interface SendNotificationParams {
  companyId?: string | undefined;
  recipientUserId?: string | null | undefined;
  recipientRole?: ("admin" | "supervisor" | "salesman" | "superadmin" | "owner" | "all") | undefined;
  type: NotificationCategory | string;
  title: string;
  body: string;
  targetUrl?: string | undefined;
  entityType?: string | undefined;
  entityId?: string | undefined;
  eventKey?: string | undefined;
  priority?: ("normal" | "high" | "urgent") | undefined;
  cooldownMinutes?: number | undefined;
}

/**
 * Check if current server time falls within configured quiet hours (e.g. 22:00 to 06:00)
 */
function isWithinQuietHours(startStr: string, endStr: string): boolean {
  try {
    const now = new Date();
    const currentMins = now.getHours() * 60 + now.getMinutes();

    const startParts = startStr.split(":");
    const endParts = endStr.split(":");
    const sh = Number(startParts[0] ?? 0);
    const sm = Number(startParts[1] ?? 0);
    const eh = Number(endParts[0] ?? 0);
    const em = Number(endParts[1] ?? 0);
    const startMins = sh * 60 + sm;
    const endMins = eh * 60 + em;

    if (startMins <= endMins) {
      // Normal range e.g. 13:00 to 15:00
      return currentMins >= startMins && currentMins < endMins;
    } else {
      // Overnight range e.g. 22:00 to 06:00
      return currentMins >= startMins || currentMins < endMins;
    }
  } catch {
    return false;
  }
}

/**
 * Send notification to eligible user(s), saving to database and dispatching Web Push
 */
export async function sendNotificationService(params: SendNotificationParams) {
  if (!db) {
    console.warn("[NotificationService] Database not available.");
    return { success: false, reason: "DB_UNAVAILABLE" };
  }

  const {
    companyId = "amman_distributors",
    recipientUserId,
    recipientRole,
    type,
    title,
    body,
    targetUrl = "/",
    entityType,
    entityId,
    eventKey,
    priority = "normal",
    cooldownMinutes = 30,
  } = params;

  // 1. Deduplication / Cooldown Check
  if (eventKey) {
    const cutoff = new Date(Date.now() - cooldownMinutes * 60 * 1000);
    const existing = await db
      .select({ id: notifications.id, createdAt: notifications.createdAt })
      .from(notifications)
      .where(and(eq(notifications.eventKey, eventKey), sql`${notifications.createdAt} >= ${cutoff}`))
      .limit(1);

    if (existing.length > 0) {
      console.log(`[NotificationService] Event '${eventKey}' skipped due to active cooldown window.`);
      return { success: true, skipped: true, reason: "COOLDOWN_ACTIVE" };
    }
  }

  // 2. Resolve Target Recipients
  let targetUserIds: string[] = [];

  if (recipientUserId) {
    targetUserIds = [recipientUserId];
  } else if (recipientRole && recipientRole !== "all") {
    let queryRoles = [recipientRole];
    if (recipientRole === "admin" || recipientRole === "owner" || recipientRole === "superadmin") {
      queryRoles = ["admin"]; // In users schema, role is admin, supervisor, salesman
    }

    const matchedUsers = await db
      .select({ id: users.id })
      .from(users)
      .where(and(inArray(users.role, queryRoles as any), eq(users.active, true)));

    targetUserIds = matchedUsers.map((u) => u.id);
  } else {
    // All active users
    const allUsers = await db.select({ id: users.id }).from(users).where(eq(users.active, true));
    targetUserIds = allUsers.map((u) => u.id);
  }

  if (targetUserIds.length === 0) {
    console.log("[NotificationService] No eligible recipients found for:", { recipientUserId, recipientRole });
    return { success: true, count: 0 };
  }

  initWebPush();

  let notificationsCreated = 0;
  let pushDispatched = 0;
  let pushFailed = 0;
  let pushExpired = 0;

  for (const userId of targetUserIds) {
    // 3. Check User Notification Preferences
    const prefRows = await db
      .select()
      .from(notificationPreferences)
      .where(eq(notificationPreferences.userId, userId))
      .limit(1);

    const userPrefs = prefRows[0];
    let allowPush = true;

    if (userPrefs) {
      if (!userPrefs.enabled) {
        allowPush = false;
      }

      // Check category toggle
      if (userPrefs.categories && typeof userPrefs.categories === "object") {
        const catMap = userPrefs.categories as Record<string, boolean>;
        if (catMap[type] === false && priority !== "urgent") {
          allowPush = false;
        }
      }

      // Check Quiet Hours (unless urgent priority)
      if (userPrefs.quietHoursEnabled && priority !== "urgent") {
        const start = userPrefs.quietHoursStart || "22:00";
        const end = userPrefs.quietHoursEnd || "06:00";
        if (isWithinQuietHours(start, end)) {
          allowPush = false;
        }
      }
    }

    // 4. Insert notification into MySQL
    const notifId = `notif_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    await db.insert(notifications).values({
      id: notifId,
      companyId,
      recipientUserId: userId,
      type,
      title,
      message: body.slice(0, 500),
      body,
      targetUrl,
      entityType,
      entityId,
      eventKey,
      priority,
      read: false,
    });
    notificationsCreated++;

    // 5. Send Web Push to Active Subscriptions
    if (allowPush && webPushInitialized) {
      const activeSubs = await db
        .select()
        .from(pushSubscriptions)
        .where(and(eq(pushSubscriptions.userId, userId), isNull(pushSubscriptions.revokedAt)));

      for (const sub of activeSubs) {
        const pushPayload = JSON.stringify({
          id: notifId,
          title,
          body,
          targetUrl,
          category: type,
          priority,
          timestamp: Date.now(),
        });

        const pushSubscriptionObj = {
          endpoint: sub.endpoint,
          keys: {
            p256dh: sub.p256dh,
            auth: sub.auth,
          },
        };

        try {
          await webpush.sendNotification(pushSubscriptionObj, pushPayload, {
            TTL: priority === "urgent" ? 86400 : 3600, // 24h for urgent, 1h for normal
            urgency: priority === "urgent" || priority === "high" ? "high" : "normal",
          });

          pushDispatched++;

          await db
            .update(pushSubscriptions)
            .set({
              lastDeliveryAt: new Date(),
              lastDeliveryStatus: "DELIVERED_TO_GATEWAY",
              lastSeenAt: new Date(),
            })
            .where(eq(pushSubscriptions.id, sub.id));
        } catch (err: any) {
          const statusCode = err.statusCode || 0;
          console.warn(`[WebPush] Delivery failure for subscription ${sub.id}:`, statusCode, err.message);

          if (statusCode === 404 || statusCode === 410) {
            // Subscription has expired or been unsubscribed on device
            pushExpired++;
            await db
              .update(pushSubscriptions)
              .set({
                revokedAt: new Date(),
                lastDeliveryStatus: "EXPIRED_GONE",
              })
              .where(eq(pushSubscriptions.id, sub.id));
          } else {
            pushFailed++;
            await db
              .update(pushSubscriptions)
              .set({
                lastDeliveryStatus: `FAILED_${statusCode || "NETWORK"}`,
              })
              .where(eq(pushSubscriptions.id, sub.id));
          }
        }
      }
    }
  }

  return {
    success: true,
    notificationsCreated,
    pushDispatched,
    pushFailed,
    pushExpired,
  };
}

/**
 * Get notifications for a specific user (including unread count)
 */
export async function getNotificationsService(userId: string, limit = 50) {
  if (!db) return { notifications: [], unreadCount: 0 };

  const rows = await db
    .select()
    .from(notifications)
    .where(
      sql`${notifications.recipientUserId} = ${userId} OR ${notifications.recipientUserId} IS NULL`
    )
    .orderBy(desc(notifications.createdAt))
    .limit(limit);

  const unreadRows = await db
    .select({ count: sql<number>`count(*)` })
    .from(notifications)
    .where(
      and(
        sql`${notifications.recipientUserId} = ${userId} OR ${notifications.recipientUserId} IS NULL`,
        eq(notifications.read, false)
      )
    );

  const unreadCount = Number(unreadRows[0]?.count || 0);

  return {
    notifications: rows.map((r) => ({
      id: r.id,
      recipientUserId: r.recipientUserId,
      type: r.type,
      title: r.title,
      message: r.message,
      body: r.body,
      targetUrl: r.targetUrl || "/",
      entityType: r.entityType,
      entityId: r.entityId,
      priority: r.priority,
      read: Boolean(r.read),
      readAt: r.readAt,
      createdAt: r.createdAt,
    })),
    unreadCount,
  };
}

/**
 * Mark a single notification as read
 */
export async function markNotificationReadService(notificationId: string, userId: string) {
  if (!db) return { success: false };

  await db
    .update(notifications)
    .set({ read: true, readAt: new Date() })
    .where(
      and(
        eq(notifications.id, notificationId),
        sql`${notifications.recipientUserId} = ${userId} OR ${notifications.recipientUserId} IS NULL`
      )
    );

  return { success: true };
}

/**
 * Mark all notifications as read for a user
 */
export async function markAllNotificationsReadService(userId: string) {
  if (!db) return { success: false };

  await db
    .update(notifications)
    .set({ read: true, readAt: new Date() })
    .where(
      and(
        sql`${notifications.recipientUserId} = ${userId} OR ${notifications.recipientUserId} IS NULL`,
        eq(notifications.read, false)
      )
    );

  return { success: true };
}

/**
 * Register or update a device Web Push subscription
 */
export async function registerPushSubscriptionService(params: {
  userId: string;
  subscription: {
    endpoint: string;
    keys: {
      p256dh: string;
      auth: string;
    };
  };
  deviceLabel?: string;
  platform?: string;
  userAgent?: string;
}) {
  if (!db) throw new Error("DATABASE_DISCONNECTED");

  const { userId, subscription, deviceLabel, platform, userAgent } = params;

  if (!subscription?.endpoint || !subscription?.keys?.p256dh || !subscription?.keys?.auth) {
    throw new Error("INVALID_SUBSCRIPTION_OBJECT");
  }

  // Look for existing subscription by endpoint
  const existing = await db
    .select()
    .from(pushSubscriptions)
    .where(eq(pushSubscriptions.endpoint, subscription.endpoint))
    .limit(1);

  if (existing.length > 0 && existing[0]) {
    // Re-activate and associate with this user
    await db
      .update(pushSubscriptions)
      .set({
        userId,
        p256dh: subscription.keys.p256dh,
        auth: subscription.keys.auth,
        deviceLabel: deviceLabel || existing[0].deviceLabel,
        platform: platform || existing[0].platform,
        userAgent: userAgent || existing[0].userAgent,
        revokedAt: null,
        lastSeenAt: new Date(),
      })
      .where(eq(pushSubscriptions.id, existing[0].id));

    return { success: true, subscriptionId: existing[0].id, action: "UPDATED" };
  } else {
    const id = `sub_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    await db.insert(pushSubscriptions).values({
      id,
      userId,
      endpoint: subscription.endpoint,
      p256dh: subscription.keys.p256dh,
      auth: subscription.keys.auth,
      deviceLabel: deviceLabel || "Browser Device",
      platform: platform || "web",
      userAgent: userAgent || null,
      createdAt: new Date(),
      lastSeenAt: new Date(),
      revokedAt: null,
    });

    return { success: true, subscriptionId: id, action: "CREATED" };
  }
}

/**
 * Revoke/unregister a push subscription
 */
export async function revokePushSubscriptionService(params: {
  userId: string;
  subscriptionId?: string;
  endpoint?: string;
}) {
  if (!db) throw new Error("DATABASE_DISCONNECTED");

  const { userId, subscriptionId, endpoint } = params;

  let query = db.update(pushSubscriptions).set({ revokedAt: new Date() });

  if (subscriptionId) {
    await query.where(
      and(eq(pushSubscriptions.id, subscriptionId), eq(pushSubscriptions.userId, userId))
    );
  } else if (endpoint) {
    await query.where(
      and(eq(pushSubscriptions.endpoint, endpoint), eq(pushSubscriptions.userId, userId))
    );
  }

  return { success: true };
}

/**
 * List all active registered devices for a user
 */
export async function getUserPushDevicesService(userId: string) {
  if (!db) return [];

  const rows = await db
    .select({
      id: pushSubscriptions.id,
      deviceLabel: pushSubscriptions.deviceLabel,
      platform: pushSubscriptions.platform,
      createdAt: pushSubscriptions.createdAt,
      lastSeenAt: pushSubscriptions.lastSeenAt,
      lastDeliveryAt: pushSubscriptions.lastDeliveryAt,
      lastDeliveryStatus: pushSubscriptions.lastDeliveryStatus,
    })
    .from(pushSubscriptions)
    .where(and(eq(pushSubscriptions.userId, userId), isNull(pushSubscriptions.revokedAt)))
    .orderBy(desc(pushSubscriptions.lastSeenAt));

  return rows;
}

/**
 * Get notification preferences for user
 */
export async function getNotificationPreferencesService(userId: string) {
  if (!db) {
    return {
      enabled: true,
      categories: DEFAULT_NOTIFICATION_CATEGORIES,
      quietHoursEnabled: false,
      quietHoursStart: "22:00",
      quietHoursEnd: "06:00",
      soundEnabled: true,
      vibrationEnabled: true,
    };
  }

  const rows = await db
    .select()
    .from(notificationPreferences)
    .where(eq(notificationPreferences.userId, userId))
    .limit(1);

  if (rows.length === 0 || !rows[0]) {
    return {
      enabled: true,
      categories: DEFAULT_NOTIFICATION_CATEGORIES,
      quietHoursEnabled: false,
      quietHoursStart: "22:00",
      quietHoursEnd: "06:00",
      soundEnabled: true,
      vibrationEnabled: true,
    };
  }

  const p = rows[0];
  return {
    enabled: Boolean(p.enabled),
    categories: { ...DEFAULT_NOTIFICATION_CATEGORIES, ...((p.categories as any) || {}) },
    quietHoursEnabled: Boolean(p.quietHoursEnabled),
    quietHoursStart: p.quietHoursStart || "22:00",
    quietHoursEnd: p.quietHoursEnd || "06:00",
    soundEnabled: Boolean(p.soundEnabled),
    vibrationEnabled: Boolean(p.vibrationEnabled),
  };
}

/**
 * Update user notification preferences
 */
export async function updateNotificationPreferencesService(
  userId: string,
  prefs: {
    enabled?: boolean;
    categories?: Record<string, boolean>;
    quietHoursEnabled?: boolean;
    quietHoursStart?: string;
    quietHoursEnd?: string;
    soundEnabled?: boolean;
    vibrationEnabled?: boolean;
  }
) {
  if (!db) throw new Error("DATABASE_DISCONNECTED");

  const existing = await db
    .select()
    .from(notificationPreferences)
    .where(eq(notificationPreferences.userId, userId))
    .limit(1);

  if (existing.length > 0 && existing[0]) {
    await db
      .update(notificationPreferences)
      .set({
        enabled: prefs.enabled !== undefined ? prefs.enabled : existing[0].enabled,
        categories: prefs.categories ? prefs.categories : existing[0].categories,
        quietHoursEnabled:
          prefs.quietHoursEnabled !== undefined
            ? prefs.quietHoursEnabled
            : existing[0].quietHoursEnabled,
        quietHoursStart: prefs.quietHoursStart || existing[0].quietHoursStart,
        quietHoursEnd: prefs.quietHoursEnd || existing[0].quietHoursEnd,
        soundEnabled: prefs.soundEnabled !== undefined ? prefs.soundEnabled : existing[0].soundEnabled,
        vibrationEnabled:
          prefs.vibrationEnabled !== undefined
            ? prefs.vibrationEnabled
            : existing[0].vibrationEnabled,
      })
      .where(eq(notificationPreferences.id, existing[0].id));
  } else {
    await db.insert(notificationPreferences).values({
      id: `pref_${userId}`,
      userId,
      enabled: prefs.enabled !== undefined ? prefs.enabled : true,
      categories: prefs.categories || DEFAULT_NOTIFICATION_CATEGORIES,
      quietHoursEnabled: prefs.quietHoursEnabled || false,
      quietHoursStart: prefs.quietHoursStart || "22:00",
      quietHoursEnd: prefs.quietHoursEnd || "06:00",
      soundEnabled: prefs.soundEnabled !== undefined ? prefs.soundEnabled : true,
      vibrationEnabled: prefs.vibrationEnabled !== undefined ? prefs.vibrationEnabled : true,
    });
  }

  return await getNotificationPreferencesService(userId);
}

/**
 * Send a real test push notification to user's registered devices
 */
export async function sendTestNotificationService(userId: string) {
  const result = await sendNotificationService({
    recipientUserId: userId,
    type: "info",
    title: "🔔 Amman Distributors Test Notification",
    body: `Real Web Push test delivered successfully to your device at ${new Date().toLocaleTimeString()}!`,
    targetUrl: "/admin",
    priority: "high",
    eventKey: `test_${userId}_${Date.now()}`,
    cooldownMinutes: 0,
  });

  return result;
}

/**
 * Scheduled reminders (Attendance, Day Closing, Pending Duty Reminders)
 */
export async function runScheduledRemindersService(secret?: string) {
  const expectedSecret = process.env["NOTIFICATION_CRON_SECRET"] || "amman_dist_cron_secret_2026";
  if (secret !== expectedSecret) {
    throw new Error("UNAUTHORIZED_CRON_SECRET");
  }

  const todayStr = new Date().toISOString().slice(0, 10);
  const hour = new Date().getHours();
  const results = {
    attendanceReminders: 0,
    closingReminders: 0,
    dutyReminders: 0,
  };

  if (!db) return results;

  // 1. Morning Attendance Reminder (Between 6:00 AM and 10:00 AM)
  if (hour >= 6 && hour <= 10) {
    const salesmen = await db
      .select({ id: users.id, name: users.name })
      .from(users)
      .where(and(eq(users.role, "salesman"), eq(users.active, true)));

    for (const sm of salesmen) {
      const att = await db
        .select()
        .from(attendance)
        .where(and(eq(attendance.userId, sm.id), eq(attendance.date, new Date(todayStr))))
        .limit(1);

      if (att.length === 0) {
        await sendNotificationService({
          recipientUserId: sm.id,
          type: "attendance",
          title: "⏰ Morning Attendance Reminder",
          body: `Good morning ${sm.name}, please mark your attendance to receive today's route stock allocation.`,
          targetUrl: "/field",
          priority: "high",
          eventKey: `att_reminder_${sm.id}_${todayStr}`,
          cooldownMinutes: 180,
        });
        results.attendanceReminders++;
      }
    }
  }

  // 2. Evening Closing Reminder (Between 4:00 PM and 10:00 PM)
  if (hour >= 16 && hour <= 22) {
    // Check salesmen with stock in hand
    const openStocks = await db
      .select({ salesmanId: salesmanStock.salesmanId, qty: salesmanStock.quantity })
      .from(salesmanStock)
      .where(sql`${salesmanStock.quantity} > 0`);

    const uniqueSalesmenWithStock = [...new Set(openStocks.map((s) => s.salesmanId))];

    for (const smId of uniqueSalesmenWithStock) {
      await sendNotificationService({
        recipientUserId: smId,
        type: "closing",
        title: "📦 Evening Day Closing Reminder",
        body: "Please submit your closing stock count, route returns and cash collections for the day.",
        targetUrl: "/field/more",
        priority: "high",
        eventKey: `close_reminder_${smId}_${todayStr}`,
        cooldownMinutes: 180,
      });
      results.closingReminders++;
    }
  }

  // 3. Pending Duty Acceptance Reminder
  const pendingDuty = await db
    .select()
    .from(temporaryDutyAssignments)
    .where(
      and(
        eq(temporaryDutyAssignments.businessDate, new Date(todayStr)),
        sql`${temporaryDutyAssignments.status} IN ('PENDING_ASSIGNMENT', 'PENDING_TWO_PERSON_ASSIGNMENT', 'FIRST_PERSON_ACCEPTED')`
      )
    );

  for (const duty of pendingDuty) {
    if (duty.status === "FIRST_PERSON_ACCEPTED") {
      // Find senior management users who have NOT yet accepted
      const acceptedMembers = await db
        .select({ userId: temporaryDutyMembers.userId })
        .from(temporaryDutyMembers)
        .where(eq(temporaryDutyMembers.assignmentId, duty.id));
      const acceptedUserIds = acceptedMembers.map((m) => m.userId);

      const eligibleAdmins = await db
        .select({ id: users.id })
        .from(users)
        .where(and(eq(users.role, "admin"), eq(users.active, true)));

      for (const adm of eligibleAdmins) {
        if (!acceptedUserIds.includes(adm.id)) {
          await sendNotificationService({
            recipientUserId: adm.id,
            type: "duty",
            title: "🚨 Pending Second Manager Duty Acceptance",
            body: "First manager has accepted temporary duty coverage. Second senior manager confirmation is urgently required.",
            targetUrl: "/admin/duty",
            priority: "urgent",
            eventKey: `duty_pending_second_${duty.id}`,
            cooldownMinutes: 60,
          });
          results.dutyReminders++;
        }
      }
    } else {
      await sendNotificationService({
        recipientRole: "admin",
        type: "duty",
        title: "🚨 Pending Temporary Duty Acceptance",
        body: `Staffing backup assignment (${duty.assignmentType}) is currently pending acceptance.`,
        targetUrl: "/admin/duty",
        priority: "urgent",
        eventKey: `duty_pending_${duty.id}`,
        cooldownMinutes: 60,
      });
      results.dutyReminders++;
    }
  }

  return results;
}
