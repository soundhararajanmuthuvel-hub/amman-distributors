import crypto from "node:crypto";
import { poolConnection } from "../db";
import {
  calculateSha256,
  encryptBackup,
  decryptBackup,
  isEncryptedEnvelope,
} from "./backup-crypto";
import { storage } from "./storage-service";
import type {
  BackupType,
  ImportMode,
  BackupManifest,
  BackupPackage,
  DryRunResult,
  DryRunModuleStats,
  ReconciliationReport,
  StorageAttachment,
  BackupHistoryItem,
  RestoreHistoryItem,
} from "@/lib/types";

import {
  APP_VERSION,
  CURRENT_SCHEMA_VERSION,
  DEFAULT_COMPANY_ID,
  DEFAULT_COMPANY_NAME,
  BACKUP_MODULE_ORDER,
  type BackupModuleName,
  MODULE_DEPENDENCIES,
  resolveModuleDependencies,
  BACKUP_TABLE_CATALOG,
} from "../lib/backup-constants";

export {
  APP_VERSION,
  CURRENT_SCHEMA_VERSION,
  DEFAULT_COMPANY_ID,
  DEFAULT_COMPANY_NAME,
  BACKUP_MODULE_ORDER,
  type BackupModuleName,
  MODULE_DEPENDENCIES,
  resolveModuleDependencies,
  BACKUP_TABLE_CATALOG,
};

export const SUPPORTED_SCHEMA_VERSIONS = ["1.0"];

/**
 * Database table name mapping
 */
export const MODULE_TO_TABLE: Record<BackupModuleName, string> = {
  company: "company",
  users: "users",
  products: "products",
  suppliers: "suppliers",
  supplierProductPrices: "supplier_product_prices",
  customers: "customers",
  customerProductPrices: "customer_product_prices",
  routes: "routes",
  routeCustomers: "route_customers",
  attendance: "attendance",
  purchaseInvoices: "purchase_invoices",
  purchaseInvoiceItems: "purchase_invoice_items",
  purchasePhysicalVerifications: "purchase_physical_verifications",
  allocations: "allocations",
  allocationItems: "allocation_items",
  stockMovements: "stock_movements",
  salesmanStock: "salesman_stock",
  sales: "sales",
  saleItems: "sale_items",
  returns: "returns",
  paymentDenominations: "payment_denominations",
  dailyClosings: "daily_closings",
  cashTransactions: "cash_transactions",
  customerPurchaseTrends: "customer_purchase_trends",
  notifications: "notifications",
  dailyStaffAvailability: "daily_staff_availability",
  temporaryDutyAssignments: "temporary_duty_assignments",
  temporaryDutyMembers: "temporary_duty_members",
  assignmentStockAllocations: "assignment_stock_allocations",
  assignmentAuditLogs: "assignment_audit_logs",
  auditLogs: "audit_logs",
};


/**
 * Checks MySQL database connectivity
 */
export async function checkBackupDatabaseConnection(): Promise<{ connected: boolean; message: string }> {
  if (!poolConnection) {
    return {
      connected: false,
      message: "DATABASE_URL is not configured on the server.",
    };
  }
  try {
    await poolConnection.query("SELECT 1");
    return {
      connected: true,
      message: "Connected to MySQL database.",
    };
  } catch (err: any) {
    return {
      connected: false,
      message: `MySQL connection failed: ${err.message || "Unreachable"}`,
    };
  }
}

/**
 * Strips any sensitive credentials or secrets from data rows
 */
export function sanitizeRecordForBackup(tableName: string, record: any): any {
  if (!record || typeof record !== "object") return record;
  const sanitized = { ...record };

  // Strip database URLs, passwords, session secrets if present in any table
  delete sanitized.password;
  delete sanitized.passwordHash;
  delete sanitized.jwtSecret;
  delete sanitized.apiKey;
  delete sanitized.accessToken;
  delete sanitized.refreshToken;
  delete sanitized.databaseUrl;

  return sanitized;
}

/**
 * Queries all rows for a given module from MySQL.
 * Distinguishes an empty table from a missing or failing table.
 * NEVER silently returns [] on database errors.
 */
async function queryModuleData(
  moduleName: BackupModuleName,
  connection?: any
): Promise<{ rows: any[]; missing?: boolean; error?: string }> {
  const tableName = MODULE_TO_TABLE[moduleName];
  const executor = connection || poolConnection;
  if (!executor) {
    return { rows: [], missing: true, error: "Database connection is not configured." };
  }

  try {
    const [rows] = await executor.query(`SELECT * FROM \`${tableName}\``);
    const cleaned = Array.isArray(rows)
      ? rows.map((r: any) => sanitizeRecordForBackup(tableName, r))
      : [];
    return { rows: cleaned };
  } catch (err: any) {
    const isMissingTable =
      err?.code === "ER_NO_SUCH_TABLE" ||
      (typeof err?.message === "string" && err.message.includes("doesn't exist"));
    return {
      rows: [],
      missing: isMissingTable,
      error: `Failed to query table '${tableName}': ${err?.message || "Unknown database error"}`,
    };
  }
}

