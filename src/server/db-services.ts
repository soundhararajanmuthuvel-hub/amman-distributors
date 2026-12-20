import { createServerFn } from "@tanstack/react-start";
import {
  users,
  products,
  suppliers,
  supplierProductPrices,
  customers,
  customerProductPrices,
  purchaseInvoices,
  purchaseInvoiceItems,
  purchasePhysicalVerifications,
  allocations,
  allocationItems,
  stockMovements,
  salesmanStock,
  attendance,
  routes,
  routeCustomers,
  sales,
  saleItems,
  returns,
  paymentDenominations,
  dailyClosings,
  cashTransactions,
  customerPurchaseTrends,
  notifications,
  auditLogs,
  dailyStaffAvailability,
  temporaryDutyAssignments,
  temporaryDutyMembers,
  assignmentStockAllocations,
  assignmentAuditLogs,
} from "../db/schema";
import { db, poolConnection } from "../db";
import { eq, and, sql, desc, inArray } from "drizzle-orm";
import {
  sendNotificationService,
  getNotificationsService,
  markNotificationReadService,
  markAllNotificationsReadService,
  registerPushSubscriptionService,
  revokePushSubscriptionService,
  getUserPushDevicesService,
  getNotificationPreferencesService,
  updateNotificationPreferencesService,
  sendTestNotificationService,
  runScheduledRemindersService,
} from "./notification-service";

export {
  sendNotificationService,
  getNotificationsService,
  markNotificationReadService,
  markAllNotificationsReadService,
  registerPushSubscriptionService,
  revokePushSubscriptionService,
  getUserPushDevicesService,
  getNotificationPreferencesService,
  updateNotificationPreferencesService,
  sendTestNotificationService,
  runScheduledRemindersService,
};

/**
 * Shared services layer representing database actions
 * Central source of truth for calculations, updates, and fetches
 */

// --- 1. Users / Profile Actions ---
export const getUsersService = async () => {
  if (!db) return [];
  return await db.select().from(users);
};

export const createUserService = async (
  id: string,
  name: string,
  phone: string,
  email: string | null,
  role: "admin" | "supervisor" | "salesman"
) => {
  if (!db) return;
  await db.insert(users).values({ id, name, phone, email, role, active: true });
};

// --- 2. Products Actions ---
export const getProductsService = async () => {
  if (!db) return [];
  const list = await db.select().from(products);
  return list.map((p) => ({
    id: p.id,
    name: p.name,
    sku: p.sku || "",
    category: p.category,
    packSize: p.packSize,
    unit: p.unit,
    mrp: Number(p.mrp),
    rate: Number(p.rate),
    currentPurchasePrice: Number(p.currentPurchasePrice),
    gstPercent: Number(p.gstPercent),
    minStock: p.minStock,
    supplierId: p.supplierId || undefined,
    active: p.active,
  }));
};

export const upsertProductService = async (p: {
  id: string;
  name: string;
  sku?: string;
  category: string;
  packSize: string;
  unit: string;
  mrp: number;
  rate: number;
  currentPurchasePrice?: number;
  gstPercent?: number;
  minStock?: number;
  supplierId?: string;
  active: boolean;
}) => {
  if (!db) return;
  const existing = await db.select().from(products).where(eq(products.id, p.id)).limit(1);
  if (existing.length > 0) {
    await db.update(products).set({
      name: p.name,
      sku: p.sku || "",
      category: p.category,
      packSize: p.packSize,
      unit: p.unit,
      mrp: String(p.mrp),
      rate: String(p.rate),
      currentPurchasePrice: String(p.currentPurchasePrice ?? 0),
      gstPercent: String(p.gstPercent ?? 0),
      minStock: p.minStock ?? 10,
      supplierId: p.supplierId || null,
      active: p.active,
    }).where(eq(products.id, p.id));
  } else {
    await db.insert(products).values({
      id: p.id,
      name: p.name,
      sku: p.sku || "",
      category: p.category,
      packSize: p.packSize,
      unit: p.unit,
      mrp: String(p.mrp),
      rate: String(p.rate),
      currentPurchasePrice: String(p.currentPurchasePrice ?? 0),
      gstPercent: String(p.gstPercent ?? 0),
      minStock: p.minStock ?? 10,
      supplierId: p.supplierId || null,
      active: p.active,
    });
  }
};

// --- 2b. Suppliers Actions ---
export const getSuppliersService = async () => {
  if (!db) return [];
  const list = await db.select().from(suppliers);
  return list.map((s) => ({
    id: s.id,
    name: s.name,
    code: s.code,
    phone: s.phone,
    altPhone: s.altPhone || undefined,
    address: s.address || undefined,
    gstin: s.gstin || undefined,
    paymentTerms: s.paymentTerms || "Immediate",
    openingBalance: Number(s.openingBalance),
    currentPayable: Number(s.currentPayable),
    active: s.active,
  }));
};

export const upsertSupplierService = async (s: {
  id: string;
  name: string;
  code: string;
  phone: string;
  altPhone?: string;
  address?: string;
  gstin?: string;
  paymentTerms?: string;
  openingBalance?: number;
  currentPayable?: number;
  active: boolean;
}) => {
  if (!db) return;
  const existing = await db.select().from(suppliers).where(eq(suppliers.id, s.id)).limit(1);
  if (existing.length > 0) {
    await db.update(suppliers).set({
      name: s.name,
      code: s.code,
      phone: s.phone,
      altPhone: s.altPhone || null,
      address: s.address || null,
      gstin: s.gstin || null,
      paymentTerms: s.paymentTerms || "Immediate",
      openingBalance: String(s.openingBalance ?? 0),
      currentPayable: String(s.currentPayable ?? 0),
      active: s.active,
    }).where(eq(suppliers.id, s.id));
  } else {
    await db.insert(suppliers).values({
      id: s.id,
      name: s.name,
      code: s.code,
      phone: s.phone,
      altPhone: s.altPhone || null,
      address: s.address || null,
      gstin: s.gstin || null,
      paymentTerms: s.paymentTerms || "Immediate",
      openingBalance: String(s.openingBalance ?? 0),
      currentPayable: String(s.currentPayable ?? (s.openingBalance ?? 0)),
      active: s.active,
    });
  }
};

// --- 2c. Supplier Product Prices / Purchase Price History Actions ---
export const getSupplierProductPricesService = async (supplierId?: string, productId?: string) => {
  if (!db) return [];
  let query = db.select().from(supplierProductPrices);
  if (supplierId && productId) {
    query = db
      .select()
      .from(supplierProductPrices)
      .where(and(eq(supplierProductPrices.supplierId, supplierId), eq(supplierProductPrices.productId, productId)))
      .orderBy(desc(supplierProductPrices.createdAt)) as any;
  } else if (supplierId) {
    query = db
      .select()
      .from(supplierProductPrices)
      .where(eq(supplierProductPrices.supplierId, supplierId))
      .orderBy(desc(supplierProductPrices.createdAt)) as any;
  } else if (productId) {
    query = db
      .select()
      .from(supplierProductPrices)
      .where(eq(supplierProductPrices.productId, productId))
      .orderBy(desc(supplierProductPrices.createdAt)) as any;
  }
  const rows = await query;
  return rows.map((r) => ({
    id: r.id,
    supplierId: r.supplierId,
    productId: r.productId,
    purchasePrice: Number(r.purchasePrice),
    previousPrice: Number(r.previousPrice),
    diffAmount: Number(r.diffAmount),
    percentageChange: Number(r.percentageChange),
    invoiceId: r.invoiceId || undefined,
    changedBy: r.changedBy || undefined,
    effectiveDate: String(r.effectiveDate),
    createdAt: r.createdAt ? new Date(r.createdAt).toISOString() : undefined,
  }));
};

// Get the latest confirmed purchase price for Supplier + Product
export const getLatestSupplierProductPriceService = async (supplierId: string, productId: string) => {
  if (!db) return 0;
  const latest = await db
    .select()
    .from(supplierProductPrices)
    .where(and(eq(supplierProductPrices.supplierId, supplierId), eq(supplierProductPrices.productId, productId)))
    .orderBy(desc(supplierProductPrices.createdAt))
    .limit(1);

  if (latest.length > 0 && latest[0]) {
    return Number(latest[0].purchasePrice);
  }
  // Fallback to product default currentPurchasePrice
  const p = await db.select().from(products).where(eq(products.id, productId)).limit(1);
  return p[0] ? Number(p[0].currentPurchasePrice) : 0;
};

// --- 2d. Cash Transactions / Cash Flow Actions ---
export const getCashTransactionsService = async () => {
  if (!db) return [];
  const rows = await db.select().from(cashTransactions).orderBy(desc(cashTransactions.createdAt));
  return rows.map((r) => ({
    id: r.id,
    date: String(r.date),
    time: r.time,
    type: r.type,
    amount: Number(r.amount),
    mode: r.mode,
    referenceId: r.referenceId || undefined,
    partyName: r.partyName || undefined,
    description: r.description || undefined,
    userId: r.userId || undefined,
  }));
};

export const recordCashTransactionService = async (t: {
  date: string;
  time: string;
  type: "CUSTOMER_COLLECTION" | "SUPPLIER_PAYMENT" | "EXPENSE" | "OTHER_INFLOW" | "OPENING_BALANCE";
  amount: number;
  mode: "cash" | "upi" | "bank" | "other";
  referenceId?: string;
  partyName?: string;
  description?: string;
  userId?: string;
}) => {
  if (!db) return;
  const id = `ctx_${Date.now()}`;
  await db.insert(cashTransactions).values({
    id,
    date: new Date(t.date),
    time: t.time,
    type: t.type,
    amount: String(t.amount),
    mode: t.mode,
    referenceId: t.referenceId || null,
    partyName: t.partyName || null,
    description: t.description || null,
    userId: t.userId || null,
  });
};

export const recordSupplierPaymentService = async (
  userId: string,
  payment: {
    supplierId: string;
    amount: number;
    mode: "cash" | "upi" | "bank" | "other";
    date: string;
    description?: string;
  }
) => {
  if (!db) return;
  await db.transaction(async (tx) => {
    // Deduct payable from supplier
    const sup = await tx.select().from(suppliers).where(eq(suppliers.id, payment.supplierId)).limit(1);
    if (sup.length > 0 && sup[0]) {
      const newPayable = Math.max(0, Number(sup[0].currentPayable) - payment.amount);
      await tx.update(suppliers).set({ currentPayable: String(newPayable) }).where(eq(suppliers.id, payment.supplierId));
    }

    // Insert Cash Transaction
    const txId = `ctx_sup_${Date.now()}`;
    await tx.insert(cashTransactions).values({
      id: txId,
      date: new Date(payment.date),
      time: new Date().toTimeString().slice(0, 5),
      type: "SUPPLIER_PAYMENT",
      amount: String(payment.amount),
      mode: payment.mode,
      referenceId: payment.supplierId,
      partyName: sup[0]?.name || "Supplier",
      description: payment.description || `Supplier payment to ${sup[0]?.name || "supplier"}`,
      userId,
    });

    // Audit Log
    await tx.insert(auditLogs).values({
      id: `aud_${txId}`,
      userId,
      action: "SUPPLIER_PAYMENT_MADE",
      entity: "suppliers",
      entityId: payment.supplierId,
      newData: payment,
    });
  });
};

// --- 3. Customers Actions ---
export const getCustomersService = async () => {
  if (!db) return [];
  const results = await db.select().from(customers);
  const priceList = await db.select().from(customerProductPrices);

  // Map customer prices to each customer record
  return results.map((c) => {
    const prices: Record<string, number> = {};
    priceList
      .filter((cp) => cp.customerId === c.id)
      .forEach((cp) => {
        prices[cp.productId] = Number(cp.sellingPrice);
      });
    return {
      id: c.id,
      name: c.name,
      owner: c.owner ?? "",
      phone: c.phone,
      address: c.address ?? "",
      type: c.type,
      active: c.active,
      salesmanId: c.salesmanId,
      prices,
      openingOutstanding: Number(c.openingOutstanding),
    };
  });
};

