import type { Product, PurchaseItem } from "./types";
import { calculateDairyQuantities, calculateItemTaxes } from "./dairy-purchase-utils";

/**
 * OCR Data Structure for Dairy Purchase Invoices
 */
export interface ExtractedOcrItem {
  sNo: number;
  rawParticulars: string;
  matchedProductId: string | null;
  confidence: number; // 0 to 100%
  crates: number;
  pktNos: number;
  qtyNos: number; // Total pieces
  ltrKg: number;
  hsnSac: string;
  gstPercent: number;
  amount: number;
  unitRate: number;
}

export interface ExtractedOcrInvoice {
  supplierName: string;
  supplierGstin: string;
  invoiceNumber: string;
  invoiceDate: string;
  route: string;
  subRoute: string;
  session: "MORNING" | "EVENING" | "OTHER";
  vehicleNumber?: string;
  driverName?: string;
  salesmanName?: string;
  billingAddress: string;
  deliveryAddress: string;
  // Page 1 Products
  items: ExtractedOcrItem[];
  cratesTotal: number;
  packetsTotal: number;
  piecesTotal: number;
  volumeWeightTotal: number;
  subtotal: number;
  // Page 2 Account Summary
  accountOpBalance?: number;
  accountSales?: number;
  accountClBalance?: number;
  accountLastRecDate?: string;
  accountLastRecAmount?: number;
  accountLastCrateDate?: string;
  accountLastCrateNos?: number;
  cgstAmount?: number;
  sgstAmount?: number;
  roundOff?: number;
  grandTotal?: number;
}

/**
 * Clean and normalize product title string for matching
 */
export function normalizeProductName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .trim();
}

/**
 * Match a raw bill item name to existing products in database
 */
export function matchProductToMaster(
  rawName: string,
  catalog: Product[]
): { productId: string | null; confidence: number } {
  if (!rawName) return { productId: null, confidence: 0 };

  const cleanRaw = normalizeProductName(rawName);

  // 1. Exact match
  const exact = catalog.find((p) => normalizeProductName(p.name) === cleanRaw);
  if (exact) return { productId: exact.id, confidence: 99 };

  // 2. High-similarity substring match
  for (const p of catalog) {
    const cleanCatalog = normalizeProductName(p.name);
    if (cleanCatalog.includes(cleanRaw) || cleanRaw.includes(cleanCatalog)) {
      return { productId: p.id, confidence: 94 };
    }
  }

  // 3. Fallback: Word overlap
  const unitStopWords = new Set(["ml", "ltr", "l", "kg", "gm", "g", "pcs", "pkt", "pkts", "nos"]);
  const rawWords = rawName.toLowerCase().split(/\s+/).filter(Boolean);
  let bestMatch: Product | null = null;
  let bestOverlap = 0;
  let bestSignificantOverlap = 0;

  for (const p of catalog) {
    const catWords = p.name.toLowerCase().split(/\s+/).filter(Boolean);
    let overlap = 0;
    let sigOverlap = 0;
    for (const rw of rawWords) {
      if (catWords.some((cw) => cw === rw || (rw.length > 2 && cw.includes(rw)))) {
        overlap++;
        if (!unitStopWords.has(rw)) {
          sigOverlap++;
        }
      }
    }
    if (sigOverlap > bestSignificantOverlap || (sigOverlap === bestSignificantOverlap && overlap > bestOverlap)) {
      bestOverlap = overlap;
      bestSignificantOverlap = sigOverlap;
      bestMatch = p;
    }
  }

  if (bestMatch && bestSignificantOverlap >= 1) {
    const catWords = bestMatch.name.toLowerCase().split(/\s+/).filter(Boolean);
    const overlapRatio = bestOverlap / Math.max(rawWords.length, catWords.length);
    if (overlapRatio >= 0.5) {
      return { productId: bestMatch.id, confidence: Math.round(70 + overlapRatio * 20) };
    }
  }

  // Low confidence -> Product manual match required
  return { productId: null, confidence: 30 };
}

/**
 * Reference Real Bill UP/20989/26-27 (Sri Vethaa Dairy Private Limited)
 */
