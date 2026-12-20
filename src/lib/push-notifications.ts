// Amman Distributors Client-Side Web Push & PWA Management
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

export function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export interface PushSupportStatus {
  supported: boolean;
  serviceWorkerSupported: boolean;
  pushSupported: boolean;
  notificationSupported: boolean;
  permission: NotificationPermission;
  isStandalone: boolean;
  isIos: boolean;
}

export function checkPushSupport(): PushSupportStatus {
  if (typeof window === "undefined") {
    return {
      supported: false,
      serviceWorkerSupported: false,
      pushSupported: false,
      notificationSupported: false,
      permission: "default",
      isStandalone: false,
      isIos: false,
    };
  }

  const serviceWorkerSupported = "serviceWorker" in navigator;
  const pushSupported = "PushManager" in window;
  const notificationSupported = "Notification" in window;
  const isStandalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as any).standalone === true;

  const userAgent = window.navigator.userAgent.toLowerCase();
  const isIos = /iphone|ipad|ipod/.test(userAgent);

  const permission: NotificationPermission = notificationSupported
    ? Notification.permission
    : "denied";

  const supported = serviceWorkerSupported && pushSupported && notificationSupported;

  return {
    supported,
    serviceWorkerSupported,
    pushSupported,
    notificationSupported,
    permission,
    isStandalone,
    isIos,
  };
}

/**
 * Register the Service Worker safely
 */
export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
    return null;
  }

  try {
    const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
    await navigator.serviceWorker.ready;
    return reg;
  } catch (err) {
    console.warn("Failed to register Service Worker:", err);
    return null;
  }
}

/**
 * Helper to get the API base URL
 */
function getApiUrl(path: string): string {
  const base = import.meta.env["VITE_API_URL"] || "";
  return `${base}${path}`;
}

/**
 * Obtain VAPID Public Key from environment or fallback endpoint
 */
export async function getVapidPublicKey(): Promise<string> {
  const envKey = import.meta.env["VITE_VAPID_PUBLIC_KEY"];
  if (envKey && envKey.trim().length > 10) {
    return envKey.trim();
  }

  try {
    const res = await fetch(getApiUrl("/api/notifications/vapid-public-key"));
    if (res.ok) {
      const data = await res.json();
      if (data.publicKey) return data.publicKey;
    }
  } catch (err) {
    console.warn("Could not fetch VAPID key from backend:", err);
  }

  // Known fallback key for this deployment
  return "BFHJtdXXMcovrU0TWuctbTJHUGy3VStzZGF_WhLvn2b7J1WW-0czuqcveLGr2T1d3Ikkbrn6KvzA6UH5AbScf_Q";
}

/**
 * Friendly device label generator
 */
export function getFriendlyDeviceLabel(): { deviceLabel: string; platform: string } {
  const ua = window.navigator.userAgent;
  let platform = "desktop";
  let os = "Desktop";

  if (/Android/i.test(ua)) {
    platform = "android";
    os = "Android Phone";
  } else if (/iPhone|iPad|iPod/i.test(ua)) {
    platform = "ios";
    os = "iPhone/iPad";
  } else if (/Windows/i.test(ua)) {
    os = "Windows PC";
  } else if (/Macintosh|Mac OS X/i.test(ua)) {
    os = "Mac";
  } else if (/Linux/i.test(ua)) {
    os = "Linux PC";
  }

  let browser = "Browser";
  if (/Chrome/i.test(ua) && !/Edge|OPR/i.test(ua)) browser = "Chrome";
  else if (/Safari/i.test(ua) && !/Chrome/i.test(ua)) browser = "Safari";
  else if (/Firefox/i.test(ua)) browser = "Firefox";
  else if (/Edg/i.test(ua)) browser = "Edge";

  const isStandalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as any).standalone === true;

  const mode = isStandalone ? " (Installed PWA)" : "";
  const deviceLabel = `${os} · ${browser}${mode}`;

  return { deviceLabel, platform };
}

/**
 * Subscribe current device to Web Push and associate with authenticated userId
 */
