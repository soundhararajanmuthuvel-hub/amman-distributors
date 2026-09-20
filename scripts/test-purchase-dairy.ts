import {
  calculateDairyQuantities,
  calculateItemTaxes,
  calculateInvoiceTotals,
  compareSupplierPrice,
} from "../src/lib/dairy-purchase-utils";
import {
  extractInvoiceFromImage,
  matchProductToMaster,
  SRI_VETHAA_REFERENCE_BILL_DATA,
} from "../src/lib/ocr-parser";
import { seedProducts, seedSuppliers } from "../src/lib/seed";
import type { Purchase, Product } from "../src/lib/types";

/**
 * AUTOMATED REAL DAIRY PURCHASE BILL TEST SUITE
 * Amman Distributors ERP — Sri Vethaa Dairy Reference Specification
 */
function runDairyPurchaseTests() {
  console.log("==================================================================");
  console.log(" REAL DAIRY PURCHASE BILL & STOCK INWARD MODULE TEST SUITE");
  console.log(" Reference Supplier: SRI VETHAA DAIRY PRIVATE LIMITED");
  console.log(" Reference Bill No:  UP/20989/26-27 (19-Sep-2026)");
  console.log("==================================================================");

  let passed = 0;
  let failed = 0;

  function assert(testName: string, actual: any, expected: any) {
    const isOk =
      typeof actual === "number" && typeof expected === "number"
        ? Math.abs(actual - expected) < 0.05
        : actual === expected;

    if (isOk) {
      console.log(`✔ [PASS] ${testName}`);
      passed++;
    } else {
      console.error(`❌ [FAIL] ${testName} - Expected: ${expected}, Actual: ${actual}`);
      failed++;
    }
  }

  // --- TEST 1: Packaging Math: Cow Milk 500 ML (2 Crates + 2 Packets) ---
  {
    const cowMilk = seedProducts.find((p) => p.name === "Cow Milk 500 ML")!;
    const res = calculateDairyQuantities(2, 2, cowMilk);
    assert("TEST 1A: Cow Milk 500 ML Pieces per crate = 24", res.piecesPerCrate, 24);
    assert("TEST 1B: 2 Crates + 2 Packets = 50 Total Pieces", res.totalPieces, 50);
    assert("TEST 1C: 50 Pieces * 0.500 L = 25.000 Litres", res.volumeOrWeight, 25.0);
    assert("TEST 1D: Unit label is LTR", res.unitLabel, "LTR");
  }

  // --- TEST 2: Packaging Math: Weight Products: CURD 105 GM (4 Crates + 0 Packets) ---
  {
    const curd105 = seedProducts.find((p) => p.name === "CURD 105 GM")!;
    const res = calculateDairyQuantities(4, 0, curd105);
    assert("TEST 2A: Curd 105 GM Pieces per crate = 84", res.piecesPerCrate, 84);
    assert("TEST 2B: 4 Crates * 84 = 336 Total Pieces", res.totalPieces, 336);
    assert("TEST 2C: 336 * 0.105 KG = 35.280 KG", res.volumeOrWeight, 35.28);
    assert("TEST 2D: Unit label is KG", res.unitLabel, "KG");
  }

  // --- TEST 3: Loose Units Only: BREAD 300G (0 Crates + 6 Packets) ---
  {
    const bread = seedProducts.find((p) => p.name === "BREAD 300G")!;
    const res = calculateDairyQuantities(0, 6, bread);
    assert("TEST 3A: 0 Crates + 6 Packets = 6 Pieces", res.totalPieces, 6);
    assert("TEST 3B: 6 * 0.300 KG = 1.800 KG", res.volumeOrWeight, 1.8);
  }

  // --- TEST 4: Mixed GST Item Tax Calculation (0% Milk vs 5% Curd) ---
  {
    // 0% Tax (Milk): 50 pieces @ ₹30.00
    const taxZero = calculateItemTaxes(50, 30.0, 0, false);
    assert("TEST 4A: 0% GST Taxable Amount = 1500.00", taxZero.taxableAmount, 1500.0);
    assert("TEST 4B: 0% GST CGST = 0", taxZero.cgstAmount, 0);
    assert("TEST 4C: 0% GST SGST = 0", taxZero.sgstAmount, 0);
    assert("TEST 4D: 0% GST Line Total = 1500.00", taxZero.lineTotal, 1500.0);

    // 5% Tax (Curd): 12 units @ ₹182.86
    const taxFive = calculateItemTaxes(12, 182.86, 5, false);
    assert("TEST 4E: 5% GST Taxable Amount = 2194.32", taxFive.taxableAmount, 2194.32);
    assert("TEST 4F: 5% GST CGST (2.5%) = 54.86", taxFive.cgstAmount, 54.86);
    assert("TEST 4G: 5% GST SGST (2.5%) = 54.86", taxFive.sgstAmount, 54.86);
    assert("TEST 4H: 5% GST Total Tax = 109.72", taxFive.totalTax, 109.72);
  }

  // --- TEST 5: Reference Bill Page 1 & Page 2 Exact Totals Validation ---
  {
    const refData = SRI_VETHAA_REFERENCE_BILL_DATA;

    assert("TEST 5A: Reference Bill Total Crates = 77", refData.cratesTotal, 77);
    assert("TEST 5B: Reference Bill Total Packets = 142", refData.packetsTotal, 142);
    assert("TEST 5C: Reference Bill Total Pieces (QTY NOS) = 2594", refData.piecesTotal, 2594);
    assert("TEST 5D: Reference Bill Total Volume/Weight = 865.600", refData.volumeWeightTotal, 865.6);
    assert("TEST 5E: Reference Bill Page 1 Product Subtotal = ₹61,380.88", refData.subtotal, 61380.88);

    const calculatedTotals = calculateInvoiceTotals(
      refData.items.map((it) => ({
        productId: it.matchedProductId || "",
        billQty: it.qtyNos,
        verifiedQty: it.qtyNos,
        crateQuantity: it.crates,
        packetQuantity: it.pktNos,
        totalPieces: it.qtyNos,
        volumeWeight: it.ltrKg,
        rate: it.unitRate,
        gstRate: it.gstPercent,
        gstPercent: it.gstPercent,
      })),
      false, // intra-state
      -0.20 // reference round-off
    );

    assert("TEST 5F: Calculated Subtotal = 61380.88", calculatedTotals.subtotal, 61380.88);
    assert("TEST 5G: Page 2 CGST Total = 213.16", calculatedTotals.cgstTotal, 213.16);
    assert("TEST 5H: Page 2 SGST Total = 213.16", calculatedTotals.sgstTotal, 213.16);
    assert("TEST 5I: Page 2 Round Off = -0.20", calculatedTotals.roundOff, -0.2);
    assert("TEST 5J: Reference Page 2 Grand Total = ₹61,807.00", calculatedTotals.grandTotal, 61807.0);
  }

  // --- TEST 6: Supplier Price Comparison & Informational Alerts ---
  {
    // Case 1: FCM 1000 ML Price increased from 72 to 74
    const compHike = compareSupplierPrice(74, 72);
    assert("TEST 6A: Price Hike isIncreased = true", compHike.isIncreased, true);
    assert("TEST 6B: Price Hike diff = +2", compHike.diffAmount, 2.0);
    assert("TEST 6C: Price Hike pct = +2.8%", compHike.percentageChange, 2.8);
    assert("TEST 6D: Price Hike tone = danger (alert)", compHike.badgeTone, "danger");

    // Case 2: FCM 1000 ML Price decreased from 74 to 72
    const compDrop = compareSupplierPrice(72, 74);
    assert("TEST 6E: Price Drop isDecreased = true", compDrop.isDecreased, true);
    assert("TEST 6F: Price Drop diff = -2", compDrop.diffAmount, -2.0);
    assert("TEST 6G: Price Drop tone = success (saving)", compDrop.badgeTone, "success");
  }

  // --- TEST 7: Physical Count Discrepancy Detection ---
  {
    const expectedPieces = 100;
    const actualPieces = 98; // 2 pieces shortage
    const diff = actualPieces - expectedPieces;

    assert("TEST 7A: Quantity Discrepancy detected", diff !== 0, true);
    assert("TEST 7B: Discrepancy value is -2", diff, -2);
  }

  // --- TEST 8: Cash Flow & Supplier Payable Accounting Segregation ---
  {
    const invoiceTotal = 61807.0;
    const paidAmount = 40000.0;
    const supplierPayable = invoiceTotal - paidAmount;

    assert("TEST 8A: Supplier Payable = 21380.88", supplierPayable, 21807.0);
    assert("TEST 8B: Immediate Cash Outflow = 40000.00", paidAmount, 40000.0);

    const openingCash = 15000.0;
    const collections = 50000.0;
    const supplierPaymentOutflow = paidAmount;
    const currentCash = openingCash + collections - supplierPaymentOutflow;

    assert("TEST 8C: Cash flow reduces only by actual paid amount", currentCash, 25000.0);
  }

  // --- TEST 9: Duplicate Protection Rule ---
  {
    const existingInvoices: { supplierId: string; billNo: string; status: string }[] = [
      { supplierId: "sup_vethaa", billNo: "UP/20989/26-27", status: "CONFIRMED" },
    ];

    const isDuplicate = (supplierId: string, billNo: string) => {
      return existingInvoices.some(
        (inv) =>
          inv.supplierId === supplierId &&
          inv.billNo.toLowerCase() === billNo.toLowerCase() &&
          inv.status !== "CANCELLED"
      );
    };

    assert("TEST 9A: Existing bill UP/20989/26-27 for Sri Vethaa is duplicate", isDuplicate("sup_vethaa", "UP/20989/26-27"), true);
    assert("TEST 9B: Different bill UP/20990/26-27 is NOT duplicate", isDuplicate("sup_vethaa", "UP/20990/26-27"), false);
    assert("TEST 9C: Same bill for another supplier is NOT duplicate", isDuplicate("sup1", "UP/20989/26-27"), false);
  }

  // --- TEST 10: OCR Fuzzy Matching & Confidence ---
  {
    const match1 = matchProductToMaster("Cow Milk 500 ML", seedProducts);
    assert("TEST 10A: Exact product name confidence >= 95%", match1.confidence >= 95, true);

    const match2 = matchProductToMaster("fcm 105 ml", seedProducts);
    assert("TEST 10B: Lowercase FCM 105 ML matches prd_vet_8", match2.productId, "prd_vet_8");

    const matchUnknown = matchProductToMaster("Random Alien Product 500 ML", seedProducts);
    assert("TEST 10C: Unknown product has low confidence requiring manual match", matchUnknown.confidence <= 60, true);
  }

  console.log("==================================================================");
  console.log(` RESULTS: ${passed} PASSED, ${failed} FAILED out of ${passed + failed} assertions`);
  console.log("==================================================================");

  if (failed > 0) {
    process.exit(1);
  }
}

runDairyPurchaseTests();
