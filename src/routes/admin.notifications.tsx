import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import {
  Bell,
  BellRing,
  Smartphone,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  RotateCcw,
  Send,
  Trash2,
  Volume2,
  Moon,
  Clock,
  Sparkles,
  ExternalLink,
  Info,
  Check,
  Layers,
  Filter,
} from "lucide-react";
import { useStore } from "@/lib/store";
import { useLang } from "@/lib/i18n";
import { Card, SectionTitle, Btn, useConfirm } from "@/components/kit";
import { PwaInstallCard } from "@/components/PwaInstallCard";
import {
  checkPushSupport,
  getVapidPublicKey,
  getExistingSubscription,
  subscribeDeviceToPush,
  unsubscribeDeviceFromPush,
  fetchUserNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  fetchUserDevices,
  revokeDeviceSubscription,
  fetchNotificationPreferences,
  updateNotificationPreferences,
  triggerTestPushNotification,
  DEFAULT_NOTIFICATION_CATEGORIES,
} from "@/lib/push-notifications";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/notifications")({
  component: AdminNotificationsPage,
});

export function AdminNotificationsPage() {
  const { state } = useStore();
  const { lang } = useLang();
  const navigate = useNavigate();
  const { confirm, confirmNode } = useConfirm();

  const userId = state.session?.salesmanId || "admin";
  const userRole = state.session?.role || "admin";

  const [activeTab, setActiveTab] = useState<"centre" | "prefs" | "devices" | "diag">("centre");

  // Notifications state
  const [notificationsList, setNotificationsList] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loadingNotifs, setLoadingNotifs] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");

  // Preferences state
  const [prefs, setPrefs] = useState({
    enabled: true,
    categories: { ...DEFAULT_NOTIFICATION_CATEGORIES },
    quietHoursEnabled: false,
    quietHoursStart: "22:00",
    quietHoursEnd: "06:00",
    soundEnabled: true,
    vibrationEnabled: true,
  });
  const [savingPrefs, setSavingPrefs] = useState(false);

  // Devices state
  const [devices, setDevices] = useState<any[]>([]);
  const [currentSub, setCurrentSub] = useState<PushSubscription | null>(null);
  const [isSubscribedCurrent, setIsSubscribedCurrent] = useState(false);
  const [subscribing, setSubscribing] = useState(false);

  // Diagnostics state
  const [diagnostics, setDiagnostics] = useState({
    manifestDetected: false,
    serviceWorkerRegistered: false,
    pushSupported: false,
    notificationSupported: false,
    permission: "default" as NotificationPermission,
    vapidKeyAvailable: false,
    deviceSubscribed: false,
    serverConnection: false,
  });
  const [testingPush, setTestingPush] = useState(false);
  const [testResult, setTestResult] = useState<any | null>(null);

  // Load initial data
  const loadData = async () => {
    try {
      setLoadingNotifs(true);

      // 1. Fetch user notifications
      const notifsData = await fetchUserNotifications(userId);
      setNotificationsList(notifsData.notifications || []);
      setUnreadCount(notifsData.unreadCount || 0);

      // 2. Fetch user preferences
      const prefsData = await fetchNotificationPreferences(userId);
      if (prefsData) setPrefs(prefsData);

      // 3. Fetch registered devices
      const devicesData = await fetchUserDevices(userId);
      setDevices(devicesData || []);

      // 4. Check current browser subscription
      const sub = await getExistingSubscription();
      setCurrentSub(sub);
      setIsSubscribedCurrent(Boolean(sub));

      // 5. Run diagnostics checks
      const pushSupport = checkPushSupport();
      const vapidKey = await getVapidPublicKey();

      let manifestOk = false;
      try {
        const mRes = await fetch("/manifest.webmanifest");
        manifestOk = mRes.ok;
      } catch {
        manifestOk = false;
      }

      setDiagnostics({
        manifestDetected: manifestOk,
        serviceWorkerRegistered: "serviceWorker" in navigator && Boolean(navigator.serviceWorker.controller),
        pushSupported: pushSupport.pushSupported,
        notificationSupported: pushSupport.notificationSupported,
        permission: pushSupport.permission,
        vapidKeyAvailable: Boolean(vapidKey && vapidKey.length > 20),
        deviceSubscribed: Boolean(sub),
        serverConnection: true,
      });
    } catch (err) {
      console.error("Error loading notification dashboard:", err);
    } finally {
      setLoadingNotifs(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [userId]);

  // Tab 1: Notification Centre actions
  const handleMarkRead = async (id: string) => {
    try {
      await markNotificationAsRead(id, userId);
      setNotificationsList((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read: true } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
      toast.success("Marked as read");
    } catch {
      toast.error("Failed to update status");
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await markAllNotificationsAsRead(userId);
      setNotificationsList((prev) => prev.map((n) => ({ ...n, read: true })));
      setUnreadCount(0);
      toast.success("All notifications marked as read");
    } catch {
      toast.error("Failed to mark all as read");
    }
  };

  // Tab 2: Save Preferences
  const handleSavePrefs = async () => {
    try {
      setSavingPrefs(true);
      await updateNotificationPreferences(userId, prefs);
      toast.success("Notification preferences saved successfully");
    } catch {
      toast.error("Failed to save preferences");
    } finally {
      setSavingPrefs(false);
    }
  };

  const toggleCategory = (catKey: string) => {
    setPrefs((prev) => ({
      ...prev,
      categories: {
        ...prev.categories,
        [catKey]: !prev.categories[catKey as keyof typeof DEFAULT_NOTIFICATION_CATEGORIES],
      },
    }));
  };

  // Tab 3: Device Subscription & Revoke
  const handleToggleCurrentDevice = async () => {
    setSubscribing(true);
    if (isSubscribedCurrent) {
      const ok = await unsubscribeDeviceFromPush(userId);
      if (ok) {
        setIsSubscribedCurrent(false);
        setCurrentSub(null);
        toast.success("Device unsubscribed from push notifications");
        await loadData();
      } else {
        toast.error("Failed to unsubscribe");
      }
    } else {
      const res = await subscribeDeviceToPush(userId);
      if (res.success) {
        setIsSubscribedCurrent(true);
        setCurrentSub(res.subscription || null);
        toast.success("Push notifications successfully enabled on this device!");
        await loadData();
      } else {
        toast.error(res.error || "Failed to subscribe device");
      }
    }
    setSubscribing(false);
  };

  const handleRevokeDevice = (deviceId: string, label: string) => {
    confirm(
      lang === "ta" ? "சாதனத்தை நீக்கவா?" : "Revoke Device?",
      `${label} will no longer receive push notifications.`,
      async () => {
        try {
          await revokeDeviceSubscription(deviceId, userId);
          setDevices((prev) => prev.filter((d) => d.id !== deviceId));
          toast.success("Device access revoked");
          await loadData();
        } catch {
          toast.error("Failed to revoke device");
        }
      }
    );
  };

  // Tab 4: Real Web Push Test
  const handleSendTestNotification = async () => {
    try {
      setTestingPush(true);
      setTestResult(null);

      // Verify prerequisite checks first
      if (diagnostics.permission !== "granted") {
        toast.error("Notification permission is not granted. Please click 'Enable' first.");
        setTestingPush(false);
        return;
      }

      if (!isSubscribedCurrent) {
        toast.error("Device is not subscribed yet. Please click 'Subscribe Device' first.");
        setTestingPush(false);
        return;
      }

      const result = await triggerTestPushNotification(userId);
      setTestResult(result);

      if (result.success && result.pushDispatched > 0) {
        toast.success("Push notification dispatched to device gateway!");
      } else if (result.success && result.pushDispatched === 0) {
        toast.warning("Notification recorded in database, but no active device push endpoints responded.");
      } else {
        toast.error("Push delivery failed: " + (result.reason || "Unknown error"));
      }
      await loadData();
    } catch (err: any) {
      toast.error(err.message || "Failed to trigger test push");
    } finally {
      setTestingPush(false);
    }
  };

  const filteredNotifications = notificationsList.filter((n) => {
    if (categoryFilter === "ALL") return true;
    if (categoryFilter === "UNREAD") return !n.read;
    return n.type === categoryFilter.toLowerCase();
  });

  return (
    <div className="space-y-4">
      {/* PWA Install Promotion Card */}
      <PwaInstallCard />

      {/* Tabs Header */}
      <div className="flex items-center gap-1.5 overflow-x-auto rounded-2xl border border-border bg-card p-1.5 shadow-sm">
        <button
          type="button"
          onClick={() => setActiveTab("centre")}
          className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition whitespace-nowrap ${
            activeTab === "centre"
              ? "bg-primary text-primary-foreground shadow-sm"
              : "text-muted-foreground hover:bg-muted"
          }`}
        >
          <Bell className="size-4" />
          <span>{lang === "ta" ? "அறிவிப்பு மையம்" : "Notification Centre"}</span>
          {unreadCount > 0 && (
            <span className={`rounded-full px-1.5 py-0.2 text-[10px] font-black ${
              activeTab === "centre" ? "bg-white text-primary" : "bg-destructive text-white"
            }`}>
              {unreadCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("prefs")}
          className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition whitespace-nowrap ${
            activeTab === "prefs"
              ? "bg-primary text-primary-foreground shadow-sm"
              : "text-muted-foreground hover:bg-muted"
          }`}
        >
          <Volume2 className="size-4" />
          <span>{lang === "ta" ? "விருப்பங்கள்" : "Preferences"}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("devices")}
          className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition whitespace-nowrap ${
            activeTab === "devices"
              ? "bg-primary text-primary-foreground shadow-sm"
              : "text-muted-foreground hover:bg-muted"
          }`}
        >
          <Smartphone className="size-4" />
          <span>{lang === "ta" ? "சாதனங்கள்" : "My Devices"}</span>
          <span className="rounded-full bg-muted px-1.5 py-0.2 text-[10px] text-muted-foreground">
            {devices.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("diag")}
          className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition whitespace-nowrap ${
            activeTab === "diag"
              ? "bg-primary text-primary-foreground shadow-sm"
              : "text-muted-foreground hover:bg-muted"
          }`}
        >
          <ShieldCheck className="size-4" />
          <span>{lang === "ta" ? "சோதனை & நிலை" : "Diagnostics & Test"}</span>
        </button>
      </div>

      {/* TAB 1: NOTIFICATION CENTRE */}
      {activeTab === "centre" && (
        <div className="space-y-4 animate-in fade-in duration-200">
          {/* Action & Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto text-xs font-semibold">
              {["ALL", "UNREAD", "SALES", "STOCK", "ATTENDANCE", "DUTY", "CLOSING"].map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setCategoryFilter(f)}
                  className={`rounded-xl px-3 py-1.5 transition ${
                    categoryFilter === f
                      ? "bg-primary text-primary-foreground font-bold shadow-sm"
                      : "bg-muted/60 text-muted-foreground hover:bg-muted"
                  }`}
                >
                  {f === "ALL"
                    ? lang === "ta" ? "அனைத்தும்" : "All"
                    : f === "UNREAD"
                      ? lang === "ta" ? "படிக்காதவை" : "Unread"
                      : f}
                </button>
              ))}
            </div>

            {unreadCount > 0 && (
              <Btn size="sm" variant="outline" onClick={handleMarkAllRead}>
                <Check className="size-3.5 mr-1" />
                {lang === "ta" ? "அனைத்தையும் படித்ததாக குறி" : "Mark All Read"}
              </Btn>
            )}
          </div>

          {/* Notifications Card List */}
          {filteredNotifications.length === 0 ? (
            <Card className="p-12 text-center">
              <Bell className="mx-auto size-12 text-muted-foreground/30 mb-3" />
              <p className="text-base font-bold text-foreground">
                {lang === "ta" ? "அறிவிப்புகள் எதுவும் இல்லை" : "No Notifications"}
              </p>
              <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
                {lang === "ta"
                  ? "விற்பனை, கொள்முதல் பில், சரக்கு இருப்பு மற்றும் வருகை பதிவு தகவல்கள் இங்கு பதிவாகும்."
                  : "All system alerts, supervisor escalations, and route sales events will be listed here."}
              </p>
            </Card>
          ) : (
            <div className="space-y-2">
              {filteredNotifications.map((n) => (
                <Card
                  key={n.id}
                  className={`flex items-start justify-between gap-3 p-4 transition hover:border-primary/40 ${
                    !n.read ? "border-l-4 border-l-primary bg-primary/5" : ""
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-bold uppercase text-muted-foreground">
                        {n.type}
                      </span>
                      {n.priority === "urgent" && (
                        <span className="rounded bg-destructive/15 px-1.5 py-0.5 text-[10px] font-bold text-destructive">
                          URGENT
                        </span>
                      )}
                      <p className={`text-sm font-bold ${!n.read ? "text-foreground" : "text-muted-foreground"}`}>
                        {n.title}
                      </p>
                    </div>

                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {n.body || n.message}
                    </p>

                    <div className="flex items-center gap-3 pt-1 text-[11px] text-muted-foreground">
                      <span>{new Date(n.createdAt).toLocaleString()}</span>
                      {n.targetUrl && (
                        <button
                          type="button"
                          onClick={() => navigate({ to: n.targetUrl })}
                          className="font-bold text-primary inline-flex items-center gap-1 hover:underline"
                        >
                          View page <ExternalLink className="size-3" />
                        </button>
                      )}
                    </div>
                  </div>

                  {!n.read && (
                    <button
                      type="button"
                      onClick={() => handleMarkRead(n.id)}
                      className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition"
                      title="Mark as read"
                    >
                      <Check className="size-4" />
                    </button>
                  )}
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: NOTIFICATION PREFERENCES */}
      {activeTab === "prefs" && (
        <div className="space-y-4 animate-in fade-in duration-200">
          {/* Master Toggle */}
          <Card className="flex items-center justify-between p-4 bg-muted/30">
            <div>
              <p className="font-bold text-foreground text-sm">
                {lang === "ta" ? "அனைத்து அறிவிப்புகளையும் இயக்கு" : "Enable Push Notifications"}
              </p>
              <p className="text-xs text-muted-foreground">
                {lang === "ta"
                  ? "முக்கிய பாதுகாப்பு மற்றும் வணிக அறிவிப்புகள் தவிர மற்றவைகளை கட்டுப்படுத்தவும்"
                  : "Master control for phone and browser push alerts"}
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={prefs.enabled}
                onChange={(e) => setPrefs({ ...prefs, enabled: e.target.checked })}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-muted peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
            </label>
          </Card>

          {/* Categories Grid */}
          <SectionTitle>
            {lang === "ta" ? "அறிவிப்பு வகைகள்" : "Notification Categories"}
          </SectionTitle>
          <Card className="divide-y divide-border">
            {[
              { key: "sales", label: "Sales & New Invoices", desc: "Significant sales receipts and route totals" },
              { key: "collections", label: "Customer Collections & Dues", desc: "Payments received and overdue customer reminders" },
              { key: "stock", label: "Stock & Low-Stock Alerts", desc: "Godown reorder alerts and salesman stock loads" },
              { key: "purchase", label: "Purchase & Supplier Price Changes", desc: "Confirmed supplier bills and price increase alerts" },
              { key: "attendance", label: "Staff Attendance & Check-In", desc: "Morning check-in reminders and staff availability" },
              { key: "leave", label: "Leave Requests & Approvals", desc: "Staff leave applications requiring review" },
              { key: "duty", label: "Absence-Based Temporary Duty", desc: "Route coverage duty assignments and 2-person escalations" },
              { key: "returns", label: "Route Returns", desc: "Unsold stock and damaged product returns" },
              { key: "closing", label: "Daily Closing & Discrepancies", desc: "Day closing reminders and cash/stock variance alerts" },
              { key: "security", label: "Security & Backup Alerts", desc: "System backups, data restore, and audit warnings (Required)" },
            ].map((cat) => (
              <div key={cat.key} className="flex items-center justify-between p-3.5">
                <div className="min-w-0 pr-4">
                  <p className="text-xs font-bold text-foreground">{cat.label}</p>
                  <p className="text-[11px] text-muted-foreground">{cat.desc}</p>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean((prefs.categories as any)[cat.key])}
                  disabled={cat.key === "security"}
                  onChange={() => toggleCategory(cat.key)}
                  className="size-4 rounded border-border text-primary focus:ring-primary"
                />
              </div>
            ))}
          </Card>

          {/* Quiet Hours */}
          <SectionTitle>
            {lang === "ta" ? "அமைதியான நேரம் (Quiet Hours)" : "Quiet Hours"}
          </SectionTitle>
          <Card className="space-y-3 p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Moon className="size-5 text-indigo-600" />
                <div>
                  <p className="text-xs font-bold text-foreground">
                    {lang === "ta" ? "அமைதியான நேரத்தை இயக்கு" : "Enable Quiet Hours"}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Do not send non-critical sound/push during these hours
                  </p>
                </div>
              </div>
              <input
                type="checkbox"
                checked={prefs.quietHoursEnabled}
                onChange={(e) => setPrefs({ ...prefs, quietHoursEnabled: e.target.checked })}
                className="size-4 rounded border-border text-primary focus:ring-primary"
              />
            </div>

            {prefs.quietHoursEnabled && (
              <div className="grid grid-cols-2 gap-3 pt-2">
                <div>
                  <label className="text-xs font-bold text-muted-foreground">Start Time</label>
                  <input
                    type="time"
                    value={prefs.quietHoursStart}
                    onChange={(e) => setPrefs({ ...prefs, quietHoursStart: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-border bg-card px-3 py-2 text-xs font-semibold text-foreground"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-muted-foreground">End Time</label>
                  <input
                    type="time"
                    value={prefs.quietHoursEnd}
                    onChange={(e) => setPrefs({ ...prefs, quietHoursEnd: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-border bg-card px-3 py-2 text-xs font-semibold text-foreground"
                  />
                </div>
              </div>
            )}
          </Card>

          {/* Sound & Vibration */}
          <SectionTitle>
            {lang === "ta" ? "ஒலி மற்றும் அதிர்வு" : "Sound & Vibration"}
          </SectionTitle>
          <Card className="divide-y divide-border">
            <div className="flex items-center justify-between p-3.5">
              <div>
                <p className="text-xs font-bold text-foreground">Play Notification Sound</p>
                <p className="text-[11px] text-muted-foreground">Sound on incoming business alert</p>
              </div>
              <input
                type="checkbox"
                checked={prefs.soundEnabled}
                onChange={(e) => setPrefs({ ...prefs, soundEnabled: e.target.checked })}
                className="size-4 rounded border-border text-primary"
              />
            </div>
            <div className="flex items-center justify-between p-3.5">
              <div>
                <p className="text-xs font-bold text-foreground">Vibrate Device</p>
                <p className="text-[11px] text-muted-foreground">Distinct vibration for urgent duty alerts</p>
              </div>
              <input
                type="checkbox"
                checked={prefs.vibrationEnabled}
                onChange={(e) => setPrefs({ ...prefs, vibrationEnabled: e.target.checked })}
                className="size-4 rounded border-border text-primary"
              />
            </div>
          </Card>

          <Btn className="w-full" disabled={savingPrefs} onClick={handleSavePrefs}>
            {savingPrefs ? "Saving..." : "Save Preferences"}
          </Btn>
        </div>
      )}

      {/* TAB 3: MY NOTIFICATION DEVICES */}
      {activeTab === "devices" && (
        <div className="space-y-4 animate-in fade-in duration-200">
          {/* Current Device Status */}
          <Card className="flex items-center justify-between p-4 bg-primary/5 border-primary/20">
            <div className="flex items-center gap-3">
              <div className="grid size-11 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-sm">
                <Smartphone className="size-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-foreground">This Device</p>
                <p className="text-xs text-muted-foreground">
                  Status:{" "}
                  <strong className={isSubscribedCurrent ? "text-emerald-600" : "text-amber-600"}>
                    {isSubscribedCurrent ? "Active & Receiving Push" : "Not Subscribed"}
                  </strong>
                </p>
              </div>
            </div>

            <Btn
              size="sm"
              variant={isSubscribedCurrent ? "outline" : "primary"}
              disabled={subscribing}
              onClick={handleToggleCurrentDevice}
            >
              {subscribing
                ? "Processing..."
                : isSubscribedCurrent
                  ? "Unsubscribe Device"
                  : "Subscribe This Device"}
            </Btn>
          </Card>

          <SectionTitle>
            {lang === "ta" ? "பதிவு செய்யப்பட்ட சாதனங்கள்" : "Registered Push Devices"}
          </SectionTitle>

          {devices.length === 0 ? (
            <Card className="p-8 text-center">
              <Smartphone className="mx-auto size-10 text-muted-foreground/30 mb-2" />
              <p className="text-sm font-bold text-foreground">No devices registered</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Subscribe your Android phone or desktop browser to receive push notifications.
              </p>
            </Card>
          ) : (
            <div className="space-y-2">
              {devices.map((d) => (
                <Card key={d.id} className="flex items-center justify-between p-4">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-bold text-foreground">{d.deviceLabel}</p>
                      <span className="rounded bg-muted px-1.5 py-0.2 text-[10px] font-bold text-muted-foreground uppercase">
                        {d.platform}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Registered: {new Date(d.createdAt).toLocaleDateString()} · Last seen:{" "}
                      {new Date(d.lastSeenAt).toLocaleDateString()}
                    </p>
                    {d.lastDeliveryStatus && (
                      <p className="text-[11px] text-emerald-600 font-semibold">
                        Delivery status: {d.lastDeliveryStatus}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleRevokeDevice(d.id, d.deviceLabel)}
                    className="rounded-xl border border-destructive/20 p-2 text-destructive hover:bg-destructive/10 transition"
                    title="Revoke device"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: DIAGNOSTICS & REAL TEST NOTIFICATION */}
      {activeTab === "diag" && (
        <div className="space-y-4 animate-in fade-in duration-200">
          <Card className="p-4 bg-muted/20 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-bold text-foreground text-sm">System Diagnostics Checklist</p>
                <p className="text-xs text-muted-foreground">
                  Validates all standards-compliant PWA and Web Push requirements
                </p>
              </div>
              <Btn size="sm" variant="outline" onClick={loadData}>
                <RotateCcw className="size-3.5 mr-1" /> Re-check
              </Btn>
            </div>

            <div className="divide-y divide-border/60 text-xs font-semibold">
              <div className="flex items-center justify-between py-2">
                <span>PWA Manifest detected (manifest.webmanifest)</span>
                {diagnostics.manifestDetected ? (
                  <span className="text-emerald-600 flex items-center gap-1 font-bold">
                    <CheckCircle2 className="size-4" /> Valid
                  </span>
                ) : (
                  <span className="text-destructive flex items-center gap-1 font-bold">
                    <XCircle className="size-4" /> Missing
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between py-2">
                <span>Service Worker active (/sw.js)</span>
                {diagnostics.serviceWorkerRegistered ? (
                  <span className="text-emerald-600 flex items-center gap-1 font-bold">
                    <CheckCircle2 className="size-4" /> Registered & Active
                  </span>
                ) : (
                  <span className="text-amber-600 flex items-center gap-1 font-bold">
                    <AlertTriangle className="size-4" /> Waiting / Refresh Needed
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between py-2">
                <span>Push API supported</span>
                {diagnostics.pushSupported ? (
                  <span className="text-emerald-600 flex items-center gap-1 font-bold">
                    <CheckCircle2 className="size-4" /> Supported
                  </span>
                ) : (
                  <span className="text-destructive flex items-center gap-1 font-bold">
                    <XCircle className="size-4" /> Unsupported
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between py-2">
                <span>Notification API supported</span>
                {diagnostics.notificationSupported ? (
                  <span className="text-emerald-600 flex items-center gap-1 font-bold">
                    <CheckCircle2 className="size-4" /> Supported
                  </span>
                ) : (
                  <span className="text-destructive flex items-center gap-1 font-bold">
                    <XCircle className="size-4" /> Unsupported
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between py-2">
                <span>Browser Notification Permission</span>
                <span className={`font-bold ${
                  diagnostics.permission === "granted"
                    ? "text-emerald-600"
                    : diagnostics.permission === "denied"
                      ? "text-destructive"
                      : "text-amber-600"
                }`}>
                  {diagnostics.permission.toUpperCase()}
                </span>
              </div>

              <div className="flex items-center justify-between py-2">
                <span>VAPID Public Key loaded</span>
                {diagnostics.vapidKeyAvailable ? (
                  <span className="text-emerald-600 flex items-center gap-1 font-bold">
                    <CheckCircle2 className="size-4" /> Ready
                  </span>
                ) : (
                  <span className="text-destructive flex items-center gap-1 font-bold">
                    <XCircle className="size-4" /> Missing VAPID
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between py-2">
                <span>Device Subscription Registered with MySQL</span>
                {diagnostics.deviceSubscribed ? (
                  <span className="text-emerald-600 flex items-center gap-1 font-bold">
                    <CheckCircle2 className="size-4" /> Active ({devices.length} device{devices.length === 1 ? "" : "s"})
                  </span>
                ) : (
                  <span className="text-amber-600 flex items-center gap-1 font-bold">
                    <AlertTriangle className="size-4" /> Not Subscribed
                  </span>
                )}
              </div>
            </div>
          </Card>

          {/* Real Test Trigger */}
          <Card className="p-4 border-primary/20 space-y-3">
            <div>
              <p className="font-bold text-foreground text-sm">Send Real Web Push Test</p>
              <p className="text-xs text-muted-foreground">
                Triggers a real backend push notification event delivered directly to your device via Web Push Gateway.
              </p>
            </div>

            <Btn
              className="w-full"
              disabled={testingPush}
              onClick={handleSendTestNotification}
            >
              <Send className="size-4 mr-2" />
              {testingPush ? "Sending Real Web Push..." : "Send Test Notification"}
            </Btn>

            {testResult && (
              <div className="rounded-xl border border-border bg-card p-3 text-xs space-y-1 font-mono">
                <p className="font-bold text-foreground font-sans">Execution Result:</p>
                <pre className="text-[11px] text-muted-foreground overflow-x-auto">
                  {JSON.stringify(testResult, null, 2)}
                </pre>
              </div>
            )}
          </Card>
        </div>
      )}

      {confirmNode}
    </div>
  );
}