export async function subscribeDeviceToPush(userId: string): Promise<{
  success: boolean;
  permission: NotificationPermission;
  error?: string;
  subscription?: PushSubscription;
}> {
  const support = checkPushSupport();

  if (!support.notificationSupported || !support.pushSupported) {
    return {
      success: false,
      permission: "denied",
      error: "Web Push notifications are not supported on this browser or platform.",
    };
  }

  // Request browser permission explicitly
  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    return {
      success: false,
      permission,
      error:
        permission === "denied"
          ? "Notification permission was blocked in browser settings. Please enable notifications in site settings."
          : "Notification permission was dismissed.",
    };
  }

  // Ensure service worker is registered & ready
  const registration = await registerServiceWorker();
  if (!registration) {
    return {
      success: false,
      permission,
      error: "Failed to initialize Service Worker.",
    };
  }

  try {
    const vapidKey = await getVapidPublicKey();
    const applicationServerKey = urlBase64ToUint8Array(vapidKey);

    // Subscribe to push manager
    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: applicationServerKey as any,
    });

    const subJson = subscription.toJSON();
    const { deviceLabel, platform } = getFriendlyDeviceLabel();

    // Register subscription with server
    const response = await fetch(getApiUrl("/api/notifications/subscribe"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId,
        subscription: {
          endpoint: subJson.endpoint,
          keys: subJson.keys,
        },
        deviceLabel,
        platform,
        userAgent: window.navigator.userAgent.slice(0, 250),
      }),
    });

    if (!response.ok) {
      throw new Error(`Server returned HTTP ${response.status}`);
    }

    // Save notification preference enabled flag locally
    localStorage.setItem("amman_push_enabled", "true");

    return {
      success: true,
      permission: "granted",
      subscription,
    };
  } catch (err: any) {
    console.error("Subscription error:", err);
    return {
      success: false,
      permission: "granted",
      error: err.message || "Failed to register subscription with server.",
    };
  }
}

/**
 * Get active subscription if one exists
 */
export async function getExistingSubscription(): Promise<PushSubscription | null> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
    return null;
  }
  try {
    const reg = await navigator.serviceWorker.ready;
    return await reg.pushManager.getSubscription();
  } catch {
    return null;
  }
}

/**
 * Revoke push subscription on this device and on server
 */
export async function unsubscribeDeviceFromPush(userId: string): Promise<boolean> {
  try {
    const sub = await getExistingSubscription();
    if (sub) {
      await fetch(getApiUrl("/api/notifications/revoke"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId,
          endpoint: sub.endpoint,
        }),
      }).catch(console.error);

      await sub.unsubscribe();
    }
    localStorage.removeItem("amman_push_enabled");
    return true;
  } catch (err) {
    console.error("Unsubscribe error:", err);
    return false;
  }
}

/**
 * In-app Notification Centre API Methods
 */
export async function fetchUserNotifications(userId: string) {
  const res = await fetch(getApiUrl(`/api/notifications?userId=${encodeURIComponent(userId)}`));
  if (!res.ok) throw new Error("Failed to fetch notifications");
  return await res.json();
}

export async function markNotificationAsRead(notificationId: string, userId: string) {
  const res = await fetch(getApiUrl("/api/notifications/read"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ notificationId, userId }),
  });
  return await res.json();
}

export async function markAllNotificationsAsRead(userId: string) {
  const res = await fetch(getApiUrl("/api/notifications/read-all"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId }),
  });
  return await res.json();
}

export async function fetchUserDevices(userId: string) {
  const res = await fetch(getApiUrl(`/api/notifications/devices?userId=${encodeURIComponent(userId)}`));
  if (!res.ok) throw new Error("Failed to fetch devices");
  return await res.json();
}

export async function revokeDeviceSubscription(subscriptionId: string, userId: string) {
  const res = await fetch(getApiUrl("/api/notifications/revoke"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ subscriptionId, userId }),
  });
  return await res.json();
}

export async function fetchNotificationPreferences(userId: string) {
  const res = await fetch(
    getApiUrl(`/api/notifications/preferences?userId=${encodeURIComponent(userId)}`)
  );
  if (!res.ok) throw new Error("Failed to fetch notification preferences");
  return await res.json();
}

export async function updateNotificationPreferences(userId: string, preferences: any) {
  const res = await fetch(getApiUrl("/api/notifications/preferences"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId, preferences }),
  });
  return await res.json();
}

export async function triggerTestPushNotification(userId: string) {
  const res = await fetch(getApiUrl("/api/notifications/test"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId }),
  });
  if (!res.ok) throw new Error("Server error sending test notification");
  return await res.json();
}