export const upsertCustomerService = async (c: {
  id: string;
  name: string;
  owner: string;
  phone: string;
  address: string;
  type: string;
  active: boolean;
  salesmanId: string;
  prices: Record<string, number>;
  openingOutstanding: number;
}) => {
  if (!db) return;
  const existing = await db.select().from(customers).where(eq(customers.id, c.id)).limit(1);
  if (existing.length > 0) {
    await db.update(customers).set({
      name: c.name,
      owner: c.owner,
      phone: c.phone,
      address: c.address,
      type: c.type,
      active: c.active,
      salesmanId: c.salesmanId,
      openingOutstanding: String(c.openingOutstanding),
    }).where(eq(customers.id, c.id));
  } else {
    await db.insert(customers).values({
      id: c.id,
      name: c.name,
      owner: c.owner,
      phone: c.phone,
      address: c.address,
      type: c.type,
      active: c.active,
      salesmanId: c.salesmanId,
      openingOutstanding: String(c.openingOutstanding),
    });
  }

  // Update customer prices
  for (const [pid, rate] of Object.entries(c.prices)) {
    const priceExisting = await db
      .select()
      .from(customerProductPrices)
      .where(and(eq(customerProductPrices.customerId, c.id), eq(customerProductPrices.productId, pid)))
      .limit(1);
    if (priceExisting.length > 0) {
      await db
        .update(customerProductPrices)
        .set({ sellingPrice: String(rate) })
        .where(and(eq(customerProductPrices.customerId, c.id), eq(customerProductPrices.productId, pid)));
    } else {
      await db.insert(customerProductPrices).values({
        id: `cpp_${c.id}_${pid}`,
        customerId: c.id,
        productId: pid,
        sellingPrice: String(rate),
      });
    }
  }
};

// --- 4. Pricing Override Actions ---
export const logPriceChangeEventService = async (
  userId: string,
  customerId: string,
  productId: string,
  oldPrice: number,
  newPrice: number
) => {
  if (!db) return;
  await db.insert(auditLogs).values({
    id: `aud_${Date.now()}`,
    userId,
    action: "PRICE_CHANGED",
    entity: "customer_product_prices",
    entityId: `${customerId}_${productId}`,
    oldData: { price: oldPrice },
    newData: { price: newPrice },
  });
};

export const updateCustomerProductPriceService = async (
  userId: string,
  customerId: string,
  productId: string,
  price: number
) => {
  if (!db) return;
  const existing = await db
    .select()
    .from(customerProductPrices)
    .where(and(eq(customerProductPrices.customerId, customerId), eq(customerProductPrices.productId, productId)))
    .limit(1);

  const oldPrice = existing.length > 0 && existing[0] ? Number(existing[0].sellingPrice) : 0;

  if (existing.length > 0) {
    await db
      .update(customerProductPrices)
      .set({ sellingPrice: String(price) })
      .where(and(eq(customerProductPrices.customerId, customerId), eq(customerProductPrices.productId, productId)));
  } else {
    await db.insert(customerProductPrices).values({
      id: `cpp_${customerId}_${productId}`,
      customerId,
      productId,
      sellingPrice: String(price),
    });
  }

  await logPriceChangeEventService(userId, customerId, productId, oldPrice, price);
};

// --- 5. Purchases & Main Stock Ledger Actions ---
export const getPurchasesService = async () => {
  if (!db) return [];
  const invoices = await db.select().from(purchaseInvoices).orderBy(desc(purchaseInvoices.createdAt));
  const items = await db.select().from(purchaseInvoiceItems);
  const verifications = await db.select().from(purchasePhysicalVerifications);

  return invoices.map((inv) => {
    const invItems = items
      .filter((it) => it.purchaseId === inv.id)
      .map((it) => ({
        productId: it.productId,
        crateQuantity: it.crateQuantity ?? 0,
        packetQuantity: it.packetQuantity ?? 0,
        totalPieces: it.totalPieces ?? it.billQty ?? 0,
        volumeWeight: Number(it.volumeWeight ?? 0),
        billQty: it.billQty,
        verifiedQty: it.verifiedQty,
        rate: Number(it.rate),
        mrp: Number(it.mrp),
        hsnCode: it.hsnCode || undefined,
        gstRate: Number(it.gstRate ?? it.gstPercent ?? 0),
        gstPercent: Number(it.gstPercent ?? 0),
        taxableAmount: Number(it.taxableAmount ?? 0),
        cgstAmount: Number(it.cgstAmount ?? 0),
        sgstAmount: Number(it.sgstAmount ?? 0),
        igstAmount: Number(it.igstAmount ?? 0),
        lineTotal: Number(it.lineTotal ?? 0),
      }));

    const invVerifications = verifications
      .filter((v) => v.purchaseInvoiceId === inv.id)
      .map((v) => ({
        id: v.id,
        purchaseInvoiceId: v.purchaseInvoiceId,
        productId: v.productId,
        expectedCrates: v.expectedCrates,
        expectedPackets: v.expectedPackets,
        expectedPieces: v.expectedPieces,
        expectedVolumeWeight: Number(v.expectedVolumeWeight),
        actualCrates: v.actualCrates,
        actualPackets: v.actualPackets,
        actualPieces: v.actualPieces,
        actualVolumeWeight: Number(v.actualVolumeWeight),
        differencePieces: v.differencePieces,
        differenceVolumeWeight: Number(v.differenceVolumeWeight),
        status: v.status as "MATCHED" | "SHORTAGE" | "EXCESS",
        remarks: v.remarks || undefined,
        verifiedBy: v.verifiedBy || undefined,
        verifiedAt: v.verifiedAt ? new Date(v.verifiedAt).toISOString() : undefined,
      }));

    return {
      id: inv.id,
      date: String(inv.date),
      supplierId: inv.supplierId || undefined,
      supplier: inv.supplier,
      billNo: inv.billNo,
      invoiceNumber: inv.invoiceNumber || inv.billNo,
      poNumber: inv.poNumber || undefined,
      route: inv.route || undefined,
      subRoute: inv.subRoute || undefined,
      session: inv.session,
      vehicleNumber: inv.vehicleNumber || undefined,
      driverName: inv.driverName || undefined,
      salesmanName: inv.salesmanName || undefined,
      billingAddress: inv.billingAddress || undefined,
      deliveryAddress: inv.deliveryAddress || undefined,
      supplierAddress: inv.supplierAddress || undefined,
      supplierGstin: inv.supplierGstin || undefined,
      supplierMobile: inv.supplierMobile || undefined,
      notes: inv.notes || undefined,
      status: inv.status,
      cratesTotal: inv.cratesTotal ?? 0,
      packetsTotal: inv.packetsTotal ?? 0,
      piecesTotal: inv.piecesTotal ?? 0,
      volumeWeightTotal: Number(inv.volumeWeightTotal ?? 0),
      taxableTotal: Number(inv.taxableTotal ?? 0),
      cgstTotal: Number(inv.cgstTotal ?? 0),
      sgstTotal: Number(inv.sgstTotal ?? 0),
      igstTotal: Number(inv.igstTotal ?? 0),
      roundOff: Number(inv.roundOff ?? 0),
      total: Number(inv.total),
      paidAmount: Number(inv.paidAmount),
      pendingAmount: Number(inv.pendingAmount),
      paymentStatus: inv.paymentStatus,
      paymentMode: inv.paymentMode || "cash",
      billPhoto: inv.billPhoto || undefined,
      // Page 2 Account Information
      accountOpBalance: Number(inv.accountOpBalance ?? 0),
      accountSales: Number(inv.accountSales ?? 0),
      accountClBalance: Number(inv.accountClBalance ?? 0),
      accountLastRecDate: inv.accountLastRecDate ? String(inv.accountLastRecDate) : undefined,
      accountLastRecAmount: Number(inv.accountLastRecAmount ?? 0),
      accountLastCrateDate: inv.accountLastCrateDate ? String(inv.accountLastCrateDate) : undefined,
      accountLastCrateNos: inv.accountLastCrateNos ?? 0,
      accountLoanBalance: Number(inv.accountLoanBalance ?? 0),
      // Discrepancy & Verification
      discrepancyStatus: inv.discrepancyStatus as "NONE" | "DETECTED" | "RESOLVED" | undefined,
      discrepancyAction: inv.discrepancyAction || undefined,
      discrepancyNotes: inv.discrepancyNotes || undefined,
      items: invItems,
      physicalVerifications: invVerifications,
      verifiedBy: inv.verifiedBy || undefined,
      verifiedAt: inv.verifiedAt ? new Date(inv.verifiedAt).toISOString() : undefined,
    };
  });
};