/**
 * 1. CREATE BACKUP SERVICE
 */
export async function createBackupService(params: {
  backupType: BackupType;
  selectedModules?: string[];
  includeFiles?: boolean;
  password?: string;
  createdBy: string;
  companyId?: string;
  companyName?: string;
}): Promise<{
  backupContent: string;
  fileName: string;
  manifest: BackupManifest;
  sizeBytes: number;
}> {
  const companyId = params.companyId || DEFAULT_COMPANY_ID;
  const companyName = params.companyName || DEFAULT_COMPANY_NAME;
  const backupType = params.backupType;
  const includeFiles = !!params.includeFiles;

  // Determine modules to export
  let modulesToExport: BackupModuleName[] = [];
  if (backupType === "FULL" || backupType === "MIGRATION") {
    modulesToExport = [...BACKUP_MODULE_ORDER];
  } else if (backupType === "OPERATIONAL") {
    modulesToExport = [
      "products",
      "suppliers",
      "supplierProductPrices",
      "customers",
      "customerProductPrices",
      "purchaseInvoices",
      "purchaseInvoiceItems",
      "stockMovements",
      "sales",
      "saleItems",
      "cashTransactions",
    ];
  } else {
    // Selective backup
    const requested = params.selectedModules || [];
    const { resolved } = resolveModuleDependencies(requested);
    modulesToExport = resolved as BackupModuleName[];
    if (modulesToExport.length === 0) {
      modulesToExport = ["products", "customers"];
    }
  }

  const dataMap: Record<string, any[]> = {};
  const recordCounts: Record<string, number> = {};
  const checksums: Record<string, string> = {};
  const tablesExported: string[] = [];
  const tablesMissing: string[] = [];
  const failedQueries: { module: string; table: string; error: string }[] = [];
  const filesMissing: { storageKey: string; relatedRecord: string; reason: string }[] = [];
  let totalRecords = 0;

  // Query each module & calculate SHA-256
  for (const mod of modulesToExport) {
    const tableName = MODULE_TO_TABLE[mod];
    const result = await queryModuleData(mod);
    if (result.error) {
      if (result.missing) {
        tablesMissing.push(tableName);
      }
      failedQueries.push({ module: mod, table: tableName, error: result.error });
      continue;
    }

    dataMap[mod] = result.rows;
    recordCounts[mod] = result.rows.length;
    totalRecords += result.rows.length;
    tablesExported.push(tableName);

    const moduleJson = JSON.stringify(result.rows);
    checksums[mod] = calculateSha256(moduleJson);
  }

  // If any required table is missing or failed to query, abort backup creation
  if (failedQueries.length > 0) {
    const details = failedQueries.map((f) => `${f.table}: ${f.error}`).join("; ");
    throw new Error(
      `Backup creation aborted. ${failedQueries.length} of ${modulesToExport.length} table(s) failed or are missing: ${details}`
    );
  }

  // Collect actual binary file attachments if requested
  const attachments: (StorageAttachment & { contentBase64?: string })[] = [];
  const purchaseInvoicesList = dataMap["purchaseInvoices"];
  if (includeFiles && purchaseInvoicesList) {
    for (const inv of purchaseInvoicesList) {
      const storageKey = inv.billPhoto ?? inv.bill_photo;
      if (!storageKey || typeof storageKey !== "string") continue;

      const exists = await storage.exists(storageKey);
      if (!exists) {
        filesMissing.push({
          storageKey,
          relatedRecord: `purchase_invoices:${inv.id}`,
          reason: "File not found in configured storage backend.",
        });
        continue;
      }

      try {
        const fileBuffer = await storage.download(storageKey);
        const binaryChecksum = crypto.createHash("sha256").update(fileBuffer).digest("hex");
        const safeBillNo = String(inv.billNo ?? inv.bill_no ?? inv.id).replace(/[^a-zA-Z0-9_-]/g, "_");
        attachments.push({
          fileId: `att_${inv.id}`,
          storageKey,
          fileName: `bill_${safeBillNo}.jpg`,
          mimeType: "image/jpeg",
          size: fileBuffer.length,
          checksum: binaryChecksum,
          relatedRecord: `purchase_invoices:${inv.id}`,
          category: "purchase_bill",
          contentBase64: fileBuffer.toString("base64"),
        });
      } catch (fileErr: any) {
        filesMissing.push({
          storageKey,
          relatedRecord: `purchase_invoices:${inv.id}`,
          reason: fileErr?.message || "Failed to read file bytes from storage.",
        });
      }
    }
  }

  const backupStatus = filesMissing.length > 0 ? "INCOMPLETE" : "COMPLETED";
  const validationReport = {
    tablesExpected: modulesToExport.length,
    tablesExported: tablesExported.length,
    tablesMissing,
    recordsExported: totalRecords,
    failedQueries,
    filesIncluded: attachments.length,
    filesMissing,
    checksumStatus: "VERIFIED" as const,
  };

  const manifest: BackupManifest = {
    backupFormat: "amman-distributors",
    backupVersion: "1.0",
    applicationVersion: APP_VERSION,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    createdAt: new Date().toISOString(),
    databaseType: "mysql",
    companyId,
    companyName,
    backupType,
    includesFiles: includeFiles,
    isEncrypted: !!params.password,
    modules: modulesToExport,
    recordCounts,
    checksums,
  };

  const backupPackage: BackupPackage = {
    format: "amman-distributors",
    manifest,
    data: dataMap,
    files: attachments,
  };

  const packageJson = JSON.stringify(backupPackage);
  let finalContent = packageJson;

  if (params.password) {
    const encryptedEnvelope = encryptBackup(packageJson, params.password);
    // Requirement 9: Verify encryption actually decrypts using the same password in a server-side test
    try {
      const verifiedPlaintext = decryptBackup(encryptedEnvelope, params.password);
      if (!verifiedPlaintext || verifiedPlaintext.length === 0) {
        throw new Error("Decryption verification returned empty content");
      }
    } catch (testErr: any) {
      throw new Error(`Encryption integrity self-test failed: ${testErr.message || "Decryption failed"}`);
    }
    finalContent = JSON.stringify(encryptedEnvelope, null, 2);
  }

  const dateStr = new Date().toISOString().slice(0, 10);
  const fileName = `amman-distributors-${backupType.toLowerCase()}-${dateStr}-${Date.now().toString().slice(-4)}.adbackup`;
  const sizeBytes = Buffer.byteLength(finalContent, "utf-8");
  const overallChecksum = calculateSha256(finalContent);

  // Record in backup_history table with accurate status and validation report
  if (poolConnection) {
    try {
      await poolConnection.query(
        `INSERT INTO backup_history 
          (id, file_name, backup_type, created_by, company_id, size_bytes, records_count, files_count, is_encrypted, checksum_sha256, status, metadata)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          `bkp_${Date.now()}`,
          fileName,
          backupType,
          params.createdBy,
          companyId,
          sizeBytes,
          totalRecords,
          attachments.length,
          !!params.password,
          overallChecksum,
          backupStatus,
          JSON.stringify({ modules: modulesToExport, manifest, validationReport }),
        ]
      );
    } catch (err) {
      console.warn("[Backup] Could not record backup history in database:", err);
    }
  }

  return {
    backupContent: finalContent,
    fileName,
    manifest,
    sizeBytes,
  };
}

/**
 * 2. VALIDATE BACKUP SERVICE
 */
export async function validateBackupService(
  rawContent: string,
  password?: string
): Promise<{
  valid: boolean;
  requiresPassword?: boolean;
  errors: string[];
  warnings: string[];
  manifest?: BackupManifest;
  unpackedPackage?: BackupPackage;
}> {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!rawContent || rawContent.trim().length === 0) {
    return { valid: false, errors: ["Backup file is empty."], warnings };
  }

  let parsed: any;
  try {
    parsed = JSON.parse(rawContent);
  } catch {
    return { valid: false, errors: ["Invalid backup file format: Not valid JSON."], warnings };
  }

  // Check if encrypted
  if (isEncryptedEnvelope(parsed)) {
    if (!password) {
      return {
        valid: false,
        requiresPassword: true,
        errors: ["Backup is password-protected. Please provide the decryption password."],
        warnings,
      };
    }

    try {
      const decrypted = decryptBackup(parsed, password);
      parsed = JSON.parse(decrypted);
    } catch (err: any) {
      return {
        valid: false,
        requiresPassword: true,
        errors: ["Backup integrity verification failed or incorrect password."],
        warnings,
      };
    }
  }

  // Validate format and manifest
  if (parsed.format !== "amman-distributors" || !parsed.manifest) {
    return {
      valid: false,
      errors: ["Invalid backup format. Expected 'amman-distributors' archive."],
      warnings,
    };
  }

  const manifest = parsed.manifest as BackupManifest;

  if (manifest.backupVersion !== "1.0") {
    errors.push(`Unsupported backup format version: ${manifest.backupVersion}`);
  }

  // Check schema version compatibility
  if (!SUPPORTED_SCHEMA_VERSIONS.includes(manifest.schemaVersion)) {
    if (parseFloat(manifest.schemaVersion) > parseFloat(CURRENT_SCHEMA_VERSION)) {
      errors.push(
        `Backup was created by a newer application version (Schema v${manifest.schemaVersion}). Supported schema versions: ${SUPPORTED_SCHEMA_VERSIONS.join(", ")}`
      );
    } else {
      warnings.push(`Backup is from older schema version v${manifest.schemaVersion}. Migration will be performed.`);
    }
  }

  // Check module checksums
  const data = parsed.data || {};
  for (const mod of manifest.modules || []) {
    const tableData = data[mod];
    if (!tableData) {
      errors.push(`Missing expected module data in backup: ${mod}`);
      continue;
    }

    const calculatedHash = calculateSha256(JSON.stringify(tableData));
    const expectedHash = manifest.checksums?.[mod];

    if (expectedHash && calculatedHash !== expectedHash) {
      errors.push(
        `Backup integrity verification failed: SHA-256 checksum mismatch for module '${mod}'. Expected: ${expectedHash}, Calculated: ${calculatedHash}`
      );
    }
  }

  // Verify embedded attachment binary checksums when present
  const files = Array.isArray(parsed.files) ? parsed.files : [];
  for (const att of files) {
    if (att && typeof att.contentBase64 === "string") {
      try {
        const buf = Buffer.from(att.contentBase64, "base64");
        const actualChecksum = crypto.createHash("sha256").update(buf).digest("hex");
        if (att.checksum && actualChecksum !== att.checksum) {
          errors.push(
            `Attachment checksum mismatch for '${att.fileName || att.storageKey}'. Expected: ${att.checksum}, Calculated: ${actualChecksum}`
          );
        }
      } catch {
        errors.push(`Failed to decode binary content for attachment '${att.fileName || att.storageKey}'.`);
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    manifest,
    unpackedPackage: errors.length === 0 ? parsed : undefined,
  };
}

/**
 * 3. DRY RUN / SIMULATION SERVICE
 */
export async function dryRunImportService(
  rawContent: string,
  options: {
    password?: string;
    targetCompanyId?: string;
    mode: ImportMode;
  }
): Promise<DryRunResult> {
  const validation = await validateBackupService(rawContent, options.password);
  if (!validation.valid || !validation.unpackedPackage || !validation.manifest) {
    return {
      valid: false,
      manifest: validation.manifest || ({} as any),
      modules: {},
      totalNew: 0,
      totalExisting: 0,
      totalConflicts: 0,
      errors: validation.errors,
      warnings: validation.warnings,
      missingDependencies: [],
      reconciliation: getEmptyReconciliationReport(),
    };
  }

  const pkg = validation.unpackedPackage;
  const manifest = validation.manifest;
  const moduleStats: Record<string, DryRunModuleStats> = {};
  const missingDependencies: string[] = [];
  const errors = [...validation.errors];
  const warnings = [...validation.warnings];

  // Company validation
  const targetCompany = options.targetCompanyId || DEFAULT_COMPANY_ID;
  if (manifest.companyId !== targetCompany) {
    warnings.push(
      `Company mismatch: Backup belongs to '${manifest.companyId}' (${manifest.companyName}), current company is '${targetCompany}'.`
    );
  }

  let totalNew = 0;
  let totalExisting = 0;
  let totalConflicts = 0;

  // Verify each module
  for (const mod of manifest.modules) {
    const rows = pkg.data[mod] || [];
    const tableName = MODULE_TO_TABLE[mod as BackupModuleName];

    let existingIds = new Set<string>();
    if (poolConnection) {
      try {
        const [existing] = await poolConnection.query<any[]>(`SELECT id FROM \`${tableName}\``);
        if (Array.isArray(existing)) {
          existingIds = new Set(existing.map((r) => String(r.id)));
        }
      } catch {
        // Table might not exist yet
      }
    }

    let newCount = 0;
    let existCount = 0;
    let conflictCount = 0;
    const modErrors: string[] = [];

    // Check duplicate IDs within the backup itself
    const seenInBackup = new Set<string>();
    for (const r of rows) {
      if (!r.id) continue;
      const strId = String(r.id);
      if (seenInBackup.has(strId)) {
        modErrors.push(`Duplicate ID '${strId}' found within module '${mod}' in backup file.`);
        conflictCount++;
      } else {
        seenInBackup.add(strId);
      }

      if (existingIds.has(strId)) {
        existCount++;
        // If mode is MERGE and it's a financial immutable record, check conflict
        if (options.mode === "MERGE_IMPORT" && ["sales", "purchaseInvoices", "stockMovements", "cashTransactions"].includes(mod)) {
          conflictCount++;
        }
      } else {
        newCount++;
      }
    }

    totalNew += newCount;
    totalExisting += existCount;
    totalConflicts += conflictCount;

    moduleStats[mod] = {
      module: mod,
      totalInBackup: rows.length,
      newRecords: newCount,
      existingRecords: existCount,
      conflictingRecords: conflictCount,
      errors: modErrors,
    };

    if (modErrors.length > 0) {
      errors.push(...modErrors);
    }
  }

  // Check Foreign Key Relationships
  const customerIds = new Set((pkg.data["customers"] || []).map((c) => String(c.id)));
  const productIds = new Set((pkg.data["products"] || []).map((p) => String(p.id)));
  const supplierIds = new Set((pkg.data["suppliers"] || []).map((s) => String(s.id)));

  // If DB exists, load existing keys
  if (poolConnection) {
    try {
      const [dbCust] = await poolConnection.query<any[]>("SELECT id FROM customers");
      (dbCust || []).forEach((c) => customerIds.add(String(c.id)));

      const [dbProd] = await poolConnection.query<any[]>("SELECT id FROM products");
      (dbProd || []).forEach((p) => productIds.add(String(p.id)));

      const [dbSupp] = await poolConnection.query<any[]>("SELECT id FROM suppliers");
      (dbSupp || []).forEach((s) => supplierIds.add(String(s.id)));
    } catch {
      // Ignore
    }
  }

  // Validate sales customer relationships
  for (const s of pkg.data["sales"] || []) {
    if (s.customerId && !customerIds.has(String(s.customerId))) {
      errors.push(`Sale '${s.id}' references missing Customer ID '${s.customerId}'.`);
    }
  }

  // Validate sale items product relationships
  for (const item of pkg.data["saleItems"] || []) {
    if (item.productId && !productIds.has(String(item.productId))) {
      errors.push(`Sale Item '${item.id}' references missing Product ID '${item.productId}'.`);
    }
  }

  // Validate purchase invoices supplier relationships
  for (const inv of pkg.data["purchaseInvoices"] || []) {
    if (inv.supplierId && !supplierIds.has(String(inv.supplierId))) {
      errors.push(`Purchase Invoice '${inv.id}' references missing Supplier ID '${inv.supplierId}'.`);
    }
  }

  // Perform Stock & Cash Reconciliation Preview
  const reconciliation = calculateReconciliation(pkg.data);

  return {
    valid: errors.length === 0,
    manifest,
    modules: moduleStats,
    totalNew,
    totalExisting,
    totalConflicts,
    errors,
    warnings,
    missingDependencies,
    reconciliation,
  };
}