export const SRI_VETHAA_REFERENCE_BILL_DATA: ExtractedOcrInvoice = {
  supplierName: "SRI VETHAA DAIRY PRIVATE LIMITED",
  supplierGstin: "33ABLCS8843GZZY",
  invoiceNumber: "UP/20989/26-27",
  invoiceDate: "2026-09-19",
  route: "KUMBAKONAM [KM]",
  subRoute: "Kumbakonam - Local",
  session: "MORNING",
  vehicleNumber: "TN-31-AX-4412",
  driverName: "Senthil Kumar",
  salesmanName: "Murugan",
  billingAddress:
    "Amman Milk Agency - Kumbakonam, 188/6B Subasri Nagar, Koranattukaru, Poombukar Main Road, Kumbakonam, Tamil Nadu 612001 (Mobile: 6379127253)",
  deliveryAddress:
    "Amman Milk Agency - Kumbakonam, 188/6B Subasri Nagar, Koranattukaru, Poombukar Main Road, Kumbakonam, Tamil Nadu 612001",
  items: [
    {
      sNo: 1,
      rawParticulars: "Cow Milk 6000 ML",
      matchedProductId: "prd_vet_1",
      confidence: 99,
      crates: 0,
      pktNos: 1,
      qtyNos: 1,
      ltrKg: 6.0,
      hsnSac: "04012000",
      gstPercent: 0,
      amount: 348.0,
      unitRate: 348.0,
    },
    {
      sNo: 2,
      rawParticulars: "Cow Milk 500 ML",
      matchedProductId: "prd_vet_2",
      confidence: 99,
      crates: 2,
      pktNos: 2,
      qtyNos: 50,
      ltrKg: 25.0,
      hsnSac: "04012000",
      gstPercent: 0,
      amount: 1500.0,
      unitRate: 30.0,
    },
    {
      sNo: 3,
      rawParticulars: "TM 450 ML",
      matchedProductId: "prd_vet_3",
      confidence: 99,
      crates: 0,
      pktNos: 13,
      qtyNos: 13,
      ltrKg: 5.85,
      hsnSac: "04012000",
      gstPercent: 0,
      amount: 351.0,
      unitRate: 27.0,
    },
    {
      sNo: 4,
      rawParticulars: "SM 500 ML",
      matchedProductId: "prd_vet_4",
      confidence: 99,
      crates: 0,
      pktNos: 12,
      qtyNos: 12,
      ltrKg: 6.0,
      hsnSac: "04012000",
      gstPercent: 0,
      amount: 408.0,
      unitRate: 34.0,
    },
    {
      sNo: 5,
      rawParticulars: "FCM 3000 ML",
      matchedProductId: "prd_vet_5",
      confidence: 99,
      crates: 19,
      pktNos: 0,
      qtyNos: 76,
      ltrKg: 228.0,
      hsnSac: "04012000",
      gstPercent: 0,
      amount: 15808.0,
      unitRate: 208.0,
    },
    {
      sNo: 6,
      rawParticulars: "FCM 1000 ML",
      matchedProductId: "prd_vet_6",
      confidence: 99,
      crates: 14,
      pktNos: 6,
      qtyNos: 174,
      ltrKg: 174.0,
      hsnSac: "04012000",
      gstPercent: 0,
      amount: 12528.0,
      unitRate: 72.0,
    },
    {
      sNo: 7,
      rawParticulars: "FCM 500 ML",
      matchedProductId: "prd_vet_7",
      confidence: 99,
      crates: 6,
      pktNos: 0,
      qtyNos: 144,
      ltrKg: 72.0,
      hsnSac: "04012000",
      gstPercent: 0,
      amount: 5472.0,
      unitRate: 38.0,
    },
    {
      sNo: 8,
      rawParticulars: "FCM 105 ML",
      matchedProductId: "prd_vet_8",
      confidence: 98,
      crates: 18,
      pktNos: 36,
      qtyNos: 1332,
      ltrKg: 139.86,
      hsnSac: "04012000",
      gstPercent: 0,
      amount: 10656.0,
      unitRate: 8.0,
    },
    {
      sNo: 9,
      rawParticulars: "TEA EXPERT 1000 ML",
      matchedProductId: "prd_vet_9",
      confidence: 99,
      crates: 4,
      pktNos: 0,
      qtyNos: 48,
      ltrKg: 48.0,
      hsnSac: "04012000",
      gstPercent: 0,
      amount: 3264.0,
      unitRate: 68.0,
    },
    {
      sNo: 10,
      rawParticulars: "TEA EXPERT 220 ML",
      matchedProductId: "prd_vet_10",
      confidence: 99,
      crates: 3,
      pktNos: 24,
      qtyNos: 168,
      ltrKg: 36.96,
      hsnSac: "04012000",
      gstPercent: 0,
      amount: 2520.0,
      unitRate: 15.0,
    },
    {
      sNo: 11,
      rawParticulars: "DTM CURD 3 KG",
      matchedProductId: "prd_vet_11",
      confidence: 98,
      crates: 3,
      pktNos: 0,
      qtyNos: 12,
      ltrKg: 36.0,
      hsnSac: "04039010",
      gstPercent: 5,
      amount: 2194.32,
      unitRate: 182.86,
    },
    {
      sNo: 12,
      rawParticulars: "CURD 450 ML",
      matchedProductId: "prd_vet_12",
      confidence: 98,
      crates: 3,
      pktNos: 0,
      qtyNos: 78,
      ltrKg: 35.1,
      hsnSac: "04039010",
      gstPercent: 5,
      amount: 2674.62,
      unitRate: 34.29,
    },
    {
      sNo: 13,
      rawParticulars: "CURD 105 GM",
      matchedProductId: "prd_vet_13",
      confidence: 98,
      crates: 4,
      pktNos: 0,
      qtyNos: 336,
      ltrKg: 35.28,
      hsnSac: "04039010",
      gstPercent: 5,
      amount: 2560.32,
      unitRate: 7.62,
    },
    {
      sNo: 14,
      rawParticulars: "Milmoraa Skim Curd 110 GM",
      matchedProductId: "prd_vet_14",
      confidence: 97,
      crates: 1,
      pktNos: 42,
      qtyNos: 126,
      ltrKg: 13.86,
      hsnSac: "04039010",
      gstPercent: 5,
      amount: 719.46,
      unitRate: 5.71,
    },
    {
      sNo: 15,
      rawParticulars: "CUP CURD 75 GM",
      matchedProductId: "prd_vet_15",
      confidence: 98,
      crates: 1,
      pktNos: 0,
      qtyNos: 12,
      ltrKg: 0.9,
      hsnSac: "04039010",
      gstPercent: 5,
      amount: 91.44,
      unitRate: 7.62,
    },
    {
      sNo: 16,
      rawParticulars: "CUP CURD 165 GM",
      matchedProductId: "prd_vet_16",
      confidence: 98,
      crates: 1,
      pktNos: 0,
      qtyNos: 6,
      ltrKg: 0.99,
      hsnSac: "04039010",
      gstPercent: 5,
      amount: 85.74,
      unitRate: 14.29,
    },
    {
      sNo: 17,
      rawParticulars: "BREAD 300G",
      matchedProductId: "prd_vet_17",
      confidence: 99,
      crates: 0,
      pktNos: 6,
      qtyNos: 6,
      ltrKg: 1.8,
      hsnSac: "190590",
      gstPercent: 5,
      amount: 199.98,
      unitRate: 33.33,
    },
  ],
  cratesTotal: 77,
  packetsTotal: 142,
  piecesTotal: 2594,
  volumeWeightTotal: 865.6,
  subtotal: 61380.88,
  // Page 2 Info
  accountOpBalance: 32568.27,
  accountSales: 61807.0,
  accountClBalance: 94375.27,
  accountLastRecDate: "2026-09-19",
  accountLastRecAmount: 47130.0,
  accountLastCrateDate: "2026-09-18",
  accountLastCrateNos: 82,
  cgstAmount: 213.16,
  sgstAmount: 213.16,
  roundOff: -0.2,
  grandTotal: 61807.0,
};