export const addPurchaseService = async (
  userId: string,
  pu: {
    date: string;
    supplierId?: string;
    supplier: string;
    billNo: string;
    invoiceNumber?: string;
    poNumber?: string;
    route?: string;
    subRoute?: string;
    session?: "MORNING" | "EVENING" | "OTHER";
    vehicleNumber?: string;
    driverName?: string;
    salesmanName?: string;
    billingAddress?: string;
    deliveryAddress?: string;
    supplierAddress?: string;
    supplierGstin?: string;
    supplierMobile?: string;
    notes?: string;
    status?: "DRAFT" | "BILL_UPLOADED" | "DATA_ENTERED" | "VERIFICATION_PENDING" | "PHYSICAL_COUNT_PENDING" | "READY_TO_CONFIRM" | "CONFIRMED";
    items: {
      productId: string;
      crateQuantity?: number;
      packetQuantity?: number;
      totalPieces?: number;
      volumeWeight?: number;
      billQty: number;
      verifiedQty: number;
      rate: number;
      mrp?: number;
      hsnCode?: string;
      gstRate?: number;
      gstPercent?: number;
    }[];
    cratesTotal?: number;
    packetsTotal?: number;
    piecesTotal?: number;
    volumeWeightTotal?: number;
    taxableTotal?: number;
    cgstTotal?: number;
    sgstTotal?: number;
    igstTotal?: number;
    roundOff?: number;
    total: number;
    paidAmount?: number;
    paymentMode?: "cash" | "upi" | "bank" | "other";
    billPhoto?: string;
    accountOpBalance?: number;
    accountSales?: number;
    accountClBalance?: number;
    accountLastRecDate?: string;
    accountLastRecAmount?: number;
    accountLastCrateDate?: string;
    accountLastCrateNos?: number;
    accountLoanBalance?: number;
    discrepancyStatus?: "NONE" | "DETECTED" | "RESOLVED";
    discrepancyAction?: string;
    discrepancyNotes?: string;
    physicalVerifications?: {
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
      remarks?: string;
    }[];
    clientTransactionId?: string;
  }
) => {
  if (!db) return;
  const purchaseId = `pur_${Date.now()}`;
  const isConfirmed = pu.status === undefined || pu.status === "CONFIRMED";
  const purchaseStatus = pu.status || "CONFIRMED";

  // Execute purchase entry, tax calculations, stock inward, supplier balance and cash flow inside a single atomic MySQL Transaction
  return await db.transaction(async (tx) => {
    // 1. Idempotency check
    if (pu.clientTransactionId) {
      const existing = await tx
        .select()
        .from(purchaseInvoices)
        .where(eq(purchaseInvoices.clientTransactionId, pu.clientTransactionId))
        .limit(1);
      if (existing.length > 0) {
        throw new Error("DUPLICATE_TRANSACTION");
      }
    }

    // 2. Resolve or find supplier
    let supplierId = pu.supplierId;
    let supplierRecord: any = null;
    if (supplierId) {
      const supMatch = await tx.select().from(suppliers).where(eq(suppliers.id, supplierId)).limit(1);
      if (supMatch.length > 0 && supMatch[0]) {
        supplierRecord = supMatch[0];
      }
    }

    if (!supplierRecord) {
      const supMatch = await tx.select().from(suppliers).where(eq(suppliers.name, pu.supplier)).limit(1);
      if (supMatch.length > 0 && supMatch[0]) {
        supplierId = supMatch[0].id;
        supplierRecord = supMatch[0];
      } else {
        supplierId = supplierId || `sup_${Date.now()}`;
        await tx.insert(suppliers).values({
          id: supplierId,
          name: pu.supplier,
          code: `SUP-${pu.supplier.slice(0, 3).toUpperCase()}`,
          phone: pu.supplierMobile || "98400 00000",
          address: pu.supplierAddress || null,
          billingAddress: pu.billingAddress || null,
          deliveryAddress: pu.deliveryAddress || null,
          gstin: pu.supplierGstin || null,
          openingBalance: String(pu.accountOpBalance ?? 0),
          currentPayable: String(pu.accountOpBalance ?? 0),
          active: true,
        });
        const created = await tx.select().from(suppliers).where(eq(suppliers.id, supplierId)).limit(1);
        supplierRecord = created[0];
      }
    }

    // 3. Duplicate protection check: Supplier + Invoice Number
    const duplicateCheck = await tx
      .select()
      .from(purchaseInvoices)
      .where(
        and(
          eq(purchaseInvoices.supplierId, supplierId!),
          eq(purchaseInvoices.billNo, pu.billNo),
          sql`${purchaseInvoices.status} != 'CANCELLED'`
        )
      )
      .limit(1);

    if (duplicateCheck.length > 0) {
      throw new Error("DUPLICATE_INVOICE: An invoice with number " + pu.billNo + " already exists for " + pu.supplier);
    }

    // 4. Server-Side Calculations: Recalculate and verify line totals & GST
    const catalogProducts = await tx.select().from(products);
    const catalogMap = new Map(catalogProducts.map((p) => [p.id, p]));

    // Check if inter-state (Supplier GSTIN starts with a different state code than buyer 33)
    const supplierGstin = pu.supplierGstin || supplierRecord?.gstin || "";
    const isInterState = supplierGstin.length >= 2 && !supplierGstin.startsWith("33");

    let calculatedSubtotal = 0;
    let calculatedTaxableTotal = 0;
    let calculatedCgstTotal = 0;
    let calculatedSgstTotal = 0;
    let calculatedIgstTotal = 0;
    let totalCrates = 0;
    let totalPackets = 0;
    let totalPieces = 0;
    let totalVolumeWeight = 0;

    const processedItems = pu.items.map((it) => {
      const prod = catalogMap.get(it.productId);
      const piecesPerCrate = prod?.piecesPerCrate ?? 1;
      const crates = it.crateQuantity ?? 0;
      const packets = it.packetQuantity ?? 0;
      const pieces = it.totalPieces ?? crates * piecesPerCrate + packets;
      const verifiedPieces = it.verifiedQty ?? pieces;

      const unitVol = Number(prod?.unitVolume ?? 0);
      const unitWt = Number(prod?.unitWeight ?? 0);
      const factor = unitVol > 0 ? unitVol : unitWt > 0 ? unitWt : 1;
      const volWt = it.volumeWeight ?? Math.round(pieces * factor * 1000) / 1000;

      const unitRate = Number(it.rate);
      const lineTaxable = Math.round(pieces * unitRate * 100) / 100;
      const gstRate = Number(it.gstRate ?? it.gstPercent ?? prod?.gstPercent ?? 0);

      let cgst = 0;
      let sgst = 0;
      let igst = 0;

      if (gstRate > 0) {
        calculatedTaxableTotal += lineTaxable;
        if (isInterState) {
          igst = Math.round(((lineTaxable * gstRate) / 100) * 100) / 100;
          calculatedIgstTotal += igst;
        } else {
          cgst = Math.round(((lineTaxable * (gstRate / 2)) / 100) * 100) / 100;
          sgst = Math.round(((lineTaxable * (gstRate / 2)) / 100) * 100) / 100;
          calculatedCgstTotal += cgst;
          calculatedSgstTotal += sgst;
        }
      }

      const lineTot = Math.round((lineTaxable + cgst + sgst + igst) * 100) / 100;
      calculatedSubtotal += lineTaxable;
      totalCrates += crates;
      totalPackets += packets;
      totalPieces += pieces;
      totalVolumeWeight += volWt;

      return {
        ...it,
        crateQuantity: crates,
        packetQuantity: packets,
        totalPieces: pieces,
        verifiedQty: verifiedPieces,
        volumeWeight: volWt,
        rate: unitRate,
        hsnCode: it.hsnCode || prod?.hsnCode || "",
        gstRate,
        gstPercent: gstRate,
        taxableAmount: lineTaxable,
        cgstAmount: cgst,
        sgstAmount: sgst,
        igstAmount: igst,
        lineTotal: lineTot,
      };
    });

    const taxTotal = Math.round((calculatedCgstTotal + calculatedSgstTotal + calculatedIgstTotal) * 100) / 100;
    const computedUnrounded = Math.round((calculatedSubtotal + taxTotal) * 100) / 100;
    const roundOff = pu.roundOff !== undefined ? Number(pu.roundOff) : Math.round((Math.round(computedUnrounded) - computedUnrounded) * 100) / 100;
    const finalInvoiceGrandTotal = Math.round((computedUnrounded + roundOff) * 100) / 100;

    const paidAmount = Number(pu.paidAmount ?? 0);
    const pendingAmount = Math.max(0, finalInvoiceGrandTotal - paidAmount);
    const paymentStatus: "paid" | "partial" | "pending" =
      paidAmount >= finalInvoiceGrandTotal ? "paid" : paidAmount > 0 ? "partial" : "pending";
    const paymentMode = pu.paymentMode || "cash";

    // 5. Insert Purchase Invoice Header
    await tx.insert(purchaseInvoices).values({
      id: purchaseId,
      date: new Date(pu.date),
      supplierId: supplierId!,
      supplier: pu.supplier,
      billNo: pu.billNo,
      invoiceNumber: pu.invoiceNumber || pu.billNo,
      poNumber: pu.poNumber || null,
      route: pu.route || null,
      subRoute: pu.subRoute || null,
      session: pu.session || "MORNING",
      vehicleNumber: pu.vehicleNumber || null,
      driverName: pu.driverName || null,
      salesmanName: pu.salesmanName || null,
      billingAddress: pu.billingAddress || null,
      deliveryAddress: pu.deliveryAddress || null,
      supplierAddress: pu.supplierAddress || null,
      supplierGstin: supplierGstin || null,
      supplierMobile: pu.supplierMobile || null,
      notes: pu.notes || null,
      status: purchaseStatus,
      cratesTotal: totalCrates,
      packetsTotal: totalPackets,
      piecesTotal: totalPieces,
      volumeWeightTotal: String(totalVolumeWeight),
      taxableTotal: String(calculatedTaxableTotal),
      cgstTotal: String(calculatedCgstTotal),
      sgstTotal: String(calculatedSgstTotal),
      igstTotal: String(calculatedIgstTotal),
      roundOff: String(roundOff),
      total: String(finalInvoiceGrandTotal),
      paidAmount: String(paidAmount),
      pendingAmount: String(pendingAmount),
      paymentStatus,
      paymentMode,
      billPhoto: pu.billPhoto || null,
      accountOpBalance: String(pu.accountOpBalance ?? 0),
      accountSales: String(pu.accountSales ?? finalInvoiceGrandTotal),
      accountClBalance: String(pu.accountClBalance ?? 0),
      accountLastRecDate: pu.accountLastRecDate ? new Date(pu.accountLastRecDate) : null,
      accountLastRecAmount: String(pu.accountLastRecAmount ?? 0),
      accountLastCrateDate: pu.accountLastCrateDate ? new Date(pu.accountLastCrateDate) : null,
      accountLastCrateNos: pu.accountLastCrateNos ?? 0,
      accountLoanBalance: String(pu.accountLoanBalance ?? 0),
      discrepancyStatus: pu.discrepancyStatus || "NONE",
      discrepancyAction: pu.discrepancyAction || null,
      discrepancyNotes: pu.discrepancyNotes || null,
      verifiedBy: userId,
      verifiedAt: new Date(),
      clientTransactionId: pu.clientTransactionId || null,
    });

    // 6. Insert Purchase Items & Process Stock/Price only if CONFIRMED
    for (const it of processedItems) {
      await tx.insert(purchaseInvoiceItems).values({
        id: `pui_${purchaseId}_${it.productId}`,
        purchaseId,
        productId: it.productId,
        crateQuantity: it.crateQuantity,
        packetQuantity: it.packetQuantity,
        totalPieces: it.totalPieces,
        volumeWeight: String(it.volumeWeight),
        billQty: it.billQty,
        verifiedQty: it.verifiedQty,
        rate: String(it.rate),
        mrp: String(it.mrp ?? 0),
        hsnCode: it.hsnCode,
        gstRate: String(it.gstRate),
        gstPercent: String(it.gstPercent),
        taxableAmount: String(it.taxableAmount),
        cgstAmount: String(it.cgstAmount),
        sgstAmount: String(it.sgstAmount),
        igstAmount: String(it.igstAmount),
        lineTotal: String(it.lineTotal),
      });

      if (isConfirmed) {
        // 6a. Historical Price Comparison & History Entry
        const prevPriceRow = await tx
          .select()
          .from(supplierProductPrices)
          .where(and(eq(supplierProductPrices.supplierId, supplierId!), eq(supplierProductPrices.productId, it.productId)))
          .orderBy(desc(supplierProductPrices.createdAt))
          .limit(1);

        let prevPrice = 0;
        if (prevPriceRow.length > 0 && prevPriceRow[0]) {
          prevPrice = Number(prevPriceRow[0].purchasePrice);
        } else {
          const prd = catalogMap.get(it.productId);
          prevPrice = prd ? Number(prd.currentPurchasePrice) : 0;
        }

        const diffAmount = it.rate - prevPrice;
        const percentageChange = prevPrice > 0 ? ((it.rate - prevPrice) / prevPrice) * 100 : 0;

        await tx.insert(supplierProductPrices).values({
          id: `spp_${purchaseId}_${it.productId}`,
          supplierId: supplierId!,
          productId: it.productId,
          purchasePrice: String(it.rate),
          previousPrice: String(prevPrice),
          diffAmount: String(diffAmount),
          percentageChange: String(percentageChange),
          invoiceId: purchaseId,
          changedBy: userId,
          effectiveDate: new Date(pu.date),
        });

        // 6b. Update Product Master current purchase price and primary supplier
        await tx
          .update(products)
          .set({
            currentPurchasePrice: String(it.rate),
            supplierId: supplierId!,
          })
          .where(eq(products.id, it.productId));

        // 6c. Inward stock into godown ledger with movementType: PURCHASE
        await tx.insert(stockMovements).values({
          id: `stk_${purchaseId}_${it.productId}`,
          productId: it.productId,
          quantity: it.verifiedQty,
          movementType: "PURCHASE",
          sourceType: "purchase_invoices",
          sourceId: purchaseId,
          fromLocation: "SUPPLIER",
          toLocation: "godown",
          userId,
        });
      }
    }

    // 7. Insert Physical Verifications if present
    if (pu.physicalVerifications && pu.physicalVerifications.length > 0) {
      for (const pv of pu.physicalVerifications) {
        await tx.insert(purchasePhysicalVerifications).values({
          id: `ppv_${purchaseId}_${pv.productId}`,
          purchaseInvoiceId: purchaseId,
          productId: pv.productId,
          expectedCrates: pv.expectedCrates,
          expectedPackets: pv.expectedPackets,
          expectedPieces: pv.expectedPieces,
          expectedVolumeWeight: String(pv.expectedVolumeWeight),
          actualCrates: pv.actualCrates,
          actualPackets: pv.actualPackets,
          actualPieces: pv.actualPieces,
          actualVolumeWeight: String(pv.actualVolumeWeight),
          differencePieces: pv.differencePieces,
          differenceVolumeWeight: String(pv.differenceVolumeWeight),
          status: pv.status,
          remarks: pv.remarks || null,
          verifiedBy: userId,
        });
      }
    }

    if (isConfirmed) {
      // 8. Update Supplier Balance & Last Purchase stats
      const currentSupPayable = Number(supplierRecord?.currentPayable ?? 0);
      const newPayable = currentSupPayable + pendingAmount;
      await tx
        .update(suppliers)
        .set({
          currentPayable: String(newPayable),
          lastPurchaseDate: new Date(pu.date),
          lastPurchaseAmount: String(finalInvoiceGrandTotal),
        })
        .where(eq(suppliers.id, supplierId!));

      // 9. Record Cash Outflow ONLY for the actual cash/UPI amount paid
      if (paidAmount > 0) {
        const txId = `ctx_pur_${purchaseId}`;
        await tx.insert(cashTransactions).values({
          id: txId,
          date: new Date(pu.date),
          time: new Date().toTimeString().slice(0, 5),
          type: "SUPPLIER_PAYMENT",
          amount: String(paidAmount),
          mode: paymentMode,
          referenceId: purchaseId,
          partyName: pu.supplier,
          description: `Payment for Purchase Invoice ${pu.billNo}`,
          userId,
        });
      }

      // 10. Log Audit Trail
      await tx.insert(auditLogs).values({
        id: `aud_${purchaseId}`,
        userId,
        action: "PURCHASE_CONFIRMED",
        entity: "purchase_invoices",
        entityId: purchaseId,
        newData: {
          purchaseId,
          billNo: pu.billNo,
          supplier: pu.supplier,
          total: finalInvoiceGrandTotal,
          paidAmount,
          pendingAmount,
          itemsCount: processedItems.length,
          status: purchaseStatus,
        },
      });

      // Dispatch business notification for confirmed purchase
      sendNotificationService({
        recipientRole: "admin",
        type: "purchase",
        title: "New Purchase Invoice Confirmed",
        body: `Incoming stock from ${pu.supplier} — Bill #${pu.billNo} (₹${Number(finalInvoiceGrandTotal).toFixed(2)}) confirmed.`,
        targetUrl: "/admin/purchase",
      }).catch(console.error);
    }

    return {
      purchaseId,
      billNo: pu.billNo,
      total: finalInvoiceGrandTotal,
      paidAmount,
      pendingAmount,
      status: purchaseStatus,
    };
  });
};

