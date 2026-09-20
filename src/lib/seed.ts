import type { AppState, Customer, Product, Sale, Salesman, Supplier, SupplierProductPrice, CashTransaction, User } from "./types";

export const todayStr = () => new Date().toISOString().slice(0, 10);
export const dayOffset = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
};

export const seedUsers: User[] = [
  {
    id: "user_owner",
    name: "Dinesh Soundhararajan",
    phone: "98410 00001",
    email: "owner@ammandistributors.com",
    role: "superadmin",
    permissions: ["all", "manage_users", "manage_financials", "audit_logs", "delete_records"],
    active: true,
  },
  {
    id: "user_admin",
    name: "Soundhararajan M (General Manager)",
    phone: "98410 00002",
    email: "admin@ammandistributors.com",
    role: "admin",
    permissions: ["stock_entry", "billing", "allocations", "purchases", "reports", "supplier_payments"],
    active: true,
  },
  {
    id: "user_sup1",
    name: "Karthikeyan (Godown Supervisor)",
    phone: "98410 00003",
    email: "supervisor@ammandistributors.com",
    role: "supervisor",
    permissions: ["stock_entry", "allocations", "returns"],
    active: true,
  },
  {
    id: "s1",
    name: "Suresh (Field Staff)",
    phone: "98400 11223",
    role: "salesman",
    permissions: ["field_sales", "view_route"],
    active: true,
  },
  {
    id: "s2",
    name: "Ramesh (Field Staff)",
    phone: "98400 22334",
    role: "salesman",
    permissions: ["field_sales", "view_route"],
    active: true,
  },
];

const p = (
  id: string,
  name: string,
  category: string,
  packSize: string,
  unit: string,
  mrp: number,
  rate: number,
  currentPurchasePrice: number,
  sku: string,
  supplierId = "sup1",
  minStock = 15,
  piecesPerCrate = 1,
  unitVolume = 0,
  unitWeight = 0,
  hsnCode = "",
  gstPercent = 0,
  barcode = ""
): Product => ({
  id,
  name,
  category,
  packSize,
  unit,
  mrp,
  rate,
  currentPurchasePrice,
  sku,
  supplierId,
  minStock,
  piecesPerCrate,
  unitVolume,
  unitWeight,
  hsnCode,
  gstPercent,
  barcode,
  active: true,
});

export const seedSuppliers: Supplier[] = [
  {
    id: "sup_vethaa",
    name: "SRI VETHAA DAIRY PRIVATE LIMITED",
    code: "SUP-VET",
    phone: "6379127253",
    altPhone: "04143-222333",
    address: "SF147/2A2, 147/3A, 148/15A, Nagar Village, Virudhachalam, Ulundurpet, Kallakurichi, Tamil Nadu 606107",
    billingAddress: "Amman Milk Agency - Kumbakonam, 188/6B Subasri Nagar, Koranattukaru, Poombukar Main Road, Kumbakonam, Tamil Nadu 612001",
    deliveryAddress: "Amman Milk Agency - Kumbakonam, 188/6B Subasri Nagar, Koranattukaru, Poombukar Main Road, Kumbakonam, Tamil Nadu 612001",
    gstin: "33ABLCS8843GZZY",
    paymentTerms: "Weekly Net 7",
    openingBalance: 32568.27,
    currentPayable: 32568.27,
    lastPurchaseDate: "2026-09-19",
    lastPurchaseAmount: 61807.00,
    active: true,
  },
  {
    id: "sup1",
    name: "Amman Dairy Plant",
    code: "SUP-ADP",
    phone: "98410 55667",
    altPhone: "044-24556677",
    address: "Plot 42, SIDCO Industrial Estate, Ambattur, Chennai",
    gstin: "33AAAAA0000A1Z5",
    paymentTerms: "Weekly Net 7",
    openingBalance: 0,
    currentPayable: 12500,
    active: true,
  },
  {
    id: "sup2",
    name: "Aavin Milk Union Ltd",
    code: "SUP-AVN",
    phone: "98410 88990",
    address: "Pasumpon Muthuramalingam Salai, Nandanam, Chennai",
    gstin: "33AABCT1234F1Z8",
    paymentTerms: "Immediate / Advance",
    openingBalance: 0,
    currentPayable: 0,
    active: true,
  },
  {
    id: "sup3",
    name: "Hatsun Agro Product",
    code: "SUP-HAP",
    phone: "98410 99001",
    address: "Attur Main Road, Ramalingapuram, Salem",
    gstin: "33AABCH5678K1Z2",
    paymentTerms: "15 Days Credit",
    openingBalance: 0,
    currentPayable: 4500,
    active: true,
  },
];

