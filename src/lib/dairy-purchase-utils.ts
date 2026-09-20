import type { Product, PurchaseItem } from "./types";

/**
 * Dairy Packaging and Mathematical Calculations
 *
 * Rules:
 * Crates: container/crate count
 * Packets/Nos: loose individual units
 * Total Pieces = (Crates * piecesPerCrate) + Packets
 * Volume or Weight = Total Pieces * (unitVolume in L or unitWeight in KG)
 */

export interface ItemQuantityCalc {
  crates: number;
  packets: number;
  piecesPerCrate: number;
  totalPieces: number;
  unitVolume: number;
  unitWeight: number;
  volumeOrWeight: number;
  unitLabel: string;
}

export function calculateDairyQuantities(
  crates: number,
  packets: number,
  product?: Partial<Product>
): ItemQuantityCalc {
  const piecesPerCrate = Math.max(1, product?.piecesPerCrate ?? 1);
  const safeCrates = Math.max(0, crates || 0);
  const safePackets = Math.max(0, packets || 0);

  const totalPieces = safeCrates * piecesPerCrate + safePackets;

  const unitVolume = Number(product?.unitVolume ?? 0);
  const unitWeight = Number(product?.unitWeight ?? 0);

  let volumeOrWeight = 0;
  let unitLabel = "PCS";

  if (unitVolume > 0) {
    volumeOrWeight = Math.round(totalPieces * unitVolume * 1000) / 1000;
    unitLabel = "LTR";
  } else if (unitWeight > 0) {
    volumeOrWeight = Math.round(totalPieces * unitWeight * 1000) / 1000;
    unitLabel = "KG";
  } else {
    volumeOrWeight = totalPieces;
    unitLabel = product?.unit?.toUpperCase() || "PCS";
  }

  return {
    crates: safeCrates,
    packets: safePackets,
    piecesPerCrate,
    totalPieces,
    unitVolume,
    unitWeight,
    volumeOrWeight,
    unitLabel,
  };
}

export interface ItemTaxCalc {
  taxableAmount: number;
  gstRate: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalTax: number;
  lineTotal: number;
}

/**
 * Calculate taxes per purchase item.
 * Supports mixed GST items (0%, 5%, 12%, etc.) and intra/inter-state rules.
 */
export function calculateItemTaxes(
  totalPieces: number,
  unitRate: number,
  gstRatePercent: number,
  isInterState = false
): ItemTaxCalc {
  const taxableAmount = Math.round(totalPieces * unitRate * 100) / 100;
  const safeGstRate = Math.max(0, gstRatePercent || 0);

  if (safeGstRate <= 0) {
    return {
      taxableAmount,
      gstRate: 0,
      cgstAmount: 0,
      sgstAmount: 0,
      igstAmount: 0,
      totalTax: 0,
      lineTotal: taxableAmount,
    };
  }

  if (isInterState) {
    const igstAmount = Math.round(((taxableAmount * safeGstRate) / 100) * 100) / 100;
    return {
      taxableAmount,
      gstRate: safeGstRate,
      cgstAmount: 0,
      sgstAmount: 0,
      igstAmount,
      totalTax: igstAmount,
      lineTotal: Math.round((taxableAmount + igstAmount) * 100) / 100,
    };
  } else {
    // Intra-state: Split 50% CGST, 50% SGST
    const halfRate = safeGstRate / 2;
    const cgstAmount = Math.round(((taxableAmount * halfRate) / 100) * 100) / 100;
    const sgstAmount = Math.round(((taxableAmount * halfRate) / 100) * 100) / 100;
    const totalTax = Math.round((cgstAmount + sgstAmount) * 100) / 100;
    return {
      taxableAmount,
      gstRate: safeGstRate,
      cgstAmount,
      sgstAmount,
      igstAmount: 0,
      totalTax,
      lineTotal: Math.round((taxableAmount + totalTax) * 100) / 100,
    };
  }
}

export interface InvoiceTotalsSummary {
  cratesTotal: number;
  packetsTotal: number;
  piecesTotal: number;
  volumeWeightTotal: number;
  subtotal: number; // Raw product table total
  taxableTotal: number;
  taxable5PercentTotal: number;
  cgstTotal: number;
  sgstTotal: number;
  igstTotal: number;
  taxTotal: number;
  unroundedGrandTotal: number;
  roundOff: number;
  grandTotal: number;
}