export const cancelPurchaseService = async (
  userId: string,
  purchaseId: string,
  reason?: string
) => {
  if (!db) return;

  return await db.transaction(async (tx) => {
    // 1. Fetch existing purchase invoice
    const invRows = await tx
      .select()
      .from(purchaseInvoices)
      .where(eq(purchaseInvoices.id, purchaseId))
      .limit(1);

    if (invRows.length === 0 || !invRows[0]) {
      throw new Error("PURCHASE_NOT_FOUND");
    }

    const inv = invRows[0];
    if (inv.status === "CANCELLED") {
      throw new Error("PURCHASE_ALREADY_CANCELLED");
    }

    const wasConfirmed = inv.status === "CONFIRMED";

    // 2. If previously confirmed, reverse the stock inward and supplier payable
    if (wasConfirmed) {
      const items = await tx
        .select()
        .from(purchaseInvoiceItems)
        .where(eq(purchaseInvoiceItems.purchaseId, purchaseId));

      for (const it of items) {
        // Create reversal stock movement (ADJUSTMENT out of godown)
        await tx.insert(stockMovements).values({
          id: `stk_rev_${purchaseId}_${it.productId}`,
          productId: it.productId,
          quantity: -it.verifiedQty,
          movementType: "ADJUSTMENT",
          sourceType: "purchase_invoices",
          sourceId: purchaseId,
          fromLocation: "godown",
          toLocation: "SUPPLIER",
          userId,
        });
      }

      // Reverse Supplier Payable
      if (inv.supplierId && Number(inv.pendingAmount) > 0) {
        const supRows = await tx.select().from(suppliers).where(eq(suppliers.id, inv.supplierId)).limit(1);
        if (supRows.length > 0 && supRows[0]) {
          const restoredPayable = Math.max(0, Number(supRows[0].currentPayable) - Number(inv.pendingAmount));
          await tx
            .update(suppliers)
            .set({ currentPayable: String(restoredPayable) })
            .where(eq(suppliers.id, inv.supplierId));
        }
      }
    }

    // 3. Update status to CANCELLED
    await tx
      .update(purchaseInvoices)
      .set({ status: "CANCELLED" })
      .where(eq(purchaseInvoices.id, purchaseId));

    // 4. Record Audit Log
    await tx.insert(auditLogs).values({
      id: `aud_cancel_${purchaseId}`,
      userId,
      action: "PURCHASE_CANCELLED",
      entity: "purchase_invoices",
      entityId: purchaseId,
      newData: {
        cancelledBy: userId,
        reason: reason || "User cancelled purchase",
        cancelledAt: new Date().toISOString(),
      },
    });

    return { success: true, purchaseId, status: "CANCELLED" };
  });
};

// --- TanStack Server Functions Wrapper ---
export const getUsers = createServerFn({ method: "GET" }).handler(async () => {
  return await getUsersService();
});

export const getProducts = createServerFn({ method: "GET" }).handler(async () => {
  return await getProductsService();
});

export const getCustomers = createServerFn({ method: "GET" }).handler(async () => {
  return await getCustomersService();
});

export const getPurchases = createServerFn({ method: "GET" }).handler(async () => {
  return await getPurchasesService();
});

export const upsertProduct = createServerFn({ method: "POST" })
  .validator((d: Parameters<typeof upsertProductService>[0]) => d)
  .handler(async ({ data: p }) => {
    return await upsertProductService(p);
  });

export const upsertCustomer = createServerFn({ method: "POST" })
  .validator((d: Parameters<typeof upsertCustomerService>[0]) => d)
  .handler(async ({ data: c }) => {
    return await upsertCustomerService(c);
  });

export const addPurchase = createServerFn({ method: "POST" })
  .validator((d: { userId: string; purchase: Parameters<typeof addPurchaseService>[1] }) => d)
  .handler(async ({ data: payload }) => {
    return await addPurchaseService(payload.userId, payload.purchase);
  });

export const cancelPurchase = createServerFn({ method: "POST" })
  .validator((d: { userId: string; purchaseId: string; reason?: string }) => d)
  .handler(async ({ data: payload }) => {
    return await cancelPurchaseService(payload.userId, payload.purchaseId, payload.reason);
  });

export const updateCustomerProductPrice = createServerFn({ method: "POST" })
  .validator((d: { userId: string; customerId: string; productId: string; price: number }) => d)
  .handler(async ({ data: payload }) => {
    return await updateCustomerProductPriceService(payload.userId, payload.customerId, payload.productId, payload.price);
  });

// --- 6. Salesman Stock & Allocations ---
export const getAllocationsService = async () => {
  if (!db) return [];
  const list = await db.select().from(allocations);
  const items = await db.select().from(allocationItems);
  return list.map((al) => {
    const alItems = items
      .filter((it) => it.allocationId === al.id)
      .map((it) => ({
        productId: it.productId,
        qty: it.qty,
      }));
    return {
      id: al.id,
      date: al.date,
      salesmanId: al.salesmanId,
      items: alItems,
    };
  });
};

export const getSalesmanStockService = async (salesmanId: string) => {
  if (!db) return [];
  return await db.select().from(salesmanStock).where(eq(salesmanStock.salesmanId, salesmanId));
};

export const allocateStockService = async (
  userId: string,
  al: {
    date: string;
    salesmanId: string;
    items: { productId: string; qty: number }[];
  }
) => {
  if (!db) return;
  const allocationId = `alc_${Date.now()}`;

  await db.transaction(async (tx) => {
    // 1. Insert allocation record
    await tx.insert(allocations).values({
      id: allocationId,
      date: new Date(al.date),
      salesmanId: al.salesmanId,
    });

    for (const it of al.items) {
      // 2. Insert nested items
      await tx.insert(allocationItems).values({
        id: `ali_${allocationId}_${it.productId}`,
        allocationId,
        productId: it.productId,
        qty: it.qty,
      });

      // 3. Atomically check and deduct main godown stock (via ledger calculation)
      const movements = await tx
        .select({ qty: sql<number>`sum(quantity)` })
        .from(stockMovements)
        .where(eq(stockMovements.productId, it.productId));
      const currentGodownQty = Number(movements[0]?.qty || 0);
      if (currentGodownQty < it.qty) {
        throw new Error("INSUFFICIENT_STOCK");
      }

      // Godown stock reduction movement
      await tx.insert(stockMovements).values({
        id: `stk_godown_deduct_${allocationId}_${it.productId}`,
        productId: it.productId,
        quantity: -it.qty,
        movementType: "SALESMAN_ALLOCATION",
        sourceType: "allocations",
        sourceId: allocationId,
        fromLocation: "godown",
        toLocation: `salesman_${al.salesmanId}`,
        userId,
      });

      // Salesman stock addition movement
      await tx.insert(stockMovements).values({
        id: `stk_salesman_add_${allocationId}_${it.productId}`,
        productId: it.productId,
        quantity: it.qty,
        movementType: "SALESMAN_ALLOCATION",
        sourceType: "allocations",
        sourceId: allocationId,
        fromLocation: "godown",
        toLocation: `salesman_${al.salesmanId}`,
        userId,
      });

      // 4. Update the salesman current stock table
      const current = await tx
        .select()
        .from(salesmanStock)
        .where(and(eq(salesmanStock.salesmanId, al.salesmanId), eq(salesmanStock.productId, it.productId)))
        .limit(1);

      if (current.length > 0 && current[0]) {
        await tx
          .update(salesmanStock)
          .set({ quantity: current[0].quantity + it.qty })
          .where(and(eq(salesmanStock.salesmanId, al.salesmanId), eq(salesmanStock.productId, it.productId)));
      } else {
        await tx.insert(salesmanStock).values({
          id: `smstk_${al.salesmanId}_${it.productId}`,
          salesmanId: al.salesmanId,
          productId: it.productId,
          quantity: it.qty,
        });
      }
    }

    // 5. Log the audit event
    await tx.insert(auditLogs).values({
      id: `aud_${allocationId}`,
      userId,
      action: "STOCK_ALLOCATED",
      entity: "allocations",
      entityId: allocationId,
      newData: al,
    });

    // Notify assigned salesman about stock allocation
    sendNotificationService({
      recipientUserId: al.salesmanId,
      type: "stock",
      title: "Stock Allocation Ready",
      body: `Your route stock allocation for ${al.date} has been loaded (${al.items.length} items). Please verify stock.`,
      targetUrl: "/field/stock",
      priority: "high",
    }).catch(console.error);
  });
};

// --- 7. Attendance & Routes ---
export const getAttendanceService = async () => {
  if (!db) return [];
  return await db.select().from(attendance);
};

export const markAttendanceService = async (userId: string, date: string, checkInTime: string) => {
  if (!db) return;
  const existing = await db
    .select()
    .from(attendance)
    .where(and(eq(attendance.userId, userId), eq(attendance.date, new Date(date))))
    .limit(1);

  if (existing.length === 0) {
    await db.insert(attendance).values({
      id: `att_${userId}_${date}`,
      userId,
      date: new Date(date),
      checkIn: checkInTime,
      status: "present",
    });

    sendNotificationService({
      recipientRole: "admin",
      type: "attendance",
      title: "Salesman Attendance Check-In",
      body: `Salesman marked attendance for ${date} at ${checkInTime}.`,
      targetUrl: "/admin/attendance",
    }).catch(console.error);
  }
};