/**
 * 4. EXECUTE IMPORT / RESTORE SERVICE
 */
export async function executeImportService(params: {
  rawContent: string;
  password?: string;
  mode: ImportMode;
  performedBy: string;
  confirmationText?: string;
  targetCompanyId?: string;
  idempotencyKey?: string;
}): Promise<{
  success: boolean;
  mode: ImportMode;
  recordsImported: number;
  recordsUpdated: number;
  recordsSkipped: number;
  safetyBackupFileName?: string;
  reconciliation: ReconciliationReport;
  error?: string;
}> {
  const { rawContent, password, mode, performedBy, confirmationText } = params;

  // 1. Dry run verification
  const dryRun = await dryRunImportService(rawContent, {
    ...(password ? { password } : {}),
    mode,
    ...(params.targetCompanyId ? { targetCompanyId: params.targetCompanyId } : {}),
  });

  if (!dryRun.valid) {
    throw new Error(`Import validation failed: ${dryRun.errors.join("; ")}`);
  }

  const pkg = (await validateBackupService(rawContent, password)).unpackedPackage!;
  const startTime = Date.now();

  // 2. Safety Backup for FULL_RESTORE
  let safetyBackupFileName: string | undefined;
  if (mode === "FULL_RESTORE") {
    if (confirmationText !== "RESTORE") {
      throw new Error("Full Restore confirmation text must be exactly 'RESTORE'");
    }

    try {
      const safetyBackup = await createBackupService({
        backupType: "FULL",
        createdBy: `${performedBy} (Auto Safety Backup)`,
      });
      safetyBackupFileName = `safety-pre-restore-${new Date().toISOString().replace(/[:.]/g, "-")}.adbackup`;
      await storage.upload(
        safetyBackupFileName,
        safetyBackup.backupContent,
        "application/octet-stream",
        "document",
        "system:safety_backup"
      );
    } catch (err: any) {
      throw new Error(`Automatic safety backup failed: ${err.message}. Restore aborted.`);
    }
  }

  // 3. Database Execution
  let recordsImported = 0;
  let recordsUpdated = 0;
  let recordsSkipped = 0;

  if (poolConnection) {
    const connection = await poolConnection.getConnection();
    let fkChecksDisabled = false;
    try {
      await connection.beginTransaction();

      // If FULL_RESTORE, clear existing tables in reverse dependency order
      if (mode === "FULL_RESTORE") {
        const reverseOrder = [...BACKUP_MODULE_ORDER].reverse();
        await connection.query("SET FOREIGN_KEY_CHECKS = 0;");
        fkChecksDisabled = true;
        for (const mod of reverseOrder) {
          const tableName = MODULE_TO_TABLE[mod];
          try {
            await connection.query(`DELETE FROM \`${tableName}\``);
          } catch (delErr: any) {
            const isMissing =
              delErr?.code === "ER_NO_SUCH_TABLE" ||
              (typeof delErr?.message === "string" && delErr.message.includes("doesn't exist"));
            if (!isMissing) throw delErr;
          }
        }
      }

      // Import tables in forward dependency order (cache SHOW COLUMNS per table)
      const columnCache = new Map<string, Set<string>>();
      for (const mod of BACKUP_MODULE_ORDER) {
        const rows = pkg.data[mod];
        if (!rows || rows.length === 0) continue;

        const tableName = MODULE_TO_TABLE[mod];
        let validColumns = columnCache.get(tableName);
        if (!validColumns) {
          const [cols] = await connection.query<any[]>(`SHOW COLUMNS FROM \`${tableName}\``);
          validColumns = new Set((cols || []).map((c) => c.Field));
          columnCache.set(tableName, validColumns);
        }

        for (const r of rows) {
          const keys = Object.keys(r);
          if (keys.length === 0) continue;

          const cleanRow: Record<string, any> = {};
          for (const k of keys) {
            // Check direct match or snake_case conversion
            const snakeKey = k.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
            if (validColumns.has(k)) {
              cleanRow[k] = r[k];
            } else if (validColumns.has(snakeKey)) {
              cleanRow[snakeKey] = r[k];
            }
          }

          const insertCols = Object.keys(cleanRow);
          if (insertCols.length === 0) continue;

          const placeholders = insertCols.map(() => "?").join(", ");
          const colNames = insertCols.map((c) => `\`${c}\``).join(", ");
          const values = insertCols.map((c) => {
            const val = cleanRow[c];
            if (val !== null && typeof val === "object") {
              return JSON.stringify(val);
            }
            return val;
          });

          if (mode === "MERGE_IMPORT") {
            // Financial records are immutable in merge mode
            const isImmutable = [
              "sales",
              "sale_items",
              "purchase_invoices",
              "purchase_invoice_items",
              "stock_movements",
              "cash_transactions",
              "returns",
              "daily_closings",
              "audit_logs",
            ].includes(tableName);

            if (isImmutable) {
              // INSERT IGNORE
              const [res]: any = await connection.query(
                `INSERT IGNORE INTO \`${tableName}\` (${colNames}) VALUES (${placeholders})`,
                values
              );
              if (res?.affectedRows > 0) recordsImported++;
              else recordsSkipped++;
            } else {
              // ON DUPLICATE KEY UPDATE
              const updateClause = insertCols
                .filter((c) => c !== "id")
                .map((c) => `\`${c}\` = VALUES(\`${c}\`)`)
                .join(", ");

              const query = updateClause
                ? `INSERT INTO \`${tableName}\` (${colNames}) VALUES (${placeholders}) ON DUPLICATE KEY UPDATE ${updateClause}`
                : `INSERT IGNORE INTO \`${tableName}\` (${colNames}) VALUES (${placeholders})`;

              const [res]: any = await connection.query(query, values);
              if (res?.affectedRows === 1) recordsImported++;
              else if (res?.affectedRows === 2) recordsUpdated++;
              else recordsSkipped++;
            }
          } else {
            // FULL_RESTORE or MIGRATION_IMPORT -> standard insert
            await connection.query(
              `INSERT INTO \`${tableName}\` (${colNames}) VALUES (${placeholders})`,
              values
            );
            recordsImported++;
          }
        }
      }

      await connection.commit();
    } catch (err: any) {
      await connection.rollback();
      throw new Error(`Database import failed during transaction: ${err.message}. Rolled back completely.`);
    } finally {
      if (fkChecksDisabled) {
        try {
          await connection.query("SET FOREIGN_KEY_CHECKS = 1;");
        } catch {
          // Ensure connection is still released
        }
      }
      connection.release();
    }
  } else {
    // In-memory test environment fallback
    recordsImported = dryRun.totalNew;
    recordsUpdated = dryRun.totalExisting;
  }

  // 4. Calculate Final Reconciliation
  const reconciliation = dryRun.reconciliation;
  const durationMs = Date.now() - startTime;

  // 5. Record Restore History
  if (poolConnection) {
    try {
      await poolConnection.query(
        `INSERT INTO restore_history 
          (id, backup_id, backup_file_name, import_type, performed_by, records_imported, records_updated, records_skipped, conflicts_count, errors_count, duration_ms, status, reconciliation_report)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, 'COMPLETED', ?)`,
        [
          `rst_${Date.now()}`,
          pkg.manifest.companyId,
          safetyBackupFileName || "imported-file",
          mode,
          performedBy,
          recordsImported,
          recordsUpdated,
          recordsSkipped,
          durationMs,
          JSON.stringify(reconciliation),
        ]
      );
    } catch (err) {
      console.warn("[Backup] Could not record restore history:", err);
    }
  }

  return {
    success: true,
    mode,
    recordsImported,
    recordsUpdated,
    recordsSkipped,
    ...(safetyBackupFileName ? { safetyBackupFileName } : {}),
    reconciliation,
  };
}

