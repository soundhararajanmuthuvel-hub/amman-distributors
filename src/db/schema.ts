import {
  mysqlTable,
  varchar,
  boolean,
  decimal,
  timestamp,
  mysqlEnum,
  int,
  date,
  json,
  text,
  index,
} from "drizzle-orm/mysql-core";

// 1. Users Table
export const users = mysqlTable("users", {
  id: varchar("id", { length: 50 }).primaryKey(),
  name: varchar("name", { length: 100 }).notNull(),
  phone: varchar("phone", { length: 20 }).notNull(),
  email: varchar("email", { length: 100 }),
  passwordHash: varchar("password_hash", { length: 255 }),
  role: mysqlEnum("role", ["superadmin", "admin", "supervisor", "salesman"]).notNull().default("salesman"),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow(),
});

// 2. Products Table
export const products = mysqlTable("products", {
  id: varchar("id", { length: 50 }).primaryKey(),
  name: varchar("name", { length: 100 }).notNull(),
  sku: varchar("sku", { length: 50 }).notNull().default(""),
  barcode: varchar("barcode", { length: 50 }),
  category: varchar("category", { length: 50 }).notNull(),
  packSize: varchar("pack_size", { length: 50 }).notNull(),
  unit: varchar("unit", { length: 20 }).notNull().default("pkt"),
  unitVolume: decimal("unit_volume", { precision: 8, scale: 3 }).default("0.000"), // Volume in Litres
  unitWeight: decimal("unit_weight", { precision: 8, scale: 3 }).default("0.000"), // Weight in KG
  piecesPerCrate: int("pieces_per_crate").notNull().default(1),
  hsnCode: varchar("hsn_code", { length: 30 }).default(""),
  mrp: decimal("mrp", { precision: 10, scale: 2 }).notNull().default("0.00"),
  rate: decimal("rate", { precision: 10, scale: 2 }).notNull().default("0.00"), // Default selling rate
  currentPurchasePrice: decimal("current_purchase_price", { precision: 10, scale: 2 })
    .notNull()
    .default("0.00"),
  gstPercent: decimal("gst_percent", { precision: 5, scale: 2 }).notNull().default("0.00"),
  minStock: int("min_stock").notNull().default(10),
  supplierId: varchar("supplier_id", { length: 50 }),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow(),
});

// 2a. Suppliers Table
export const suppliers = mysqlTable("suppliers", {
  id: varchar("id", { length: 50 }).primaryKey(),
  name: varchar("name", { length: 100 }).notNull(),
  code: varchar("code", { length: 50 }).notNull().default(""),
  phone: varchar("phone", { length: 20 }).notNull(),
  altPhone: varchar("alt_phone", { length: 20 }),
  address: varchar("address", { length: 250 }),
  billingAddress: varchar("billing_address", { length: 250 }),
  deliveryAddress: varchar("delivery_address", { length: 250 }),
  gstin: varchar("gstin", { length: 30 }),
  paymentTerms: varchar("payment_terms", { length: 100 }).default("Immediate"),
  openingBalance: decimal("opening_balance", { precision: 10, scale: 2 }).notNull().default("0.00"),
  currentPayable: decimal("current_payable", { precision: 10, scale: 2 }).notNull().default("0.00"),
  lastPurchaseDate: date("last_purchase_date"),
  lastPurchaseAmount: decimal("last_purchase_amount", { precision: 10, scale: 2 }).default("0.00"),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow(),
});