export const closeDayService = async (userId: string, date: string, checkOutTime: string) => {
  if (!db) return;
  const existing = await db
    .select()
    .from(attendance)
    .where(and(eq(attendance.userId, userId), eq(attendance.date, new Date(date))))
    .limit(1);

  let duration = "";
  if (existing.length > 0 && existing[0]) {
    const start = existing[0].checkIn;
    const startSplit = (start || "").split(":");
    const startH = Number(startSplit[0] || 0);
    const startM = Number(startSplit[1] || 0);
    const endSplit = (checkOutTime || "").split(":");
    const endH = Number(endSplit[0] || 0);
    const endM = Number(endSplit[1] || 0);
    const diffMinutes = (endH * 60 + endM) - (startH * 60 + startM);
    if (diffMinutes >= 0) {
      const h = Math.floor(diffMinutes / 60);
      const m = diffMinutes % 60;
      duration = `${h}h ${m}m`;
    }
  }

  await db
    .update(attendance)
    .set({ status: "closed", closedAt: checkOutTime, workingDuration: duration })
    .where(and(eq(attendance.userId, userId), eq(attendance.date, new Date(date))));

  sendNotificationService({
    recipientRole: "admin",
    type: "closing",
    title: "Day Closing Submitted",
    body: `Salesman completed day closing for ${date} at ${checkOutTime} (duration: ${duration || "N/A"}).`,
    targetUrl: "/admin/closing",
  }).catch(console.error);
};

// --- 8. Sales Actions ---
export const getSalesService = async () => {
  if (!db) return [];
  const list = await db.select().from(sales);
  const items = await db.select().from(saleItems);
  return list.map((sl) => {
    const slItems = items
      .filter((it) => it.saleId === sl.id)
      .map((it) => ({
        productId: it.productId,
        qty: it.qty,
        rate: Number(it.rate),
      }));
    return {
      id: sl.id,
      date: sl.date,
      time: sl.time,
      customerId: sl.customerId,
      salesmanId: sl.salesmanId,
      items: slItems,
      total: Number(sl.total),
      received: Number(sl.received),
      status: sl.status,
      mode: sl.mode,
    };
  });
};

export const recordSaleService = async (
  userId: string,
  sl: {
    date: string;
    time: string;
    customerId: string;
    salesmanId: string;
    items: { productId: string; qty: number; rate: number }[];
    total: number;
    received: number;
    status: "paid" | "partial" | "pending";
    mode: "cash" | "upi" | "other";
    denominations?: Record<string, number>;
    clientTransactionId?: string;
  }
) => {
  if (!db) throw new Error("DATABASE_DISCONNECTED");
  const saleId = `sale_${Date.now()}`;

  // Execute entire sale process atomically inside a MySQL Transaction
  return await db.transaction(async (tx) => {
    // 1. Idempotency Check
    if (sl.clientTransactionId) {
      const existing = await tx
        .select()
        .from(sales)
        .where(eq(sales.clientTransactionId, sl.clientTransactionId))
        .limit(1);
      if (existing.length > 0) {
        throw new Error("DUPLICATE_TRANSACTION");
      }
    }

    // 2. Validate Salesman Stock Availability
    for (const it of sl.items) {
      const smStock = await tx
        .select()
        .from(salesmanStock)
        .where(and(eq(salesmanStock.salesmanId, sl.salesmanId), eq(salesmanStock.productId, it.productId)))
        .limit(1);
      const currentQty = smStock[0]?.quantity || 0;
      if (currentQty < it.qty) {
        throw new Error("INSUFFICIENT_STOCK");
      }
    }

    // 3. Recalculate Server-side Totals
    let serverTotal = 0;
    const computedItems = sl.items.map((it) => {
      const lineVal = it.qty * it.rate;
      serverTotal += lineVal;
      return {
        ...it,
        lineTotal: lineVal,
      };
    });

    const pendingVal = Math.max(0, serverTotal - sl.received);
    const finalStatus: "paid" | "partial" | "pending" =
      sl.received >= serverTotal ? "paid" : sl.received > 0 ? "partial" : "pending";

    // 4. Validate Denominations if CASH payment
    if (sl.mode === "cash" && sl.denominations) {
      let sumDenoms = 0;
      for (const [denomStr, count] of Object.entries(sl.denominations)) {
        sumDenoms += Number(denomStr) * count;
      }
      if (sumDenoms !== sl.received) {
        throw new Error("INVALID_PAYMENT_DENOMINATIONS");
      }
    }

    // 5. Insert Sale Record
    await tx.insert(sales).values({
      id: saleId,
      date: new Date(sl.date),
      time: sl.time,
      customerId: sl.customerId,
      salesmanId: sl.salesmanId,
      total: String(serverTotal),
      received: String(sl.received),
      status: finalStatus,
      mode: sl.mode,
      clientTransactionId: sl.clientTransactionId || null,
    });

    // 6. Insert Sale Items, Deduct Stock & Write Ledger Movements
    for (const it of computedItems) {
      await tx.insert(saleItems).values({
        id: `sli_${saleId}_${it.productId}`,
        saleId,
        productId: it.productId,
        qty: it.qty,
        rate: String(it.rate),
      });

      // Deduct current salesman stock table
      const smStock = await tx
        .select()
        .from(salesmanStock)
        .where(and(eq(salesmanStock.salesmanId, sl.salesmanId), eq(salesmanStock.productId, it.productId)))
        .limit(1);

      if (smStock.length > 0 && smStock[0]) {
        await tx
          .update(salesmanStock)
          .set({ quantity: smStock[0].quantity - it.qty })
          .where(and(eq(salesmanStock.salesmanId, sl.salesmanId), eq(salesmanStock.productId, it.productId)));
      }

      // Write ledger stock movement
      await tx.insert(stockMovements).values({
        id: `stk_sale_deduct_${saleId}_${it.productId}`,
        productId: it.productId,
        quantity: -it.qty,
        movementType: "SALE",
        sourceType: "sales",
        sourceId: saleId,
        fromLocation: `salesman_${sl.salesmanId}`,
        userId,
      });
    }

    // 7. Write Denominations if applicable
    if (sl.mode === "cash" && sl.denominations) {
      for (const [denomStr, count] of Object.entries(sl.denominations)) {
        if (count > 0) {
          await tx.insert(paymentDenominations).values({
            id: `pden_${saleId}_${denomStr}`,
            saleId,
            denomValue: Number(denomStr),
            denomCount: count,
          });
        }
      }
    }

    // 8. Lock First Sale Product Prices to customer_product_prices
    const priorSales = await tx
      .select()
      .from(sales)
      .where(eq(sales.customerId, sl.customerId));
    if (priorSales.length <= 1) {
      // First sale pricing logic
      for (const it of sl.items) {
        const existingPrice = await tx
          .select()
          .from(customerProductPrices)
          .where(and(eq(customerProductPrices.customerId, sl.customerId), eq(customerProductPrices.productId, it.productId)))
          .limit(1);
        if (existingPrice.length === 0) {
          await tx.insert(customerProductPrices).values({
            id: `cpp_${sl.customerId}_${it.productId}`,
            customerId: sl.customerId,
            productId: it.productId,
            sellingPrice: String(it.rate),
          });
        }
      }
    }

    // 9. Write Audit Log
    await tx.insert(auditLogs).values({
      id: `aud_${saleId}`,
      userId,
      action: "SALE_CREATED",
      entity: "sales",
      entityId: saleId,
      newData: sl,
    });

    const result = {
      id: saleId,
      date: sl.date,
      time: sl.time,
      customerId: sl.customerId,
      salesmanId: sl.salesmanId,
      items: sl.items,
      total: serverTotal,
      received: sl.received,
      status: finalStatus,
      mode: sl.mode,
    };

    // Dispatch real business notifications asynchronously
    (async () => {
      try {
        if (!db) return;
        const custMatch = await db.select({ name: customers.name }).from(customers).where(eq(customers.id, sl.customerId)).limit(1);
        const custName = custMatch[0]?.name || "Customer";

        // 1. General sale notification
        await sendNotificationService({
          recipientRole: "admin",
          type: "sales",
          title: serverTotal >= 2000 ? "Significant Sale Recorded" : "New Sale Recorded",
          body: `${custName} — ₹${serverTotal.toFixed(2)} (${sl.mode.toUpperCase()}) by Salesman ${sl.salesmanId}`,
          targetUrl: "/admin/sales",
          priority: serverTotal >= 3000 ? "high" : "normal",
        });

        // 2. Sales Trend Alert check
        const priorSales = await db
          .select({ total: sales.total })
          .from(sales)
          .where(eq(sales.customerId, sl.customerId))
          .orderBy(desc(sales.date))
          .limit(10);

        if (priorSales.length >= 3) {
          const avg = priorSales.reduce((acc, curr) => acc + Number(curr.total), 0) / priorSales.length;
          if (avg > 0 && serverTotal <= avg * 0.75) {
            await sendNotificationService({
              recipientRole: "admin",
              type: "sales",
              title: "Sales trend attention",
              body: `Sales trend attention: ${custName} purchased below their usual quantity (₹${serverTotal.toFixed(0)} vs typical ₹${avg.toFixed(0)}).`,
              targetUrl: `/admin/customer/${sl.customerId}`,
              eventKey: `sales_trend_${sl.customerId}_${sl.date}`,
              cooldownMinutes: 720,
            });
          }
        }
      } catch (err) {
        console.warn("[Notification] Sale notification failed:", err);
      }
    })();

    return result;
  });
};

// --- 9. Returns Actions ---
export const getReturnsService = async () => {
  if (!db) return [];
  return await db.select().from(returns);
};

export const addReturnService = async (
  userId: string,
  r: {
    date: string;
    salesmanId: string;
    customerId?: string;
    productId: string;
    qty: number;
    reason: string;
    clientTransactionId?: string;
  }
) => {
  if (!db) return;
  const returnId = `ret_${Date.now()}`;

  await db.transaction(async (tx) => {
    // Idempotency Check
    if (r.clientTransactionId) {
      const existing = await tx
        .select()
        .from(returns)
        .where(eq(returns.clientTransactionId, r.clientTransactionId))
        .limit(1);
      if (existing.length > 0) {
        throw new Error("DUPLICATE_TRANSACTION");
      }
    }

    // Insert Return Record
    await tx.insert(returns).values({
      id: returnId,
      date: new Date(r.date),
      salesmanId: r.salesmanId,
      customerId: r.customerId || null,
      productId: r.productId,
      qty: r.qty,
      reason: r.reason,
      clientTransactionId: r.clientTransactionId || null,
    });

    // Return to main/godown stock (Increases main godown stock)
    await tx.insert(stockMovements).values({
      id: `stk_return_add_${returnId}`,
      productId: r.productId,
      quantity: r.qty,
      movementType: "CUSTOMER_RETURN",
      sourceType: "returns",
      sourceId: returnId,
      toLocation: "godown",
      userId,
    });

    // Write Audit Log
    await tx.insert(auditLogs).values({
      id: `aud_${returnId}`,
      userId,
      action: "RETURN_CREATED",
      entity: "returns",
      entityId: returnId,
      newData: r,
    });
  });
};

// --- 10. Dashboard & Customer Dashboards ---
export const getCustomerDashboardService = async (customerId: string) => {
  if (!db) return null;

  const profile = await db.select().from(customers).where(eq(customers.id, customerId)).limit(1);
  if (profile.length === 0) return null;

  const customerSales = await db.select().from(sales).where(eq(sales.customerId, customerId));
  const customerPayments = await db.select().from(paymentDenominations);
  const customerReturns = await db.select().from(returns).where(eq(returns.customerId, customerId));

  // Compute Outstanding
  let unpaid = 0;
  customerSales.forEach((sl) => {
    unpaid += Number(sl.total) - Number(sl.received);
  });
  const outstanding = profile[0] ? Number(profile[0].openingOutstanding) + unpaid : unpaid;

  // Compute Totals
  const totalSalesVal = customerSales.reduce((a, b) => a + Number(b.total), 0);
  const todayStrDate = new Date().toISOString().slice(0, 10);
  const todaySalesVal = customerSales
    .filter((x) => new Date(x.date).toISOString().slice(0, 10) === todayStrDate)
    .reduce((a, b) => a + Number(b.total), 0);

  return {
    profile: profile[0] || undefined,
    financialSummary: {
      totalSales: totalSalesVal,
      todaySales: todaySalesVal,
      outstanding,
    },
    sales: customerSales,
    returns: customerReturns,
  };
};

