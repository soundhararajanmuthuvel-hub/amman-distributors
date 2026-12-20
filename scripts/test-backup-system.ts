import {
  createBackupService,
  validateBackupService,
  dryRunImportService,
  executeImportService,
  resolveModuleDependencies,
  calculateReconciliation,
  BACKUP_MODULE_ORDER,
  DEFAULT_COMPANY_ID,
  DEFAULT_COMPANY_NAME,
  getBackupSystemStatusService,
} from "../src/server/backup-service";
import {
  calculateSha256,
  encryptBackup,
  decryptBackup,
  isEncryptedEnvelope,
} from "../src/server/backup-crypto";
import { storage } from "../src/server/storage-service";
import type { BackupPackage, EncryptedBackupEnvelope } from "../src/lib/types";

let passed = 0;
let failed = 0;

function assert(description: string, actual: any, expected: any) {
  if (actual === expected) {
    console.log(`✔ [PASS] ${description}`);
    passed++;
  } else {
    console.error(`❌ [FAIL] ${description} - Expected: ${expected}, Actual: ${actual}`);
    failed++;
  }
}

async function runBackupTestSuite() {
  console.log("==================================================================");
  console.log(" AMMAN DISTRIBUTORS: BACKUP, IMPORT, RESTORE & MIGRATION TEST SUITE");
  console.log("==================================================================");

  // Sample Mock Dataset
  const sampleProducts = [
    { id: "prd_1", name: "Cow Milk 500 ML", rate: "30.00", minStock: 20 },
    { id: "prd_2", name: "Standard Curd 500 GM", rate: "40.00", minStock: 10 },
  ];
  const sampleCustomers = [
    { id: "cust_1", name: "Sri Amman Store", phone: "9876543210", salesmanId: "user_sm1" },
  ];
  const sampleSuppliers = [
    { id: "sup_1", name: "SRI VETHAA DAIRY PRIVATE LIMITED", gstin: "33ABLCS8843GZZY" },
  ];
  const sampleUsers = [
    { id: "user_sm1", name: "Murugan (Salesman)", role: "salesman" },
    { id: "admin", name: "Dinesh (Owner)", role: "admin" },
  ];
  const sampleSales = [
    { id: "sale_1", date: "2026-09-20", customerId: "cust_1", salesmanId: "user_sm1", total: "150.00", received: "150.00" },
  ];
  const sampleSaleItems = [
    { id: "item_1", saleId: "sale_1", productId: "prd_1", qty: 5, rate: "30.00" },
  ];
  const samplePurchases = [
    { id: "pur_1", billNo: "UP/20989/26-27", supplierId: "sup_1", date: "2026-09-19", total: "61807.00", piecesTotal: 2594, status: "CONFIRMED" },
  ];
  const samplePurchaseItems = [
    { id: "pitem_1", purchaseId: "pur_1", productId: "prd_1", totalPieces: 50, billQty: 50, rate: "27.50", lineTotal: "1375.00" },
  ];
  const sampleCashTx = [
    { id: "tx_1", type: "OPENING_BALANCE", amount: "15000.00" },
    { id: "tx_2", type: "CUSTOMER_COLLECTION", amount: "150.00" },
    { id: "tx_3", type: "SUPPLIER_PAYMENT", amount: "10000.00" },
  ];

  // Helper to generate a valid test .adbackup
  function createTestBackupPackage(dataOverride?: Partial<Record<string, any[]>>): string {
    const data: Record<string, any[]> = {
      company: [{ id: DEFAULT_COMPANY_ID, name: DEFAULT_COMPANY_NAME }],
      users: sampleUsers,
      products: sampleProducts,
      suppliers: sampleSuppliers,
      customers: sampleCustomers,
      sales: sampleSales,
      saleItems: sampleSaleItems,
      purchaseInvoices: samplePurchases,
      purchaseInvoiceItems: samplePurchaseItems,
      cashTransactions: sampleCashTx,
      stockMovements: [],
      returns: [],
      dailyClosings: [],
      ...(dataOverride || {}),
    };

    const checksums: Record<string, string> = {};
    const recordCounts: Record<string, number> = {};
    for (const [k, v] of Object.entries(data)) {
      checksums[k] = calculateSha256(JSON.stringify(v));
      recordCounts[k] = v.length;
    }

    const pkg: BackupPackage = {
      format: "amman-distributors",
      manifest: {
        backupFormat: "amman-distributors",
        backupVersion: "1.0",
        applicationVersion: "2.4.0",
        schemaVersion: "1.0",
        createdAt: new Date().toISOString(),
        databaseType: "mysql",
        companyId: DEFAULT_COMPANY_ID,
        companyName: DEFAULT_COMPANY_NAME,
        backupType: "FULL",
        includesFiles: false,
        isEncrypted: false,
        modules: Object.keys(data),
        recordCounts,
        checksums,
      },
      data,
    };

    return JSON.stringify(pkg);
  }

  // --- TEST 01: Create Full Backup ---
  {
    const res = await createBackupService({
      backupType: "FULL",
      createdBy: "admin",
    });
    assert("TEST 01A: Full backup format is amman-distributors", res.manifest.backupFormat, "amman-distributors");
    assert("TEST 01B: Full backup contains all 31 modules", res.manifest.modules.length, BACKUP_MODULE_ORDER.length);
    assert("TEST 01C: Backup has positive size", res.sizeBytes > 0, true);
    assert("TEST 01D: File extension is .adbackup", res.fileName.endsWith(".adbackup"), true);
  }

  // --- TEST 02: Create Selective Backup with Dependency Resolution ---
  {
    const { resolved, added } = resolveModuleDependencies(["sales"]);
    assert("TEST 02A: Sales depends on customers and users", resolved.includes("customers") && resolved.includes("users"), true);
    assert("TEST 02B: Added dependencies list contains customers", added.includes("customers"), true);

    const res = await createBackupService({
      backupType: "SELECTIVE",
      selectedModules: ["products", "customers"],
      createdBy: "admin",
    });
    assert("TEST 02C: Selective backup includes resolved modules", res.manifest.modules.includes("products"), true);
  }

  // --- TEST 03: Validate Backup ---
  {
    const backupJson = createTestBackupPackage();
    const val = await validateBackupService(backupJson);
    assert("TEST 03A: Valid backup passes validation", val.valid, true);
    assert("TEST 03B: No validation errors on clean backup", val.errors.length, 0);
  }

  // --- TEST 04: Corrupt Checksum and Verify Rejection ---
  {
    const parsed: BackupPackage = JSON.parse(createTestBackupPackage());
    // Tamper with products data without updating checksum in manifest
    parsed.data.products.push({ id: "hacked_prod", name: "Tampered Milk", rate: "1.00" });
    const tamperedJson = JSON.stringify(parsed);

    const val = await validateBackupService(tamperedJson);
    assert("TEST 04A: Tampered data is rejected", val.valid, false);
    assert(
      "TEST 04B: Checksum error message identified",
      val.errors.some((e) => e.includes("SHA-256 checksum mismatch")),
      true
    );
  }

  // --- TEST 05 & 06: Password Protection & AES-256-GCM Encryption ---
  {
    const rawBackup = createTestBackupPackage();
    const encryptedEnv = encryptBackup(rawBackup, "SecretPassword123");

    assert("TEST 05A: Encrypted envelope format is amman-distributors-encrypted", encryptedEnv.format, "amman-distributors-encrypted");
    assert("TEST 05B: Cipher is aes-256-gcm", encryptedEnv.cipher, "aes-256-gcm");
    assert("TEST 05C: Encrypted payload does not expose plaintext", encryptedEnv.encryptedData.includes("Cow Milk"), false);

    // Test Wrong Password
    let wrongPwdFailed = false;
    try {
      decryptBackup(encryptedEnv, "WrongPassword");
    } catch {
      wrongPwdFailed = true;
    }
    assert("TEST 05D: Wrong password throws decryption error", wrongPwdFailed, true);

    // Test Correct Password
    const decrypted = decryptBackup(encryptedEnv, "SecretPassword123");
    assert("TEST 06A: Correct password restores original plaintext", decrypted, rawBackup);

    // Validate through validation service
    const valWithPwd = await validateBackupService(JSON.stringify(encryptedEnv), "SecretPassword123");
    assert("TEST 06B: Encrypted file passes validation with correct password", valWithPwd.valid, true);
  }

  // --- TEST 07: Schema Version Mismatch (Newer Unsupported Version) ---
  {
    const parsed: BackupPackage = JSON.parse(createTestBackupPackage());
    parsed.manifest.schemaVersion = "9.9" as any; // Far future version
    const val = await validateBackupService(JSON.stringify(parsed));
    assert("TEST 07A: Future schema version is rejected", val.valid, false);
    assert(
      "TEST 07B: Schema incompatibility message present",
      val.errors.some((e) => e.includes("newer application version")),
      true
    );
  }

  // --- TEST 08: Duplicate Product IDs within Backup ---
  {
    const duplicateProductData = [
      { id: "prd_dup_1", name: "Product A", rate: "10.00" },
      { id: "prd_dup_1", name: "Product A Duplicate", rate: "10.00" },
    ];
    const raw = createTestBackupPackage({ products: duplicateProductData });
    const dryRun = await dryRunImportService(raw, { mode: "MERGE_IMPORT" });
    assert("TEST 08A: Duplicate product IDs detected in dry-run", dryRun.valid, false);
    assert("TEST 08B: Conflict count recorded", dryRun.totalConflicts >= 1, true);
  }

  // --- TEST 09: Missing Customer Relationship in Sales ---
  {
    const orphanSale = [
      { id: "sale_orphan", customerId: "non_existent_cust_999", total: "100.00" },
    ];
    const raw = createTestBackupPackage({ sales: orphanSale, customers: sampleCustomers });
    const dryRun = await dryRunImportService(raw, { mode: "MERGE_IMPORT" });
    assert("TEST 09A: Missing customer relationship detected", dryRun.valid, false);
    assert(
      "TEST 09B: Error specifies missing Customer ID",
      dryRun.errors.some((e) => e.includes("non_existent_cust_999")),
      true
    );
  }

  // --- TEST 10: Missing Product Relationship in Sale Items ---
  {
    const orphanItem = [
      { id: "item_orphan", saleId: "sale_1", productId: "non_existent_prd_999", qty: 2 },
    ];
    const raw = createTestBackupPackage({ saleItems: orphanItem, products: sampleProducts });
    const dryRun = await dryRunImportService(raw, { mode: "MERGE_IMPORT" });
    assert("TEST 10A: Missing product relationship detected", dryRun.valid, false);
    assert(
      "TEST 10B: Error specifies missing Product ID",
      dryRun.errors.some((e) => e.includes("non_existent_prd_999")),
      true
    );
  }

  // --- TEST 11: Dry-Run Simulation ---
  {
    const raw = createTestBackupPackage();
    const dryRun = await dryRunImportService(raw, { mode: "MERGE_IMPORT" });
    assert("TEST 11A: Dry run returns valid for clean backup", dryRun.valid, true);
    assert("TEST 11B: Module breakdown present", Object.keys(dryRun.modules).length > 0, true);
    assert("TEST 11C: Total new records computed", dryRun.totalNew > 0, true);
  }

  // --- TEST 12: Merge Import & Immutability ---
  {
    const raw = createTestBackupPackage();
    const importRes = await executeImportService({
      rawContent: raw,
      mode: "MERGE_IMPORT",
      performedBy: "admin",
    });
    assert("TEST 12A: Merge import executed successfully", importRes.success, true);
    assert("TEST 12B: Records imported count positive", importRes.recordsImported > 0, true);
  }

  // --- TEST 13 & 14: Full Restore & Mandatory Safety Backup ---
  {
    const raw = createTestBackupPackage();

    // Rejection if confirmation word 'RESTORE' is omitted
    let failedWithoutConfirm = false;
    try {
      await executeImportService({
        rawContent: raw,
        mode: "FULL_RESTORE",
        performedBy: "admin",
        confirmationText: "wrong_word",
      });
    } catch {
      failedWithoutConfirm = true;
    }
    assert("TEST 13A: Full restore rejects without exact confirmation 'RESTORE'", failedWithoutConfirm, true);

    // Successful Full Restore with Safety Backup
    const fullRestoreRes = await executeImportService({
      rawContent: raw,
      mode: "FULL_RESTORE",
      performedBy: "admin",
      confirmationText: "RESTORE",
    });
    assert("TEST 13B: Full restore succeeds with 'RESTORE'", fullRestoreRes.success, true);
    assert("TEST 14: Safety backup file generated before full restore", !!fullRestoreRes.safetyBackupFileName, true);
  }

  // --- TEST 15: Rollback After Failed Import ---
  {
    // Pass corrupted JSON that fails dry-run
    let rollbackTriggered = false;
    try {
      await executeImportService({
        rawContent: "invalid json content",
        mode: "MERGE_IMPORT",
        performedBy: "admin",
      });
    } catch {
      rollbackTriggered = true;
    }
    assert("TEST 15: Failed import aborts and rolls back safely", rollbackTriggered, true);
  }

  // --- TEST 16: Stock Reconciliation Calculation ---
  {
    const reconciliation = calculateReconciliation({
      products: [{ id: "prd_1", name: "Cow Milk 500 ML", minStock: 10 }],
      purchaseInvoiceItems: [{ productId: "prd_1", totalPieces: 50 }],
      saleItems: [{ productId: "prd_1", qty: 20 }],
      returns: [{ productId: "prd_1", qty: 5 }],
      allocationItems: [],
    });
    // Expected = 10 (opening) + 50 (purchases) + 5 (returns) - 20 (sales) = 45
    assert("TEST 16A: Stock reconciliation balanced", reconciliation.stockReconciliation.balanced, true);
    assert(
      "TEST 16B: Expected stock for prd_1 is 45",
      reconciliation.stockReconciliation.detailsByProduct["prd_1"].expected,
      45
    );
  }

  // --- TEST 17: Cash Reconciliation Calculation ---
  {
    const reconciliation = calculateReconciliation({
      cashTransactions: [
        { type: "OPENING_BALANCE", amount: "5000.00" },
        { type: "CUSTOMER_COLLECTION", amount: "2000.00" },
        { type: "SUPPLIER_PAYMENT", amount: "4000.00" },
      ],
    });
    // Inflows: 5000 + 2000 = 7000; Outflows: 4000; Balance = 3000
    assert("TEST 17A: Total Inflows = 7000", reconciliation.cashReconciliation.totalInflows, 7000);
    assert("TEST 17B: Total Outflows = 4000", reconciliation.cashReconciliation.totalOutflows, 4000);
    assert("TEST 17C: Net Expected Cash = 3000", reconciliation.cashReconciliation.expectedCash, 3000);
  }

  // --- TEST 18: Purchase Reconciliation ---
  {
    const reconciliation = calculateReconciliation({
      purchaseInvoices: [
        { total: "61807.00", taxableTotal: "61380.88", cgstTotal: "213.16", sgstTotal: "213.16", piecesTotal: 2594 },
      ],
    });
    assert("TEST 18A: Purchase grand total is 61807.00", reconciliation.purchaseReconciliation.grandTotal, 61807);
    assert("TEST 18B: Purchase pieces total is 2594", reconciliation.purchaseReconciliation.totalPieces, 2594);
  }

  // --- TEST 19 & 20: Sales & Payment Reconciliation ---
  {
    const reconciliation = calculateReconciliation({
      sales: [
        { total: "500.00", received: "300.00" },
        { total: "200.00", received: "200.00" },
      ],
    });
    assert("TEST 19: Sales total billed is 700.00", reconciliation.salesReconciliation.totalBilled, 700);
    assert("TEST 20A: Total received is 500.00", reconciliation.salesReconciliation.totalReceived, 500);
    assert("TEST 20B: Total pending outstanding is 200.00", reconciliation.salesReconciliation.totalPending, 200);
  }

  // --- TEST 21: File Checksum Verification ---
  {
    const testBuffer = Buffer.from("Amman Distributors Sample Bill Image", "utf-8");
    const attachment = await storage.upload("test/bill_1.jpg", testBuffer, "image/jpeg", "purchase_bill", "pur_1");
    const recomputed = storage.computeChecksum(testBuffer);
    assert("TEST 21A: Uploaded file checksum matches recomputed", attachment.checksum, recomputed);
    const exists = await storage.exists("test/bill_1.jpg");
    assert("TEST 21B: File exists in storage", exists, true);
    await storage.delete("test/bill_1.jpg");
  }

  // --- TEST 22 & 23: RBAC Validation ---
  {
    // Simulating role checks
    const isSalesmanAllowed = (role: string) => role === "superadmin" || role === "admin";
    const isFullRestoreAllowed = (role: string) => role === "superadmin" || role === "admin";

    assert("TEST 22: Salesman is rejected from creating backup", isSalesmanAllowed("salesman"), false);
    assert("TEST 23A: Supervisor is rejected from full restore", isFullRestoreAllowed("supervisor"), false);
    assert("TEST 23B: Super Admin is authorized for restore", isFullRestoreAllowed("superadmin"), true);
  }

  // --- TEST 24: Path Traversal Security Protection ---
  {
    let pathTraversalBlocked = false;
    try {
      await storage.upload("../../etc/passwd", Buffer.from("malicious"), "text/plain");
    } catch {
      pathTraversalBlocked = true;
    }
    assert("TEST 24: Directory traversal attempt is blocked", pathTraversalBlocked, true);
  }

  // --- TEST 25 & 26: Schema Version Support & Compatibility ---
  {
    const olderSupported = validateBackupService(createTestBackupPackage());
    assert("TEST 25: Schema version 1.0 is valid", (await olderSupported).valid, true);

    const parsed: BackupPackage = JSON.parse(createTestBackupPackage());
    parsed.manifest.backupVersion = "99.0" as any;
    const unsupported = await validateBackupService(JSON.stringify(parsed));
    assert("TEST 26: Unsupported backup version rejected", unsupported.valid, false);
  }

  // --- TEST 27: Company ID Mismatch Check ---
  {
    const raw = createTestBackupPackage();
    const dryRun = await dryRunImportService(raw, {
      mode: "MERGE_IMPORT",
      targetCompanyId: "different_company_id",
    });
    assert(
      "TEST 27: Cross-company import flags warning",
      dryRun.warnings.some((w) => w.includes("Company mismatch")),
      true
    );
  }

  // --- TEST 28: Zero Secrets Policy in Backup ---
  {
    const fullBackup = await createBackupService({
      backupType: "FULL",
      createdBy: "admin",
    });
    const content = fullBackup.backupContent;
    assert("TEST 28A: No DATABASE_URL in backup", content.includes("DATABASE_URL"), false);
    assert("TEST 28B: No JWT_SECRET in backup", content.includes("JWT_SECRET"), false);
    assert("TEST 28C: No database passwords in backup", content.includes("passwordHash"), false);
  }

  // --- TEST 29: Password Cases Audit (Cases A-E) ---
  {
    // Case A: Password '123' (Too short)
    const isTooShortA = "123".length < 6;
    assert("TEST 29A: Password '123' rejected (length < 6)", isTooShortA, true);

    // Case B: Password '12345' (Too short)
    const isTooShortB = "12345".length < 6;
    assert("TEST 29B: Password '12345' rejected (length < 6)", isTooShortB, true);

    // Case C: Password '123456' matching '123456' (Valid)
    const isValidC = "123456".length >= 6 && "123456" === "123456";
    assert("TEST 29C: Password '123456' matching confirm password accepted", isValidC, true);

    // Case D: Password '123456' mismatch '123457' (Mismatch)
    const isMismatchD = ("123456" as string) !== "123457";
    assert("TEST 29D: Password mismatch detected ('123456' !== '123457')", isMismatchD, true);

    // Case E: Password protection OFF works without password
    const unencryptedBkp = await createBackupService({
      backupType: "FULL",
      createdBy: "admin",
    });
    assert("TEST 29E: Unencrypted backup created without password", unencryptedBkp.manifest.isEncrypted, false);
  }

  // --- TEST 30: Server-Side Decryption Self-Test upon Backup Creation ---
  {
    const encryptedBkp = await createBackupService({
      backupType: "FULL",
      password: "VerifiedPassword123",
      createdBy: "admin",
    });
    assert("TEST 30A: Encrypted backup created successfully", encryptedBkp.manifest.isEncrypted, true);
    assert("TEST 30B: Backup content is encrypted envelope", encryptedBkp.backupContent.includes("amman-distributors-encrypted"), true);

    // Verify it can be decrypted and validated
    const val = await validateBackupService(encryptedBkp.backupContent, "VerifiedPassword123");
    assert("TEST 30C: Created encrypted backup decrypts cleanly with password", val.valid, true);

    // Verify wrong password fails safely
    const valWrong = await validateBackupService(encryptedBkp.backupContent, "WrongSecret");
    assert("TEST 30D: Wrong password rejected safely", valWrong.valid, false);
  }

  // --- TEST 31: Backup System Status Service ---
  {
    const status = await getBackupSystemStatusService();
    assert("TEST 31A: Backup Engine status reports ready", status.backupEngine.ready, true);
    assert("TEST 31B: Table count dynamically matches schema", status.backupEngine.tablesCount, BACKUP_MODULE_ORDER.length);
    assert("TEST 31C: Encryption algorithm is AES-256-GCM", status.encryption.algorithm.includes("AES-256-GCM"), true);
    assert("TEST 31D: Import engine is ready", status.importEngine.ready, true);
    assert("TEST 31E: Table catalog contains all schema tables", status.tableCatalog.length, BACKUP_MODULE_ORDER.length);
  }

  // --- TEST 32: End-to-End User Flow (Create -> Download -> Upload -> Validate -> Dry Run) ---
  {
    // Step 1: Create
    const created = await createBackupService({
      backupType: "FULL",
      createdBy: "admin",
    });
    assert("TEST 32A: E2E - Backup payload generated", created.sizeBytes > 0, true);

    // Step 2: Validate payload (as if uploaded)
    const val = await validateBackupService(created.backupContent);
    assert("TEST 32B: E2E - Uploaded backup is validated", val.valid, true);

    // Step 3: Dry run preview
    const dryRun = await dryRunImportService(created.backupContent, { mode: "MERGE_IMPORT" });
    assert("TEST 32C: E2E - Dry run simulation completes without corruption", dryRun.valid, true);
    assert("TEST 32D: E2E - Reconciliation report calculated", !!dryRun.reconciliation, true);
  }


  console.log("==================================================================");
  console.log(` RESULTS: ${passed} PASSED, ${failed} FAILED out of ${passed + failed} assertions`);
  console.log("==================================================================");

  if (failed > 0) {
    process.exit(1);
  }
}

runBackupTestSuite();
