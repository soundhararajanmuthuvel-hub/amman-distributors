export type Role = "superadmin" | "admin" | "supervisor" | "salesman";

export interface User {
  id: string;
  name: string;
  phone: string;
  email?: string | undefined;
  role: Role;
  permissions?: string[] | undefined;
  active: boolean;
  createdAt?: string | undefined;
}

export interface Product {
  id: string;
  name: string;
  sku?: string | undefined;
  barcode?: string | undefined;
  category: string;
  packSize: string;
  unit: string;
  unitVolume?: number | undefined; // in Litres, e.g. 0.500
  unitWeight?: number | undefined; // in KG, e.g. 0.105
  piecesPerCrate?: number | undefined; // units per crate, e.g. 24
  hsnCode?: string | undefined;
  mrp: number;
  rate: number; // Default selling price
  currentPurchasePrice?: number | undefined;
  gstPercent?: number | undefined;
  minStock?: number | undefined;
  supplierId?: string | undefined;
  active: boolean;
}

export interface Supplier {
  id: string;
  name: string;
  code: string;
  phone: string;
  altPhone?: string | undefined;
  address?: string | undefined;
  billingAddress?: string | undefined;
  deliveryAddress?: string | undefined;
  gstin?: string | undefined;
  paymentTerms?: string | undefined;
  openingBalance: number;
  currentPayable: number;
  lastPurchaseDate?: string | undefined;
  lastPurchaseAmount?: number | undefined;
  active: boolean;
}

export interface SupplierProductPrice {
  id: string;
  supplierId: string;
  productId: string;
  purchasePrice: number;
  previousPrice: number;
  diffAmount: number;
  percentageChange: number;
  invoiceId?: string | undefined;
  changedBy?: string | undefined;
  effectiveDate: string;
  createdAt?: string | undefined;
}

export interface CashTransaction {
  id: string;
  date: string;
  time: string;
  type: "CUSTOMER_COLLECTION" | "SUPPLIER_PAYMENT" | "EXPENSE" | "OTHER_INFLOW" | "OPENING_BALANCE";
  amount: number;
  mode: "cash" | "upi" | "bank" | "other";
  referenceId?: string;
  partyName?: string;
  description?: string;
  userId?: string;
}

export interface Customer {
  id: string;
  name: string;
  owner: string;
  phone: string;
  address: string;
  type: string;
  active: boolean;
  salesmanId: string;
  /** product id -> saved customer price (locked from first bill) */
  prices: Record<string, number>;
  openingOutstanding: number;
}

export interface Salesman {
  id: string;
  name: string;
  phone: string;
  routeName: string;
  active: boolean;
}

export interface Attendance {
  id: string;
  salesmanId: string;
  userId?: string | undefined;
  date: string;
  checkIn: string;
  status: "present" | "closed";
  closedAt?: string | undefined;
  workingDuration?: string | undefined;
}

export interface LineItem {
  productId: string;
  qty: number;
  rate: number;
}

export interface PurchaseItem {
  productId: string;
  crateQuantity?: number | undefined; // Number of packaging crates
  packetQuantity?: number | undefined; // Loose packets/units
  totalPieces?: number | undefined; // (crates * piecesPerCrate) + packetQuantity
  volumeWeight?: number | undefined; // LTR / KG
  billQty: number; // Total billed pieces (QTY NOS)
  verifiedQty: number; // Physical verified count (QTY NOS)
  rate: number; // Unit purchase rate on bill
  mrp?: number | undefined;
  hsnCode?: string | undefined;
  gstRate?: number | undefined; // e.g. 0 or 5
  gstPercent?: number | undefined;
  taxableAmount?: number | undefined;
  cgstAmount?: number | undefined;
  sgstAmount?: number | undefined;
  igstAmount?: number | undefined;
  lineTotal?: number | undefined;
}

export interface PurchasePhysicalVerification {
  id?: string | undefined;
  purchaseInvoiceId?: string | undefined;
  productId: string;
  expectedCrates: number;
  expectedPackets: number;
  expectedPieces: number;
  expectedVolumeWeight: number;
  actualCrates: number;
  actualPackets: number;
  actualPieces: number;
  actualVolumeWeight: number;
  differencePieces: number;
  differenceVolumeWeight: number;
  status: "MATCHED" | "SHORTAGE" | "EXCESS";
  remarks?: string | undefined;
  verifiedBy?: string | undefined;
  verifiedAt?: string | undefined;
}