/**
 * Simulate or parse an invoice bill photo using OCR helper
 */
export function extractInvoiceFromImage(
  catalog: Product[],
  forceReferenceBill = false
): ExtractedOcrInvoice {
  if (forceReferenceBill) {
    // Return verified reference data mapped to catalog IDs
    const mappedItems = SRI_VETHAA_REFERENCE_BILL_DATA.items.map((it) => {
      const match = matchProductToMaster(it.rawParticulars, catalog);
      return {
        ...it,
        matchedProductId: match.productId || it.matchedProductId,
        confidence: match.confidence,
      };
    });

    return {
      ...SRI_VETHAA_REFERENCE_BILL_DATA,
      items: mappedItems,
    };
  }

  // Generic extraction fallback
  const items: ExtractedOcrItem[] = catalog.slice(0, 6).map((p, idx) => {
    const crates = idx === 0 ? 2 : idx === 1 ? 5 : 1;
    const pktNos = idx === 0 ? 4 : 0;
    const piecesPerCrate = p.piecesPerCrate || 24;
    const qtyNos = crates * piecesPerCrate + pktNos;
    const ltrKg = qtyNos * (p.unitVolume || p.unitWeight || 0.5);
    const unitRate = p.currentPurchasePrice || p.rate || 30;
    const amount = Math.round(qtyNos * unitRate * 100) / 100;

    return {
      sNo: idx + 1,
      rawParticulars: p.name,
      matchedProductId: p.id,
      confidence: 96,
      crates,
      pktNos,
      qtyNos,
      ltrKg,
      hsnSac: p.hsnCode || "04012000",
      gstPercent: p.gstPercent || 0,
      amount,
      unitRate,
    };
  });

  const subtotal = items.reduce((acc, it) => acc + it.amount, 0);

  return {
    supplierName: "SRI VETHAA DAIRY PRIVATE LIMITED",
    supplierGstin: "33ABLCS8843GZZY",
    invoiceNumber: `UP/${Math.floor(10000 + Math.random() * 90000)}/26-27`,
    invoiceDate: new Date().toISOString().slice(0, 10),
    route: "KUMBAKONAM [KM]",
    subRoute: "Kumbakonam - Local",
    session: "MORNING",
    billingAddress: "Amman Milk Agency - Kumbakonam",
    deliveryAddress: "Amman Milk Agency - Kumbakonam",
    items,
    cratesTotal: items.reduce((acc, it) => acc + it.crates, 0),
    packetsTotal: items.reduce((acc, it) => acc + it.pktNos, 0),
    piecesTotal: items.reduce((acc, it) => acc + it.qtyNos, 0),
    volumeWeightTotal: items.reduce((acc, it) => acc + it.ltrKg, 0),
    subtotal,
    accountOpBalance: 32568.27,
    accountSales: subtotal,
    accountClBalance: 32568.27 + subtotal,
    roundOff: 0,
    grandTotal: subtotal,
  };
}
