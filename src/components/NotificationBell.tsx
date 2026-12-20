import { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  Bell,
  Check,
  CheckCheck,
  Settings,
  ExternalLink,
  Info,
  AlertTriangle,
  Package,
  ShoppingCart,
  UserCheck,
  ShieldAlert,
  CalendarCheck,
  X,
} from "lucide-react";
import { useStore } from "@/lib/store";
import { useLang } from "@/lib/i18n";
import {
  fetchUserNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
} from "@/lib/push-notifications";

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  body?: string;
  targetUrl: string;
  priority?: "normal" | "high" | "urgent";
  read: boolean;
  createdAt: string;
}

export function NotificationBell() {
  const { state } = useStore();
  const { lang } = useLang();
  const navigate = useNavigate();
  const userId = state.session?.salesmanId || "admin";

  const [isOpen, setIsOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<"all" | "unread" | "urgent">("all");
  const containerRef = useRef<HTMLDivElement>(null);

  const loadNotifications = async () => {
    try {
      const data = await fetchUserNotifications(userId);
      if (data && Array.isArray(data.notifications)) {
        setItems(data.notifications);
        setUnreadCount(data.unreadCount || 0);
      }
    } catch {
      // Silently fail if offline or database disconnected
    }
  };

  useEffect(() => {
    loadNotifications();
    // Refresh periodically
    const interval = setInterval(loadNotifications, 25000);

    const handleFocus = () => loadNotifications();
    window.addEventListener("focus", handleFocus);

    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", handleFocus);
    };
  }, [userId]);

  // Handle click outside to close dropdown
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  const handleMarkAsRead = async (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    try {
      await markNotificationAsRead(id, userId);
      setItems((prev) =>
        prev.map((item) => (item.id === id ? { ...item, read: true } : item))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch (err) {
      console.error(err);
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      setLoading(true);
      await markAllNotificationsAsRead(userId);
      setItems((prev) => prev.map((item) => ({ ...item, read: true })));
      setUnreadCount(0);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleItemClick = async (item: NotificationItem) => {
    if (!item.read) {
      await handleMarkAsRead(item.id);
    }
    setIsOpen(false);
    if (item.targetUrl && item.targetUrl.startsWith("/")) {
      navigate({ to: item.targetUrl as any });
    }
  };

  const getCategoryIcon = (type: string, priority?: string) => {
    if (priority === "urgent") {
      return <AlertTriangle className="size-4 text-destructive" />;
    }
    switch (type) {
      case "sales":
        return <ShoppingCart className="size-4 text-emerald-600" />;
      case "stock":
        return <Package className="size-4 text-blue-600" />;
      case "attendance":
      case "leave":
        return <UserCheck className="size-4 text-amber-600" />;
      case "duty":
        return <ShieldAlert className="size-4 text-purple-600" />;
      case "closing":
        return <CalendarCheck className="size-4 text-indigo-600" />;
      default:
        return <Info className="size-4 text-primary" />;
    }
  };

  const formatTimeAgo = (dateStr: string) => {
    try {
      const diffMs = Date.now() - new Date(dateStr).getTime();
      const diffMins = Math.floor(diffMs / 60000);
      if (diffMins < 1) return lang === "ta" ? "இப்போது" : "Just now";
      if (diffMins < 60) return `${diffMins}m ${lang === "ta" ? "முன்" : "ago"}`;
      const diffHours = Math.floor(diffMins / 60);
      if (diffHours < 24) return `${diffHours}h ${lang === "ta" ? "முன்" : "ago"}`;
      const diffDays = Math.floor(diffHours / 24);
      return `${diffDays}d ${lang === "ta" ? "முன்" : "ago"}`;
    } catch {
      return "";
    }
  };

  const filteredItems = items.filter((item) => {
    if (filter === "unread") return !item.read;
    if (filter === "urgent") return item.priority === "urgent" || item.priority === "high";
    return true;
  });

  return (
    <div className="relative" ref={containerRef}>
      {/* Bell Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="relative grid size-9 place-items-center rounded-full border border-border bg-card text-foreground shadow-sm transition hover:bg-muted active:scale-95"
        aria-label="Notifications"
        title={lang === "ta" ? "அறிவிப்புகள்" : "Notifications"}
      >
        <Bell className="size-4 text-foreground" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex size-5 items-center justify-center rounded-full bg-destructive text-[10px] font-black text-destructive-foreground shadow-sm animate-pulse">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown Panel */}
      {isOpen && (
        <div className="fixed inset-x-3 top-16 z-50 mx-auto max-w-sm rounded-2xl border border-border bg-card shadow-2xl backdrop-blur-lg sm:absolute sm:inset-auto sm:right-0 sm:top-11 sm:w-96 animate-in fade-in zoom-in-95 duration-200">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="font-bold text-foreground text-sm">
                {lang === "ta" ? "அறிவிப்புகள்" : "Notifications"}
              </span>
              {unreadCount > 0 && (
                <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-bold text-primary">
                  {unreadCount} {lang === "ta" ? "புதியவை" : "new"}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllAsRead}
                  disabled={loading}
                  className="rounded-lg px-2 py-1 text-xs font-semibold text-muted-foreground hover:bg-muted hover:text-foreground transition"
                  title="Mark all as read"
                >
                  <CheckCheck className="size-3.5 inline mr-1" />
                  {lang === "ta" ? "படித்ததாக குறி" : "Read all"}
                </button>
              )}
              <Link
                to="/admin/more"
                onClick={() => setIsOpen(false)}
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition"
                title="Notification Settings"
              >
                <Settings className="size-4" />
              </Link>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition"
              >
                <X className="size-4" />
              </button>
            </div>
          </div>

          {/* Filter Pills */}
          <div className="flex items-center gap-1 border-b border-border bg-muted/30 px-3 py-1.5 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setFilter("all")}
              className={`rounded-lg px-2.5 py-1 transition ${
                filter === "all" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
              }`}
            >
              {lang === "ta" ? "அனைத்தும்" : "All"} ({items.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter("unread")}
              className={`rounded-lg px-2.5 py-1 transition ${
                filter === "unread" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
              }`}
            >
              {lang === "ta" ? "படிக்காதவை" : "Unread"} ({unreadCount})
            </button>
            <button
              type="button"
              onClick={() => setFilter("urgent")}
              className={`rounded-lg px-2.5 py-1 transition ${
                filter === "urgent" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
              }`}
            >
              {lang === "ta" ? "முக்கியமானவை" : "Priority"}
            </button>
          </div>

          {/* Notifications List */}
          <div className="max-h-80 overflow-y-auto divide-y divide-border/60">
            {filteredItems.length === 0 ? (
              <div className="p-8 text-center">
                <Bell className="mx-auto size-8 text-muted-foreground/40 mb-2" />
                <p className="text-sm font-semibold text-foreground">
                  {lang === "ta" ? "அறிவிப்புகள் ஏதுமில்லை" : "No notifications yet"}
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {lang === "ta"
                    ? "வணிக நிகழ்வுகள் மற்றும் நினைவூட்டல்கள் இங்கு தோன்றும்."
                    : "Business alerts and reminders will appear here."}
                </p>
              </div>
            ) : (
              filteredItems.map((item) => (
                <div
                  key={item.id}
                  onClick={() => handleItemClick(item)}
                  className={`group relative flex items-start gap-3 p-3.5 text-left transition cursor-pointer hover:bg-muted/50 ${
                    !item.read ? "bg-primary/5" : ""
                  }`}
                >
                  {/* Category icon */}
                  <div
                    className={`grid size-8 shrink-0 place-items-center rounded-xl ${
                      item.priority === "urgent"
                        ? "bg-destructive/15 text-destructive"
                        : "bg-muted text-foreground"
                    }`}
                  >
                    {getCategoryIcon(item.type, item.priority)}
                  </div>

                  {/* Body text */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <p
                        className={`truncate text-xs font-bold ${
                          !item.read ? "text-foreground" : "text-muted-foreground"
                        }`}
                      >
                        {item.title}
                      </p>
                      <span className="shrink-0 text-[10px] text-muted-foreground">
                        {formatTimeAgo(item.createdAt)}
                      </span>
                    </div>

                    <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                      {item.message}
                    </p>

                    <div className="mt-1 flex items-center gap-2">
                      <span className="inline-block rounded bg-muted px-1.5 py-0.2 text-[9px] font-bold uppercase text-muted-foreground">
                        {item.type}
                      </span>
                      {item.targetUrl && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-primary">
                          View details <ExternalLink className="size-2.5" />
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Mark as read tick */}
                  {!item.read && (
                    <button
                      type="button"
                      onClick={(e) => handleMarkAsRead(item.id, e)}
                      title="Mark as read"
                      className="shrink-0 p-1 rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                    >
                      <Check className="size-3.5" />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>

          {/* Footer */}
          <div className="border-t border-border bg-muted/20 px-4 py-2.5 text-center">
            <Link
              to="/admin/more"
              onClick={() => setIsOpen(false)}
              className="text-xs font-bold text-primary hover:underline"
            >
              {lang === "ta"
                ? "அறிவிப்பு அமைப்புகள் & சாதனங்களை நிர்வகி"
                : "Manage Notification Settings & Devices →"}
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