export const seedProducts: Product[] = [
  // --- Sri Vethaa Dairy Real Products (from actual invoice UP/20989/26-27) ---
  p("prd_vet_1", "Cow Milk 6000 ML", "Milk", "6000 ml", "can", 380, 360, 348.00, "VET-CM6000", "sup_vethaa", 5, 1, 6.000, 0, "04012000", 0),
  p("prd_vet_2", "Cow Milk 500 ML", "Milk", "500 ml", "pkt", 32, 31, 30.00, "VET-CM500", "sup_vethaa", 40, 24, 0.500, 0, "04012000", 0),
  p("prd_vet_3", "TM 450 ML", "Milk", "450 ml", "pkt", 29, 28, 27.00, "VET-TM450", "sup_vethaa", 30, 24, 0.450, 0, "04012000", 0),
  p("prd_vet_4", "SM 500 ML", "Milk", "500 ml", "pkt", 36, 35, 34.00, "VET-SM500", "sup_vethaa", 25, 24, 0.500, 0, "04012000", 0),
  p("prd_vet_5", "FCM 3000 ML", "Milk", "3000 ml", "pkt", 220, 214, 208.00, "VET-FCM3000", "sup_vethaa", 15, 4, 3.000, 0, "04012000", 0),
  p("prd_vet_6", "FCM 1000 ML", "Milk", "1000 ml", "pkt", 76, 74, 72.00, "VET-FCM1000", "sup_vethaa", 30, 12, 1.000, 0, "04012000", 0),
  p("prd_vet_7", "FCM 500 ML", "Milk", "500 ml", "pkt", 40, 39, 38.00, "VET-FCM500", "sup_vethaa", 40, 24, 0.500, 0, "04012000", 0),
  p("prd_vet_8", "FCM 105 ML", "Milk", "105 ml", "pkt", 9, 8.5, 8.00, "VET-FCM105", "sup_vethaa", 100, 72, 0.105, 0, "04012000", 0),
  p("prd_vet_9", "TEA EXPERT 1000 ML", "Milk", "1000 ml", "pkt", 72, 70, 68.00, "VET-TE1000", "sup_vethaa", 20, 12, 1.000, 0, "04012000", 0),
  p("prd_vet_10", "TEA EXPERT 220 ML", "Milk", "220 ml", "pkt", 16, 15.5, 15.00, "VET-TE220", "sup_vethaa", 50, 48, 0.220, 0, "04012000", 0),
  p("prd_vet_11", "DTM CURD 3 KG", "Curd", "3 kg", "bucket", 200, 190, 182.86, "VET-DTMC3K", "sup_vethaa", 10, 4, 0, 3.000, "04039010", 5),
  p("prd_vet_12", "CURD 450 ML", "Curd", "450 ml", "pkt", 38, 36, 34.29, "VET-C450", "sup_vethaa", 30, 26, 0.450, 0, "04039010", 5),
  p("prd_vet_13", "CURD 105 GM", "Curd", "105 g", "cup", 9, 8, 7.62, "VET-C105", "sup_vethaa", 50, 84, 0, 0.105, "04039010", 5),
  p("prd_vet_14", "Milmoraa Skim Curd 110 GM", "Curd", "110 g", "pkt", 7, 6.2, 5.71, "VET-MSC110", "sup_vethaa", 40, 84, 0, 0.110, "04039010", 5),
  p("prd_vet_15", "CUP CURD 75 GM", "Curd", "75 g", "cup", 9, 8.2, 7.62, "VET-CC75", "sup_vethaa", 20, 12, 0, 0.075, "04039010", 5),
  p("prd_vet_16", "CUP CURD 165 GM", "Curd", "165 g", "cup", 16, 15, 14.29, "VET-CC165", "sup_vethaa", 20, 6, 0, 0.165, "04039010", 5),
  p("prd_vet_17", "BREAD 300G", "Bakery", "300 g", "pack", 38, 35, 33.33, "VET-BR300", "sup_vethaa", 10, 1, 0, 0.300, "190590", 5),

  // Standard Amman Distributors products
  p("p1", "Milk 100 ml", "Milk", "100 ml", "pkt", 6, 5.4, 4.8, "SKU-M100", "sup1", 30, 80, 0.100, 0, "04012000", 0),
  p("p2", "Milk 200 ml", "Milk", "200 ml", "pkt", 11, 10, 8.8, "SKU-M200", "sup1", 40, 48, 0.200, 0, "04012000", 0),
  p("p3", "Milk 500 ml", "Milk", "500 ml", "pkt", 26, 24, 21.5, "SKU-M500", "sup1", 50, 24, 0.500, 0, "04012000", 0),
  p("p4", "Milk 1 L", "Milk", "1 L", "pkt", 54, 50, 45.0, "SKU-M1000", "sup1", 40, 12, 1.000, 0, "04012000", 0),
  p("p5", "Toned Milk 1 L", "Milk", "1 L", "pkt", 50, 46, 41.0, "SKU-TM1000", "sup1", 20, 12, 1.000, 0, "04012000", 0),
  p("p6", "Curd 500 g", "Curd", "500 g", "cup", 30, 27, 23.5, "SKU-C500", "sup1", 25, 24, 0, 0.500, "04039010", 5),
  p("p7", "Curd 1 kg", "Curd", "1 kg", "pack", 58, 53, 47.0, "SKU-C1000", "sup1", 15, 12, 0, 1.000, "04039010", 5),
  p("p8", "Butter Milk 200 ml", "Beverage", "200 ml", "pkt", 10, 9, 7.5, "SKU-BM200", "sup1", 30, 48, 0.200, 0, "04012000", 0),
  p("p9", "Paneer 200 g", "Paneer", "200 g", "pack", 95, 88, 76.0, "SKU-PAN200", "sup3", 10, 20, 0, 0.200, "04061000", 5),
  p("p10", "Ghee 500 ml", "Ghee", "500 ml", "jar", 320, 300, 260.0, "SKU-GH500", "sup3", 5, 12, 0.500, 0, "04059020", 12),
  p("p11", "Flavoured Milk 180 ml", "Beverage", "180 ml", "bottle", 25, 22, 18.0, "SKU-FM180", "sup2", 20, 24, 0.180, 0, "04029990", 12),
  p("p12", "Butter 100 g", "Butter", "100 g", "pack", 60, 55, 48.0, "SKU-BUT100", "sup3", 10, 50, 0, 0.100, "04051000", 12),
];