export interface Purchase {
  id: string;
  date: string;
  supplierId?: string | undefined;
  supplier: string;
  billNo: string; // Invoice / Bill Number
  invoiceNumber?: string | undefined;
  poNumber?: string | undefined;
  route?: string | undefined; // e.g. KUMBAKONAM [KM]
  subRoute?: string | undefined; // e.g. Kumbakonam - Local
  session?: "MORNING" | "EVENING" | "OTHER" | undefined;
  vehicleNumber?: string | undefined;
  driverName?: string | undefined;
  salesmanName?: string | undefined;
  billingAddress?: string | undefined;
  deliveryAddress?: string | undefined;
  supplierAddress?: string | undefined;
  supplierGstin?: string | undefined;
  supplierMobile?: string | undefined;
  notes?: string | undefined;
  status?:
    | "DRAFT"
    | "BILL_UPLOADED"
    | "DATA_ENTERED"
    | "VERIFICATION_PENDING"
    | "PHYSICAL_COUNT_PENDING"
    | "READY_TO_CONFIRM"
    | "CONFIRMED"
    | "CANCELLED"
    | undefined;
  cratesTotal?: number | undefined;
  packetsTotal?: number | undefined;
  piecesTotal?: number | undefined;
  volumeWeightTotal?: number | undefined;
  taxableTotal?: number | undefined;
  cgstTotal?: number | undefined;
  sgstTotal?: number | undefined;
  igstTotal?: number | undefined;
  roundOff?: number | undefined;
  items: PurchaseItem[];
  total: number;
  paidAmount?: number | undefined;
  pendingAmount?: number | undefined;
  paymentStatus?: "paid" | "partial" | "pending" | undefined;
  paymentMode?: "cash" | "upi" | "bank" | "other" | undefined;
  billPhoto?: string | undefined;
  // Page 2 Account Summary (Financial Ledger)
  accountOpBalance?: number | undefined;
  accountSales?: number | undefined;
  accountClBalance?: number | undefined;
  accountLastRecDate?: string | undefined;
  accountLastRecAmount?: number | undefined;
  accountLastCrateDate?: string | undefined;
  accountLastCrateNos?: number | undefined;
  accountLoanBalance?: number | undefined;
  // Physical Verification Meta
  discrepancyStatus?: "NONE" | "DETECTED" | "RESOLVED" | undefined;
  discrepancyAction?: string | undefined;
  discrepancyNotes?: string | undefined;
  physicalVerifications?: PurchasePhysicalVerification[] | undefined;
  verifiedBy?: string | undefined;
  verifiedAt?: string | undefined;
}

export interface Allocation {
  id: string;
  date: string;
  salesmanId: string;
  items: { productId: string; qty: number }[];
}

export type PayStatus = "paid" | "partial" | "pending";
export type PayMode = "cash" | "upi" | "other";

export interface Sale {
  id: string;
  date: string;
  time: string;
  customerId: string;
  salesmanId: string;
  items: LineItem[];
  total: number;
  received: number;
  status: PayStatus;
  mode: PayMode;
  denominations?: Record<string, number> | undefined;
}

export interface ReturnRec {
  id: string;
  date: string;
  salesmanId: string;
  customerId?: string | undefined;
  productId: string;
  qty: number;
  reason: string;
}

export type AttendanceStatus = "present" | "absent" | "leave" | "half_day" | "pending_leave";
export type LeaveStatus = "available" | "leave_requested" | "leave_approved" | "absent";

export interface DailyStaffAvailability {
  id: string;
  businessDate: string;
  userId: string;
  role: Role;
  attendanceStatus: AttendanceStatus;
  leaveStatus: LeaveStatus;
  isAvailable: boolean;
  reason?: string;
}

export type DutyAssignmentType = "NONE" | "SUPERVISOR" | "SENIOR_MANAGEMENT" | "TWO_PERSON_SENIOR";
export type DutyAssignmentStatus =
  | "NOT_REQUIRED"
  | "PENDING_ASSIGNMENT"
  | "ASSIGNED"
  | "PENDING_TWO_PERSON_ASSIGNMENT"
  | "FIRST_PERSON_ACCEPTED"
  | "SECOND_PERSON_ACCEPTED"
  | "ACCEPTED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "CANCELLED";

export interface TemporaryDutyAssignment {
  id: string;
  businessDate: string;
  assignmentType: DutyAssignmentType;
  requiredPersonCount: number;
  status: DutyAssignmentStatus;
  primaryUserId?: string;
  secondaryUserId?: string;
  absentStaffCount: number;
  absentStaffIds?: string[];
  affectedRoutes?: string[];
  reason?: string;
  createdAt?: string;
  acceptedAt?: string;
  completedAt?: string;
}

export interface TemporaryDutyMember {
  id: string;
  assignmentId: string;
  userId: string;
  role: string;
  sequence: number;
  acceptanceStatus: "PENDING" | "ACCEPTED" | "REJECTED";
  acceptedAt?: string;
}

export interface AssignmentAuditLog {
  id: string;
  assignmentId: string;
  action: string;
  performedBy: string;
  oldStatus?: string;
  newStatus?: string;
  metadata?: any;
  createdAt?: string;
}

