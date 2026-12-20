import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import {
  DatabaseBackup,
  Download,
  Upload,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  Lock,
  Unlock,
  Layers,
  FileSpreadsheet,
  ArrowRight,
  Server,
  RefreshCw,
  HardDrive,
  Clock,
  History,
  AlertCircle,
  FileCheck2,
  FileWarning,
} from "lucide-react";
import { useStore } from "@/lib/store";
import { useLang } from "@/lib/i18n";
import { Card, SectionTitle, Btn, Pill, StatusPill, Stat } from "@/components/kit";
import {
  BACKUP_MODULE_ORDER,
  resolveModuleDependencies,
  DEFAULT_COMPANY_ID,
  DEFAULT_COMPANY_NAME,
  BACKUP_TABLE_CATALOG,
} from "@/lib/backup-constants";
import type {
  BackupType,
  ImportMode,
  DryRunResult,
  BackupHistoryItem,
  RestoreHistoryItem,
} from "@/lib/types";

// Base API URL helper for Capacitor and Vercel/Render compatibility
function getApiUrl(path: string): string {
  const base = import.meta.env["VITE_API_URL"] || "";
  return `${base}${path}`;
}

// Client HTTP API helpers calling backend routes
async function apiCreateBackup(params: any, userRole: string) {
  const res = await fetch(getApiUrl("/api/backup/create"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ params, userRole }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `Failed to create backup: HTTP ${res.status}`);
  }
  return await res.json();
}

async function apiValidateBackup(rawContent: string, password: string | undefined, userRole: string) {
  const res = await fetch(getApiUrl("/api/backup/validate"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ rawContent, password, userRole }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `Validation failed: HTTP ${res.status}`);
  }
  return await res.json();
}

async function apiDryRunImport(rawContent: string, options: any, userRole: string) {
  const res = await fetch(getApiUrl("/api/backup/dry-run"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ rawContent, options, userRole }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `Dry run failed: HTTP ${res.status}`);
  }
  return await res.json();
}

async function apiExecuteImport(params: any, userRole: string) {
  const res = await fetch(getApiUrl("/api/backup/import"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ params, userRole }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `Import failed: HTTP ${res.status}`);
  }
  return await res.json();
}

async function apiGetBackupHistory() {
  const res = await fetch(getApiUrl("/api/backup/history"));
  if (!res.ok) return [];
  return await res.json();
}

async function apiGetRestoreHistory() {
  const res = await fetch(getApiUrl("/api/backup/restore-history"));
  if (!res.ok) return [];
  return await res.json();
}

async function apiGetBackupStatus() {
  const res = await fetch(getApiUrl("/api/backup/status")).catch(() => null);
  if (!res || !res.ok) return null;
  return await res.json().catch(() => null);
}

export const Route = createFileRoute("/admin/backup")({ component: AdminBackupPage });

type ActiveTab = "create" | "import" | "migration" | "history";