export const seedSalesmen: Salesman[] = [
  {
    id: "s1",
    name: "Suresh",
    phone: "98400 11223",
    routeName: "Route A — Anna Nagar",
    active: true,
  },
  { id: "s2", name: "Ramesh", phone: "98400 22334", routeName: "Route B — Perambur", active: true },
  {
    id: "s3",
    name: "Karthik",
    phone: "98400 33445",
    routeName: "Route C — Ambattur",
    active: true,
  },
  { id: "s4", name: "Vignesh", phone: "98400 44556", routeName: "Route D — Avadi", active: true },
];

const cust = (
  id: string,
  name: string,
  owner: string,
  phone: string,
  address: string,
  salesmanId: string,
  prices: Record<string, number>,
  openingOutstanding = 0,
  type = "Retail Shop",
): Customer => ({
  id,
  name,
  owner,
  phone,
  address,
  type,
  active: true,
  salesmanId,
  prices,
  openingOutstanding,
});

export const seedCustomers: Customer[] = [
  cust(
    "c1",
    "ABC Store",
    "Ravi",
    "90031 11111",
    "12, Main Rd, Anna Nagar",
    "s1",
    { p4: 48, p6: 25, p2: 9.5 },
    420,
  ),
  cust(
    "c2",
    "Sri Lakshmi Stores",
    "Lakshmi",
    "90031 22222",
    "5, Bazaar St, Anna Nagar",
    "s1",
    { p4: 49, p7: 51 },
    0,
  ),
  cust(
    "c3",
    "Murugan Stores",
    "Murugan",
    "90031 33333",
    "88, Temple St, Perambur",
    "s2",
    { p4: 48.5, p3: 23 },
    250,
  ),
  cust(
    "c4",
    "New Star Supermarket",
    "Ismail",
    "90031 44444",
    "2, Market Rd, Perambur",
    "s2",
    {},
    0,
    "Supermarket",
  ),
  cust(
    "c5",
    "Anitha Milk Point",
    "Anitha",
    "90031 55555",
    "31, Cross St, Ambattur",
    "s3",
    { p2: 9.5, p1: 5 },
    120,
  ),
  cust("c6", "Vinayaga Stores", "Selvam", "90031 66666", "9, MTH Rd, Ambattur", "s3", {}, 0),
  cust(
    "c7",
    "Green Mart",
    "Bhuvana",
    "90031 77777",
    "44, Poonamallee Rd, Avadi",
    "s4",
    { p4: 49 },
    380,
  ),
  cust("c8", "Sakthi Provisions", "Kumar", "90031 88888", "7, Bus Stand Rd, Avadi", "s4", {}, 0),
];

let n = 0;
const uid = (pre: string) => `${pre}${Date.now().toString(36)}${(n++).toString(36)}`;