export function calculateInvoiceTotals(
  items: (PurchaseItem & { totalPieces?: number; volumeWeight?: number })[],
  isInterState = false,
  customRoundOff?: number
): InvoiceTotalsSummary {
  let cratesTotal = 0;
  let packetsTotal = 0;
  let piecesTotal = 0;
  let volumeWeightTotal = 0;
  let subtotal = 0;
  let taxableTotal = 0;
  let taxable5PercentTotal = 0;
  let cgstTotal = 0;
  let sgstTotal = 0;
  let igstTotal = 0;

  for (const it of items) {
    cratesTotal += it.crateQuantity ?? 0;
    packetsTotal += it.packetQuantity ?? 0;
    const pieces = it.totalPieces ?? it.billQty ?? 0;
    piecesTotal += pieces;
    volumeWeightTotal += it.volumeWeight ?? 0;

    const rate = Number(it.rate || 0);
    const lineAmt = Math.round(pieces * rate * 100) / 100;
    subtotal += lineAmt;

    const gstRate = Number(it.gstRate ?? it.gstPercent ?? 0);
    if (gstRate > 0) {
      taxableTotal += lineAmt;
      if (Math.abs(gstRate - 5) < 0.1) {
        taxable5PercentTotal += lineAmt;
      }
      const taxCalc = calculateItemTaxes(pieces, rate, gstRate, isInterState);
      cgstTotal += taxCalc.cgstAmount;
      sgstTotal += taxCalc.sgstAmount;
      igstTotal += taxCalc.igstAmount;
    }
  }

  // Round intermediate tax totals
  subtotal = Math.round(subtotal * 100) / 100;
  taxableTotal = Math.round(taxableTotal * 100) / 100;
  taxable5PercentTotal = Math.round(taxable5PercentTotal * 100) / 100;
  cgstTotal = Math.round(cgstTotal * 100) / 100;
  sgstTotal = Math.round(sgstTotal * 100) / 100;
  igstTotal = Math.round(igstTotal * 100) / 100;
  const taxTotal = Math.round((cgstTotal + sgstTotal + igstTotal) * 100) / 100;

  const unroundedGrandTotal = Math.round((subtotal + taxTotal) * 100) / 100;
  const roundedTarget = Math.round(unroundedGrandTotal);
  const roundOff =
    customRoundOff !== undefined
      ? customRoundOff
      : Math.round((roundedTarget - unroundedGrandTotal) * 100) / 100;

  const grandTotal = Math.round((unroundedGrandTotal + roundOff) * 100) / 100;

  return {
    cratesTotal,
    packetsTotal,
    piecesTotal,
    volumeWeightTotal: Math.round(volumeWeightTotal * 1000) / 1000,
    subtotal,
    taxableTotal,
    taxable5PercentTotal,
    cgstTotal,
    sgstTotal,
    igstTotal,
    taxTotal,
    unroundedGrandTotal,
    roundOff,
    grandTotal,
  };
}

export interface PriceComparisonResult {
  currentPrice: number;
  previousPrice: number;
  diffAmount: number;
  percentageChange: number;
  isIncreased: boolean;
  isDecreased: boolean;
  isUnchanged: boolean;
  badgeLabel: string;
  badgeTone: "danger" | "success" | "neutral";
}

export function compareSupplierPrice(
  currentPrice: number,
  previousPrice: number
): PriceComparisonResult {
  const diffAmount = Math.round((currentPrice - previousPrice) * 100) / 100;
  const percentageChange =
    previousPrice > 0
      ? Math.round(((currentPrice - previousPrice) / previousPrice) * 1000) / 10
      : 0;

  const isIncreased = diffAmount > 0.001;
  const isDecreased = diffAmount < -0.001;
  const isUnchanged = !isIncreased && !isDecreased;

  let badgeLabel = "Unchanged";
  let badgeTone: "danger" | "success" | "neutral" = "neutral";

  if (isIncreased) {
    badgeLabel = `+₹${diffAmount.toFixed(2)} (+${percentageChange.toFixed(1)}%)`;
    badgeTone = "danger"; // Price hike is an expense increase
  } else if (isDecreased) {
    badgeLabel = `-₹${Math.abs(diffAmount).toFixed(2)} (${percentageChange.toFixed(1)}%)`;
    badgeTone = "success"; // Price drop is a saving
  }

  return {
    currentPrice,
    previousPrice,
    diffAmount,
    percentageChange,
    isIncreased,
    isDecreased,
    isUnchanged,
    badgeLabel,
    badgeTone,
  };
}