// --- TanStack Server Functions Wrapper ---
export const getSales = createServerFn({ method: "GET" }).handler(async () => {
  return await getSalesService();
});

export const getReturns = createServerFn({ method: "GET" }).handler(async () => {
  return await getReturnsService();
});

export const recordSale = createServerFn({ method: "POST" })
  .validator((d: { userId: string; sale: Parameters<typeof recordSaleService>[1] }) => d)
  .handler(async ({ data: payload }) => {
    return await recordSaleService(payload.userId, payload.sale);
  });

export const addReturn = createServerFn({ method: "POST" })
  .validator((d: { userId: string; return: Parameters<typeof addReturnService>[1] }) => d)
  .handler(async ({ data: payload }) => {
    return await addReturnService(payload.userId, payload.return);
  });

export const getCustomerDashboard = createServerFn({ method: "POST" })
  .validator((d: string) => d)
  .handler(async ({ data: customerId }) => {
    return await getCustomerDashboardService(customerId);
  });


export const getAttendance = createServerFn({ method: "GET" }).handler(async () => {
  return await getAttendanceService();
});

export const allocateStock = createServerFn({ method: "POST" })
  .validator((d: { userId: string; allocation: Parameters<typeof allocateStockService>[1] }) => d)
  .handler(async ({ data: payload }) => {
    return await allocateStockService(payload.userId, payload.allocation);
  });

export const markAttendance = createServerFn({ method: "POST" })
  .validator((d: { userId: string; date: string; checkInTime: string }) => d)
  .handler(async ({ data: payload }) => {
    return await markAttendanceService(payload.userId, payload.date, payload.checkInTime);
  });

export const closeDay = createServerFn({ method: "POST" })
  .validator((d: { userId: string; date: string; checkOutTime: string }) => d)
  .handler(async ({ data: payload }) => {
    return await closeDayService(payload.userId, payload.date, payload.checkOutTime);
  });

// =========================================================================
// --- 11. ABSENCE-BASED STOCK SUPPLY & SUPERVISOR ESCALATION SERVICES ---
// =========================================================================

/**
 * Pure evaluation logic for staff availability & backup level
 * Deterministically computes assignment case based on available salesmen and supervisor
 */
export function calculateStaffDutyCase(params: {
  salesmenTotal: number;
  salesmenUnavailable: string[];
  supervisorTotal: number;
  supervisorUnavailable: string[];
}) {
  const { salesmenUnavailable, supervisorUnavailable } = params;
  const unavailableOperationalCount = salesmenUnavailable.length + supervisorUnavailable.length;
  const isSupervisorUnavailable = supervisorUnavailable.length > 0;

  if (unavailableOperationalCount === 0) {
    return {
      assignmentType: "NONE" as const,
      requiredPersonCount: 1,
      status: "NOT_REQUIRED" as const,
      badgeLevel: "GREEN" as const,
      description: "Normal staffing. No backup required.",
    };
  }

  // CASE 1: 1 Person Absent (1 Salesman OR 1 Supervisor)
  if (unavailableOperationalCount === 1) {
    if (isSupervisorUnavailable) {
      // Supervisor absent alone: supervisor cannot cover himself, escalate to Senior Management
      return {
        assignmentType: "SENIOR_MANAGEMENT" as const,
        requiredPersonCount: 1,
        status: "PENDING_ASSIGNMENT" as const,
        badgeLevel: "YELLOW" as const,
        description: "Supervisor is absent. Senior management stock supply duty required.",
      };
    }

    // 1 Salesman absent, Supervisor is available -> Supervisor assigned
    return {
      assignmentType: "SUPERVISOR" as const,
      requiredPersonCount: 1,
      status: "ASSIGNED" as const,
      badgeLevel: "YELLOW" as const,
      description: "Supervisor assigned for temporary stock supply & route distribution.",
    };
  }

  // CASE 2: 2 People Absent (e.g. 2 Salesmen, or 1 Salesman + Supervisor)
  if (unavailableOperationalCount === 2) {
    return {
      assignmentType: "SENIOR_MANAGEMENT" as const,
      requiredPersonCount: 1,
      status: "PENDING_ASSIGNMENT" as const,
      badgeLevel: "ORANGE" as const,
      description: "Senior Management Stock Supply Required. Super Admin or Owner duty claim needed.",
    };
  }

  // CASE 3: 3 or more People Absent (e.g. Salesman 1 + Salesman 2 + Supervisor)
  return {
    assignmentType: "TWO_PERSON_SENIOR" as const,
    requiredPersonCount: 2,
    status: "PENDING_TWO_PERSON_ASSIGNMENT" as const,
    badgeLevel: "RED" as const,
    description: "Critical Staffing Level — Two Senior Managers Required for stock supply & distribution.",
  };
}

/**
 * Evaluates current staff availability for businessDate and updates or creates duty assignment idempotently
 */
export const evaluateStaffAvailabilityService = async (businessDate: string, performedBy = "system") => {
  if (!db) {
    return { error: "DB_DISCONNECTED" };
  }

  return await db.transaction(async (tx) => {
    // 1. Fetch active operational staff (Salesmen and Supervisor)
    const allUsers = await tx.select().from(users).where(eq(users.active, true));
    const salesmen = allUsers.filter((u) => u.role === "salesman");
    const supervisors = allUsers.filter((u) => u.role === "supervisor");
    const seniorUsers = allUsers.filter((u) => u.role === "admin" || (u.role as string) === "superadmin");

    // 2. Fetch or initialize daily_staff_availability for businessDate
    const existingAvail = await tx
      .select()
      .from(dailyStaffAvailability)
      .where(eq(dailyStaffAvailability.businessDate, new Date(businessDate)));

    const availMap = new Map<string, typeof dailyStaffAvailability.$inferSelect>();
    for (const r of existingAvail) {
      availMap.set(r.userId, r);
    }

    // Ensure every operational staff has an entry in daily_staff_availability
    for (const u of [...salesmen, ...supervisors]) {
      if (!availMap.has(u.id)) {
        const id = `avail_${u.id}_${businessDate}`;
        const newRecord = {
          id,
          businessDate: new Date(businessDate),
          userId: u.id,
          role: u.role,
          attendanceStatus: "present",
          leaveStatus: "available",
          isAvailable: true,
          reason: "Auto initialized for day",
        };
        await tx.insert(dailyStaffAvailability).values(newRecord);
        availMap.set(u.id, newRecord as any);
      }
    }

    // 3. Count unavailable staff: "absent" or "leave_approved" are treated as UNAVAILABLE
    const salesmenUnavailable: string[] = [];
    for (const s of salesmen) {
      const rec = availMap.get(s.id);
      if (
        rec &&
        (rec.attendanceStatus === "absent" ||
          rec.leaveStatus === "leave_approved" ||
          !rec.isAvailable)
      ) {
        salesmenUnavailable.push(s.id);
      }
    }

    const supervisorUnavailable: string[] = [];
    for (const sup of supervisors) {
      const rec = availMap.get(sup.id);
      if (
        rec &&
        (rec.attendanceStatus === "absent" ||
          rec.leaveStatus === "leave_approved" ||
          !rec.isAvailable)
      ) {
        supervisorUnavailable.push(sup.id);
      }
    }

    const absentStaffIds = [...salesmenUnavailable, ...supervisorUnavailable];

    // 4. Resolve affected routes
    const affectedRoutes: string[] = [];
    for (const sId of salesmenUnavailable) {
      const rMatch = await tx.select().from(routes).where(eq(routes.salesmanId, sId)).limit(1);
      if (rMatch.length > 0 && rMatch[0]?.routeName) {
        affectedRoutes.push(rMatch[0].routeName);
      } else {
        affectedRoutes.push(`Route ${sId}`);
      }
    }

    // 5. Compute Staff Duty Case
    const decision = calculateStaffDutyCase({
      salesmenTotal: salesmen.length,
      salesmenUnavailable,
      supervisorTotal: supervisors.length,
      supervisorUnavailable,
    });

    // 6. Find or create daily assignment record
    const existingAssignment = await tx
      .select()
      .from(temporaryDutyAssignments)
      .where(eq(temporaryDutyAssignments.businessDate, new Date(businessDate)))
      .limit(1);

    let assignmentId = `duty_${businessDate}`;
    let oldStatus = "NOT_REQUIRED";
    let primaryUserId: string | null = null;

    if (decision.assignmentType === "SUPERVISOR") {
      // Pick first available supervisor
      const availSup = supervisors.find((sp) => !supervisorUnavailable.includes(sp.id));
      if (availSup) {
        primaryUserId = availSup.id;
      }
    }

    if (existingAssignment.length === 0) {
      // Create new assignment
      await tx.insert(temporaryDutyAssignments).values({
        id: assignmentId,
        businessDate: new Date(businessDate),
        assignmentType: decision.assignmentType,
        requiredPersonCount: decision.requiredPersonCount,
        status: decision.status,
        primaryUserId,
        absentStaffCount: absentStaffIds.length,
        absentStaffIds,
        affectedRoutes,
        reason: decision.description,
      });

      // Audit log creation
      await tx.insert(assignmentAuditLogs).values({
        id: `aud_duty_${Date.now()}`,
        assignmentId,
        action: "ASSIGNMENT_CREATED",
        performedBy,
        oldStatus: "NONE",
        newStatus: decision.status,
        metadata: {
          absentStaffCount: absentStaffIds.length,
          absentStaffIds,
          assignmentType: decision.assignmentType,
        },
      });
    } else {
      const current = existingAssignment[0];
      if (!current) throw new Error("ASSIGNMENT_NOT_FOUND");
      assignmentId = current.id;
      oldStatus = current.status;

      // Preserve accepted status if still valid, or escalate / adjust
      let newStatus = current.status;
      if (oldStatus !== "COMPLETED" && oldStatus !== "CANCELLED") {
        if (decision.status === "NOT_REQUIRED") {
          newStatus = "NOT_REQUIRED";
        } else if (decision.status === "PENDING_TWO_PERSON_ASSIGNMENT") {
          if (current.assignmentType !== "TWO_PERSON_SENIOR") {
            newStatus = "PENDING_TWO_PERSON_ASSIGNMENT";
          }
        } else if (decision.status === "PENDING_ASSIGNMENT") {
          if (current.assignmentType === "NONE" || current.assignmentType === "SUPERVISOR") {
            newStatus = "PENDING_ASSIGNMENT";
          }
        } else if (decision.status === "ASSIGNED") {
          if (current.status === "NOT_REQUIRED") {
            newStatus = "ASSIGNED";
          }
        }
      }

      await tx
        .update(temporaryDutyAssignments)
        .set({
          assignmentType: decision.assignmentType,
          requiredPersonCount: decision.requiredPersonCount,
          status: newStatus,
          primaryUserId: primaryUserId || current.primaryUserId,
          absentStaffCount: absentStaffIds.length,
          absentStaffIds,
          affectedRoutes,
          reason: decision.description,
        })
        .where(eq(temporaryDutyAssignments.id, assignmentId));

      if (oldStatus !== newStatus) {
        await tx.insert(assignmentAuditLogs).values({
          id: `aud_duty_${Date.now()}`,
          assignmentId,
          action: "ASSIGNMENT_ESCALATED",
          performedBy,
          oldStatus,
          newStatus,
          metadata: {
            absentStaffCount: absentStaffIds.length,
            absentStaffIds,
            assignmentType: decision.assignmentType,
          },
        });
      }
    }

    // 7. Add notification if duty is required
    if (decision.status !== "NOT_REQUIRED") {
      let notifTitle = "Staffing Alert";
      let recipientRole: "admin" | "supervisor" = "admin";
      let recipientUserId: string | null = null;

      if (decision.assignmentType === "SUPERVISOR") {
        notifTitle = "Supervisor Backup Required";
        recipientUserId = primaryUserId;
        if (!recipientUserId) recipientRole = "supervisor";
      } else if (decision.assignmentType === "SENIOR_MANAGEMENT") {
        notifTitle = "Senior Management Backup Required";
        recipientRole = "admin";
      } else if (decision.assignmentType === "TWO_PERSON_SENIOR") {
        notifTitle = "Critical Staffing Level — 2 Senior Managers Required";
        recipientRole = "admin";
      }

      sendNotificationService({
        recipientUserId,
        recipientRole: recipientUserId ? undefined : recipientRole,
        type: "duty",
        title: notifTitle,
        body: decision.description,
        targetUrl: "/admin/duty",
        priority: decision.badgeLevel === "RED" ? "urgent" : "high",
        eventKey: `duty_${decision.assignmentType}_${businessDate}`,
        cooldownMinutes: 60,
      }).catch(console.error);
    }

    return {
      success: true,
      assignmentId,
      decision,
      absentStaffCount: absentStaffIds.length,
      absentStaffIds,
      affectedRoutes,
    };
  });
};