function histSale(
  date: string,
  customerId: string,
  salesmanId: string,
  items: [string, number, number][],
  paidRatio: number,
): Sale {
  const li = items.map(([productId, qty, rate]) => ({ productId, qty, rate }));
  const total = li.reduce((s, i) => s + i.qty * i.rate, 0);
  const received = Math.round(total * paidRatio);
  return {
    id: uid("sale_"),
    date,
    time: "08:30",
    customerId,
    salesmanId,
    items: li,
    total,
    received,
    status: received >= total ? "paid" : received > 0 ? "partial" : "pending",
    mode: "cash",
    denominations: {},
  };
}

function history(): Sale[] {
  const out: Sale[] = [];
  // ABC Store normally buys 10 L/day, dropped to 7 L in the last 2 days -> trend alert
  const abcQty = [10, 10, 10, 10, 10, 7, 7];
  for (let i = 7; i >= 1; i--) {
    const d = dayOffset(-i);
    const q = abcQty[7 - i] ?? 10;
    out.push(
      histSale(
        d,
        "c1",
        "s1",
        [
          ["p4", q, 48],
          ["p6", 4, 25],
        ],
        i % 3 === 0 ? 0.6 : 1,
      ),
    );
    out.push(
      histSale(
        d,
        "c2",
        "s1",
        [
          ["p4", 15, 49],
          ["p7", 3, 51],
        ],
        1,
      ),
    );
    out.push(
      histSale(
        d,
        "c3",
        "s2",
        [
          ["p4", 12, 48.5],
          ["p3", 10, 23],
        ],
        i % 4 === 0 ? 0 : 1,
      ),
    );
    out.push(
      histSale(
        d,
        "c5",
        "s3",
        [
          ["p2", 40, 9.5],
          ["p1", 30, 5],
        ],
        1,
      ),
    );
    out.push(histSale(d, "c7", "s4", [["p4", 20, 49]], i % 2 === 0 ? 0.7 : 1));
  }
  return out;
}

export function seedState(): AppState {
  const today = todayStr();
  return {
    products: seedProducts,
    suppliers: seedSuppliers,
    supplierPrices: [
      {
        id: "spp_1",
        supplierId: "sup1",
        productId: "p3",
        purchasePrice: 21.5,
        previousPrice: 20.0,
        diffAmount: 1.5,
        percentageChange: 7.5,
        effectiveDate: dayOffset(-5),
      },
      {
        id: "spp_2",
        supplierId: "sup1",
        productId: "p4",
        purchasePrice: 45.0,
        previousPrice: 45.0,
        diffAmount: 0,
        percentageChange: 0,
        effectiveDate: dayOffset(-5),
      },
      {
        id: "spp_3",
        supplierId: "sup1",
        productId: "p6",
        purchasePrice: 23.5,
        previousPrice: 24.5,
        diffAmount: -1.0,
        percentageChange: -4.08,
        effectiveDate: dayOffset(-5),
      },
    ],
    cashTransactions: [
      {
        id: "ctx_open",
        date: today,
        time: "06:00",
        type: "OPENING_BALANCE",
        amount: 15000,
        mode: "cash",
        partyName: "Cash in Hand",
        description: "Opening cash in drawer",
      },
    ],
    users: seedUsers,
    customers: seedCustomers,
    salesmen: seedSalesmen,
    attendance: [
      { id: "a1", salesmanId: "s1", date: today, checkIn: "06:10", status: "present" },
      { id: "a2", salesmanId: "s2", date: today, checkIn: "06:15", status: "present" },
    ],
    purchases: [],
    allocations: [],
    sales: history(),
    returns: [],
    openingStock: {
      [today]: {
        p4: 50,
        p2: 60,
        p6: 30,
        p3: 40,
        p1: 45,
        p7: 20,
        p8: 35,
        p9: 15,
        p10: 10,
        p11: 25,
        p12: 15,
        p5: 20,
      },
    },
    session: null,
    today,
    staffAvailability: [
      {
        id: `avail_s1_${today}`,
        businessDate: today,
        userId: "s1",
        role: "salesman",
        attendanceStatus: "present",
        leaveStatus: "available",
        isAvailable: true,
      },
      {
        id: `avail_s2_${today}`,
        businessDate: today,
        userId: "s2",
        role: "salesman",
        attendanceStatus: "present",
        leaveStatus: "available",
        isAvailable: true,
      },
      {
        id: `avail_user_sup1_${today}`,
        businessDate: today,
        userId: "user_sup1",
        role: "supervisor",
        attendanceStatus: "present",
        leaveStatus: "available",
        isAvailable: true,
      },
    ],
    activeDutyAssignment: {
      id: `duty_${today}`,
      businessDate: today,
      assignmentType: "NONE",
      requiredPersonCount: 1,
      status: "NOT_REQUIRED",
      absentStaffCount: 0,
      absentStaffIds: [],
      affectedRoutes: [],
      reason: "All operational staff available",
    },
    dutyMembers: [],
    dutyAuditLogs: [],
  };
}