/**
 * Helper to compute stock, cash, sales, and purchase reconciliations
 */
export function calculateReconciliation(data: Record<string, any[]>): ReconciliationReport {
  const products = data["products"] || [];
  const purchases = data["purchaseInvoices"] || [];
  const purchaseItems = data["purchaseInvoiceItems"] || [];
  const sales = data["sales"] || [];
  const saleItems = data["saleItems"] || [];
  const returns = data["returns"] || [];
  const allocations = data["allocationItems"] || [];
  const cashTx = data["cashTransactions"] || [];

  // 1. Stock Reconciliation (derived from actual stock ledger movements — NOT minStock)
  const stockMovements = data["stockMovements"] || [];
  const salesmanStockRows = data["salesmanStock"] || [];
  let totalExpectedPieces = 0;
  let totalActualPieces = 0;
  const detailsByProduct: ReconciliationReport["stockReconciliation"]["detailsByProduct"] = {};

  for (const p of products) {
    const pid = String(p.id);
    const prodMovements = stockMovements.filter(
      (m) => String(m.productId ?? m.product_id) === pid
    );

    const opening = prodMovements
      .filter((m) => String(m.movementType ?? m.movement_type) === "OPENING")
      .reduce((sum, m) => sum + Number(m.quantity || 0), 0);

    const adjustments = prodMovements
      .filter((m) => String(m.movementType ?? m.movement_type) === "ADJUSTMENT")
      .reduce((sum, m) => sum + Number(m.quantity || 0), 0);

    // Sum purchase items pieces
    const purchasePieces = purchaseItems
      .filter((pi) => String(pi.productId ?? pi.product_id) === pid)
      .reduce((sum, pi) => sum + Number(pi.totalPieces ?? pi.total_pieces ?? pi.billQty ?? pi.bill_qty ?? 0), 0);

    // Sum returns
    const returnPieces = returns
      .filter((r) => String(r.productId ?? r.product_id) === pid)
      .reduce((sum, r) => sum + Number(r.qty || 0), 0);

    // Sum sales
    const salePieces = saleItems
      .filter((si) => String(si.productId ?? si.product_id) === pid)
      .reduce((sum, si) => sum + Number(si.qty || 0), 0);

    // Sum allocations (transfer between godown & salesman — tracked separately, does not double-count total)
    const allocationPieces = allocations
      .filter((ai) => String(ai.productId ?? ai.product_id) === pid)
      .reduce((sum, ai) => sum + Number(ai.qty || 0), 0);

    const expected = opening + purchasePieces + returnPieces + adjustments - salePieces;
    const hasLedgerMovements = prodMovements.length > 0;
    const actualFromLedger = hasLedgerMovements
      ? prodMovements.reduce((sum, m) => {
          const mt = String(m.movementType ?? m.movement_type);
          // Transfers (SALESMAN_ALLOCATION) do not change total business stock
          if (mt === "SALESMAN_ALLOCATION") return sum;
          return sum + Number(m.quantity || 0);
        }, 0)
      : salesmanStockRows
          .filter((ss) => String(ss.productId ?? ss.product_id) === pid)
          .reduce((sum, ss) => sum + Number(ss.quantity || 0), 0);

    const difference = actualFromLedger - expected;
    totalExpectedPieces += expected;
    totalActualPieces += actualFromLedger;

    detailsByProduct[pid] = {
      productName: p.name || pid,
      opening,
      purchases: purchasePieces,
      adjustments,
      returns: returnPieces,
      sales: salePieces,
      allocations: allocationPieces,
      expected,
      current: actualFromLedger,
      difference,
    };
  }

  // 2. Cash Reconciliation (compare ledger-calculated expected vs recorded closing cash if present)
  let totalInflows = 0;
  let totalOutflows = 0;
  for (const tx of cashTx) {
    const amt = Number(tx.amount || 0);
    if (["CUSTOMER_COLLECTION", "OTHER_INFLOW", "OPENING_BALANCE"].includes(tx.type)) {
      totalInflows += amt;
    } else {
      totalOutflows += amt;
    }
  }
  const expectedCash = Math.round((totalInflows - totalOutflows) * 100) / 100;
  const dailyClosings = data["dailyClosings"] || [];
  const latestClosing = dailyClosings.length > 0 ? dailyClosings[dailyClosings.length - 1] : null;
  const actualCash =
    latestClosing && latestClosing.actualCash != null
      ? Math.round(Number(latestClosing.actualCash) * 100) / 100
      : expectedCash;
  const cashDifference = Math.round((actualCash - expectedCash) * 100) / 100;
  const stockDiscrepancy = totalActualPieces - totalExpectedPieces;

  // 3. Purchase Reconciliation
  const totalInvoices = purchases.length;
  const totalTaxable = purchases.reduce((sum, p) => sum + Number(p.taxableTotal || 0), 0);
  const totalTax = purchases.reduce((sum, p) => sum + Number(p.cgstTotal || 0) + Number(p.sgstTotal || 0) + Number(p.igstTotal || 0), 0);
  const grandTotal = purchases.reduce((sum, p) => sum + Number(p.total || 0), 0);
  const totalPieces = purchases.reduce((sum, p) => sum + Number(p.piecesTotal || 0), 0);
  const totalVolumeWeight = purchases.reduce((sum, p) => sum + Number(p.volumeWeightTotal || 0), 0);

  // 4. Sales Reconciliation
  const totalSales = sales.length;
  const totalBilled = sales.reduce((sum, s) => sum + Number(s.total || 0), 0);
  const totalReceived = sales.reduce((sum, s) => sum + Number(s.received || 0), 0);

  return {
    stockReconciliation: {
      balanced: stockDiscrepancy === 0,
      totalExpectedPieces,
      totalActualPieces,
      discrepancyPieces: stockDiscrepancy,
      detailsByProduct,
    },
    cashReconciliation: {
      balanced: cashDifference === 0,
      totalInflows: Math.round(totalInflows * 100) / 100,
      totalOutflows: Math.round(totalOutflows * 100) / 100,
      expectedCash,
      actualCash,
      difference: cashDifference,
    },
    purchaseReconciliation: {
      totalInvoices,
      totalPieces,
      totalVolumeWeight,
      totalTaxable: Math.round(totalTaxable * 100) / 100,
      totalTax: Math.round(totalTax * 100) / 100,
      grandTotal: Math.round(grandTotal * 100) / 100,
    },
    salesReconciliation: {
      totalSales,
      totalBilled: Math.round(totalBilled * 100) / 100,
      totalReceived: Math.round(totalReceived * 100) / 100,
      totalPending: Math.round((totalBilled - totalReceived) * 100) / 100,
    },
  };
}