/**
 * Update staff attendance or leave status and immediately re-evaluate daily staffing
 */
export const updateStaffAvailabilityService = async (params: {
  userId: string;
  businessDate: string;
  attendanceStatus: "present" | "absent" | "leave" | "half_day" | "pending_leave";
  leaveStatus: "available" | "leave_requested" | "leave_approved" | "absent";
  reason?: string;
  performedBy: string;
}) => {
  if (!db) throw new Error("DATABASE_DISCONNECTED");

  const { userId, businessDate, attendanceStatus, leaveStatus, reason, performedBy } = params;

  await db.transaction(async (tx) => {
    // 1. Find user role
    const uMatch = await tx.select().from(users).where(eq(users.id, userId)).limit(1);
    const userRole = uMatch[0]?.role || "salesman";

    // 2. Compute availability boolean: approved leave or absent means isAvailable = false
    const isAvailable = !(attendanceStatus === "absent" || leaveStatus === "leave_approved");

    const existing = await tx
      .select()
      .from(dailyStaffAvailability)
      .where(
        and(
          eq(dailyStaffAvailability.userId, userId),
          eq(dailyStaffAvailability.businessDate, new Date(businessDate))
        )
      )
      .limit(1);

    if (existing.length > 0 && existing[0]) {
      await tx
        .update(dailyStaffAvailability)
        .set({
          attendanceStatus,
          leaveStatus,
          isAvailable,
          reason: reason || existing[0].reason,
        })
        .where(eq(dailyStaffAvailability.id, existing[0].id));
    } else {
      await tx.insert(dailyStaffAvailability).values({
        id: `avail_${userId}_${businessDate}`,
        businessDate: new Date(businessDate),
        userId,
        role: userRole,
        attendanceStatus,
        leaveStatus,
        isAvailable,
        reason: reason || "",
      });
    }
  });

  // 3. Immediately trigger automatic staffing evaluation
  return await evaluateStaffAvailabilityService(businessDate, performedBy);
};

/**
 * Accept temporary duty assignment (enforcing RBAC and multi-manager approval)
 */
export const acceptTemporaryDutyService = async (params: {
  assignmentId: string;
  userId: string;
  userRole: string;
}) => {
  if (!db) throw new Error("DATABASE_DISCONNECTED");
  const { assignmentId, userId, userRole } = params;

  return await db.transaction(async (tx) => {
    const assignRows = await tx
      .select()
      .from(temporaryDutyAssignments)
      .where(eq(temporaryDutyAssignments.id, assignmentId))
      .limit(1);

    if (assignRows.length === 0 || !assignRows[0]) {
      throw new Error("ASSIGNMENT_NOT_FOUND");
    }

    const assignment = assignRows[0];
    const oldStatus = assignment.status;

    // RBAC validation:
    // SUPERVISOR assignment: must be supervisor, admin, or superadmin
    if (assignment.assignmentType === "SUPERVISOR") {
      if (userRole !== "supervisor" && userRole !== "admin" && userRole !== "superadmin") {
        throw new Error("UNAUTHORIZED_DUTY_ACCEPTANCE");
      }
    }

    // SENIOR_MANAGEMENT or TWO_PERSON_SENIOR: must be admin or superadmin
    if (
      assignment.assignmentType === "SENIOR_MANAGEMENT" ||
      assignment.assignmentType === "TWO_PERSON_SENIOR"
    ) {
      if (userRole !== "admin" && userRole !== "superadmin") {
        throw new Error("UNAUTHORIZED_SENIOR_MANAGEMENT_REQUIRED");
      }
    }

    // Handle single person assignments (Case 1 and Case 2)
    if (assignment.requiredPersonCount === 1) {
      await tx
        .update(temporaryDutyAssignments)
        .set({
          primaryUserId: userId,
          status: "ACCEPTED",
          acceptedAt: new Date(),
        })
        .where(eq(temporaryDutyAssignments.id, assignmentId));

      await tx.insert(temporaryDutyMembers).values({
        id: `mem_${assignmentId}_${userId}`,
        assignmentId,
        userId,
        role: userRole,
        sequence: 1,
        acceptanceStatus: "ACCEPTED",
        acceptedAt: new Date(),
      });

      await tx.insert(assignmentAuditLogs).values({
        id: `aud_${Date.now()}`,
        assignmentId,
        action: "DUTY_ACCEPTED",
        performedBy: userId,
        oldStatus,
        newStatus: "ACCEPTED",
        metadata: { userId, userRole, sequence: 1 },
      });

      sendNotificationService({
        recipientRole: "admin",
        type: "duty",
        title: "Temporary Duty Accepted",
        body: `Duty coverage for ${assignment.businessDate} has been accepted by ${userId}. Stock allocation is now unlocked.`,
        targetUrl: "/admin/duty",
        priority: "high",
      }).catch(console.error);

      return { success: true, status: "ACCEPTED", primaryUserId: userId };
    }

    // Handle TWO-PERSON assignment (Case 3)
    if (assignment.requiredPersonCount === 2) {
      const existingMembers = await tx
        .select()
        .from(temporaryDutyMembers)
        .where(eq(temporaryDutyMembers.assignmentId, assignmentId));

      if (existingMembers.some((m) => m.userId === userId)) {
        throw new Error("USER_ALREADY_ACCEPTED_DUTY");
      }

      if (existingMembers.length === 0) {
        // First senior user accepted
        await tx
          .update(temporaryDutyAssignments)
          .set({
            primaryUserId: userId,
            status: "FIRST_PERSON_ACCEPTED",
          })
          .where(eq(temporaryDutyAssignments.id, assignmentId));

        await tx.insert(temporaryDutyMembers).values({
          id: `mem_${assignmentId}_${userId}`,
          assignmentId,
          userId,
          role: userRole,
          sequence: 1,
          acceptanceStatus: "ACCEPTED",
          acceptedAt: new Date(),
        });

        await tx.insert(assignmentAuditLogs).values({
          id: `aud_${Date.now()}`,
          assignmentId,
          action: "DUTY_ACCEPTED_FIRST_PERSON",
          performedBy: userId,
          oldStatus,
          newStatus: "FIRST_PERSON_ACCEPTED",
          metadata: { userId, userRole, sequence: 1 },
        });

        // Notify other senior managers that first person accepted and second is required
        sendNotificationService({
          recipientRole: "admin",
          type: "duty",
          title: "First Manager Accepted Duty",
          body: `First senior manager (${userId}) accepted duty for ${assignment.businessDate}. Second senior manager acceptance is urgently required.`,
          targetUrl: "/admin/duty",
          priority: "urgent",
        }).catch(console.error);

        return { success: true, status: "FIRST_PERSON_ACCEPTED", primaryUserId: userId };
      }

      // Second senior user accepts
      const primaryUser = existingMembers[0]?.userId || assignment.primaryUserId;
      await tx
        .update(temporaryDutyAssignments)
        .set({
          primaryUserId: primaryUser,
          secondaryUserId: userId,
          status: "ACCEPTED",
          acceptedAt: new Date(),
        })
        .where(eq(temporaryDutyAssignments.id, assignmentId));

      await tx.insert(temporaryDutyMembers).values({
        id: `mem_${assignmentId}_${userId}`,
        assignmentId,
        userId,
        role: userRole,
        sequence: 2,
        acceptanceStatus: "ACCEPTED",
        acceptedAt: new Date(),
      });

      await tx.insert(assignmentAuditLogs).values({
        id: `aud_${Date.now()}`,
        assignmentId,
        action: "DUTY_ACCEPTED_SECOND_PERSON",
        performedBy: userId,
        oldStatus: "FIRST_PERSON_ACCEPTED",
        newStatus: "ACCEPTED",
        metadata: { primaryUserId: primaryUser, secondaryUserId: userId, sequence: 2 },
      });

      // Both managers accepted
      sendNotificationService({
        recipientRole: "admin",
        type: "duty",
        title: "Two-Person Duty Fully Confirmed",
        body: `Both senior managers have accepted duty for ${assignment.businessDate}. Stock allocation is now unlocked.`,
        targetUrl: "/admin/duty",
        priority: "high",
      }).catch(console.error);

      return {
        success: true,
        status: "ACCEPTED",
        primaryUserId: primaryUser,
        secondaryUserId: userId,
      };
    }

    return { success: false };
  });
};

/**
 * Allocate stock directly to temporary duty holder using existing transaction-safe stock movements
 */
export const allocateTemporaryDutyStockService = async (params: {
  assignmentId: string;
  userId: string;
  businessDate: string;
  items: { productId: string; qty: number }[];
}) => {
  if (!db) throw new Error("DATABASE_DISCONNECTED");
  const { assignmentId, userId, businessDate, items } = params;

  return await db.transaction(async (tx) => {
    // 1. Verify assignment exists and is accepted/in progress
    const assignRows = await tx
      .select()
      .from(temporaryDutyAssignments)
      .where(eq(temporaryDutyAssignments.id, assignmentId))
      .limit(1);

    if (assignRows.length === 0 || !assignRows[0]) {
      throw new Error("ASSIGNMENT_NOT_FOUND");
    }

    const assignment = assignRows[0];
    if (
      assignment.status !== "ACCEPTED" &&
      assignment.status !== "IN_PROGRESS" &&
      assignment.status !== "ASSIGNED"
    ) {
      throw new Error("DUTY_NOT_IN_ACCEPTABLE_STATE");
    }

    // 2. Validate warehouse stock availability (NO negative stock allowed)
    for (const it of items) {
      const movements = await tx
        .select({ qty: sql<number>`sum(quantity)` })
        .from(stockMovements)
        .where(eq(stockMovements.productId, it.productId));

      const availableGodownQty = Number(movements[0]?.qty || 0);
      if (availableGodownQty < it.qty) {
        throw new Error(`INSUFFICIENT_STOCK_FOR_PRODUCT_${it.productId}`);
      }
    }

    // 3. Create allocation record for temporary responsible user
    const allocationId = `alc_duty_${Date.now()}`;
    await tx.insert(allocations).values({
      id: allocationId,
      date: new Date(businessDate),
      salesmanId: userId,
    });

    for (const it of items) {
      await tx.insert(allocationItems).values({
        id: `ali_${allocationId}_${it.productId}`,
        allocationId,
        productId: it.productId,
        qty: it.qty,
      });

      // Deduct from godown
      await tx.insert(stockMovements).values({
        id: `stk_godown_deduct_${allocationId}_${it.productId}`,
        productId: it.productId,
        quantity: -it.qty,
        movementType: "SALESMAN_ALLOCATION",
        sourceType: "allocations",
        sourceId: allocationId,
        fromLocation: "godown",
        toLocation: `salesman_${userId}`,
        userId,
      });

      // Add to temporary responsible staff stock
      await tx.insert(stockMovements).values({
        id: `stk_user_add_${allocationId}_${it.productId}`,
        productId: it.productId,
        quantity: it.qty,
        movementType: "SALESMAN_ALLOCATION",
        sourceType: "allocations",
        sourceId: allocationId,
        fromLocation: "godown",
        toLocation: `salesman_${userId}`,
        userId,
      });

      // Update salesmanStock table for this user
      const current = await tx
        .select()
        .from(salesmanStock)
        .where(and(eq(salesmanStock.salesmanId, userId), eq(salesmanStock.productId, it.productId)))
        .limit(1);

      if (current.length > 0 && current[0]) {
        await tx
          .update(salesmanStock)
          .set({ quantity: current[0].quantity + it.qty })
          .where(and(eq(salesmanStock.salesmanId, userId), eq(salesmanStock.productId, it.productId)));
      } else {
        await tx.insert(salesmanStock).values({
          id: `smstk_${userId}_${it.productId}`,
          salesmanId: userId,
          productId: it.productId,
          quantity: it.qty,
        });
      }
    }

    // 4. Link allocation to temporary duty assignment
    await tx.insert(assignmentStockAllocations).values({
      id: `asa_${allocationId}`,
      assignmentId,
      allocationId,
    });

    // 5. Advance duty assignment to IN_PROGRESS
    await tx
      .update(temporaryDutyAssignments)
      .set({ status: "IN_PROGRESS" })
      .where(eq(temporaryDutyAssignments.id, assignmentId));

    // 6. Record audit log
    await tx.insert(assignmentAuditLogs).values({
      id: `aud_${allocationId}`,
      assignmentId,
      action: "STOCK_ALLOCATED",
      performedBy: userId,
      oldStatus: assignment.status,
      newStatus: "IN_PROGRESS",
      metadata: { allocationId, itemsCount: items.length },
    });

    return { success: true, allocationId, status: "IN_PROGRESS" };
  });
};