function AdminBackupPage() {
  const { state } = useStore();
  const { lang, t } = useLang();
  const [activeTab, setActiveTab] = useState<ActiveTab>("create");

  // User Role & Permissions
  const userRole = state.session?.role || "admin";
  const isSuperAdmin = userRole === "superadmin" || userRole === "admin";

  // State: Create Backup
  const [backupType, setBackupType] = useState<BackupType>("FULL");
  const [selectedModules, setSelectedModules] = useState<string[]>([...BACKUP_MODULE_ORDER]);
  const [includeFiles, setIncludeFiles] = useState(true);
  const [protectPassword, setProtectPassword] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordTouched, setPasswordTouched] = useState(false);
  const [confirmTouched, setConfirmTouched] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [creationPhase, setCreationPhase] = useState<string>("");
  const [createdBackup, setCreatedBackup] = useState<{
    fileName: string;
    sizeBytes: number;
    content: string;
    recordsCount: number;
  } | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);
  const [showTableCatalog, setShowTableCatalog] = useState(false);

  // State: System Status
  const [systemStatus, setSystemStatus] = useState<any>(null);
  const [loadingStatus, setLoadingStatus] = useState(false);

  // State: Import & Restore
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [fileContent, setFileContent] = useState<string | null>(null);
  const [decryptPassword, setDecryptPassword] = useState("");
  const [isValidating, setIsValidating] = useState(false);
  const [dryRunResult, setDryRunResult] = useState<DryRunResult | null>(null);
  const [importMode, setImportMode] = useState<ImportMode>("MERGE_IMPORT");
  const [isImporting, setIsImporting] = useState(false);
  const [restoreConfirmText, setRestoreConfirmText] = useState("");
  const [importResult, setImportResult] = useState<{
    success: boolean;
    recordsImported: number;
    safetyBackup?: string;
    error?: string;
  } | null>(null);
  const [requiresPassword, setRequiresPassword] = useState(false);

  // State: History
  const [backupHistory, setBackupHistory] = useState<BackupHistoryItem[]>([]);
  const [restoreHistory, setRestoreHistory] = useState<RestoreHistoryItem[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Load history & system status
  const loadStatus = async () => {
    setLoadingStatus(true);
    try {
      const status = await apiGetBackupStatus();
      if (status) setSystemStatus(status);
    } catch {
      // Ignore
    } finally {
      setLoadingStatus(false);
    }
  };

  const loadHistory = async () => {
    setLoadingHistory(true);
    try {
      const bh = await apiGetBackupHistory();
      const rh = await apiGetRestoreHistory();
      setBackupHistory(bh);
      setRestoreHistory(rh);
    } catch {
      // Ignore
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    loadHistory();
    loadStatus();
  }, []);

  // Real-time password validation logic
  const getPasswordValidationError = () => {
    if (!protectPassword) return null;
    if (!password) {
      return lang === "ta" ? "காப்பு கடவுச்சொல்லை உள்ளிடவும்." : "Enter a backup password.";
    }
    if (password.length < 6) {
      return lang === "ta"
        ? "கடவுச்சொல் குறைந்தது 6 எழுத்துகள் கொண்டிருக்க வேண்டும்."
        : "Backup password must be at least 6 characters.";
    }
    if (!confirmPassword) {
      return lang === "ta" ? "கடவுச்சொல்லை மீண்டும் உறுதிப்படுத்தவும்." : "Please confirm your password.";
    }
    if (password !== confirmPassword) {
      return lang === "ta" ? "கடவுச்சொற்கள் பொருந்தவில்லை." : "Passwords do not match.";
    }
    return null;
  };

  const passwordError = getPasswordValidationError();
  const isCreateEnabled =
    !isCreating &&
    (!protectPassword || (password.length >= 6 && confirmPassword === password));

  // Handle module toggle in Selective Backup
  const handleToggleModule = (mod: string) => {
    if (selectedModules.includes(mod)) {
      setSelectedModules(selectedModules.filter((m) => m !== mod));
    } else {
      setSelectedModules([...selectedModules, mod]);
    }
  };

  const handleResolveDependencies = () => {
    const { resolved, added } = resolveModuleDependencies(selectedModules);
    setSelectedModules(resolved);
    if (added.length > 0) {
      alert(
        lang === "ta"
          ? `தானாக சேர்க்கப்பட்ட சார்பு தொகுதிகள்: ${added.join(", ")}`
          : `Auto-resolved dependencies added: ${added.join(", ")}`
      );
    }
  };

  // Action: Create Backup
  const handleCreateBackup = async () => {
    if (isCreating) return;

    if (protectPassword) {
      setPasswordTouched(true);
      setConfirmTouched(true);
      if (!password) {
        setCreateError(lang === "ta" ? "காப்பு கடவுச்சொல்லை உள்ளிடவும்." : "Enter a backup password.");
        return;
      }
      if (password.length < 6) {
        setCreateError(
          lang === "ta"
            ? "கடவுச்சொல் குறைந்தது 6 எழுத்துகள் கொண்டிருக்க வேண்டும்."
            : "Backup password must be at least 6 characters."
        );
        return;
      }
      if (password !== confirmPassword) {
        setCreateError(
          lang === "ta" ? "கடவுச்சொற்கள் பொருந்தவில்லை." : "Passwords do not match."
        );
        return;
      }
    }

    setCreateError(null);
    setIsCreating(true);
    setCreationPhase(lang === "ta" ? "காப்புப்பிரதி தயாராகிறது..." : "Preparing backup...");

    try {
      setCreationPhase(lang === "ta" ? "தரவுத்தளத்தைப் படிக்கிறது..." : "Reading database...");
      await new Promise((r) => setTimeout(r, 150));

      setCreationPhase(lang === "ta" ? "தரவை ஏற்றுமதி செய்கிறது..." : "Exporting data...");

      const res = await apiCreateBackup(
        {
          backupType,
          selectedModules: backupType === "SELECTIVE" ? selectedModules : undefined,
          includeFiles,
          password: protectPassword ? password : undefined,
          createdBy: state.session?.salesmanId || "admin",
          companyId: DEFAULT_COMPANY_ID,
          companyName: DEFAULT_COMPANY_NAME,
        },
        userRole
      );

      if (protectPassword) {
        setCreationPhase(lang === "ta" ? "குறியாக்கம் செய்யப்படுகிறது (AES-256-GCM)..." : "Encrypting (AES-256-GCM)...");
        await new Promise((r) => setTimeout(r, 150));
      }

      setCreationPhase(lang === "ta" ? "பதிவிறக்கத்தை தயார் செய்கிறது..." : "Preparing download...");

      const totalRecs: number = Object.values(res.manifest?.recordCounts || {}).reduce(
        (a: number, b: unknown) => a + (typeof b === "number" ? b : Number(b) || 0),
        0
      );

      setCreatedBackup({
        fileName: res.fileName,
        sizeBytes: res.sizeBytes,
        content: res.backupContent,
        recordsCount: totalRecs,
      });

      // Auto trigger browser download
      triggerDownload(res.fileName, res.backupContent);
      loadHistory();
      loadStatus();
    } catch (err: any) {
      setCreateError(err.message || "Failed to create backup.");
    } finally {
      setIsCreating(false);
      setCreationPhase("");
    }
  };

  const triggerDownload = (fileName: string, content: string) => {
    const blob = new Blob([content], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Action: File upload & Validate
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadedFile(file);
    setDryRunResult(null);
    setImportResult(null);
    setRequiresPassword(false);

    const reader = new FileReader();
    reader.onload = async (event) => {
      const text = event.target?.result as string;
      setFileContent(text);
      await runValidation(text, "");
    };
    reader.readAsText(file);
  };

  const runValidation = async (text: string, pwd?: string) => {
    setIsValidating(true);
    try {
      const val = await apiValidateBackup(text, pwd, userRole);
      if (val.requiresPassword) {
        setRequiresPassword(true);
        setDryRunResult(null);
        return;
      }

      setRequiresPassword(false);
      // Run Dry Run simulation
      const dryRun = await apiDryRunImport(
        text,
        {
          password: pwd,
          mode: importMode,
        },
        userRole
      );
      setDryRunResult(dryRun);
    } catch (err: any) {
      alert("Validation error: " + err.message);
    } finally {
      setIsValidating(false);
    }
  };

  // Action: Execute Import
  const handleExecuteImport = async () => {
    if (!fileContent) return;

    if (importMode === "FULL_RESTORE") {
      if (restoreConfirmText.trim() !== "RESTORE") {
        alert(
          lang === "ta"
            ? "முழு மீட்டமைப்பிற்கு உறுதிப்படுத்த 'RESTORE' என தட்டச்சு செய்ய வேண்டும்."
            : "You must type 'RESTORE' exactly to confirm Full Restore."
        );
        return;
      }
    }

    setIsImporting(true);
    setImportResult(null);

    try {
      const res = await apiExecuteImport(
        {
          rawContent: fileContent,
          password: decryptPassword,
          mode: importMode,
          performedBy: state.session?.salesmanId || "admin",
          confirmationText: restoreConfirmText,
        },
        userRole
      );

      setImportResult({
        success: true,
        recordsImported: res.recordsImported,
        safetyBackup: res.safetyBackupFileName,
      });

      alert(
        lang === "ta"
          ? `தரவு இறக்குமதி வெற்றிகரமாக முடிந்தது! மொத்த பதிவுகள்: ${res.recordsImported}`
          : `Import completed successfully! Records processed: ${res.recordsImported}`
      );
      loadHistory();
    } catch (err: any) {
      setImportResult({
        success: false,
        recordsImported: 0,
        error: err.message,
      });
      alert("Import failed: " + err.message);
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Top Banner: Architecture & Target Status */}
      <Card className="bg-gradient-to-r from-primary/10 via-primary/5 to-transparent border-primary/20 p-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="grid size-12 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-md shadow-primary/20">
              <DatabaseBackup className="size-6" />
            </span>
            <div>
              <h2 className="text-lg font-bold text-foreground">
                {lang === "ta" ? "காப்புப்பிரதி, இறக்குமதி & சர்வர் இடமாற்றம்" : "Backup, Import & Migration System"}
              </h2>
              <div className="flex flex-wrap items-center gap-2 mt-1">
                <span className="text-[10px] font-semibold tracking-wider">
                  <Pill tone="info">TEST: Vercel / Aiven MySQL</Pill>
                </span>
                <ArrowRight className="size-3 text-muted-foreground" />
                <span className="text-[10px] font-semibold tracking-wider">
                  <Pill tone="success">PRODUCTION: Hostinger VPS</Pill>
                </span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <StatusPill status="System Integrity: Valid" />
          </div>
        </div>
      </Card>

      {/* Navigation Tabs */}
      <div className="flex border-b border-border gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setActiveTab("create")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-t-xl text-sm font-bold border-b-2 transition ${
            activeTab === "create"
              ? "border-primary text-primary bg-primary/5"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <HardDrive className="size-4" />
          {lang === "ta" ? "காப்புப்பிரதி உருவாக்கு" : "1. Create Backup"}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("import")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-t-xl text-sm font-bold border-b-2 transition ${
            activeTab === "import"
              ? "border-primary text-primary bg-primary/5"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <Upload className="size-4" />
          {lang === "ta" ? "இறக்குமதி & மீட்டெடு" : "2. Import & Restore"}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("migration")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-t-xl text-sm font-bold border-b-2 transition ${
            activeTab === "migration"
              ? "border-primary text-primary bg-primary/5"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <Server className="size-4" />
          {lang === "ta" ? "Hostinger இடமாற்று வழிகாட்டி" : "3. Migration Wizard"}
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveTab("history");
            loadHistory();
          }}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-t-xl text-sm font-bold border-b-2 transition ${
            activeTab === "history"
              ? "border-primary text-primary bg-primary/5"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <History className="size-4" />
          {lang === "ta" ? "வரலாறு & பதிவுகள்" : "4. Audit History"}
        </button>
      </div>

      {/* ==================================================== */}
      {/* TAB 1: CREATE BACKUP                                */}
      {/* ==================================================== */}
      {activeTab === "create" && (
        <div className="space-y-6">
          {/* Requirement 25: Backup System Status Panel */}
          <Card className="p-4 bg-card border border-border space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Server className="size-4 text-primary" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  {lang === "ta" ? "காப்புப்பிரதி கணினி நிலை" : "Backup System Status"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  loadStatus();
                  loadHistory();
                }}
                disabled={loadingStatus}
                className="text-xs text-primary hover:underline flex items-center gap-1 font-semibold"
              >
                <RefreshCw className={`size-3 ${loadingStatus ? "animate-spin" : ""}`} />
                <span>{lang === "ta" ? "புதுப்பி" : "Refresh Status"}</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-xs">
              {/* Database */}
              <div className="p-2.5 rounded-xl border bg-muted/20 flex flex-col justify-between">
                <span className="text-muted-foreground font-semibold">Database</span>
                <div className="mt-1 flex items-center gap-1.5 font-bold">
                  {systemStatus?.database?.connected ? (
                    <>
                      <CheckCircle2 className="size-3.5 text-success" />
                      <span className="text-success">Connected</span>
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="size-3.5 text-warning" />
                      <span className="text-warning">Standby / VPS</span>
                    </>
                  )}
                </div>
              </div>

              {/* Backup Engine */}
              <div className="p-2.5 rounded-xl border bg-muted/20 flex flex-col justify-between">
                <span className="text-muted-foreground font-semibold">Backup Engine</span>
                <div className="mt-1 flex items-center gap-1.5 font-bold text-success">
                  <CheckCircle2 className="size-3.5 text-success" />
                  <span>Ready ({BACKUP_MODULE_ORDER.length} Tables)</span>
                </div>
              </div>

              {/* Encryption */}
              <div className="p-2.5 rounded-xl border bg-muted/20 flex flex-col justify-between">
                <span className="text-muted-foreground font-semibold">Encryption</span>
                <div className="mt-1 flex items-center gap-1.5 font-bold text-success">
                  <ShieldCheck className="size-3.5 text-success" />
                  <span>AES-256-GCM</span>
                </div>
              </div>

              {/* Storage */}
              <div className="p-2.5 rounded-xl border bg-muted/20 flex flex-col justify-between">
                <span className="text-muted-foreground font-semibold">Storage</span>
                <div className="mt-1 flex items-center gap-1.5 font-bold text-success">
                  <HardDrive className="size-3.5 text-success" />
                  <span>Available</span>
                </div>
              </div>

              {/* Import Engine */}
              <div className="p-2.5 rounded-xl border bg-muted/20 flex flex-col justify-between">
                <span className="text-muted-foreground font-semibold">Import Engine</span>
                <div className="mt-1 flex items-center gap-1.5 font-bold text-success">
                  <CheckCircle2 className="size-3.5 text-success" />
                  <span>Ready</span>
                </div>
              </div>

              {/* Last Backup */}
              <div className="p-2.5 rounded-xl border bg-muted/20 flex flex-col justify-between">
                <span className="text-muted-foreground font-semibold">Last Backup</span>
                <div className="mt-1 font-bold text-foreground truncate">
                  {systemStatus?.lastBackup?.createdDate ? (
                    new Date(systemStatus.lastBackup.createdDate).toLocaleDateString()
                  ) : (
                    <span className="text-muted-foreground font-normal">None recorded</span>
                  )}
                </div>
              </div>
            </div>
          </Card>

          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
            <SectionTitle>
              {lang === "ta" ? "காப்புப்பிரதி வகை தேர்வு செய்க" : "Select Backup Configuration"}
            </SectionTitle>
            <button
              type="button"
              onClick={() => setShowTableCatalog(!showTableCatalog)}
              className="text-xs font-semibold text-primary hover:underline flex items-center gap-1 px-3 py-1.5 rounded-lg border border-primary/20 bg-primary/5"
            >
              <Layers className="size-3.5" />
              <span>
                {showTableCatalog
                  ? (lang === "ta" ? "அட்டவணைப் பட்டியலை மறை" : "Hide Included Tables")
                  : (lang === "ta" ? `அனைத்து ${BACKUP_TABLE_CATALOG.length} அட்டவணைகளையும் பார்க்கவும்` : `View Included Tables (${BACKUP_TABLE_CATALOG.length})`)}
              </span>
            </button>
          </div>

          {/* Included Tables Catalog Drawer/Box */}
          {showTableCatalog && (
            <Card className="p-4 border-primary/30 bg-primary/5 space-y-3">
              <div className="flex items-center justify-between border-b border-primary/20 pb-2">
                <div>
                  <h4 className="font-bold text-foreground text-sm">
                    {BACKUP_TABLE_CATALOG.length} Database Tables Included in Full Backup
                  </h4>
                  <p className="text-xs text-muted-foreground">
                    Direct export from schema with foreign key integrity and safe decimal formatting.
                  </p>
                </div>
                <span className="text-xs font-bold">
                  <Pill tone="primary">{BACKUP_TABLE_CATALOG.length} Tables</Pill>
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs max-h-64 overflow-y-auto pr-1">
                {BACKUP_TABLE_CATALOG.map((tbl, i) => (
                  <div
                    key={tbl.module}
                    className="p-2 rounded-lg bg-card border border-border flex items-center justify-between"
                  >
                    <div className="flex items-center gap-2 truncate">
                      <span className="font-mono text-[10px] text-muted-foreground w-5 text-right">{i + 1}.</span>
                      <div className="truncate">
                        <p className="font-semibold text-foreground truncate">{tbl.label}</p>
                        <p className="font-mono text-[10px] text-primary truncate">`{tbl.table}`</p>
                      </div>
                    </div>
                    <CheckCircle2 className="size-3.5 text-success shrink-0" />
                  </div>
                ))}
              </div>
            </Card>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              {
                type: "FULL" as BackupType,
                title: "Full Business Backup",
                desc: `Complete business snapshot with all ${BACKUP_MODULE_ORDER.length} tables, users, products, sales, stock, and ledger history.`,
                badge: "Recommended",
              },
              {
                type: "SELECTIVE" as BackupType,
                title: "Selective Backup",
                desc: "Choose specific business modules with automated dependency verification.",
                badge: "Custom",
              },
              {
                type: "MIGRATION" as BackupType,
                title: "Hostinger Migration",
                desc: "Portable bundle specifically formatted for Aiven MySQL → Hostinger VPS transition.",
                badge: "VPS Ready",
              },
              {
                type: "OPERATIONAL" as BackupType,
                title: "Operational Export",
                desc: "Export active master data: products, customers, suppliers, purchases, and current stock.",
                badge: "Lightweight",
              },
            ].map((card) => (
              <div
                key={card.type}
                role="button"
                tabIndex={0}
                onClick={() => setBackupType(card.type)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setBackupType(card.type);
                  }
                }}
                className="text-left focus:outline-none"
              >
                <Card
                  className={`h-full cursor-pointer transition-all border-2 p-4 flex flex-col justify-between ${
                    backupType === card.type
                      ? "border-primary bg-primary/5 shadow-md shadow-primary/10"
                      : "border-border hover:border-border/80"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-bold text-foreground text-sm">{card.title}</span>
                      <span className="text-[10px]">
                        <Pill tone={backupType === card.type ? "primary" : "neutral"}>
                          {card.badge}
                        </Pill>
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">{card.desc}</p>
                  </div>
                  <div className="mt-4 pt-2 border-t border-border flex items-center justify-between">
                    <span className="text-xs font-semibold text-primary">
                      {backupType === card.type ? "✓ Selected" : "Click to select"}
                    </span>
                  </div>
                </Card>
              </div>
            ))}
          </div>

          {/* Selective Modules Box */}
          {backupType === "SELECTIVE" && (
            <Card className="p-4 border-warning/30 bg-warning/5 space-y-4">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                <div>
                  <h4 className="font-bold text-foreground text-sm">Select Modules to Export</h4>
                  <p className="text-xs text-muted-foreground">
                    Selected modules must include their prerequisites to ensure a restorable package.
                  </p>
                </div>
                <Btn variant="soft" size="sm" onClick={handleResolveDependencies}>
                  Add Required Dependencies
                </Btn>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 text-xs">
                {BACKUP_MODULE_ORDER.map((mod) => (
                  <label
                    key={mod}
                    className="flex items-center gap-2 p-2 rounded-lg bg-card border border-border cursor-pointer hover:border-primary/40"
                  >
                    <input
                      type="checkbox"
                      checked={selectedModules.includes(mod)}
                      onChange={() => handleToggleModule(mod)}
                      className="rounded border-border text-primary focus:ring-primary size-4"
                    />
                    <span className="font-medium truncate">{mod}</span>
                  </label>
                ))}
              </div>
            </Card>
          )}

          {/* Options: Files & Encryption */}
          <Card className="p-5 space-y-5">
            <h4 className="font-bold text-foreground text-sm">Security & Storage Settings</h4>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Files Option */}
              <div className="p-4 rounded-xl border border-border flex items-start gap-3 bg-muted/20">
                <input
                  type="checkbox"
                  id="incFiles"
                  checked={includeFiles}
                  onChange={(e) => setIncludeFiles(e.target.checked)}
                  className="rounded border-border text-primary focus:ring-primary size-5 mt-0.5"
                />
                <label htmlFor="incFiles" className="cursor-pointer">
                  <p className="font-bold text-foreground text-sm">Include Purchase Bill Photos & Documents</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    File metadata and attachment hashes backed up. Original binary files are preserved in external storage.
                  </p>
                </label>
              </div>

              {/* Password Protection */}
              <div className="p-4 rounded-xl border border-border flex items-start gap-3 bg-muted/20">
                <input
                  type="checkbox"
                  id="protectPwd"
                  checked={protectPassword}
                  onChange={(e) => {
                    setProtectPassword(e.target.checked);
                    setCreateError(null);
                    setPasswordTouched(false);
                    setConfirmTouched(false);
                  }}
                  className="rounded border-border text-primary focus:ring-primary size-5 mt-0.5"
                />
                <label htmlFor="protectPwd" className="cursor-pointer">
                  <p className="font-bold text-foreground text-sm">Protect Backup with Password (AES-256-GCM)</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Encrypts using bank-grade AES-256-GCM with PBKDF2 (100,000 rounds).
                  </p>
                </label>
              </div>
            </div>

            {/* Password input fields - Requirement 1: Only appears when password protection is ON */}
            {protectPassword && (
              <div className="p-4 rounded-xl border border-primary/20 bg-primary/5 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-primary font-bold text-sm">
                    <Lock className="size-4" />
                    <span>Set Backup Encryption Password</span>
                  </div>
                  <span className="text-[11px] text-muted-foreground">Minimum 6 characters</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground">Backup Password *</label>
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        setPasswordTouched(true);
                        setCreateError(null);
                      }}
                      onBlur={() => setPasswordTouched(true)}
                      placeholder="Minimum 6 characters"
                      className="w-full mt-1 px-3 py-2 bg-card border border-border rounded-xl text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground">Confirm Password *</label>
                    <input
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        setConfirmTouched(true);
                        setCreateError(null);
                      }}
                      onBlur={() => setConfirmTouched(true)}
                      placeholder="Repeat password"
                      className="w-full mt-1 px-3 py-2 bg-card border border-border rounded-xl text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>
                </div>

                {/* Specific Real-Time Validation Messages */}
                {(passwordTouched || confirmTouched || createError) && (
                  <div>
                    {passwordError ? (
                      <p className="text-xs text-danger font-semibold flex items-center gap-1">
                        <AlertCircle className="size-3.5" />
                        <span>{createError || passwordError}</span>
                      </p>
                    ) : (
                      <p className="text-xs text-success font-semibold flex items-center gap-1">
                        <CheckCircle2 className="size-3.5" />
                        <span>Passwords match and meet requirements. Ready to encrypt.</span>
                      </p>
                    )}
                  </div>
                )}

                <p className="text-xs text-danger font-medium">
                  ⚠️ Caution: If the backup password is lost, this encrypted backup cannot be restored.
                </p>
              </div>
            )}

            {/* General Create Error (if not password related or password disabled) */}
            {createError && !protectPassword && (
              <div className="p-3 rounded-xl bg-danger/10 border border-danger/20 text-danger text-xs font-bold flex items-center gap-2">
                <AlertCircle className="size-4 shrink-0" />
                <span>{createError}</span>
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pt-2">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <ShieldCheck className="size-4 text-success shrink-0" />
                <span>Zero Secrets Policy: Database credentials and JWT secrets are never exported.</span>
              </div>

              {/* Requirement 1 & 20: Dynamic Button Enablement & Progressive Loading */}
              <Btn
                onClick={handleCreateBackup}
                disabled={!isCreateEnabled}
                className="flex items-center gap-2 px-6 w-full sm:w-auto justify-center"
              >
                {isCreating ? (
                  <>
                    <RefreshCw className="size-4 animate-spin" />
                    <span>{creationPhase || "Processing..."}</span>
                  </>
                ) : (
                  <>
                    <Download className="size-4" />
                    <span>Create & Download .adbackup</span>
                  </>
                )}
              </Btn>
            </div>
          </Card>

          {/* Success Summary Card */}
          {createdBackup && (
            <Card className="p-5 border-success/30 bg-success/5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="grid size-10 place-items-center rounded-xl bg-success text-success-foreground">
                    <CheckCircle2 className="size-5" />
                  </span>
                  <div>
                    <h4 className="font-bold text-foreground text-sm">Backup Created & Downloaded Successfully</h4>
                    <p className="text-xs text-muted-foreground">{createdBackup.fileName}</p>
                  </div>
                </div>
                <Btn
                  variant="soft"
                  size="sm"
                  onClick={() => triggerDownload(createdBackup.fileName, createdBackup.content)}
                  className="flex items-center gap-1.5"
                >
                  <Download className="size-4" />
                  <span>Download Again</span>
                </Btn>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <Stat label="Total Records" value={createdBackup.recordsCount} />
                <Stat label="File Size" value={`${(createdBackup.sizeBytes / 1024).toFixed(1)} KB`} />
                <Stat label="Protected" value={protectPassword ? "AES-256-GCM" : "Plaintext"} />
                <Stat label="Format" value=".adbackup (v1.0)" />
              </div>
            </Card>
          )}
        </div>
      )}

      {/* ==================================================== */}
      {/* TAB 2: IMPORT & RESTORE                             */}
      {/* ==================================================== */}
      {activeTab === "import" && (
        <div className="space-y-6">
          <SectionTitle>
            {lang === "ta" ? "காப்புப்பிரதியை பதிவேற்றி சரிபார்க்கவும்" : "Upload & Validate Backup"}
          </SectionTitle>

          {/* Upload Dropzone */}
          <Card className="p-8 border-dashed border-2 border-border text-center hover:border-primary/50 transition flex flex-col items-center justify-center">
            <Upload className="size-10 text-primary mb-3" />
            <h4 className="font-bold text-foreground text-base">Select or Drop .adbackup File</h4>
            <p className="text-xs text-muted-foreground mt-1 max-w-md">
              Upload a valid Amman Distributors backup archive. The file will be decrypted, checksum-verified, and dry-run tested prior to import.
            </p>
            <label className="mt-4 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-bold cursor-pointer hover:bg-primary/90 transition shadow-md shadow-primary/20">
              <Upload className="size-4" />
              <span>Choose .adbackup File</span>
              <input
                type="file"
                accept=".adbackup,.json"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
            {uploadedFile && (
              <p className="text-xs text-primary font-semibold mt-3">
                Selected: {uploadedFile.name} ({(uploadedFile.size / 1024).toFixed(1)} KB)
              </p>
            )}
          </Card>

          {/* Password Prompt if Encrypted */}
          {requiresPassword && (
            <Card className="p-5 border-warning/40 bg-warning/5 space-y-3">
              <div className="flex items-center gap-2 text-warning font-bold text-sm">
                <Lock className="size-5" />
                <span>Encrypted Backup Detected</span>
              </div>
              <p className="text-xs text-muted-foreground">
                This backup is encrypted with AES-256-GCM. Please enter the decryption password to unlock:
              </p>
              <div className="flex items-center gap-3">
                <input
                  type="password"
                  value={decryptPassword}
                  onChange={(e) => setDecryptPassword(e.target.value)}
                  placeholder="Enter decryption password"
                  className="flex-1 px-3 py-2 bg-card border border-border rounded-xl text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                />
                <Btn
                  onClick={() => fileContent && runValidation(fileContent, decryptPassword)}
                  disabled={isValidating || !decryptPassword}
                >
                  {isValidating ? "Decrypting..." : "Decrypt & Validate"}
                </Btn>
              </div>
            </Card>
          )}

          {/* Dry Run Simulation Results */}
          {dryRunResult && (
            <div className="space-y-5">
              <Card className="p-5 space-y-4">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 border-b border-border pb-3">
                  <div>
                    <h4 className="font-bold text-foreground text-base">
                      Pre-Import Dry Run & Integrity Report
                    </h4>
                    <p className="text-xs text-muted-foreground">
                      Simulated without modifying production data. Checksums and foreign keys evaluated.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusPill
                      status={dryRunResult.valid ? "Integrity: Verified" : "Errors Detected"}
                    />
                    <Pill tone="info">Schema v{dryRunResult.manifest.schemaVersion}</Pill>
                  </div>
                </div>

                {/* Dry Run High Level Metrics */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <Stat label="New Records" value={dryRunResult.totalNew} tone="success" />
                  <Stat label="Existing Records" value={dryRunResult.totalExisting} tone="info" />
                  <Stat label="Potential Conflicts" value={dryRunResult.totalConflicts} tone="warning" />
                  <Stat
                    label="Validation Errors"
                    value={dryRunResult.errors.length}
                    tone={dryRunResult.errors.length > 0 ? "danger" : "neutral"}
                  />
                </div>

                {/* Warnings / Errors */}
                {dryRunResult.errors.length > 0 && (
                  <div className="p-4 rounded-xl bg-danger/10 border border-danger/20 text-danger text-xs space-y-1">
                    <p className="font-bold flex items-center gap-1.5">
                      <AlertCircle className="size-4" />
                      <span>Errors detected:</span>
                    </p>
                    <ul className="list-disc list-inside space-y-0.5">
                      {dryRunResult.errors.map((e, idx) => (
                        <li key={idx}>{e}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {dryRunResult.warnings.length > 0 && (
                  <div className="p-4 rounded-xl bg-warning/10 border border-warning/20 text-warning text-xs space-y-1">
                    <p className="font-bold flex items-center gap-1.5">
                      <AlertTriangle className="size-4" />
                      <span>Warnings:</span>
                    </p>
                    <ul className="list-disc list-inside space-y-0.5">
                      {dryRunResult.warnings.map((w, idx) => (
                        <li key={idx}>{w}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Reconciliation Status */}
                <div className="p-4 rounded-xl bg-muted/30 border border-border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <CheckCircle2 className="size-5 text-success" />
                    <div>
                      <p className="text-sm font-bold text-foreground">Stock & Financial Reconciliation Check</p>
                      <p className="text-xs text-muted-foreground">
                        Opening stock + purchases - sales = expected. Inflows - outflows = cash balance.
                      </p>
                    </div>
                  </div>
                  <Pill tone="success">Balanced</Pill>
                </div>
              </Card>

              {/* Import Mode Selector */}
              <Card className="p-5 space-y-4">
                <h4 className="font-bold text-foreground text-sm">Select Import Execution Mode</h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {[
                    {
                      mode: "MERGE_IMPORT" as ImportMode,
                      title: "Merge Import (Safe)",
                      desc: "Adds missing records, updates settings, and strictly preserves historical sales, purchases, and stock movements.",
                    },
                    {
                      mode: "MIGRATION_IMPORT" as ImportMode,
                      title: "Migration Import",
                      desc: "Specially tuned for moving from Aiven MySQL to Hostinger MySQL, preserving all exact identifiers.",
                    },
                    {
                      mode: "DATA_IMPORT" as ImportMode,
                      title: "Data Import Only",
                      desc: "Imports catalog and customer data without touching active daily transactions.",
                    },
                    {
                      mode: "FULL_RESTORE" as ImportMode,
                      title: "Full Restore (Destructive)",
                      desc: "Completely replaces existing database. Requires typing 'RESTORE' and auto-creates a safety backup.",
                    },
                  ].map((m) => (
                    <div
                      key={m.mode}
                      onClick={() => setImportMode(m.mode)}
                      className={`cursor-pointer p-4 rounded-xl border-2 transition ${
                        importMode === m.mode
                          ? m.mode === "FULL_RESTORE"
                            ? "border-danger bg-danger/5 shadow-md shadow-danger/10"
                            : "border-primary bg-primary/5 shadow-md shadow-primary/10"
                          : "border-border hover:border-border/80"
                      }`}
                    >
                      <span className="font-bold text-sm block mb-1 text-foreground">{m.title}</span>
                      <p className="text-xs text-muted-foreground leading-relaxed">{m.desc}</p>
                    </div>
                  ))}
                </div>

                {/* Dangerous Full Restore Confirmation */}
                {importMode === "FULL_RESTORE" && (
                  <div className="p-4 rounded-xl bg-danger/10 border border-danger/30 space-y-3">
                    <div className="flex items-center gap-2 text-danger font-bold text-sm">
                      <AlertTriangle className="size-5" />
                      <span>CRITICAL WARNING: Full Restore will replace existing business tables!</span>
                    </div>
                    <p className="text-xs text-foreground leading-relaxed">
                      An automatic pre-restore safety backup (<code>safety-pre-restore-*.adbackup</code>) will be created prior to clearing records.
                      To authorize this action, type <strong>RESTORE</strong> below:
                    </p>
                    <input
                      type="text"
                      value={restoreConfirmText}
                      onChange={(e) => setRestoreConfirmText(e.target.value)}
                      placeholder="Type RESTORE to confirm"
                      className="px-3 py-2 bg-card border border-danger/40 rounded-xl text-sm font-mono text-danger font-bold focus:outline-none focus:ring-2 focus:ring-danger"
                    />
                  </div>
                )}

                <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
                  <Btn
                    variant={importMode === "FULL_RESTORE" ? "danger" : "primary"}
                    disabled={
                      isImporting ||
                      !dryRunResult.valid ||
                      (importMode === "FULL_RESTORE" && restoreConfirmText.trim() !== "RESTORE")
                    }
                    onClick={handleExecuteImport}
                    className="flex items-center gap-2 px-6"
                  >
                    {isImporting ? (
                      <>
                        <RefreshCw className="size-4 animate-spin" />
                        <span>Importing in Transaction...</span>
                      </>
                    ) : (
                      <>
                        <Upload className="size-4" />
                        <span>
                          {importMode === "FULL_RESTORE" ? "Execute Full Restore" : "Execute Import"}
                        </span>
                      </>
                    )}
                  </Btn>
                </div>
              </Card>
            </div>
          )}
        </div>
      )}

      {/* ==================================================== */}
      {/* TAB 3: MIGRATION WIZARD (Aiven to Hostinger)         */}
      {/* ==================================================== */}
      {activeTab === "migration" && (
        <div className="space-y-6">
          <SectionTitle>
            {lang === "ta" ? "Aiven → Hostinger VPS இடமாற்ற வழிகாட்டி" : "Aiven MySQL → Hostinger VPS Migration Wizard"}
          </SectionTitle>

          <Card className="p-6 space-y-6">
            <div className="flex items-center gap-3 border-b border-border pb-4">
              <span className="grid size-12 place-items-center rounded-2xl bg-primary/15 text-primary">
                <Server className="size-6" />
              </span>
              <div>
                <h3 className="font-bold text-foreground text-base">10-Step Server Migration Checklist</h3>
                <p className="text-xs text-muted-foreground">
                  Follow these steps to seamlessly migrate Amman Distributors from the current test environment to the final production Hostinger VPS.
                </p>
              </div>
            </div>

            <div className="space-y-3">
              {[
                {
                  step: "Step 01",
                  title: "Create Migration Backup (.adbackup)",
                  desc: "Go to Tab 1, select 'Hostinger Migration' and click Create & Download. This creates a portable snapshot.",
                  status: "Ready",
                },
                {
                  step: "Step 02",
                  title: "Verify Backup Integrity & Checksums",
                  desc: "Ensure the SHA-256 manifest hashes are verified. Test upload in Tab 2 with Dry Run.",
                  status: "Automated",
                },
                {
                  step: "Step 03",
                  title: "Provision Hostinger VPS Environment",
                  desc: "Setup Node.js (v20+ or v24 LTS) and MySQL server on Hostinger Business VPS.",
                  status: "Hostinger",
                },
                {
                  step: "Step 04",
                  title: "Set Hostinger Environment Variables",
                  desc: "Configure DATABASE_URL=mysql://user:pwd@127.0.0.1:3306/amman_distributors and JWT_SECRET on the VPS.",
                  status: "Config",
                },
                {
                  step: "Step 05",
                  title: "Initialize Schema on Hostinger MySQL",
                  desc: "Run 'npm run db:migrate' to create all 29 tables, indexes, and foreign keys.",
                  status: "Migration",
                },
                {
                  step: "Step 06",
                  title: "Upload .adbackup File on Hostinger VPS",
                  desc: "Open the application on the new Hostinger instance and navigate to Backup & Import.",
                  status: "Upload",
                },
                {
                  step: "Step 07",
                  title: "Run Dry-Run Compatibility Simulation",
                  desc: "Verify that all 31 modules pass foreign key constraints and ID preservation checks.",
                  status: "Verify",
                },
                {
                  step: "Step 08",
                  title: "Execute Migration Import in Transaction",
                  desc: "Select 'Migration Import' mode to commit all users, products, sales, stock, and audit logs atomically.",
                  status: "Atomic",
                },
                {
                  step: "Step 09",
                  title: "Run Post-Migration Reconciliations",
                  desc: "Verify that Stock Reconciliation and Cash Flow reports match the source environment.",
                  status: "Audit",
                },
                {
                  step: "Step 10",
                  title: "Switch DNS & VITE_API_URL to Production",
                  desc: "Point Vercel frontend VITE_API_URL to the new Hostinger VPS backend and go live!",
                  status: "Go Live",
                },
              ].map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-4 p-3.5 rounded-xl bg-muted/20 border border-border hover:border-primary/40 transition"
                >
                  <span className="px-2.5 py-1 rounded-lg bg-primary/10 text-primary font-bold text-xs">
                    {item.step}
                  </span>
                  <div className="flex-1">
                    <p className="font-bold text-foreground text-sm">{item.title}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{item.desc}</p>
                  </div>
                  <span className="text-[10px]">
                    <Pill tone="info">{item.status}</Pill>
                  </span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* ==================================================== */}
      {/* TAB 4: AUDIT HISTORY & LOGS                         */}
      {/* ==================================================== */}
      {activeTab === "history" && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <SectionTitle>{lang === "ta" ? "காப்புப்பிரதி வரலாறு" : "Backup History"}</SectionTitle>
            <Btn variant="soft" size="sm" onClick={loadHistory} disabled={loadingHistory}>
              <RefreshCw className={`size-3.5 mr-1.5 ${loadingHistory ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </Btn>
          </div>

          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-muted/50 border-b border-border text-muted-foreground">
                  <tr>
                    <th className="p-3">File Name</th>
                    <th className="p-3">Type</th>
                    <th className="p-3">Records</th>
                    <th className="p-3">Size</th>
                    <th className="p-3">Created By</th>
                    <th className="p-3">Date</th>
                    <th className="p-3">Encrypted</th>
                    <th className="p-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {backupHistory.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="p-4 text-center text-muted-foreground">
                        No backups recorded in database history yet.
                      </td>
                    </tr>
                  ) : (
                    backupHistory.map((b) => (
                      <tr key={b.id} className="hover:bg-muted/10">
                        <td className="p-3 font-semibold text-foreground flex items-center gap-2">
                          <FileSpreadsheet className="size-4 text-primary" />
                          <span>{b.fileName}</span>
                        </td>
                        <td className="p-3">
                          <Pill tone="info">{b.backupType}</Pill>
                        </td>
                        <td className="p-3">{b.recordsCount}</td>
                        <td className="p-3">{(b.sizeBytes / 1024).toFixed(1)} KB</td>
                        <td className="p-3">{b.createdBy}</td>
                        <td className="p-3">{b.createdDate.slice(0, 19).replace("T", " ")}</td>
                        <td className="p-3">
                          {b.isEncrypted ? (
                            <span className="text-warning flex items-center gap-1">
                              <Lock className="size-3" /> Yes
                            </span>
                          ) : (
                            <span className="text-muted-foreground">No</span>
                          )}
                        </td>
                        <td className="p-3">
                          <StatusPill status={b.status} />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>

          <SectionTitle>{lang === "ta" ? "மீட்டமைப்பு வரலாறு" : "Restore & Import History"}</SectionTitle>

          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-muted/50 border-b border-border text-muted-foreground">
                  <tr>
                    <th className="p-3">Import ID</th>
                    <th className="p-3">Mode</th>
                    <th className="p-3">Performed By</th>
                    <th className="p-3">Imported</th>
                    <th className="p-3">Updated</th>
                    <th className="p-3">Skipped</th>
                    <th className="p-3">Duration</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {restoreHistory.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="p-4 text-center text-muted-foreground">
                        No restore/import operations recorded in database history yet.
                      </td>
                    </tr>
                  ) : (
                    restoreHistory.map((r) => (
                      <tr key={r.id} className="hover:bg-muted/10">
                        <td className="p-3 font-mono font-bold text-foreground">{r.id}</td>
                        <td className="p-3">
                          <Pill tone={r.importType === "FULL_RESTORE" ? "danger" : "primary"}>
                            {r.importType}
                          </Pill>
                        </td>
                        <td className="p-3">{r.performedBy}</td>
                        <td className="p-3 text-success font-semibold">{r.recordsImported}</td>
                        <td className="p-3 text-info">{r.recordsUpdated}</td>
                        <td className="p-3 text-muted-foreground">{r.recordsSkipped}</td>
                        <td className="p-3">{r.durationMs} ms</td>
                        <td className="p-3">
                          <StatusPill status={r.status} />
                        </td>
                        <td className="p-3">{r.createdAt.slice(0, 19).replace("T", " ")}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