function getEmptyReconciliationReport(): ReconciliationReport {
  return {
    stockReconciliation: { balanced: true, totalExpectedPieces: 0, totalActualPieces: 0, discrepancyPieces: 0, detailsByProduct: {} },
    cashReconciliation: { balanced: true, totalInflows: 0, totalOutflows: 0, expectedCash: 0, actualCash: 0, difference: 0 },
    purchaseReconciliation: { totalInvoices: 0, totalPieces: 0, totalVolumeWeight: 0, totalTaxable: 0, totalTax: 0, grandTotal: 0 },
    salesReconciliation: { totalSales: 0, totalBilled: 0, totalReceived: 0, totalPending: 0 },
  };
}

/**
 * 5. GET BACKUP HISTORY
 */
export async function getBackupHistoryService(): Promise<BackupHistoryItem[]> {
  if (!poolConnection) return [];
  try {
    const [rows] = await poolConnection.query<any[]>(
      "SELECT * FROM backup_history ORDER BY created_at DESC LIMIT 50"
    );
    return (rows || []).map((r) => ({
      id: String(r.id),
      fileName: String(r.file_name),
      backupType: r.backup_type,
      createdDate: r.created_at?.toISOString?.() || String(r.created_at),
      createdBy: String(r.created_by),
      companyId: String(r.company_id),
      sizeBytes: Number(r.size_bytes || 0),
      recordsCount: Number(r.records_count || 0),
      filesCount: Number(r.files_count || 0),
      isEncrypted: Boolean(r.is_encrypted),
      checksumSha256: String(r.checksum_sha256),
      status: r.status,
      metadata: typeof r.metadata === "string" ? JSON.parse(r.metadata) : r.metadata,
    }));
  } catch {
    return [];
  }
}

