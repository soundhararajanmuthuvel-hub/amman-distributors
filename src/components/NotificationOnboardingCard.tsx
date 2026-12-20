import { useState, useEffect } from "react";
import { Bell, BellOff, X, CheckCircle2, AlertCircle, Smartphone } from "lucide-react";
import { useStore } from "@/lib/store";
import { useLang } from "@/lib/i18n";
import { checkPushSupport, subscribeDeviceToPush, getExistingSubscription } from "@/lib/push-notifications";

export function NotificationOnboardingCard() {
  const { state } = useStore();
  const { lang } = useLang();
  const userId = state.session?.salesmanId || "admin";

  const [dismissed, setDismissed] = useState(true);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<"idle" | "granted" | "denied" | "unsupported">("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    // Only evaluate on client
    if (typeof window === "undefined") return;

    const support = checkPushSupport();
    if (!support.supported) {
      // If notifications not supported, don't show the card
      return;
    }

    if (support.permission === "granted") {
      // Check if we already have an active subscription
      getExistingSubscription().then((sub) => {
        if (!sub) {
          // Permission granted but not yet subscribed on this device
          const wasDismissed = localStorage.getItem("amman_notif_card_dismissed");
          if (!wasDismissed) {
            setDismissed(false);
          }
        }
      });
      return;
    }

    if (support.permission === "denied") {
      setStatus("denied");
      return;
    }

    // Permission is "default"
    const wasDismissed = localStorage.getItem("amman_notif_card_dismissed");
    if (!wasDismissed) {
      setDismissed(false);
    }
  }, []);

  const handleEnableClick = async () => {
    setLoading(true);
    setErrorMessage(null);

    const result = await subscribeDeviceToPush(userId);

    setLoading(false);

    if (result.success) {
      setStatus("granted");
      setTimeout(() => {
        setDismissed(true);
      }, 3500);
    } else {
      if (result.permission === "denied") {
        setStatus("denied");
      }
      setErrorMessage(result.error || "Could not complete notification setup.");
    }
  };

  const handleDismiss = () => {
    setDismissed(true);
    localStorage.setItem("amman_notif_card_dismissed", "true");
  };

  if (dismissed) {
    return null;
  }

  return (
    <div className="fixed bottom-20 left-4 right-4 z-40 mx-auto max-w-md animate-in fade-in slide-in-from-bottom-5 duration-300 lg:bottom-6 lg:right-6 lg:left-auto">
      <div className="relative overflow-hidden rounded-2xl border border-primary/30 bg-card p-4 shadow-2xl backdrop-blur-xl">
        {/* Close Button */}
        <button
          type="button"
          onClick={handleDismiss}
          className="absolute right-3 top-3 rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground transition"
          aria-label="Dismiss"
        >
          <X className="size-4" />
        </button>

        {status === "granted" ? (
          <div className="flex items-center gap-3 py-1">
            <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-emerald-500/15 text-emerald-600">
              <CheckCircle2 className="size-6" />
            </div>
            <div>
              <p className="text-sm font-bold text-foreground">
                {lang === "ta" ? "அறிவிப்புகள் இயக்கப்பட்டது!" : "Notifications Enabled!"}
              </p>
              <p className="text-xs text-muted-foreground">
                {lang === "ta"
                  ? "முக்கியமான வணிக நிகழ்வுகள் உங்கள் தொலைபேசியில் பெறப்படும்."
                  : "You will receive important updates on this device."}
              </p>
            </div>
          </div>
        ) : status === "denied" ? (
          <div className="space-y-2 py-1">
            <div className="flex items-center gap-3">
              <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-destructive/15 text-destructive">
                <BellOff className="size-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-foreground">
                  {lang === "ta" ? "அறிவிப்பு அனுமதி தடுக்கப்பட்டது" : "Notifications Blocked"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {lang === "ta"
                    ? "உலாவி அமைப்புகளில் அனுமதியை மாற்றி மீண்டும் முயற்சிக்கவும்."
                    : "Please unblock notifications in your browser/site settings."}
                </p>
              </div>
            </div>
            <div className="rounded-xl bg-muted/60 p-2.5 text-[11px] text-muted-foreground">
              💡 {lang === "ta"
                ? "முகவரிப்பட்டியில் உள்ள பூட்டு ஐகானை கிளிக் செய்து 'Permissions' -> 'Notifications' -> 'Allow' என மாற்றவும்."
                : "Tap the padlock or site settings icon next to the URL, tap Permissions, and set Notifications to Allow."}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-start gap-3">
              <div className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-md shadow-primary/20">
                <Bell className="size-5 animate-bounce" />
              </div>
              <div className="min-w-0 pr-6">
                <p className="text-sm font-bold text-foreground leading-tight">
                  {lang === "ta" ? "தொலைபேசி அறிவிப்புகளை இயக்கவும்" : "Enable Phone Notifications"}
                </p>
                <p className="text-xs text-muted-foreground mt-1 leading-normal">
                  {lang === "ta"
                    ? "விற்பனை, சரக்கு இருப்பு, வருகை பதிவு, விடுப்பு ஒப்புதல்கள் மற்றும் தினசரி முடிவு பற்றிய முக்கிய தகவல்களைப் பெறுங்கள்."
                    : "Receive important updates about sales, stock, attendance, leave approvals and daily closing."}
                </p>
              </div>
            </div>

            {errorMessage && (
              <div className="flex items-center gap-2 rounded-xl bg-destructive/10 p-2 text-xs text-destructive">
                <AlertCircle className="size-4 shrink-0" />
                <span className="truncate">{errorMessage}</span>
              </div>
            )}

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleEnableClick}
                disabled={loading}
                className="flex-1 rounded-xl bg-primary px-3 py-2 text-xs font-bold text-primary-foreground shadow-sm transition hover:bg-primary/90 active:scale-95 disabled:opacity-50"
              >
                {loading
                  ? (lang === "ta" ? "இயக்கப்படுகிறது..." : "Enabling...")
                  : (lang === "ta" ? "அறிவிப்புகளை இயக்கு" : "Enable Notifications")}
              </button>
              <button
                type="button"
                onClick={handleDismiss}
                className="rounded-xl border border-border px-3 py-2 text-xs font-semibold text-muted-foreground hover:bg-muted hover:text-foreground transition active:scale-95"
              >
                {lang === "ta" ? "இப்போது வேண்டாம்" : "Not Now"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