// 2b. Supplier Product Prices / Purchase Price History Table
export const supplierProductPrices = mysqlTable("supplier_product_prices", {
  id: varchar("id", { length: 50 }).primaryKey(),
  supplierId: varchar("supplier_id", { length: 50 }).notNull(),
  productId: varchar("product_id", { length: 50 }).notNull(),
  purchasePrice: decimal("purchase_price", { precision: 10, scale: 2 }).notNull(),
  previousPrice: decimal("previous_price", { precision: 10, scale: 2 }).notNull().default("0.00"),
  diffAmount: decimal("diff_amount", { precision: 10, scale: 2 }).notNull().default("0.00"),
  percentageChange: decimal("percentage_change", { precision: 6, scale: 2 }).notNull().default("0.00"),
  invoiceId: varchar("invoice_id", { length: 50 }),
  changedBy: varchar("changed_by", { length: 50 }),
  effectiveDate: date("effective_date").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// 3. Customers Table
export const customers = mysqlTable("customers", {
  id: varchar("id", { length: 50 }).primaryKey(),
  name: varchar("name", { length: 100 }).notNull(),
  owner: varchar("owner", { length: 100 }),
  phone: varchar("phone", { length: 20 }).notNull(),
  address: varchar("address", { length: 250 }),
  type: varchar("type", { length: 50 }).notNull().default("Retail Shop"),
  active: boolean("active").notNull().default(true),
  salesmanId: varchar("salesman_id", { length: 50 }).notNull(),
  openingOutstanding: decimal("opening_outstanding", { precision: 10, scale: 2 })
    .notNull()
    .default("0.00"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow(),
});

// 4. Customer Product Prices Table
export const customerProductPrices = mysqlTable("customer_product_prices", {
  id: varchar("id", { length: 50 }).primaryKey(),
  customerId: varchar("customer_id", { length: 50 }).notNull(),
  productId: varchar("product_id", { length: 50 }).notNull(),
  sellingPrice: decimal("selling_price", { precision: 10, scale: 2 }).notNull().default("0.00"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow(),
  updatedBy: varchar("updated_by", { length: 50 }),
});

// 5. Purchase Invoices Table
export const purchaseInvoices = mysqlTable("purchase_invoices", {
  id: varchar("id", { length: 50 }).primaryKey(),
  date: date("date").notNull(),
  supplierId: varchar("supplier_id", { length: 50 }),
  supplier: varchar("supplier", { length: 100 }).notNull(),
  billNo: varchar("bill_no", { length: 50 }).notNull(),
  invoiceNumber: varchar("invoice_number", { length: 50 }),
  poNumber: varchar("po_number", { length: 50 }),
  route: varchar("route", { length: 100 }),
  subRoute: varchar("sub_route", { length: 100 }),
  session: mysqlEnum("session", ["MORNING", "EVENING", "OTHER"]).notNull().default("MORNING"),
  vehicleNumber: varchar("vehicle_number", { length: 50 }),
  driverName: varchar("driver_name", { length: 100 }),
  salesmanName: varchar("salesman_name", { length: 100 }),
  billingAddress: varchar("billing_address", { length: 250 }),
  deliveryAddress: varchar("delivery_address", { length: 250 }),
  supplierAddress: varchar("supplier_address", { length: 250 }),
  supplierGstin: varchar("supplier_gstin", { length: 30 }),
  supplierMobile: varchar("supplier_mobile", { length: 20 }),
  notes: varchar("notes", { length: 500 }),
  status: mysqlEnum("status", [
    "DRAFT",
    "BILL_UPLOADED",
    "DATA_ENTERED",
    "VERIFICATION_PENDING",
    "PHYSICAL_COUNT_PENDING",
    "READY_TO_CONFIRM",
    "CONFIRMED",
    "CANCELLED",
  ]).notNull().default("CONFIRMED"),
  cratesTotal: int("crates_total").default(0),
  packetsTotal: int("packets_total").default(0),
  piecesTotal: int("pieces_total").default(0),
  volumeWeightTotal: decimal("volume_weight_total", { precision: 10, scale: 3 }).default("0.000"),
  taxableTotal: decimal("taxable_total", { precision: 10, scale: 2 }).notNull().default("0.00"),
  cgstTotal: decimal("cgst_total", { precision: 10, scale: 2 }).notNull().default("0.00"),
  sgstTotal: decimal("sgst_total", { precision: 10, scale: 2 }).notNull().default("0.00"),
  igstTotal: decimal("igst_total", { precision: 10, scale: 2 }).notNull().default("0.00"),
  roundOff: decimal("round_off", { precision: 10, scale: 2 }).notNull().default("0.00"),
  total: decimal("total", { precision: 10, scale: 2 }).notNull().default("0.00"),
  paidAmount: decimal("paid_amount", { precision: 10, scale: 2 }).notNull().default("0.00"),
  pendingAmount: decimal("pending_amount", { precision: 10, scale: 2 }).notNull().default("0.00"),
  paymentStatus: mysqlEnum("payment_status", ["paid", "partial", "pending"]).notNull().default("pending"),
  paymentMode: mysqlEnum("payment_mode", ["cash", "upi", "bank", "other"]).default("cash"),
  billPhoto: varchar("bill_photo", { length: 250 }),
  // Page 2 Account / Settlement Fields (strictly segregated from inventory)
  accountOpBalance: decimal("account_op_balance", { precision: 10, scale: 2 }).default("0.00"),
  accountSales: decimal("account_sales", { precision: 10, scale: 2 }).default("0.00"),
  accountClBalance: decimal("account_cl_balance", { precision: 10, scale: 2 }).default("0.00"),
  accountLastRecDate: date("account_last_rec_date"),
  accountLastRecAmount: decimal("account_last_rec_amount", { precision: 10, scale: 2 }).default("0.00"),
  accountLastCrateDate: date("account_last_crate_date"),
  accountLastCrateNos: int("account_last_crate_nos").default(0),
  accountLoanBalance: decimal("account_loan_balance", { precision: 10, scale: 2 }).default("0.00"),
  // Physical Discrepancy Meta
  discrepancyStatus: varchar("discrepancy_status", { length: 50 }).default("NONE"),
  discrepancyAction: varchar("discrepancy_action", { length: 100 }),
  discrepancyNotes: varchar("discrepancy_notes", { length: 250 }),
  verifiedBy: varchar("verified_by", { length: 50 }),
  verifiedAt: timestamp("verified_at"),
  clientTransactionId: varchar("client_transaction_id", { length: 100 }).unique(),
  createdAt: timestamp("created_at").defaultNow(),
});

// 6. Purchase Invoice Items Table
export const purchaseInvoiceItems = mysqlTable("purchase_invoice_items", {
  id: varchar("id", { length: 50 }).primaryKey(),
  purchaseId: varchar("purchase_id", { length: 50 }).notNull(),
  productId: varchar("product_id", { length: 50 }).notNull(),
  crateQuantity: int("crate_quantity").notNull().default(0),
  packetQuantity: int("packet_quantity").notNull().default(0),
  totalPieces: int("total_pieces").notNull().default(0),
  volumeWeight: decimal("volume_weight", { precision: 10, scale: 3 }).notNull().default("0.000"),
  billQty: int("bill_qty").notNull().default(0), // Total individual pieces on bill
  verifiedQty: int("verified_qty").notNull().default(0), // Physical verified pieces
  rate: decimal("rate", { precision: 10, scale: 2 }).notNull().default("0.00"), // Unit purchase price
  mrp: decimal("mrp", { precision: 10, scale: 2 }).notNull().default("0.00"),
  hsnCode: varchar("hsn_code", { length: 30 }).default(""),
  gstRate: decimal("gst_rate", { precision: 5, scale: 2 }).notNull().default("0.00"),
  gstPercent: decimal("gst_percent", { precision: 5, scale: 2 }).notNull().default("0.00"),
  taxableAmount: decimal("taxable_amount", { precision: 10, scale: 2 }).notNull().default("0.00"),
  cgstAmount: decimal("cgst_amount", { precision: 10, scale: 2 }).notNull().default("0.00"),
  sgstAmount: decimal("sgst_amount", { precision: 10, scale: 2 }).notNull().default("0.00"),
  igstAmount: decimal("igst_amount", { precision: 10, scale: 2 }).notNull().default("0.00"),
  lineTotal: decimal("line_total", { precision: 10, scale: 2 }).notNull().default("0.00"),
});

// 6b. Purchase Physical Verifications Table
export const purchasePhysicalVerifications = mysqlTable("purchase_physical_verifications", {
  id: varchar("id", { length: 50 }).primaryKey(),
  purchaseInvoiceId: varchar("purchase_invoice_id", { length: 50 }).notNull(),
  productId: varchar("product_id", { length: 50 }).notNull(),
  expectedCrates: int("expected_crates").notNull().default(0),
  expectedPackets: int("expected_packets").notNull().default(0),
  expectedPieces: int("expected_pieces").notNull().default(0),
  expectedVolumeWeight: decimal("expected_volume_weight", { precision: 10, scale: 3 }).notNull().default("0.000"),
  actualCrates: int("actual_crates").notNull().default(0),
  actualPackets: int("actual_packets").notNull().default(0),
  actualPieces: int("actual_pieces").notNull().default(0),
  actualVolumeWeight: decimal("actual_volume_weight", { precision: 10, scale: 3 }).notNull().default("0.000"),
  differencePieces: int("difference_pieces").notNull().default(0),
  differenceVolumeWeight: decimal("difference_volume_weight", { precision: 10, scale: 3 }).notNull().default("0.000"),
  status: varchar("status", { length: 50 }).notNull().default("MATCHED"), // MATCHED, SHORTAGE, EXCESS
  remarks: varchar("remarks", { length: 250 }),
  verifiedBy: varchar("verified_by", { length: 50 }),
  verifiedAt: timestamp("verified_at").defaultNow(),
});

// 7. Allocations Table
export const allocations = mysqlTable("allocations", {
  id: varchar("id", { length: 50 }).primaryKey(),
  date: date("date").notNull(),
  salesmanId: varchar("salesman_id", { length: 50 }).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// 8. Allocation Items Table
export const allocationItems = mysqlTable("allocation_items", {
  id: varchar("id", { length: 50 }).primaryKey(),
  allocationId: varchar("allocation_id", { length: 50 }).notNull(),
  productId: varchar("product_id", { length: 50 }).notNull(),
  qty: int("qty").notNull().default(0),
});

// 9. Stock Movements / Ledger Table
export const stockMovements = mysqlTable("stock_movements", {
  id: varchar("id", { length: 50 }).primaryKey(),
  productId: varchar("product_id", { length: 50 }).notNull(),
  quantity: int("quantity").notNull(), // can be positive or negative
  movementType: mysqlEnum("movement_type", [
    "OPENING",
    "PURCHASE",
    "SALESMAN_ALLOCATION",
    "SALE",
    "CUSTOMER_RETURN",
    "SALESMAN_RETURN",
    "ADJUSTMENT",
    "CLOSING",
  ]).notNull(),
  sourceType: varchar("source_type", { length: 50 }),
  sourceId: varchar("source_id", { length: 50 }),
  fromLocation: varchar("from_location", { length: 50 }), // e.g. "godown", "salesman_s1"
  toLocation: varchar("to_location", { length: 50 }),
  userId: varchar("user_id", { length: 50 }),
  createdAt: timestamp("created_at").defaultNow(),
});

// 10. Salesman Stock Table
export const salesmanStock = mysqlTable("salesman_stock", {
  id: varchar("id", { length: 50 }).primaryKey(),
  salesmanId: varchar("salesman_id", { length: 50 }).notNull(),
  productId: varchar("product_id", { length: 50 }).notNull(),
  quantity: int("quantity").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow(),
});

// 11. Attendance Table
export const attendance = mysqlTable("attendance", {
  id: varchar("id", { length: 50 }).primaryKey(),
  userId: varchar("user_id", { length: 50 }).notNull(),
  date: date("date").notNull(),
  checkIn: varchar("check_in", { length: 10 }).notNull(),
  status: mysqlEnum("status", ["present", "closed"]).notNull().default("present"),
  closedAt: varchar("closed_at", { length: 10 }),
  workingDuration: varchar("working_duration", { length: 20 }),
});

// 12. Routes Table
export const routes = mysqlTable("routes", {
  id: varchar("id", { length: 50 }).primaryKey(),
  salesmanId: varchar("salesman_id", { length: 50 }).notNull(),
  routeName: varchar("route_name", { length: 100 }).notNull(),
  active: boolean("active").notNull().default(true),
});

// 13. Route Customers Table
export const routeCustomers = mysqlTable("route_customers", {
  id: varchar("id", { length: 50 }).primaryKey(),
  routeId: varchar("route_id", { length: 50 }).notNull(),
  customerId: varchar("customer_id", { length: 50 }).notNull(),
  sequence: int("sequence").notNull().default(0),
  visitStatus: varchar("visit_status", { length: 20 }).notNull().default("pending"), // pending, visited, skipped
});

// 14. Sales Table
export const sales = mysqlTable("sales", {
  id: varchar("id", { length: 50 }).primaryKey(),
  date: date("date").notNull(),
  time: varchar("time", { length: 10 }).notNull(),
  customerId: varchar("customer_id", { length: 50 }).notNull(),
  salesmanId: varchar("salesman_id", { length: 50 }).notNull(),
  total: decimal("total", { precision: 10, scale: 2 }).notNull().default("0.00"),
  received: decimal("received", { precision: 10, scale: 2 }).notNull().default("0.00"),
  status: mysqlEnum("status", ["paid", "partial", "pending"]).notNull().default("pending"),
  mode: mysqlEnum("mode", ["cash", "upi", "other"]).notNull().default("cash"),
  clientTransactionId: varchar("client_transaction_id", { length: 100 }).unique(), // Idempotency
  createdAt: timestamp("created_at").defaultNow(),
});

// 15. Sale Items Table
export const saleItems = mysqlTable("sale_items", {
  id: varchar("id", { length: 50 }).primaryKey(),
  saleId: varchar("sale_id", { length: 50 }).notNull(),
  productId: varchar("product_id", { length: 50 }).notNull(),
  qty: int("qty").notNull().default(0),
  rate: decimal("rate", { precision: 10, scale: 2 }).notNull().default("0.00"),
});

// 16. Returns Table
export const returns = mysqlTable("returns", {
  id: varchar("id", { length: 50 }).primaryKey(),
  date: date("date").notNull(),
  salesmanId: varchar("salesman_id", { length: 50 }).notNull(),
  customerId: varchar("customer_id", { length: 50 }),
  productId: varchar("product_id", { length: 50 }).notNull(),
  qty: int("qty").notNull().default(0),
  reason: varchar("reason", { length: 250 }).notNull(),
  clientTransactionId: varchar("client_transaction_id", { length: 100 }).unique(), // Idempotency
  createdAt: timestamp("created_at").defaultNow(),
});

// 17. Payment Denominations Table
export const paymentDenominations = mysqlTable("payment_denominations", {
  id: varchar("id", { length: 50 }).primaryKey(),
  saleId: varchar("sale_id", { length: 50 }).notNull(),
  denomValue: int("denom_value").notNull(), // 1, 2, 5, 10, 20, 50, 100, 200, 500, 2000
  denomCount: int("denom_count").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow(),
});

// 18. Daily Closings Table
export const dailyClosings = mysqlTable("daily_closings", {
  id: varchar("id", { length: 50 }).primaryKey(),
  salesmanId: varchar("salesman_id", { length: 50 }).notNull(),
  date: date("date").notNull(),
  expectedStock: json("expected_stock").notNull(), // Map of productId -> qty
  actualStock: json("actual_stock").notNull(), // Map of productId -> qty
  difference: json("difference").notNull(), // Map of productId -> discrepancy qty
  closedAt: timestamp("closed_at").defaultNow(),
  closedBy: varchar("closed_by", { length: 50 }),
});

// 19. Cash Flow / Transactions Ledger Table
export const cashTransactions = mysqlTable("cash_transactions", {
  id: varchar("id", { length: 50 }).primaryKey(),
  date: date("date").notNull(),
  time: varchar("time", { length: 10 }).notNull(),
  type: mysqlEnum("type", [
    "CUSTOMER_COLLECTION",
    "SUPPLIER_PAYMENT",
    "EXPENSE",
    "OTHER_INFLOW",
    "OPENING_BALANCE",
  ]).notNull(),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  mode: mysqlEnum("mode", ["cash", "upi", "bank", "other"]).notNull().default("cash"),
  referenceId: varchar("reference_id", { length: 50 }), // e.g. saleId, purchaseId, or supplierId
  partyName: varchar("party_name", { length: 100 }), // Customer / Supplier Name
  description: varchar("description", { length: 250 }),
  userId: varchar("user_id", { length: 50 }),
  createdAt: timestamp("created_at").defaultNow(),
});

// 20. Customer Purchase Trends Table
export const customerPurchaseTrends = mysqlTable("customer_purchase_trends", {
  id: varchar("id", { length: 50 }).primaryKey(),
  customerId: varchar("customer_id", { length: 50 }).notNull(),
  normalAverage: decimal("normal_average", { precision: 10, scale: 2 }).notNull().default("0.00"),
  recentAverage: decimal("recent_average", { precision: 10, scale: 2 }).notNull().default("0.00"),
  decreasePercentage: decimal("decrease_percentage", { precision: 5, scale: 2 })
    .notNull()
    .default("0.00"),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow(),
});

// 21. Notifications Table
export const notifications = mysqlTable(
  "notifications",
  {
    id: varchar("id", { length: 50 }).primaryKey(),
    companyId: varchar("company_id", { length: 50 }).default("amman_distributors"),
    recipientUserId: varchar("recipient_user_id", { length: 50 }),
    type: varchar("type", { length: 50 }).notNull().default("info"), // sales, stock, attendance, leave, duty, closing, security, alert, info
    title: varchar("title", { length: 150 }).notNull(),
    message: varchar("message", { length: 500 }).notNull(),
    body: text("body"),
    targetUrl: varchar("target_url", { length: 250 }),
    entityType: varchar("entity_type", { length: 50 }),
    entityId: varchar("entity_id", { length: 50 }),
    eventKey: varchar("event_key", { length: 150 }),
    priority: varchar("priority", { length: 20 }).default("normal"), // normal, high, urgent
    read: boolean("read").notNull().default(false),
    readAt: timestamp("read_at"),
    createdAt: timestamp("created_at").defaultNow(),
    expiresAt: timestamp("expires_at"),
  },
  (table) => [
    index("idx_notif_recipient").on(table.recipientUserId),
    index("idx_notif_read_at").on(table.readAt),
    index("idx_notif_created_at").on(table.createdAt),
    index("idx_notif_event_key").on(table.eventKey),
  ]
);

// 22. Audit Logs Table
export const auditLogs = mysqlTable("audit_logs", {
  id: varchar("id", { length: 50 }).primaryKey(),
  userId: varchar("user_id", { length: 50 }),
  action: varchar("action", { length: 100 }).notNull(), // PRICE_CHANGED, SALE_CREATED etc
  entity: varchar("entity", { length: 50 }).notNull(),
  entityId: varchar("entity_id", { length: 50 }).notNull(),
  oldData: json("old_data"),
  newData: json("new_data"),
  createdAt: timestamp("created_at").defaultNow(),
});

// 23. Daily Staff Availability Table
export const dailyStaffAvailability = mysqlTable("daily_staff_availability", {
  id: varchar("id", { length: 50 }).primaryKey(),
  businessDate: date("business_date").notNull(),
  userId: varchar("user_id", { length: 50 }).notNull(),
  role: varchar("role", { length: 50 }).notNull(),
  attendanceStatus: varchar("attendance_status", { length: 50 }).notNull().default("present"), // present, absent, leave, half_day, pending_leave
  leaveStatus: varchar("leave_status", { length: 50 }).notNull().default("available"), // available, leave_requested, leave_approved, absent
  isAvailable: boolean("is_available").notNull().default(true),
  reason: varchar("reason", { length: 255 }),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow(),
});

// 24. Temporary Duty Assignments Table
export const temporaryDutyAssignments = mysqlTable("temporary_duty_assignments", {
  id: varchar("id", { length: 50 }).primaryKey(),
  businessDate: date("business_date").notNull(),
  assignmentType: varchar("assignment_type", { length: 50 }).notNull(), // NONE, SUPERVISOR, SENIOR_MANAGEMENT, TWO_PERSON_SENIOR
  requiredPersonCount: int("required_person_count").notNull().default(1),
  status: varchar("status", { length: 50 }).notNull().default("NOT_REQUIRED"), // NOT_REQUIRED, PENDING_ASSIGNMENT, ASSIGNED, ACCEPTED, PENDING_TWO_PERSON_ASSIGNMENT, FIRST_PERSON_ACCEPTED, SECOND_PERSON_ACCEPTED, IN_PROGRESS, COMPLETED, CANCELLED
  primaryUserId: varchar("primary_user_id", { length: 50 }),
  secondaryUserId: varchar("secondary_user_id", { length: 50 }),
  absentStaffCount: int("absent_staff_count").notNull().default(0),
  absentStaffIds: json("absent_staff_ids"),
  affectedRoutes: json("affected_routes"),
  reason: varchar("reason", { length: 255 }),
  createdAt: timestamp("created_at").defaultNow(),
  acceptedAt: timestamp("accepted_at"),
  completedAt: timestamp("completed_at"),
});

// 25. Temporary Duty Members Table
export const temporaryDutyMembers = mysqlTable("temporary_duty_members", {
  id: varchar("id", { length: 50 }).primaryKey(),
  assignmentId: varchar("assignment_id", { length: 50 }).notNull(),
  userId: varchar("user_id", { length: 50 }).notNull(),
  role: varchar("role", { length: 50 }).notNull(),
  sequence: int("sequence").notNull().default(1), // 1 for primary, 2 for secondary
  acceptanceStatus: varchar("acceptance_status", { length: 50 }).notNull().default("PENDING"), // PENDING, ACCEPTED, REJECTED
  acceptedAt: timestamp("accepted_at"),
});

// 26. Assignment Stock Allocations Table
export const assignmentStockAllocations = mysqlTable("assignment_stock_allocations", {
  id: varchar("id", { length: 50 }).primaryKey(),
  assignmentId: varchar("assignment_id", { length: 50 }).notNull(),
  allocationId: varchar("allocation_id", { length: 50 }).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// 27. Assignment Audit Logs Table
export const assignmentAuditLogs = mysqlTable("assignment_audit_logs", {
  id: varchar("id", { length: 50 }).primaryKey(),
  assignmentId: varchar("assignment_id", { length: 50 }).notNull(),
  action: varchar("action", { length: 100 }).notNull(), // LEAVE_APPROVED, ASSIGNMENT_CREATED, ASSIGNMENT_ESCALATED, DUTY_ACCEPTED, STOCK_ALLOCATED, DUTY_COMPLETED, DUTY_CANCELLED
  performedBy: varchar("performed_by", { length: 50 }).notNull(),
  oldStatus: varchar("old_status", { length: 50 }),
  newStatus: varchar("new_status", { length: 50 }),
  metadata: json("metadata"),
  createdAt: timestamp("created_at").defaultNow(),
});

// 28. Backup History Table
export const backupHistory = mysqlTable("backup_history", {
  id: varchar("id", { length: 50 }).primaryKey(),
  fileName: varchar("file_name", { length: 150 }).notNull(),
  backupType: mysqlEnum("backup_type", ["FULL", "SELECTIVE", "MIGRATION", "OPERATIONAL"]).notNull().default("FULL"),
  createdBy: varchar("created_by", { length: 50 }).notNull(),
  companyId: varchar("company_id", { length: 50 }).notNull().default("amman_distributors"),
  sizeBytes: int("size_bytes").notNull().default(0),
  recordsCount: int("records_count").notNull().default(0),
  filesCount: int("files_count").notNull().default(0),
  isEncrypted: boolean("is_encrypted").notNull().default(false),
  checksumSha256: varchar("checksum_sha256", { length: 64 }).notNull(),
  status: varchar("status", { length: 50 }).notNull().default("COMPLETED"), // COMPLETED, FAILED, DELETED
  metadata: json("metadata"),
  createdAt: timestamp("created_at").defaultNow(),
});

// 29. Restore / Import History Table
export const restoreHistory = mysqlTable("restore_history", {
  id: varchar("id", { length: 50 }).primaryKey(),
  backupId: varchar("backup_id", { length: 50 }),
  backupFileName: varchar("backup_file_name", { length: 150 }),
  importType: mysqlEnum("import_type", ["FULL_RESTORE", "MERGE_IMPORT", "DATA_IMPORT", "MIGRATION_IMPORT"]).notNull().default("MERGE_IMPORT"),
  performedBy: varchar("performed_by", { length: 50 }).notNull(),
  recordsImported: int("records_imported").notNull().default(0),
  recordsUpdated: int("records_updated").notNull().default(0),
  recordsSkipped: int("records_skipped").notNull().default(0),
  conflictsCount: int("conflicts_count").notNull().default(0),
  errorsCount: int("errors_count").notNull().default(0),
  durationMs: int("duration_ms").notNull().default(0),
  status: varchar("status", { length: 50 }).notNull().default("COMPLETED"), // VALIDATING, PREVIEW, IN_PROGRESS, COMPLETED, FAILED, ROLLED_BACK, CANCELLED
  reconciliationReport: json("reconciliation_report"),
  errorDetails: text("error_details"),
  createdAt: timestamp("created_at").defaultNow(),
});

// 30. Push Subscriptions Table
export const pushSubscriptions = mysqlTable(
  "push_subscriptions",
  {
    id: varchar("id", { length: 50 }).primaryKey(),
    userId: varchar("user_id", { length: 50 }).notNull(),
    endpoint: text("endpoint").notNull(),
    p256dh: varchar("p256dh", { length: 255 }).notNull(),
    auth: varchar("auth", { length: 255 }).notNull(),
    deviceLabel: varchar("device_label", { length: 100 }),
    platform: varchar("platform", { length: 50 }),
    userAgent: varchar("user_agent", { length: 255 }),
    createdAt: timestamp("created_at").defaultNow(),
    lastSeenAt: timestamp("last_seen_at").defaultNow(),
    revokedAt: timestamp("revoked_at"),
    lastDeliveryAt: timestamp("last_delivery_at"),
    lastDeliveryStatus: varchar("last_delivery_status", { length: 50 }),
  },
  (table) => [
    index("idx_push_sub_user").on(table.userId),
    index("idx_push_sub_revoked").on(table.revokedAt),
  ]
);

// 31. Notification Preferences Table
export const notificationPreferences = mysqlTable(
  "notification_preferences",
  {
    id: varchar("id", { length: 50 }).primaryKey(),
    userId: varchar("user_id", { length: 50 }).notNull().unique(),
    enabled: boolean("enabled").notNull().default(true),
    categories: json("categories"),
    quietHoursEnabled: boolean("quiet_hours_enabled").notNull().default(false),
    quietHoursStart: varchar("quiet_hours_start", { length: 10 }).default("22:00"),
    quietHoursEnd: varchar("quiet_hours_end", { length: 10 }).default("06:00"),
    soundEnabled: boolean("sound_enabled").notNull().default(true),
    vibrationEnabled: boolean("vibration_enabled").notNull().default(true),
    updatedAt: timestamp("updated_at").defaultNow().onUpdateNow(),
  },
  (table) => [
    index("idx_notif_pref_user").on(table.userId),
  ]
);