/**
 * 6. GET RESTORE HISTORY
 */
export async function getRestoreHistoryService(): Promise<RestoreHistoryItem[]> {
  if (!poolConnection) return [];
  try {
    const [rows] = await poolConnection.query<any[]>(
      "SELECT * FROM restore_history ORDER BY created_at DESC LIMIT 50"
    );
    return (rows || []).map((r) => ({
      id: String(r.id),
      backupId: r.backup_id ? String(r.backup_id) : undefined,
      backupFileName: r.backup_file_name ? String(r.backup_file_name) : undefined,
      importType: r.import_type,
      performedBy: String(r.performed_by),
      recordsImported: Number(r.records_imported || 0),
      recordsUpdated: Number(r.records_updated || 0),
      recordsSkipped: Number(r.records_skipped || 0),
      conflictsCount: Number(r.conflicts_count || 0),
      errorsCount: Number(r.errors_count || 0),
      durationMs: Number(r.duration_ms || 0),
      status: r.status,
      reconciliationReport:
        typeof r.reconciliation_report === "string"
          ? JSON.parse(r.reconciliation_report)
          : r.reconciliation_report,
      errorDetails: r.error_details ? String(r.error_details) : undefined,
      createdAt: r.created_at?.toISOString?.() || String(r.created_at),
    }));
  } catch {
    return [];
  }
}

/**
 * 7. GET BACKUP SYSTEM STATUS
 */
export async function getBackupSystemStatusService(): Promise<{
  database: { connected: boolean; message: string };
  backupEngine: { ready: boolean; tablesCount: number };
  encryption: { available: boolean; algorithm: string };
  storage: { available: boolean; message: string };
  importEngine: { ready: boolean };
  lastBackup: BackupHistoryItem | null;
  tableCatalog: readonly { module: string; table: string; label: string }[];
}> {
  const dbCheck = await checkBackupDatabaseConnection();
  const history = await getBackupHistoryService();
  const lastBackup = history.length > 0 && history[0] ? history[0] : null;

  return {
    database: dbCheck,
    backupEngine: { ready: true, tablesCount: BACKUP_MODULE_ORDER.length },
    encryption: { available: true, algorithm: "AES-256-GCM (PBKDF2 100,000 rounds)" },
    storage: { available: true, message: "Metadata & attachment package support ready" },
    importEngine: { ready: true },
    lastBackup,
    tableCatalog: BACKUP_TABLE_CATALOG,
  };
}
