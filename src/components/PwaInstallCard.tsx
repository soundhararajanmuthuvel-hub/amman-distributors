import { useState, useEffect } from "react";
import { Download, CheckCircle2, Share, HelpCircle, Smartphone } from "lucide-react";
import { useLang } from "@/lib/i18n";
import { Card } from "@/components/kit";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function PwaInstallCard() {
  const { lang } = useLang();
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [showIosInstructions, setShowIosInstructions] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // Check if installed
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as any).standalone === true;
    setIsInstalled(isStandalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIos(/iphone|ipad|ipod/.test(ua));

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    });

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === "accepted") {
        setIsInstalled(true);
        setDeferredPrompt(null);
      }
    } else if (isIos) {
      setShowIosInstructions(!showIosInstructions);
    }
  };

  if (isInstalled) {
    return (
      <Card className="flex items-center justify-between p-4 bg-emerald-500/5 border-emerald-500/20">
        <div className="flex items-center gap-3">
          <div className="grid size-10 place-items-center rounded-xl bg-emerald-500/15 text-emerald-600">
            <CheckCircle2 className="size-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-foreground">
              {lang === "ta" ? "செயலி நிறுவப்பட்டுள்ளது" : "Amman Distributors Installed"}
            </p>
            <p className="text-xs text-muted-foreground">
              {lang === "ta"
                ? "உங்கள் முதன்மை திரையில் இருந்து நேரடியாக அணுகலாம்."
                : "Running as standalone mobile app with push notification capability."}
            </p>
          </div>
        </div>
        <span className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-bold text-emerald-700">
          Installed
        </span>
      </Card>
    );
  }

  return (
    <Card className="space-y-3 p-4 border-primary/20 bg-primary/5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground shadow-sm">
            <Smartphone className="size-5" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-foreground truncate">
              {lang === "ta" ? "செயலியை நிறுவவும்" : "Install Amman Distributors"}
            </p>
            <p className="text-xs text-muted-foreground truncate">
              {lang === "ta"
                ? "வேகமான அணுகல் மற்றும் நேரடி தொலைபேசி அறிவிப்புகள்"
                : "Add to home screen for real-time mobile push notifications"}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleInstallClick}
          className="shrink-0 flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-primary-foreground shadow-sm transition hover:bg-primary/90 active:scale-95"
        >
          <Download className="size-3.5" />
          <span>{lang === "ta" ? "நிறுவு" : "Install App"}</span>
        </button>
      </div>

      {/* iOS Safari Instructions */}
      {(showIosInstructions || (isIos && !deferredPrompt)) && (
        <div className="rounded-xl border border-primary/20 bg-card p-3 text-xs text-foreground space-y-1.5 animate-in fade-in duration-200">
          <div className="flex items-center gap-2 font-bold text-primary">
            <Share className="size-4" />
            <span>Apple iOS Safari Instructions:</span>
          </div>
          <ol className="list-decimal pl-5 space-y-1 text-muted-foreground">
            <li>
              Tap the <strong>Share</strong> button (box with upward arrow) at the bottom of Safari.
            </li>
            <li>
              Scroll down and tap <strong>Add to Home Screen</strong>.
            </li>
            <li>
              Open the installed app from your Home Screen to enable Web Push notifications (requires iOS 16.4+).
            </li>
          </ol>
        </div>
      )}

      {/* Desktop/Android fallback instructions if no native prompt */}
      {!deferredPrompt && !isIos && (
        <div className="flex items-center gap-2 text-xs text-muted-foreground pt-1">
          <HelpCircle className="size-3.5 shrink-0 text-primary" />
          <span>
            {lang === "ta"
              ? "Chrome அல்லது Edge உலாவி முகவரிப்பட்டியில் உள்ள Install ஐகானை கிளிக் செய்யவும்."
              : "Tip: Look for the install icon in your browser's address bar to install on Desktop or Android."}
          </span>
        </div>
      )}
    </Card>
  );
}