/**
 * Fetch full duty dashboard state for a business date
 */
export const getDailyDutyStateService = async (businessDate: string) => {
  if (!db) {
    return {
      availability: [],
      assignment: null,
      members: [],
      auditLogs: [],
    };
  }

  const availability = await db
    .select()
    .from(dailyStaffAvailability)
    .where(eq(dailyStaffAvailability.businessDate, new Date(businessDate)));

  const assignmentRows = await db
    .select()
    .from(temporaryDutyAssignments)
    .where(eq(temporaryDutyAssignments.businessDate, new Date(businessDate)))
    .limit(1);

  const assignment = assignmentRows[0] || null;

  let members: any[] = [];
  let auditLogsList: any[] = [];

  if (assignment) {
    members = await db
      .select()
      .from(temporaryDutyMembers)
      .where(eq(temporaryDutyMembers.assignmentId, assignment.id));

    auditLogsList = await db
      .select()
      .from(assignmentAuditLogs)
      .where(eq(assignmentAuditLogs.assignmentId, assignment.id))
      .orderBy(desc(assignmentAuditLogs.createdAt));
  }

  return {
    availability: availability.map((a) => ({
      id: a.id,
      businessDate: new Date(a.businessDate).toISOString().slice(0, 10),
      userId: a.userId,
      role: a.role,
      attendanceStatus: a.attendanceStatus,
      leaveStatus: a.leaveStatus,
      isAvailable: Boolean(a.isAvailable),
      reason: a.reason || undefined,
    })),
    assignment: assignment
      ? {
          id: assignment.id,
          businessDate: new Date(assignment.businessDate).toISOString().slice(0, 10),
          assignmentType: assignment.assignmentType,
          requiredPersonCount: assignment.requiredPersonCount,
          status: assignment.status,
          primaryUserId: assignment.primaryUserId || undefined,
          secondaryUserId: assignment.secondaryUserId || undefined,
          absentStaffCount: assignment.absentStaffCount,
          absentStaffIds: assignment.absentStaffIds as string[] | undefined,
          affectedRoutes: assignment.affectedRoutes as string[] | undefined,
          reason: assignment.reason || undefined,
          createdAt: assignment.createdAt ? new Date(assignment.createdAt).toISOString() : undefined,
          acceptedAt: assignment.acceptedAt ? new Date(assignment.acceptedAt).toISOString() : undefined,
          completedAt: assignment.completedAt ? new Date(assignment.completedAt).toISOString() : undefined,
        }
      : null,
    members: members.map((m) => ({
      id: m.id,
      assignmentId: m.assignmentId,
      userId: m.userId,
      role: m.role,
      sequence: m.sequence,
      acceptanceStatus: m.acceptanceStatus,
      acceptedAt: m.acceptedAt ? new Date(m.acceptedAt).toISOString() : undefined,
    })),
    auditLogs: auditLogsList.map((al) => ({
      id: al.id,
      assignmentId: al.assignmentId,
      action: al.action,
      performedBy: al.performedBy,
      oldStatus: al.oldStatus || undefined,
      newStatus: al.newStatus || undefined,
      metadata: al.metadata,
      createdAt: al.createdAt ? new Date(al.createdAt).toISOString() : undefined,
    })),
  };
};

/**
 * Complete day closing for temporary duty assignment
 */
export const completeTemporaryDutyClosingService = async (params: {
  assignmentId: string;
  userId: string;
}) => {
  if (!db) throw new Error("DATABASE_DISCONNECTED");
  const { assignmentId, userId } = params;

  return await db.transaction(async (tx) => {
    const current = await tx
      .select()
      .from(temporaryDutyAssignments)
      .where(eq(temporaryDutyAssignments.id, assignmentId))
      .limit(1);

    if (current.length === 0 || !current[0]) {
      throw new Error("ASSIGNMENT_NOT_FOUND");
    }

    await tx
      .update(temporaryDutyAssignments)
      .set({
        status: "COMPLETED",
        completedAt: new Date(),
      })
      .where(eq(temporaryDutyAssignments.id, assignmentId));

    await tx.insert(assignmentAuditLogs).values({
      id: `aud_comp_${Date.now()}`,
      assignmentId,
      action: "DUTY_COMPLETED",
      performedBy: userId,
      oldStatus: current[0].status,
      newStatus: "COMPLETED",
      metadata: { closedBy: userId },
    });

    sendNotificationService({
      recipientRole: "admin",
      type: "duty",
      title: "Temporary Duty Completed",
      body: `Temporary duty closing and returns reconciled by ${userId}.`,
      targetUrl: "/admin/duty",
    }).catch(console.error);

    return { success: true, status: "COMPLETED" };
  });
};

// --- TanStack Server Functions for Duty System ---
export const getDailyDutyState = createServerFn({ method: "POST" })
  .validator((d: { businessDate: string }) => d)
  .handler(async ({ data }) => {
    return await getDailyDutyStateService(data.businessDate);
  });

export const updateStaffAvailability = createServerFn({ method: "POST" })
  .validator((d: Parameters<typeof updateStaffAvailabilityService>[0]) => d)
  .handler(async ({ data }) => {
    return await updateStaffAvailabilityService(data);
  });

export const acceptTemporaryDuty = createServerFn({ method: "POST" })
  .validator((d: Parameters<typeof acceptTemporaryDutyService>[0]) => d)
  .handler(async ({ data }) => {
    return await acceptTemporaryDutyService(data);
  });

export const allocateTemporaryDutyStock = createServerFn({ method: "POST" })
  .validator((d: Parameters<typeof allocateTemporaryDutyStockService>[0]) => d)
  .handler(async ({ data }) => {
    return await allocateTemporaryDutyStockService(data);
  });

export const completeTemporaryDutyClosing = createServerFn({ method: "POST" })
  .validator((d: Parameters<typeof completeTemporaryDutyClosingService>[0]) => d)
  .handler(async ({ data }) => {
    return await completeTemporaryDutyClosingService(data);
  });

// --- TanStack Server Functions for Backup & Restore System ---
export {
  createBackupService,
  validateBackupService,
  dryRunImportService,
  executeImportService,
  getBackupHistoryService,
  getRestoreHistoryService,
} from "./backup-service";

import {
  createBackupService,
  validateBackupService,
  dryRunImportService,
  executeImportService,
  getBackupHistoryService,
  getRestoreHistoryService,
} from "./backup-service";

export const createBackupFn = createServerFn({ method: "POST" })
  .validator((d: { params: Parameters<typeof createBackupService>[0]; userRole: string }) => d)
  .handler(async ({ data }) => {
    const { params, userRole } = data;
    if (userRole === "salesman" || userRole === "supervisor") {
      throw new Error("Unauthorized: Super Admin or Admin access required to create backups.");
    }
    return await createBackupService(params);
  });

export const validateBackupFn = createServerFn({ method: "POST" })
  .validator((d: { rawContent: string; password?: string; userRole: string }) => d)
  .handler(async ({ data }) => {
    const { rawContent, password, userRole } = data;
    if (userRole === "salesman" || userRole === "supervisor") {
      throw new Error("Unauthorized: Salesman or Supervisor cannot validate backups.");
    }
    return await validateBackupService(rawContent, password);
  });

export const dryRunImportFn = createServerFn({ method: "POST" })
  .validator((d: { rawContent: string; options: Parameters<typeof dryRunImportService>[1]; userRole: string }) => d)
  .handler(async ({ data }) => {
    const { rawContent, options, userRole } = data;
    if (userRole === "salesman" || userRole === "supervisor") {
      throw new Error("Unauthorized: Super Admin or Admin access required to preview imports.");
    }
    return await dryRunImportService(rawContent, options);
  });

export const executeImportFn = createServerFn({ method: "POST" })
  .validator((d: { params: Parameters<typeof executeImportService>[0]; userRole: string }) => d)
  .handler(async ({ data }) => {
    const { params, userRole } = data;
    if (userRole === "salesman" || userRole === "supervisor") {
      throw new Error("Unauthorized: Salesman or Supervisor cannot import or restore backups.");
    }
    if (params.mode === "FULL_RESTORE" && userRole !== "superadmin" && userRole !== "admin") {
      throw new Error("Unauthorized: Only Super Admin can perform full database restores.");
    }
    return await executeImportService(params);
  });

export const getBackupHistoryFn = createServerFn({ method: "GET" }).handler(async () => {
  return await getBackupHistoryService();
});

export const getRestoreHistoryFn = createServerFn({ method: "GET" }).handler(async () => {
  return await getRestoreHistoryService();
});

export async function clearTransactionalDataService(userRole: string) {
  if (userRole === "salesman" || userRole === "supervisor") {
    throw new Error("Unauthorized: Super Admin or Admin access required to clear data.");
  }
  if (!poolConnection) {
    return { success: true, message: "Transactional data cleared from memory." };
  }
  const connection = await poolConnection.getConnection();
  try {
    await connection.query("SET FOREIGN_KEY_CHECKS = 0;");
    const tablesToClear = [
      "sales",
      "sale_items",
      "payment_denominations",
      "purchase_invoices",
      "purchase_invoice_items",
      "purchase_physical_verifications",
      "allocations",
      "allocation_items",
      "stock_movements",
      "salesman_stock",
      "returns",
      "attendance",
      "daily_closings",
      "cash_transactions",
      "customer_purchase_trends",
      "notifications",
      "audit_logs",
      "daily_staff_availability",
      "temporary_duty_assignments",
      "temporary_duty_members",
      "assignment_stock_allocations",
      "assignment_audit_logs",
      "backup_history",
      "restore_history",
    ];
    for (const table of tablesToClear) {
      try {
        await connection.query(`DELETE FROM \`${table}\``);
      } catch {}
    }
    try {
      await connection.query("UPDATE `customers` SET `opening_outstanding` = 0");
      await connection.query("UPDATE `suppliers` SET `current_payable` = 0, `opening_balance` = 0, `last_purchase_date` = NULL, `last_purchase_amount` = 0");
    } catch {}
    await connection.query("SET FOREIGN_KEY_CHECKS = 1;");
    return { success: true, message: "All transactional data cleared. Master catalogs preserved." };
  } finally {
    connection.release();
  }
}

export const clearTransactionalDataFn = createServerFn({ method: "POST" })
  .validator((d: { userRole: string }) => d)
  .handler(async ({ data }) => {
    return await clearTransactionalDataService(data.userRole);
  });