export interface AppState {
  users: User[];
  products: Product[];
  suppliers: Supplier[];
  supplierPrices: SupplierProductPrice[];
  cashTransactions: CashTransaction[];
  customers: Customer[];
  salesmen: Salesman[];
  attendance: Attendance[];
  purchases: Purchase[];
  allocations: Allocation[];
  sales: Sale[];
  returns: ReturnRec[];
  /** date -> productId -> qty (main godown opening stock) */
  openingStock: Record<string, Record<string, number>>;
  session: { role: Role; salesmanId?: string | undefined } | null;
  today: string;
  staffAvailability: DailyStaffAvailability[];
  activeDutyAssignment: TemporaryDutyAssignment | null;
  dutyMembers: TemporaryDutyMember[];
  dutyAuditLogs: AssignmentAuditLog[];
}

// ==========================================
// BACKUP, IMPORT, RESTORE & MIGRATION TYPES
// ==========================================

export type BackupType = "FULL" | "SELECTIVE" | "MIGRATION" | "OPERATIONAL";

export type ImportMode = "FULL_RESTORE" | "MERGE_IMPORT" | "DATA_IMPORT" | "MIGRATION_IMPORT";

export interface StorageAttachment {
  fileId: string;
  storageKey: string;
  fileName: string;
  mimeType: string;
  size: number;
  checksum: string;
  relatedRecord: string;
  category: "purchase_bill" | "product_image" | "document" | "other";
  dataBase64?: string;
}

export interface BackupManifest {
  backupFormat: "amman-distributors";
  backupVersion: "1.0";
  applicationVersion: string;
  schemaVersion: "1.0";
  createdAt: string;
  databaseType: "mysql";
  companyId: string;
  companyName: string;
  backupType: BackupType;
  includesFiles: boolean;
  isEncrypted: boolean;
  modules: string[];
  recordCounts: Record<string, number>;
  checksums: Record<string, string>; // SHA-256 hash per module data JSON
}

export interface BackupPackage {
  format: "amman-distributors";
  manifest: BackupManifest;
  data: Record<string, any[]>;
  files?: StorageAttachment[];
}

export interface EncryptedBackupEnvelope {
  format: "amman-distributors-encrypted";
  version: "1.0";
  cipher: "aes-256-gcm";
  kdf: "pbkdf2";
  kdfParams: { iterations: number; hash: string };
  salt: string;
  iv: string;
  authTag: string;
  encryptedData: string;
}

export interface ReconciliationReport {
  stockReconciliation: {
    balanced: boolean;
    totalExpectedPieces: number;
    totalActualPieces: number;
    discrepancyPieces: number;
    detailsByProduct: Record<
      string,
      {
        productName: string;
        opening: number;
        purchases: number;
        adjustments: number;
        returns: number;
        sales: number;
        allocations: number;
        expected: number;
        current: number;
        difference: number;
      }
    >;
  };
  cashReconciliation: {
    balanced: boolean;
    totalInflows: number;
    totalOutflows: number;
    expectedCash: number;
    actualCash: number;
    difference: number;
  };
  purchaseReconciliation: {
    totalInvoices: number;
    totalPieces: number;
    totalVolumeWeight: number;
    totalTaxable: number;
    totalTax: number;
    grandTotal: number;
  };
  salesReconciliation: {
    totalSales: number;
    totalBilled: number;
    totalReceived: number;
    totalPending: number;
  };
}

export interface DryRunModuleStats {
  module: string;
  totalInBackup: number;
  newRecords: number;
  existingRecords: number;
  conflictingRecords: number;
  errors: string[];
}

export interface DryRunResult {
  valid: boolean;
  manifest: BackupManifest;
  modules: Record<string, DryRunModuleStats>;
  totalNew: number;
  totalExisting: number;
  totalConflicts: number;
  errors: string[];
  warnings: string[];
  missingDependencies: string[];
  reconciliation: ReconciliationReport;
}

export interface BackupHistoryItem {
  id: string;
  fileName: string;
  backupType: BackupType;
  createdDate: string;
  createdBy: string;
  companyId: string;
  sizeBytes: number;
  recordsCount: number;
  filesCount: number;
  isEncrypted: boolean;
  checksumSha256: string;
  status: "COMPLETED" | "FAILED" | "DELETED";
  metadata?: any;
}

export interface RestoreHistoryItem {
  id: string;
  backupId?: string | undefined;
  backupFileName?: string | undefined;
  importType: ImportMode;
  performedBy: string;
  recordsImported: number;
  recordsUpdated: number;
  recordsSkipped: number;
  conflictsCount: number;
  errorsCount: number;
  durationMs: number;
  status: "VALIDATING" | "PREVIEW" | "IN_PROGRESS" | "COMPLETED" | "FAILED" | "ROLLED_BACK" | "CANCELLED";
  reconciliationReport?: ReconciliationReport | undefined;
  errorDetails?: string | undefined;
  createdAt: string;
}

