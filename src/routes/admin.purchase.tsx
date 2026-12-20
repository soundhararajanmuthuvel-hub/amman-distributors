import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useMemo, useEffect } from "react";
import { useStore, money } from "@/lib/store";
import {
  Card,
  Field,
  Input,
  Select,
  Btn,
  Row,
  SectionTitle,
  Pill,
  Modal,
  useConfirm,
  Segmented,
} from "@/components/kit";
import {
  Camera,
  FileUp,
  AlertOctagon,
  CheckCircle2,
  TrendingUp,
  TrendingDown,
  Minus,
  Sparkles,
  PackageCheck,
  Building2,
  Layers,
  ArrowRight,
  ArrowLeft,
  Search,
  Eye,
  XCircle,
  Clock,
  Check,
  AlertTriangle,
  RefreshCw,
  Plus,
  Trash2,
  FileText,
} from "lucide-react";
import { toast } from "sonner";
import type { Purchase, PurchaseItem, Product } from "@/lib/types";
import {
  calculateDairyQuantities,
  calculateItemTaxes,
  calculateInvoiceTotals,
  compareSupplierPrice,
} from "@/lib/dairy-purchase-utils";
import {
  extractInvoiceFromImage,
  matchProductToMaster,
  SRI_VETHAA_REFERENCE_BILL_DATA,
} from "@/lib/ocr-parser";

export const Route = createFileRoute("/admin/purchase")({ component: PurchaseModule });

interface DraftItem {
  id: string;
  productId: string;
  name: string;
  crates: number;
  packets: number;
  totalPieces: number;
  piecesPerCrate: number;
  unitVolume: number;
  unitWeight: number;
  volumeOrWeight: number;
  unitLabel: string;
  hsnCode: string;
  rate: number;
  gstRate: number;
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  lineTotal: number;
  confidence: number;
  // Physical Verification
  actualCrates: number;
  actualPackets: number;
  actualPieces: number;
  actualVolumeWeight: number;
}

const STEPS = [
  { id: 1, label: "Supplier" },
  { id: 2, label: "Invoice Info" },
  { id: 3, label: "OCR / Manual" },
  { id: 4, label: "Products" },
  { id: 5, label: "Account Summary" },
  { id: 6, label: "Physical Count" },
  { id: 7, label: "Payment" },
  { id: 8, label: "Confirm" },
];

function PurchaseModule() {
  const { state, addPurchase, cancelPurchase } = useStore();
  const navigate = useNavigate();
  const { confirm, confirmNode } = useConfirm();

  const [activeTab, setActiveTab] = useState<"new" | "history">("new");
  const [currentStep, setCurrentStep] = useState(1);

  // Step 1: Supplier
  const [supplierId, setSupplierId] = useState<string>("");

  // Step 2: Invoice Header
  const [billNo, setBillNo] = useState("");
  const [invoiceDate, setInvoiceDate] = useState(state.today);
  const [poNumber, setPoNumber] = useState("");
  const [route, setRoute] = useState("KUMBAKONAM [KM]");
  const [subRoute, setSubRoute] = useState("Kumbakonam - Local");
  const [session, setSession] = useState<"MORNING" | "EVENING" | "OTHER">("MORNING");
  const [vehicleNumber, setVehicleNumber] = useState("");
  const [driverName, setDriverName] = useState("");
  const [salesmanName, setSalesmanName] = useState("");
  const [billingAddress, setBillingAddress] = useState(
    "Amman Milk Agency - Kumbakonam, 188/6B Subasri Nagar, Koranattukaru, Poombukar Main Road, Kumbakonam, Tamil Nadu 612001"
  );
  const [deliveryAddress, setDeliveryAddress] = useState(
    "Amman Milk Agency - Kumbakonam, 188/6B Subasri Nagar, Koranattukaru, Poombukar Main Road, Kumbakonam, Tamil Nadu 612001"
  );
  const [notes, setNotes] = useState("");

  // Step 3: Entry Mode (Upload & OCR vs Manual Entry)
  const [entryMode, setEntryMode] = useState<"ocr" | "manual">("ocr");
  const [manualDiscount, setManualDiscount] = useState<string>("0");
  const [photo, setPhoto] = useState<string | null>(null);
  const [ocrPerformed, setOcrPerformed] = useState(false);

  // Step 4: Products
  const [draftItems, setDraftItems] = useState<DraftItem[]>([]);
  const [selectedAddProductId, setSelectedAddProductId] = useState("");

  // Step 5: Page 2 Account Summary
  const [accountOpBalance, setAccountOpBalance] = useState<string>("32568.27");
  const [accountSales, setAccountSales] = useState<string>("");
  const [accountClBalance, setAccountClBalance] = useState<string>("");
  const [accountLastRecDate, setAccountLastRecDate] = useState<string>("2026-09-19");
  const [accountLastRecAmount, setAccountLastRecAmount] = useState<string>("47130.00");
  const [accountLastCrateDate, setAccountLastCrateDate] = useState<string>("2026-09-18");
  const [accountLastCrateNos, setAccountLastCrateNos] = useState<string>("82");
  const [accountLoanBalance, setAccountLoanBalance] = useState<string>("0.00");
  const [roundOff, setRoundOff] = useState<string>("-0.20");

  // Step 6: Physical Verification Discrepancy Choice
  const [discrepancyAction, setDiscrepancyAction] = useState<
    "CORRECT_QUANTITY" | "ACCEPT_SHORTAGE" | "RECORD_SUPPLIER_DISCREPANCY" | "KEEP_INVOICE_RECORD_SHORTAGE"
  >("ACCEPT_SHORTAGE");
  const [discrepancyNotes, setDiscrepancyNotes] = useState("");

  // Step 7: Payment
  const [paidAmount, setPaidAmount] = useState<string>("0");
  const [paymentMode, setPaymentMode] = useState<"cash" | "upi" | "bank" | "other">("cash");

  // History & Detail Modal
  const [selectedPurchaseDetail, setSelectedPurchaseDetail] = useState<Purchase | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterSupplier, setFilterSupplier] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [fullPhotoModal, setFullPhotoModal] = useState<string | null>(null);

  // Initialize supplier to Sri Vethaa Dairy if available
  useEffect(() => {
    if (!supplierId && state.suppliers.length > 0) {
      const vethaa = state.suppliers.find((s) => s.id === "sup_vethaa");
      setSupplierId(vethaa ? vethaa.id : state.suppliers[0]?.id || "");
    }
  }, [state.suppliers, supplierId]);

  const selectedSupplier = useMemo(() => {
    return state.suppliers.find((s) => s.id === supplierId) || state.suppliers[0];
  }, [state.suppliers, supplierId]);

  // Check if intra-state or inter-state
  const isInterState = useMemo(() => {
    const gstin = selectedSupplier?.gstin || "";
    return gstin.length >= 2 && !gstin.startsWith("33");
  }, [selectedSupplier]);

  // Recalculate item line values
  const recalculateItem = (it: DraftItem, newCrates: number, newPackets: number, newRate: number) => {
    const prod = state.products.find((p) => p.id === it.productId);
    const qtyCalc = calculateDairyQuantities(newCrates, newPackets, prod);
    const taxCalc = calculateItemTaxes(qtyCalc.totalPieces, newRate, it.gstRate, isInterState);

    return {
      ...it,
      crates: qtyCalc.crates,
      packets: qtyCalc.packets,
      totalPieces: qtyCalc.totalPieces,
      volumeOrWeight: qtyCalc.volumeOrWeight,
      unitLabel: qtyCalc.unitLabel,
      rate: newRate,
      taxableAmount: taxCalc.taxableAmount,
      cgstAmount: taxCalc.cgstAmount,
      sgstAmount: taxCalc.sgstAmount,
      igstAmount: taxCalc.igstAmount,
      lineTotal: taxCalc.lineTotal,
      // Default actual to expected
      actualCrates: qtyCalc.crates,
      actualPackets: qtyCalc.packets,
      actualPieces: qtyCalc.totalPieces,
      actualVolumeWeight: qtyCalc.volumeOrWeight,
    };
  };

  // One-click quick setup for Sri Vethaa Dairy Private Limited
  const loadSriVethaaQuickEntry = () => {
    const vethaa = state.suppliers.find((s) => s.id === "sup_vethaa" || s.name.includes("VETHAA"));
    if (vethaa) setSupplierId(vethaa.id);
    setBillNo("UP/20989/26-27");
    setInvoiceDate("2026-09-19");
    setRoute("KUMBAKONAM [KM]");
    setSubRoute("Kumbakonam - Local");
    setSession("MORNING");
    setVehicleNumber("TN-31-AX-4412");
    setDriverName("Senthil Kumar");
    setSalesmanName("Murugan");
    setBillingAddress(
      "Amman Milk Agency - Kumbakonam, 188/6B Subasri Nagar, Koranattukaru, Poombukar Main Road, Kumbakonam, Tamil Nadu 612001"
    );
    setDeliveryAddress(
      "Amman Milk Agency - Kumbakonam, 188/6B Subasri Nagar, Koranattukaru, Poombukar Main Road, Kumbakonam, Tamil Nadu 612001"
    );
    toast.success("Loaded Sri Vethaa Dairy Main Supplier profile!");
  };

  // Load Real Bill Reference Data (from photo UP/20989/26-27)
  const handleLoadReferenceBill = () => {
    loadSriVethaaQuickEntry();

    const ocrData = extractInvoiceFromImage(state.products, true);

    const items: DraftItem[] = ocrData.items.map((it, idx) => {
      const prod = state.products.find((p) => p.id === it.matchedProductId);
      const crates = it.crates;
      const packets = it.pktNos;
      const piecesPerCrate = prod?.piecesPerCrate || (crates > 0 ? Math.floor(it.qtyNos / crates) : 1);
      const totalPieces = it.qtyNos;
      const volWt = it.ltrKg;
      const unitVol = Number(prod?.unitVolume || 0);
      const unitWt = Number(prod?.unitWeight || 0);
      const unitLabel = unitVol > 0 ? "LTR" : unitWt > 0 ? "KG" : "PCS";

      const taxCalc = calculateItemTaxes(totalPieces, it.unitRate, it.gstPercent, isInterState);

      return {
        id: `draft_${idx}_${it.matchedProductId}`,
        productId: it.matchedProductId || `unknown_${idx}`,
        name: prod?.name || it.rawParticulars,
        crates,
        packets,
        totalPieces,
        piecesPerCrate,
        unitVolume: unitVol,
        unitWeight: unitWt,
        volumeOrWeight: volWt,
        unitLabel,
        hsnCode: it.hsnSac,
        rate: it.unitRate,
        gstRate: it.gstPercent,
        taxableAmount: taxCalc.taxableAmount,
        cgstAmount: taxCalc.cgstAmount,
        sgstAmount: taxCalc.sgstAmount,
        igstAmount: taxCalc.igstAmount,
        lineTotal: taxCalc.lineTotal,
        confidence: it.confidence,
        actualCrates: crates,
        actualPackets: packets,
        actualPieces: totalPieces,
        actualVolumeWeight: volWt,
      };
    });

    setDraftItems(items);
    setOcrPerformed(true);
    setRoundOff(String(ocrData.roundOff || -0.2));
    setAccountOpBalance(String(ocrData.accountOpBalance || 32568.27));
    setAccountSales(String(ocrData.accountSales || 61807.0));
    setAccountClBalance(String(ocrData.accountClBalance || 94375.27));
    setAccountLastRecDate(ocrData.accountLastRecDate || "2026-09-19");
    setAccountLastRecAmount(String(ocrData.accountLastRecAmount || 47130.0));
    setAccountLastCrateDate(ocrData.accountLastCrateDate || "2026-09-18");
    setAccountLastCrateNos(String(ocrData.accountLastCrateNos || 82));
    toast.success("Loaded 17 reference products from Sri Vethaa Tax Invoice UP/20989/26-27!");
  };

  // Helper to fetch previous price for supplier + product
  const getPrevPrice = (sId: string, pId: string) => {
    const hist = state.supplierPrices
      .filter((sp) => sp.supplierId === sId && sp.productId === pId)
      .slice()
      .reverse();
    if (hist.length > 0 && hist[0]) {
      return hist[0].purchasePrice;
    }
    const p = state.products.find((prod) => prod.id === pId);
    return p?.currentPurchasePrice ?? p?.rate ?? 0;
  };

  // Handle adding an additional product manually
  const handleAddProduct = () => {
    if (!selectedAddProductId) return;
    const prod = state.products.find((p) => p.id === selectedAddProductId);
    if (!prod) return;

    if (draftItems.some((it) => it.productId === prod.id)) {
      toast.info(`${prod.name} is already in the list.`);
      return;
    }

    const prevPrice = getPrevPrice(supplierId, prod.id);
    const initialCrates = 1;
    const initialPackets = 0;
    const qtyCalc = calculateDairyQuantities(initialCrates, initialPackets, prod);
    const taxCalc = calculateItemTaxes(qtyCalc.totalPieces, prevPrice, prod.gstPercent || 0, isInterState);

    const newItem: DraftItem = {
      id: `draft_${Date.now()}_${prod.id}`,
      productId: prod.id,
      name: prod.name,
      crates: qtyCalc.crates,
      packets: qtyCalc.packets,
      totalPieces: qtyCalc.totalPieces,
      piecesPerCrate: qtyCalc.piecesPerCrate,
      unitVolume: qtyCalc.unitVolume,
      unitWeight: qtyCalc.unitWeight,
      volumeOrWeight: qtyCalc.volumeOrWeight,
      unitLabel: qtyCalc.unitLabel,
      hsnCode: prod.hsnCode || "04012000",
      rate: prevPrice,
      gstRate: prod.gstPercent || 0,
      taxableAmount: taxCalc.taxableAmount,
      cgstAmount: taxCalc.cgstAmount,
      sgstAmount: taxCalc.sgstAmount,
      igstAmount: taxCalc.igstAmount,
      lineTotal: taxCalc.lineTotal,
      confidence: 100,
      actualCrates: qtyCalc.crates,
      actualPackets: qtyCalc.packets,
      actualPieces: qtyCalc.totalPieces,
      actualVolumeWeight: qtyCalc.volumeOrWeight,
    };

    setDraftItems([...draftItems, newItem]);
    setSelectedAddProductId("");
    toast.success(`Added ${prod.name}`);
  };

  const handleRemoveProduct = (id: string) => {
    setDraftItems((items) => items.filter((it) => it.id !== id));
  };

  // Upload bill photo handler
  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          setPhoto(event.target.result as string);
          toast.success("Bill photo captured and stored!");
        }
      };
      reader.readAsDataURL(file);
    }
  };

  // Compute calculated totals for the entire invoice
  const invoiceTotals = useMemo(() => {
    const customRo = roundOff !== "" ? Number(roundOff) : undefined;
    return calculateInvoiceTotals(
      draftItems.map((it) => ({
        productId: it.productId,
        billQty: it.totalPieces,
        verifiedQty: it.actualPieces,
        rate: it.rate,
        crateQuantity: it.crates,
        packetQuantity: it.packets,
        totalPieces: it.totalPieces,
        volumeWeight: it.volumeOrWeight,
        gstRate: it.gstRate,
        gstPercent: it.gstRate,
      })),
      isInterState,
      customRo
    );
  }, [draftItems, isInterState, roundOff]);

  // Compute physical discrepancy
  const discrepancyStats = useMemo(() => {
    let hasShortage = false;
    let hasExcess = false;
    let totalPiecesDiff = 0;
    let totalVolumeDiff = 0;

    for (const it of draftItems) {
      const pDiff = it.actualPieces - it.totalPieces;
      const vDiff = it.actualVolumeWeight - it.volumeOrWeight;
      totalPiecesDiff += pDiff;
      totalVolumeDiff += vDiff;

      if (pDiff < 0) hasShortage = true;
      if (pDiff > 0) hasExcess = true;
    }

    return {
      hasDiscrepancy: hasShortage || hasExcess,
      hasShortage,
      hasExcess,
      totalPiecesDiff,
      totalVolumeDiff: Math.round(totalVolumeDiff * 1000) / 1000,
    };
  }, [draftItems]);

  // Payment balances
  const numPaid = paidAmount === "" ? 0 : Number(paidAmount) || 0;
  const numPending = Math.max(0, invoiceTotals.grandTotal - numPaid);

  // Validation before confirmation
  const validateAndConfirm = () => {
    if (!billNo.trim()) {
      toast.error("Please enter a valid Invoice / Bill Number");
      setCurrentStep(2);
      return;
    }

    if (draftItems.length === 0) {
      toast.error("Please add at least one product to the purchase bill");
      setCurrentStep(4);
      return;
    }

    // Check duplicate in store
    const duplicate = state.purchases.find(
      (p) =>
        p.supplierId === supplierId &&
        p.billNo.trim().toLowerCase() === billNo.trim().toLowerCase() &&
        p.status !== "CANCELLED"
    );

    if (duplicate) {
      toast.error(
        `Possible Duplicate Invoice: Bill #${billNo} already exists for ${selectedSupplier?.name || "this supplier"}.`
      );
      return;
    }

    // Map physical verification entries
    const verifications = draftItems.map((it) => {
      const diffPieces = it.actualPieces - it.totalPieces;
      const diffVol = Math.round((it.actualVolumeWeight - it.volumeOrWeight) * 1000) / 1000;
      const status: "MATCHED" | "SHORTAGE" | "EXCESS" =
        diffPieces === 0 ? "MATCHED" : diffPieces < 0 ? "SHORTAGE" : "EXCESS";

      return {
        productId: it.productId,
        expectedCrates: it.crates,
        expectedPackets: it.packets,
        expectedPieces: it.totalPieces,
        expectedVolumeWeight: it.volumeOrWeight,
        actualCrates: it.actualCrates,
        actualPackets: it.actualPackets,
        actualPieces: it.actualPieces,
        actualVolumeWeight: it.actualVolumeWeight,
        differencePieces: diffPieces,
        differenceVolumeWeight: diffVol,
        status,
        remarks: diffPieces !== 0 ? `Physical mismatch: ${diffPieces} pcs` : undefined,
      };
    });

    const itemsForSave = draftItems.map((it) => ({
      productId: it.productId,
      crateQuantity: it.crates,
      packetQuantity: it.packets,
      totalPieces: it.totalPieces,
      volumeWeight: it.volumeOrWeight,
      billQty: it.totalPieces,
      verifiedQty: it.actualPieces,
      rate: it.rate,
      mrp: it.rate * 1.1, // Default MRP
      hsnCode: it.hsnCode,
      gstRate: it.gstRate,
      gstPercent: it.gstRate,
      taxableAmount: it.taxableAmount,
      cgstAmount: it.cgstAmount,
      sgstAmount: it.sgstAmount,
      igstAmount: it.igstAmount,
      lineTotal: it.lineTotal,
    }));

    confirm(
      "Confirm Dairy Purchase & Inward Stock?",
      `Supplier: ${selectedSupplier?.name}\nBill No: ${billNo}\nTotal Pieces: ${invoiceTotals.piecesTotal} (${invoiceTotals.volumeWeightTotal} L/KG)\nGrand Total: ${money(invoiceTotals.grandTotal)}\nPaid: ${money(numPaid)} | Pending: ${money(numPending)}\n\nGodown stock will be incremented atomically and supplier payable updated.`,
      async () => {
        try {
          await addPurchase({
            date: invoiceDate,
            supplierId,
            supplier: selectedSupplier?.name || "Supplier",
            billNo: billNo.trim(),
            invoiceNumber: billNo.trim(),
            poNumber: poNumber || undefined,
            route,
            subRoute,
            session,
            vehicleNumber: vehicleNumber || undefined,
            driverName: driverName || undefined,
            salesmanName: salesmanName || undefined,
            billingAddress,
            deliveryAddress,
            supplierAddress: selectedSupplier?.address,
            supplierGstin: selectedSupplier?.gstin,
            supplierMobile: selectedSupplier?.phone,
            notes: notes || undefined,
            status: "CONFIRMED",
            cratesTotal: invoiceTotals.cratesTotal,
            packetsTotal: invoiceTotals.packetsTotal,
            piecesTotal: invoiceTotals.piecesTotal,
            volumeWeightTotal: invoiceTotals.volumeWeightTotal,
            taxableTotal: invoiceTotals.taxableTotal,
            cgstTotal: invoiceTotals.cgstTotal,
            sgstTotal: invoiceTotals.sgstTotal,
            igstTotal: invoiceTotals.igstTotal,
            roundOff: invoiceTotals.roundOff,
            items: itemsForSave,
            total: invoiceTotals.grandTotal,
            paidAmount: numPaid,
            pendingAmount: numPending,
            paymentMode,
            paymentStatus: numPaid >= invoiceTotals.grandTotal ? "paid" : numPaid > 0 ? "partial" : "pending",
            billPhoto: photo || undefined,
            accountOpBalance: Number(accountOpBalance) || 0,
            accountSales: Number(accountSales) || invoiceTotals.grandTotal,
            accountClBalance: Number(accountClBalance) || 0,
            accountLastRecDate: accountLastRecDate || undefined,
            accountLastRecAmount: Number(accountLastRecAmount) || 0,
            accountLastCrateDate: accountLastCrateDate || undefined,
            accountLastCrateNos: Number(accountLastCrateNos) || 0,
            accountLoanBalance: Number(accountLoanBalance) || 0,
            discrepancyStatus: discrepancyStats.hasDiscrepancy ? "DETECTED" : "NONE",
            discrepancyAction: discrepancyStats.hasDiscrepancy ? discrepancyAction : undefined,
            discrepancyNotes: discrepancyNotes || undefined,
            physicalVerifications: verifications,
          } as any);

          toast.success("Purchase bill confirmed! Godown stock & ledger updated successfully.");
          setActiveTab("history");
        } catch (err: any) {
          toast.error(err?.message || "Failed to confirm purchase. Transaction rolled back.");
        }
      },
      "Confirm & Inward Stock"
    );
  };

  // Filtered purchases for history tab
  const filteredPurchases = useMemo(() => {
    return (state.purchases || []).filter((p) => {
      const matchSearch =
        searchQuery === "" ||
        p.billNo.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.supplier.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.items.some((it) => {
          const prd = state.products.find((prod) => prod.id === it.productId);
          return prd?.name.toLowerCase().includes(searchQuery.toLowerCase());
        });

      const matchSupplier = filterSupplier === "" || p.supplierId === filterSupplier;
      const matchStatus = filterStatus === "" || p.status === filterStatus;

      return matchSearch && matchSupplier && matchStatus;
    });
  }, [state.purchases, searchQuery, filterSupplier, filterStatus, state.products]);

  // Handle cancelling a confirmed purchase
  const handleCancelConfirmedPurchase = (purchase: Purchase) => {
    confirm(
      `Cancel Purchase Invoice ${purchase.billNo}?`,
      `WARNING: This will create a reversal stock movement for all items, reverse the pending supplier payable of ${money(purchase.pendingAmount || 0)}, and mark this bill as CANCELLED in the audit log.`,
      async () => {
        try {
          await cancelPurchase(purchase.id, "Cancelled by user");
          toast.success(`Purchase ${purchase.billNo} has been cancelled and reversed.`);
          setSelectedPurchaseDetail(null);
        } catch (err: any) {
          toast.error(err?.message || "Failed to cancel purchase");
        }
      },
      "Confirm Cancellation"
    );
  };

  return (
    <div className="space-y-6 pb-12">
      {confirmNode}

      {/* Top Header & Navigation Segmented */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-black tracking-tight text-foreground sm:text-2xl">
            Dairy Purchase & Stock Inward
          </h1>
          <p className="text-xs text-muted-foreground">
            Real supplier bill entry, packaging conversions (Crates → Packets → Litres/Kg), GST & physical verification
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Segmented
            value={activeTab}
            onChange={(val) => setActiveTab(val as any)}
            options={[
              { value: "new", label: "+ New Purchase Bill" },
              { value: "history", label: `Purchase Invoices (${state.purchases.length})` },
            ]}
          />
        </div>
      </div>

      {activeTab === "new" ? (
        <div className="space-y-5">
          {/* Step Progress Stepper */}
          <div className="overflow-x-auto pb-1">
            <div className="flex items-center min-w-[650px] gap-1 bg-card border border-border p-1.5 rounded-2xl shadow-xs">
              {STEPS.map((s, idx) => {
                const isCurrent = currentStep === s.id;
                const isDone = currentStep > s.id;
                return (
                  <button
                    key={s.id}
                    onClick={() => setCurrentStep(s.id)}
                    className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-xs font-bold transition ${
                      isCurrent
                        ? "bg-primary text-primary-foreground shadow-xs"
                        : isDone
                        ? "bg-primary/10 text-primary hover:bg-primary/15"
                        : "text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    <span
                      className={`grid size-5 place-items-center rounded-full text-[10px] ${
                        isCurrent
                          ? "bg-primary-foreground text-primary"
                          : isDone
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {isDone ? <Check className="size-3 stroke-[3]" /> : s.id}
                    </span>
                    <span className="truncate">{s.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Verification Banner */}
          <div className="flex items-center gap-3 rounded-2xl border border-primary/30 bg-primary/5 p-3.5 text-xs text-foreground">
            <Sparkles className="size-5 shrink-0 text-primary animate-pulse" />
            <div className="flex-1">
              <p className="font-bold text-foreground">
                Assistant Mode Active — OCR & Supplier Catalog Synchronization
              </p>
              <p className="text-muted-foreground">
                Please verify invoice details and physical quantities before confirming purchase. OCR is an assistant only.
              </p>
            </div>
            <Btn size="sm" variant="outline" onClick={handleLoadReferenceBill} className="gap-1.5 shrink-0">
              <Sparkles className="size-3.5" /> Load Reference Bill
            </Btn>
          </div>

          {/* STEP 1: SUPPLIER SELECTION */}
          {currentStep === 1 && (
            <Card className="space-y-4">
              <div className="flex items-center justify-between border-b border-border/60 pb-3">
                <SectionTitle>Step 1: Supplier Selection</SectionTitle>
                <Btn size="sm" variant="soft" onClick={loadSriVethaaQuickEntry} className="gap-1.5 font-bold">
                  <Building2 className="size-4" /> Quick Select: Sri Vethaa Dairy
                </Btn>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Choose Supplier">
                  <Select
                    value={supplierId}
                    onChange={(e) => setSupplierId(e.target.value)}
                    className="font-bold"
                  >
                    {state.suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.code})
                      </option>
                    ))}
                  </Select>
                </Field>

                <Field label="Supplier GSTIN">
                  <Input value={selectedSupplier?.gstin || "N/A"} readOnly className="bg-muted font-mono" />
                </Field>
              </div>

              {selectedSupplier && (
                <div className="rounded-2xl border border-border/80 bg-muted/30 p-4 text-xs space-y-2">
                  <div className="flex items-center justify-between font-bold">
                    <span className="text-foreground text-sm">{selectedSupplier.name}</span>
                    <Pill tone={selectedSupplier.currentPayable > 0 ? "warning" : "success"}>
                      Outstanding: {money(selectedSupplier.currentPayable)}
                    </Pill>
                  </div>
                  <p className="text-muted-foreground">{selectedSupplier.address}</p>
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border/50 text-[11px] text-muted-foreground">
                    <span>Phone: {selectedSupplier.phone}</span>
                    <span>Payment Terms: {selectedSupplier.paymentTerms || "Weekly Net 7"}</span>
                  </div>
                </div>
              )}

              <div className="flex justify-end pt-2">
                <Btn onClick={() => setCurrentStep(2)} className="gap-2">
                  Next: Invoice Details <ArrowRight className="size-4" />
                </Btn>
              </div>
            </Card>
          )}

          {/* STEP 2: INVOICE HEADER */}
          {currentStep === 2 && (
            <Card className="space-y-4">
              <SectionTitle>Step 2: Invoice Header Information</SectionTitle>

              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="Bill / Invoice Number *">
                  <Input
                    value={billNo}
                    onChange={(e) => setBillNo(e.target.value)}
                    placeholder="e.g. UP/20989/26-27"
                    className="font-bold uppercase font-mono"
                  />
                </Field>

                <Field label="Bill Date">
                  <Input
                    type="date"
                    value={invoiceDate}
                    onChange={(e) => setInvoiceDate(e.target.value)}
                  />
                </Field>

                <Field label="PO Number (Optional)">
                  <Input
                    value={poNumber}
                    onChange={(e) => setPoNumber(e.target.value)}
                    placeholder="PO-Optional"
                  />
                </Field>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="Route">
                  <Input
                    value={route}
                    onChange={(e) => setRoute(e.target.value)}
                    placeholder="e.g. KUMBAKONAM [KM]"
                  />
                </Field>

                <Field label="Sub Route">
                  <Input
                    value={subRoute}
                    onChange={(e) => setSubRoute(e.target.value)}
                    placeholder="e.g. Kumbakonam - Local"
                  />
                </Field>

                <Field label="Session">
                  <Select
                    value={session}
                    onChange={(e) => setSession(e.target.value as any)}
                  >
                    <option value="MORNING">MORNING</option>
                    <option value="EVENING">EVENING</option>
                    <option value="OTHER">OTHER</option>
                  </Select>
                </Field>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="Vehicle No (Optional)">
                  <Input
                    value={vehicleNumber}
                    onChange={(e) => setVehicleNumber(e.target.value)}
                    placeholder="e.g. TN-31-AX-4412"
                  />
                </Field>
                <Field label="Driver (Optional)">
                  <Input
                    value={driverName}
                    onChange={(e) => setDriverName(e.target.value)}
                    placeholder="Driver name"
                  />
                </Field>
                <Field label="Salesman (Optional)">
                  <Input
                    value={salesmanName}
                    onChange={(e) => setSalesmanName(e.target.value)}
                    placeholder="Salesman name"
                  />
                </Field>
              </div>

              <div className="flex justify-between pt-2">
                <Btn variant="outline" onClick={() => setCurrentStep(1)} className="gap-2">
                  <ArrowLeft className="size-4" /> Back
                </Btn>
                <Btn onClick={() => setCurrentStep(3)} className="gap-2">
                  Next: Upload Bill Photo <ArrowRight className="size-4" />
                </Btn>
              </div>
            </Card>
          )}

          {/* STEP 3: ENTRY MODE — UPLOAD & OCR OR MANUAL ENTRY */}
          {currentStep === 3 && (
            <Card className="space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <SectionTitle>Step 3: Invoice Entry Mode</SectionTitle>
                <Segmented
                  value={entryMode}
                  onChange={setEntryMode}
                  options={[
                    { value: "ocr", label: "Upload & OCR" },
                    { value: "manual", label: "Manual Entry" },
                  ]}
                />
              </div>

              {entryMode === "ocr" ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  {/* Photo Upload Area */}
                  <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border p-6 text-center hover:border-primary/50 transition bg-muted/10">
                    {photo ? (
                      <div className="space-y-3 w-full">
                        <div
                          className="relative max-h-60 overflow-hidden rounded-xl border border-border cursor-pointer"
                          onClick={() => setFullPhotoModal(photo)}
                        >
                          <img src={photo} alt="Bill Preview" className="w-full object-contain" />
                          <span className="absolute bottom-2 right-2 bg-black/70 text-white px-2 py-0.5 rounded text-[10px] flex items-center gap-1">
                            <Eye className="size-3" /> Click to enlarge
                          </span>
                        </div>
                        <div className="flex items-center justify-center gap-2">
                          <label className="cursor-pointer">
                            <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                            <Btn size="sm" variant="outline" className="gap-1.5">
                              <FileUp className="size-3.5" /> Retake / Change Photo
                            </Btn>
                          </label>
                        </div>
                      </div>
                    ) : (
                      <label className="flex flex-col items-center gap-2 cursor-pointer w-full py-6">
                        <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                        <div className="grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary">
                          <Camera className="size-6" />
                        </div>
                        <p className="font-bold text-foreground text-sm">Upload or Capture Bill Photo</p>
                        <p className="text-xs text-muted-foreground">
                          Supports JPEG, PNG photos of physical supplier invoice
                        </p>
                        <Btn size="sm" className="mt-2 pointer-events-none">
                          Choose Bill Photo
                        </Btn>
                      </label>
                    )}
                  </div>

                  {/* OCR Extraction Assistant */}
                  <div className="flex flex-col justify-between rounded-2xl border border-border bg-card p-4 text-xs space-y-3">
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-primary font-bold">
                        <Sparkles className="size-4" />
                        <span>Smart Bill Reader Assistant</span>
                      </div>
                      <p className="text-muted-foreground">
                        Extracts header data, item columns (Crates, Pkt/Nos, Qty, LTR/KG, HSN, Amount) and Page 2 account summary from the bill.
                      </p>
                      <p className="text-muted-foreground text-[11px]">
                        You can also switch to <span className="font-bold text-foreground">Manual Entry</span> above to enter invoices without scanning.
                      </p>
                    </div>

                    {import.meta.env.DEV && (
                      <div className="space-y-2 rounded-xl bg-muted/40 p-3 border border-dashed border-border">
                        <p className="font-bold text-foreground">One-Click Test Invoice (Dev Only)</p>
                        <p className="text-muted-foreground text-[11px]">
                          Pre-populate reference tax invoice UP/20989/26-27 (Sri Vethaa Dairy) for development testing.
                        </p>
                        <Btn size="sm" variant="soft" onClick={handleLoadReferenceBill} className="w-full gap-1.5 font-bold">
                          <Sparkles className="size-4" /> Load Sri Vethaa Reference Bill (17 Items)
                        </Btn>
                      </div>
                    )}

                    <div className="border-t border-border pt-2 flex items-center justify-between text-[11px] text-muted-foreground">
                      <span>Status: {ocrPerformed ? "Extraction Complete" : "Ready to scan"}</span>
                      {ocrPerformed && (
                        <span className="text-success font-bold flex items-center gap-1">
                          <CheckCircle2 className="size-3.5" /> Extracted successfully
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-4 rounded-2xl border border-border bg-card p-4">
                  <div className="flex items-center gap-2 text-primary font-bold text-sm">
                    <FileText className="size-4" />
                    <span>Manual Purchase Invoice Entry</span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Enter supplier invoice details directly. Uses the same product table, tax engine, physical count verification, payment settlement, and MySQL transaction pipeline as OCR.
                  </p>

                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    <Field label="Selected Supplier">
                      <Input
                        value={selectedSupplier?.name || ""}
                        readOnly
                        className="bg-muted/40 font-semibold"
                      />
                    </Field>
                    <Field label="Supplier GSTIN">
                      <Input
                        value={selectedSupplier?.gstin || ""}
                        readOnly
                        placeholder="Not set on supplier"
                        className="bg-muted/40 font-mono"
                      />
                    </Field>
                    <Field label="Supplier Invoice Number *">
                      <Input
                        value={billNo}
                        onChange={(e) => setBillNo(e.target.value)}
                        placeholder="e.g. INV-2026-001"
                        className="font-mono font-bold uppercase"
                      />
                    </Field>
                    <Field label="Invoice Date">
                      <Input
                        type="date"
                        value={invoiceDate}
                        onChange={(e) => setInvoiceDate(e.target.value)}
                      />
                    </Field>
                    <Field label="Purchase Reference / PO No">
                      <Input
                        value={poNumber}
                        onChange={(e) => setPoNumber(e.target.value)}
                        placeholder="Optional reference"
                      />
                    </Field>
                    <Field label="Supplier Address">
                      <Input
                        value={selectedSupplier?.address || billingAddress}
                        readOnly
                        className="bg-muted/40 text-xs"
                      />
                    </Field>
                    <Field label="Invoice Discount (₹)">
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        value={manualDiscount}
                        onChange={(e) => setManualDiscount(e.target.value)}
                        placeholder="0.00"
                      />
                    </Field>
                    <Field label="Round-off (₹)">
                      <Input
                        type="number"
                        step="0.01"
                        value={roundOff}
                        onChange={(e) => setRoundOff(e.target.value)}
                        placeholder="0.00"
                      />
                    </Field>
                    <Field label="Notes (Optional)">
                      <Input
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Delivery or invoice notes"
                      />
                    </Field>
                  </div>

                  <div className="rounded-xl bg-muted/30 p-3 text-xs flex flex-wrap items-center justify-between gap-2">
                    <span className="text-muted-foreground">
                      Tax Mode:{" "}
                      <span className="font-bold text-foreground">
                        {isInterState ? "Inter-State (IGST)" : "Intra-State (CGST + SGST)"}
                      </span>
                    </span>
                    <span className="text-muted-foreground">
                      Items Added: <span className="font-bold text-foreground">{draftItems.length}</span>
                    </span>
                  </div>
                </div>
              )}

              <div className="flex justify-between pt-2">
                <Btn variant="outline" onClick={() => setCurrentStep(2)} className="gap-2">
                  <ArrowLeft className="size-4" /> Back
                </Btn>
                <Btn
                  onClick={() => {
                    if (entryMode === "manual") {
                      if (!selectedSupplier) {
                        toast.error("Please select a supplier before continuing.");
                        return;
                      }
                      if (!billNo.trim()) {
                        toast.error("Please enter the supplier invoice number.");
                        return;
                      }
                      if (!invoiceDate) {
                        toast.error("Please select a valid invoice date.");
                        return;
                      }
                      const disc = Number(manualDiscount);
                      if (Number.isNaN(disc) || disc < 0) {
                        toast.error("Discount must be a valid non-negative number.");
                        return;
                      }
                      const ro = Number(roundOff);
                      if (Number.isNaN(ro)) {
                        toast.error("Round-off must be a valid number.");
                        return;
                      }
                    }
                    setCurrentStep(4);
                  }}
                  className="gap-2"
                >
                  {entryMode === "manual"
                    ? `Next: Add Products (${draftItems.length})`
                    : `Next: Verify Products (${draftItems.length})`}{" "}
                  <ArrowRight className="size-4" />
                </Btn>
              </div>
            </Card>
          )}

          {/* STEP 4: PRODUCTS TABLE & PACKAGING CONVERSION */}
          {currentStep === 4 && (
            <Card className="space-y-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-border/60 pb-3">
                <div>
                  <SectionTitle>Step 4: Purchase Product Table</SectionTitle>
                  <p className="text-xs text-muted-foreground">
                    Columns: Crates · Pkt/Nos · Total QTY (Pieces) · LTR/KG · HSN/SAC · GST % · Amount
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <Select
                    value={selectedAddProductId}
                    onChange={(e) => setSelectedAddProductId(e.target.value)}
                    className="text-xs max-w-[220px]"
                  >
                    <option value="">-- Add another product --</option>
                    {state.products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </Select>
                  <Btn size="sm" onClick={handleAddProduct} disabled={!selectedAddProductId}>
                    <Plus className="size-3.5" /> Add
                  </Btn>
                </div>
              </div>

              {draftItems.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground text-xs space-y-3">
                  <Layers className="size-8 mx-auto text-muted-foreground/50" />
                  <p>No products in the bill yet.</p>
                  <Btn size="sm" variant="outline" onClick={handleLoadReferenceBill}>
                    Load 17 Products from Sri Vethaa Bill
                  </Btn>
                </div>
              ) : (
                <div className="space-y-3">
                  {/* Desktop Table View */}
                  <div className="hidden lg:block overflow-x-auto rounded-xl border border-border">
                    <table className="w-full text-xs">
                      <thead className="bg-muted/70 text-muted-foreground font-bold border-b border-border">
                        <tr>
                          <th className="p-2.5 text-left w-10">S.No</th>
                          <th className="p-2.5 text-left">PARTICULARS</th>
                          <th className="p-2.5 text-center w-20">CRATES</th>
                          <th className="p-2.5 text-center w-20">PKT/NOS</th>
                          <th className="p-2.5 text-right w-24">QTY (NOS)</th>
                          <th className="p-2.5 text-right w-24">LTR/KG</th>
                          <th className="p-2.5 text-center w-24">HSN/SAC</th>
                          <th className="p-2.5 text-right w-24">PRICE (₹)</th>
                          <th className="p-2.5 text-center w-20">GST %</th>
                          <th className="p-2.5 text-right w-28">AMOUNT (₹)</th>
                          <th className="p-2.5 text-center w-10"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/60">
                        {draftItems.map((it, idx) => {
                          const prev = getPrevPrice(supplierId, it.productId);
                          const priceComp = compareSupplierPrice(it.rate, prev);

                          return (
                            <tr key={it.id} className="hover:bg-muted/20 transition">
                              <td className="p-2.5 text-muted-foreground text-center font-mono">{idx + 1}</td>
                              <td className="p-2.5">
                                <p className="font-bold text-foreground">{it.name}</p>
                                <div className="flex items-center gap-1.5 mt-0.5">
                                  {priceComp.isIncreased && (
                                    <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-danger">
                                      <TrendingUp className="size-3" /> Price Increased ({priceComp.badgeLabel})
                                    </span>
                                  )}
                                  {priceComp.isDecreased && (
                                    <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-success">
                                      <TrendingDown className="size-3" /> Price Decreased ({priceComp.badgeLabel})
                                    </span>
                                  )}
                                  <span className="text-[10px] text-muted-foreground">
                                    Pack: {it.piecesPerCrate} pcs/crate
                                  </span>
                                </div>
                              </td>
                              <td className="p-2.5 text-center">
                                <input
                                  type="number"
                                  min="0"
                                  value={it.crates}
                                  onChange={(e) => {
                                    const val = Number(e.target.value) || 0;
                                    setDraftItems((prevItems) =>
                                      prevItems.map((item) =>
                                        item.id === it.id ? recalculateItem(item, val, item.packets, item.rate) : item
                                      )
                                    );
                                  }}
                                  className="w-16 rounded border border-border bg-background p-1 text-center font-bold text-xs"
                                />
                              </td>
                              <td className="p-2.5 text-center">
                                <input
                                  type="number"
                                  min="0"
                                  value={it.packets}
                                  onChange={(e) => {
                                    const val = Number(e.target.value) || 0;
                                    setDraftItems((prevItems) =>
                                      prevItems.map((item) =>
                                        item.id === it.id ? recalculateItem(item, item.crates, val, item.rate) : item
                                      )
                                    );
                                  }}
                                  className="w-16 rounded border border-border bg-background p-1 text-center font-bold text-xs"
                                />
                              </td>
                              <td className="p-2.5 text-right font-black tabular-nums">{it.totalPieces}</td>
                              <td className="p-2.5 text-right font-mono tabular-nums">
                                {it.volumeOrWeight.toFixed(3)}
                              </td>
                              <td className="p-2.5 text-center font-mono text-[11px] text-muted-foreground">
                                {it.hsnCode}
                              </td>
                              <td className="p-2.5 text-right">
                                <input
                                  type="number"
                                  step="0.01"
                                  value={it.rate}
                                  onChange={(e) => {
                                    const val = Number(e.target.value) || 0;
                                    setDraftItems((prevItems) =>
                                      prevItems.map((item) =>
                                        item.id === it.id ? recalculateItem(item, item.crates, item.packets, val) : item
                                      )
                                    );
                                  }}
                                  className="w-20 rounded border border-border bg-background p-1 text-right font-bold text-xs"
                                />
                              </td>
                              <td className="p-2.5 text-center font-bold">{it.gstRate}%</td>
                              <td className="p-2.5 text-right font-black tabular-nums">{money(it.taxableAmount)}</td>
                              <td className="p-2.5 text-center">
                                <button
                                  onClick={() => handleRemoveProduct(it.id)}
                                  className="text-muted-foreground hover:text-danger p-1"
                                >
                                  <Trash2 className="size-3.5" />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot className="bg-muted/80 font-black border-t-2 border-border text-foreground">
                        <tr>
                          <td colSpan={2} className="p-2.5 text-left uppercase">
                            TOTAL
                          </td>
                          <td className="p-2.5 text-center">{invoiceTotals.cratesTotal}</td>
                          <td className="p-2.5 text-center">{invoiceTotals.packetsTotal}</td>
                          <td className="p-2.5 text-right">{invoiceTotals.piecesTotal}</td>
                          <td className="p-2.5 text-right">{invoiceTotals.volumeWeightTotal.toFixed(3)}</td>
                          <td colSpan={3} className="p-2.5 text-right text-xs text-muted-foreground">
                            Subtotal:
                          </td>
                          <td className="p-2.5 text-right text-sm">{money(invoiceTotals.subtotal)}</td>
                          <td></td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>

                  {/* Mobile Product Cards */}
                  <div className="lg:hidden space-y-3">
                    {draftItems.map((it, idx) => {
                      const prev = getPrevPrice(supplierId, it.productId);
                      const priceComp = compareSupplierPrice(it.rate, prev);

                      return (
                        <Card key={it.id} className="p-3 space-y-2 text-xs">
                          <div className="flex items-start justify-between">
                            <div>
                              <span className="font-bold text-foreground text-sm">
                                {idx + 1}. {it.name}
                              </span>
                              <p className="text-muted-foreground text-[11px]">
                                HSN: {it.hsnCode} · GST: {it.gstRate}% · {it.piecesPerCrate} pcs/crate
                              </p>
                            </div>
                            <button
                              onClick={() => handleRemoveProduct(it.id)}
                              className="text-muted-foreground hover:text-danger p-1"
                            >
                              <Trash2 className="size-4" />
                            </button>
                          </div>

                          {priceComp.isIncreased && (
                            <div className="flex items-center gap-1 text-[10px] font-bold text-danger bg-danger/10 p-1.5 rounded-lg">
                              <TrendingUp className="size-3" /> Price Increased: {priceComp.badgeLabel}
                            </div>
                          )}
                          {priceComp.isDecreased && (
                            <div className="flex items-center gap-1 text-[10px] font-bold text-success bg-success/10 p-1.5 rounded-lg">
                              <TrendingDown className="size-3" /> Price Decreased: {priceComp.badgeLabel}
                            </div>
                          )}

                          <div className="grid grid-cols-2 gap-2 bg-muted/40 p-2 rounded-xl text-center">
                            <div>
                              <span className="text-[10px] text-muted-foreground block">Crates</span>
                              <input
                                type="number"
                                min="0"
                                value={it.crates}
                                onChange={(e) => {
                                  const val = Number(e.target.value) || 0;
                                  setDraftItems((prevItems) =>
                                    prevItems.map((item) =>
                                      item.id === it.id ? recalculateItem(item, val, item.packets, item.rate) : item
                                    )
                                  );
                                }}
                                className="w-16 rounded border border-border bg-background p-1 text-center font-bold text-xs"
                              />
                            </div>
                            <div>
                              <span className="text-[10px] text-muted-foreground block">Packets</span>
                              <input
                                type="number"
                                min="0"
                                value={it.packets}
                                onChange={(e) => {
                                  const val = Number(e.target.value) || 0;
                                  setDraftItems((prevItems) =>
                                    prevItems.map((item) =>
                                      item.id === it.id ? recalculateItem(item, item.crates, val, item.rate) : item
                                    )
                                  );
                                }}
                                className="w-16 rounded border border-border bg-background p-1 text-center font-bold text-xs"
                              />
                            </div>
                          </div>

                          <div className="flex items-center justify-between pt-1">
                            <div>
                              <span className="text-muted-foreground text-[11px]">Total Pieces: </span>
                              <strong className="text-foreground">{it.totalPieces}</strong>
                              <span className="text-muted-foreground text-[11px]"> ({it.volumeOrWeight} {it.unitLabel})</span>
                            </div>
                            <div>
                              <span className="text-muted-foreground text-[11px]">Amount: </span>
                              <strong className="text-foreground text-sm">{money(it.taxableAmount)}</strong>
                            </div>
                          </div>
                        </Card>
                      );
                    })}

                    <Card className="bg-primary/5 border-primary/20 p-3 space-y-1 text-xs">
                      <Row left="Total Crates" right={invoiceTotals.cratesTotal} />
                      <Row left="Total Packets" right={invoiceTotals.packetsTotal} />
                      <Row left="Total Pieces (Qty Nos)" right={invoiceTotals.piecesTotal} strong />
                      <Row left="Total Volume / Weight" right={`${invoiceTotals.volumeWeightTotal.toFixed(3)} L/KG`} />
                      <Row left="Product Subtotal" right={money(invoiceTotals.subtotal)} strong className="text-sm" />
                    </Card>
                  </div>
                </div>
              )}

              <div className="flex justify-between pt-2">
                <Btn variant="outline" onClick={() => setCurrentStep(3)} className="gap-2">
                  <ArrowLeft className="size-4" /> Back
                </Btn>
                <Btn onClick={() => setCurrentStep(5)} className="gap-2">
                  Next: Page 2 Account Summary <ArrowRight className="size-4" />
                </Btn>
              </div>
            </Card>
          )}

          {/* STEP 5: PAGE 2 ACCOUNT SUMMARY & GST */}
          {currentStep === 5 && (
            <Card className="space-y-4">
              <div>
                <SectionTitle>Step 5: GST Breakdown & Page 2 Account Ledger</SectionTitle>
                <p className="text-xs text-muted-foreground">
                  Financial details from page 2 of the supplier bill (preserved separately from physical inventory)
                </p>
              </div>

              {/* GST Summary Card */}
              <div className="rounded-2xl border border-border bg-muted/20 p-4 space-y-2 text-xs">
                <p className="font-bold text-foreground text-sm border-b border-border/60 pb-1.5">
                  Tax Calculation Breakdown ({isInterState ? "Inter-State IGST" : "Intra-State CGST + SGST"})
                </p>

                <Row left="Product Subtotal" right={money(invoiceTotals.subtotal)} />
                <Row left="Taxable Amount (5% Slab)" right={money(invoiceTotals.taxable5PercentTotal)} />
                {isInterState ? (
                  <Row left="IGST Amount" right={money(invoiceTotals.igstTotal)} className="text-primary font-bold" />
                ) : (
                  <>
                    <Row left="CGST (2.5%)" right={money(invoiceTotals.cgstTotal)} className="text-primary" />
                    <Row left="SGST (2.5%)" right={money(invoiceTotals.sgstTotal)} className="text-primary" />
                  </>
                )}
                <div className="flex items-center justify-between py-1">
                  <span className="text-muted-foreground">Round Off (R. Off):</span>
                  <input
                    type="number"
                    step="0.01"
                    value={roundOff}
                    onChange={(e) => setRoundOff(e.target.value)}
                    className="w-20 rounded border border-border bg-background p-1 text-right font-bold text-xs"
                  />
                </div>
                <div className="border-t-2 border-border pt-2">
                  <Row left="Invoice Grand Total" right={money(invoiceTotals.grandTotal)} strong className="text-base text-foreground" />
                </div>
              </div>

              {/* Page 2 Account Ledger Fields */}
              <div className="space-y-3 rounded-2xl border border-border p-4">
                <p className="font-bold text-foreground text-xs uppercase tracking-wide">
                  Page 2 Supplier Settlement Information (Account Ledger Only)
                </p>

                <div className="grid gap-3 sm:grid-cols-4">
                  <Field label="Opening Balance (₹)">
                    <Input
                      value={accountOpBalance}
                      onChange={(e) => setAccountOpBalance(e.target.value)}
                      placeholder="e.g. 32568.27"
                    />
                  </Field>
                  <Field label="Sales (₹)">
                    <Input
                      value={accountSales}
                      onChange={(e) => setAccountSales(e.target.value)}
                      placeholder="e.g. 61807.00"
                    />
                  </Field>
                  <Field label="Closing Balance (₹)">
                    <Input
                      value={accountClBalance}
                      onChange={(e) => setAccountClBalance(e.target.value)}
                      placeholder="e.g. 94375.27"
                    />
                  </Field>
                  <Field label="Loan Balance (₹)">
                    <Input
                      value={accountLoanBalance}
                      onChange={(e) => setAccountLoanBalance(e.target.value)}
                      placeholder="0.00"
                    />
                  </Field>
                </div>

                <div className="grid gap-3 sm:grid-cols-4">
                  <Field label="Last Receipt Date">
                    <Input
                      type="date"
                      value={accountLastRecDate}
                      onChange={(e) => setAccountLastRecDate(e.target.value)}
                    />
                  </Field>
                  <Field label="Last Receipt Amount (₹)">
                    <Input
                      value={accountLastRecAmount}
                      onChange={(e) => setAccountLastRecAmount(e.target.value)}
                      placeholder="e.g. 47130.00"
                    />
                  </Field>
                  <Field label="Last Crate Date">
                    <Input
                      type="date"
                      value={accountLastCrateDate}
                      onChange={(e) => setAccountLastCrateDate(e.target.value)}
                    />
                  </Field>
                  <Field label="Last Crate Nos">
                    <Input
                      value={accountLastCrateNos}
                      onChange={(e) => setAccountLastCrateNos(e.target.value)}
                      placeholder="e.g. 82"
                    />
                  </Field>
                </div>
              </div>

              <div className="flex justify-between pt-2">
                <Btn variant="outline" onClick={() => setCurrentStep(4)} className="gap-2">
                  <ArrowLeft className="size-4" /> Back
                </Btn>
                <Btn onClick={() => setCurrentStep(6)} className="gap-2">
                  Next: Physical Stock Count <ArrowRight className="size-4" />
                </Btn>
              </div>
            </Card>
          )}

          {/* STEP 6: PHYSICAL STOCK VERIFICATION */}
          {currentStep === 6 && (
            <Card className="space-y-4">
              <div>
                <SectionTitle>Step 6: Physical Stock Verification (Mandatory)</SectionTitle>
                <p className="text-xs text-muted-foreground">
                  Verify expected quantities from bill against actual physically counted units in the godown.
                </p>
              </div>

              {discrepancyStats.hasDiscrepancy && (
                <div className="rounded-2xl border border-warning/40 bg-warning/10 p-4 space-y-2 text-xs">
                  <div className="flex items-center gap-2 text-warning font-bold text-sm">
                    <AlertTriangle className="size-5 shrink-0" />
                    <span>Quantity Discrepancy Detected!</span>
                  </div>
                  <p className="text-foreground">
                    Physical count differs from the supplier invoice by:{" "}
                    <strong>{discrepancyStats.totalPiecesDiff} pieces</strong> ({discrepancyStats.totalVolumeDiff} L/KG).
                  </p>

                  <div className="pt-2">
                    <Field label="Select Discrepancy Action">
                      <Select
                        value={discrepancyAction}
                        onChange={(e) => setDiscrepancyAction(e.target.value as any)}
                        className="font-bold text-xs"
                      >
                        <option value="ACCEPT_SHORTAGE">Accept Shortage (Inward physically received count only)</option>
                        <option value="RECORD_SUPPLIER_DISCREPANCY">Record Supplier Discrepancy (Credit note pending)</option>
                        <option value="KEEP_INVOICE_RECORD_SHORTAGE">Keep Invoice Total & Record Internal Godown Shortage</option>
                        <option value="CORRECT_QUANTITY">Correct Purchase Quantity to Match Bill</option>
                      </Select>
                    </Field>
                  </div>

                  <Field label="Discrepancy Notes / Remarks">
                    <Input
                      value={discrepancyNotes}
                      onChange={(e) => setDiscrepancyNotes(e.target.value)}
                      placeholder="e.g. 2 packets damaged in transit, recorded with delivery driver"
                    />
                  </Field>
                </div>
              )}

              {/* Physical Count Verification Table */}
              <div className="overflow-x-auto rounded-xl border border-border">
                <table className="w-full text-xs">
                  <thead className="bg-muted/70 text-muted-foreground font-bold border-b border-border">
                    <tr>
                      <th className="p-2.5 text-left">Product</th>
                      <th className="p-2.5 text-center">Billed (Crates / Pkts)</th>
                      <th className="p-2.5 text-right">Billed Qty</th>
                      <th className="p-2.5 text-center">Physical Count (Crates / Pkts)</th>
                      <th className="p-2.5 text-right">Actual Qty</th>
                      <th className="p-2.5 text-right">Difference</th>
                      <th className="p-2.5 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {draftItems.map((it) => {
                      const diff = it.actualPieces - it.totalPieces;
                      const isMatch = diff === 0;

                      return (
                        <tr key={it.id} className={!isMatch ? "bg-warning/5" : ""}>
                          <td className="p-2.5 font-bold text-foreground">{it.name}</td>
                          <td className="p-2.5 text-center text-muted-foreground">
                            {it.crates}c / {it.packets}p
                          </td>
                          <td className="p-2.5 text-right font-mono">{it.totalPieces}</td>
                          <td className="p-2.5 text-center">
                            <div className="flex items-center justify-center gap-1">
                              <input
                                type="number"
                                min="0"
                                value={it.actualCrates}
                                onChange={(e) => {
                                  const val = Number(e.target.value) || 0;
                                  const newPieces = val * it.piecesPerCrate + it.actualPackets;
                                  const factor = it.unitVolume || it.unitWeight || 1;
                                  setDraftItems((prevItems) =>
                                    prevItems.map((item) =>
                                      item.id === it.id
                                        ? {
                                            ...item,
                                            actualCrates: val,
                                            actualPieces: newPieces,
                                            actualVolumeWeight: Math.round(newPieces * factor * 1000) / 1000,
                                          }
                                        : item
                                    )
                                  );
                                }}
                                className="w-14 rounded border border-border bg-background p-1 text-center font-bold text-xs"
                              />
                              <span>c</span>
                              <input
                                type="number"
                                min="0"
                                value={it.actualPackets}
                                onChange={(e) => {
                                  const val = Number(e.target.value) || 0;
                                  const newPieces = it.actualCrates * it.piecesPerCrate + val;
                                  const factor = it.unitVolume || it.unitWeight || 1;
                                  setDraftItems((prevItems) =>
                                    prevItems.map((item) =>
                                      item.id === it.id
                                        ? {
                                            ...item,
                                            actualPackets: val,
                                            actualPieces: newPieces,
                                            actualVolumeWeight: Math.round(newPieces * factor * 1000) / 1000,
                                          }
                                        : item
                                    )
                                  );
                                }}
                                className="w-14 rounded border border-border bg-background p-1 text-center font-bold text-xs"
                              />
                              <span>p</span>
                            </div>
                          </td>
                          <td className="p-2.5 text-right font-black tabular-nums">{it.actualPieces}</td>
                          <td
                            className={`p-2.5 text-right font-black tabular-nums ${
                              diff === 0 ? "text-muted-foreground" : diff < 0 ? "text-danger" : "text-success"
                            }`}
                          >
                            {diff > 0 ? `+${diff}` : diff}
                          </td>
                          <td className="p-2.5 text-center">
                            <Pill tone={diff === 0 ? "success" : diff < 0 ? "danger" : "warning"}>
                              {diff === 0 ? "Matched" : diff < 0 ? "Shortage" : "Excess"}
                            </Pill>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-between pt-2">
                <Btn variant="outline" onClick={() => setCurrentStep(5)} className="gap-2">
                  <ArrowLeft className="size-4" /> Back
                </Btn>
                <Btn onClick={() => setCurrentStep(7)} className="gap-2">
                  Next: Payment Details <ArrowRight className="size-4" />
                </Btn>
              </div>
            </Card>
          )}

          {/* STEP 7: PAYMENT */}
          {currentStep === 7 && (
            <Card className="space-y-4">
              <SectionTitle>Step 7: Supplier Payment</SectionTitle>

              <div className="rounded-2xl border border-border bg-muted/20 p-4 space-y-2 text-xs">
                <Row left="Supplier" right={selectedSupplier?.name} strong />
                <Row left="Invoice Grand Total" right={money(invoiceTotals.grandTotal)} strong className="text-base" />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Amount Paid Now (₹)">
                  <Input
                    type="number"
                    step="0.01"
                    value={paidAmount}
                    onChange={(e) => setPaidAmount(e.target.value)}
                    placeholder="0.00"
                    className="font-bold text-base"
                  />
                  <div className="flex items-center gap-2 mt-1.5">
                    <Btn size="sm" variant="outline" onClick={() => setPaidAmount("0")} className="text-[11px] py-1">
                      Pay Nothing (Credit)
                    </Btn>
                    <Btn
                      size="sm"
                      variant="outline"
                      onClick={() => setPaidAmount(String(invoiceTotals.grandTotal))}
                      className="text-[11px] py-1"
                    >
                      Pay Full Amount
                    </Btn>
                  </div>
                </Field>

                <Field label="Payment Mode">
                  <Select
                    value={paymentMode}
                    onChange={(e) => setPaymentMode(e.target.value as any)}
                  >
                    <option value="cash">Cash in Hand</option>
                    <option value="upi">UPI / Online</option>
                    <option value="bank">Bank Transfer / NEFT</option>
                    <option value="other">Cheque / Other</option>
                  </Select>
                </Field>
              </div>

              <div className="rounded-2xl border border-border/80 bg-muted/30 p-4 space-y-2 text-xs">
                <Row left="Cash Outflow (Reduces Cash)" right={money(numPaid)} className="font-bold text-danger" />
                <Row
                  left="Supplier Payable (Adds to Outstanding)"
                  right={money(numPending)}
                  className="font-bold text-warning text-sm"
                />
                <p className="text-[11px] text-muted-foreground pt-1 border-t border-border/50">
                  Note: The purchase invoice only reduces cash flow for the actual amount paid now. Unpaid amounts are added to supplier payable.
                </p>
              </div>

              <div className="flex justify-between pt-2">
                <Btn variant="outline" onClick={() => setCurrentStep(6)} className="gap-2">
                  <ArrowLeft className="size-4" /> Back
                </Btn>
                <Btn onClick={() => setCurrentStep(8)} className="gap-2">
                  Next: Final Confirmation <ArrowRight className="size-4" />
                </Btn>
              </div>
            </Card>
          )}

          {/* STEP 8: CONFIRM PURCHASE */}
          {currentStep === 8 && (
            <Card className="space-y-4">
              <SectionTitle>Step 8: Review & Confirm Purchase</SectionTitle>

              <div className="rounded-2xl border border-primary/30 bg-primary/5 p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-foreground text-sm">Invoice Summary: {billNo}</span>
                  <Pill tone="primary">{session}</Pill>
                </div>
                <Row left="Supplier" right={selectedSupplier?.name} />
                <Row left="Date" right={invoiceDate} />
                <Row left="Route" right={`${route} (${subRoute})`} />
                <Row left="Total Packaging" right={`${invoiceTotals.cratesTotal} Crates · ${invoiceTotals.packetsTotal} Loose Packets`} />
                <Row left="Total Stock Units" right={`${invoiceTotals.piecesTotal} Pieces (${invoiceTotals.volumeWeightTotal} L/KG)`} strong />
                <Row left="Product Subtotal" right={money(invoiceTotals.subtotal)} />
                <Row left="GST Total" right={money(invoiceTotals.taxTotal)} />
                <Row left="Round Off" right={money(invoiceTotals.roundOff)} />
                <div className="border-t border-border pt-2">
                  <Row left="Grand Total" right={money(invoiceTotals.grandTotal)} strong className="text-base text-foreground" />
                  <Row left="Paid Now" right={money(numPaid)} className="text-danger font-bold" />
                  <Row left="Pending Payable" right={money(numPending)} className="text-warning font-bold" />
                </div>
              </div>

              {discrepancyStats.hasDiscrepancy && (
                <div className="flex items-center gap-2 rounded-xl bg-warning/10 p-3 text-xs text-warning">
                  <AlertTriangle className="size-4 shrink-0" />
                  <span>
                    Shortage/Discrepancy recorded: Action chosen is <strong>{discrepancyAction}</strong>.
                  </span>
                </div>
              )}

              <div className="flex justify-between pt-2">
                <Btn variant="outline" onClick={() => setCurrentStep(7)} className="gap-2">
                  <ArrowLeft className="size-4" /> Back
                </Btn>
                <Btn variant="primary" onClick={validateAndConfirm} className="gap-2 font-black">
                  <PackageCheck className="size-4" /> Confirm & Inward Stock to Godown
                </Btn>
              </div>
            </Card>
          )}
        </div>
      ) : (
        /* TAB 2: PURCHASE HISTORY & LIST */
        <div className="space-y-4">
          <Card className="space-y-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1 max-w-sm">
                <Search className="size-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search invoice no, supplier, product..."
                  className="pl-9 text-xs"
                />
              </div>

              <div className="flex items-center gap-2">
                <Select
                  value={filterSupplier}
                  onChange={(e) => setFilterSupplier(e.target.value)}
                  className="text-xs"
                >
                  <option value="">All Suppliers</option>
                  {state.suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </Select>

                <Select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="text-xs"
                >
                  <option value="">All Statuses</option>
                  <option value="CONFIRMED">CONFIRMED</option>
                  <option value="CANCELLED">CANCELLED</option>
                  <option value="DRAFT">DRAFT</option>
                </Select>
              </div>
            </div>

            {filteredPurchases.length === 0 ? (
              <div className="text-center py-10 text-xs text-muted-foreground">
                No purchase invoices found matching your filters.
              </div>
            ) : (
              <div className="space-y-2">
                {filteredPurchases.map((p) => {
                  const isCancelled = p.status === "CANCELLED";
                  const totalPieces = p.piecesTotal || p.items.reduce((acc, it) => acc + (it.billQty || 0), 0);

                  return (
                    <div
                      key={p.id}
                      className={`flex flex-col gap-2 rounded-xl border border-border p-3 sm:flex-row sm:items-center sm:justify-between transition hover:border-primary/40 ${
                        isCancelled ? "opacity-60 bg-muted/20" : "bg-card"
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-foreground text-sm">{p.billNo}</span>
                          <Pill tone={isCancelled ? "danger" : "success"}>
                            {p.status || "CONFIRMED"}
                          </Pill>
                          <span className="text-[10px] text-muted-foreground font-mono">
                            {p.session || "MORNING"}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {p.supplier} · {p.date} · {p.route || "Main Route"}
                        </p>
                        <p className="text-[11px] text-muted-foreground mt-0.5">
                          {p.items.length} items · {totalPieces} pieces · {p.volumeWeightTotal || 0} L/KG
                        </p>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-3 pt-2 sm:pt-0 border-t sm:border-t-0 border-border/40">
                        <div className="text-left sm:text-right">
                          <span className="font-black text-foreground text-sm block">
                            {money(p.total)}
                          </span>
                          <span className="text-[10px] text-muted-foreground">
                            Paid: {money(p.paidAmount || 0)} · Due: {money(p.pendingAmount || 0)}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <Btn
                            size="sm"
                            variant="outline"
                            onClick={() => setSelectedPurchaseDetail(p)}
                            className="gap-1 text-xs"
                          >
                            <Eye className="size-3.5" /> View
                          </Btn>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* PURCHASE DETAIL MODAL */}
      <Modal
        open={!!selectedPurchaseDetail}
        onClose={() => setSelectedPurchaseDetail(null)}
        title={`Purchase Invoice: ${selectedPurchaseDetail?.billNo}`}
        footer={
          <div className="flex items-center justify-between w-full">
            <div>
              {selectedPurchaseDetail?.status === "CONFIRMED" && (
                <Btn
                  variant="outline"
                  onClick={() => handleCancelConfirmedPurchase(selectedPurchaseDetail)}
                  className="gap-1 text-danger border-danger/30 hover:bg-danger/10"
                >
                  <XCircle className="size-4" /> Cancel Purchase
                </Btn>
              )}
            </div>
            <Btn variant="primary" onClick={() => setSelectedPurchaseDetail(null)}>
              Close
            </Btn>
          </div>
        }
      >
        {selectedPurchaseDetail && (
          <div className="space-y-4 text-xs max-h-[70vh] overflow-y-auto pr-1">
            <div className="flex items-center justify-between border-b border-border pb-2">
              <div>
                <p className="font-bold text-foreground text-sm">{selectedPurchaseDetail.supplier}</p>
                <p className="text-muted-foreground text-[11px]">
                  Date: {selectedPurchaseDetail.date} · Route: {selectedPurchaseDetail.route || "Local"}
                </p>
              </div>
              <Pill tone={selectedPurchaseDetail.status === "CANCELLED" ? "danger" : "success"}>
                {selectedPurchaseDetail.status || "CONFIRMED"}
              </Pill>
            </div>

            {selectedPurchaseDetail.billPhoto && (
              <div>
                <span className="font-bold text-foreground block mb-1">Attached Bill Photo:</span>
                <div
                  className="max-h-40 overflow-hidden rounded-xl border border-border cursor-pointer"
                  onClick={() => setFullPhotoModal(selectedPurchaseDetail.billPhoto || null)}
                >
                  <img
                    src={selectedPurchaseDetail.billPhoto}
                    alt="Invoice Preview"
                    className="w-full object-cover"
                  />
                </div>
              </div>
            )}

            <div>
              <span className="font-bold text-foreground block mb-1.5">Inward Products:</span>
              <div className="rounded-xl border border-border overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-muted/70 text-muted-foreground font-bold border-b border-border">
                    <tr>
                      <th className="p-2 text-left">Product</th>
                      <th className="p-2 text-center">Crates</th>
                      <th className="p-2 text-center">Packets</th>
                      <th className="p-2 text-right">Qty</th>
                      <th className="p-2 text-right">Price</th>
                      <th className="p-2 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {selectedPurchaseDetail.items.map((it, idx) => {
                      const prod = state.products.find((p) => p.id === it.productId);
                      return (
                        <tr key={idx}>
                          <td className="p-2 font-bold text-foreground">{prod?.name || it.productId}</td>
                          <td className="p-2 text-center text-muted-foreground">{it.crateQuantity ?? "—"}</td>
                          <td className="p-2 text-center text-muted-foreground">{it.packetQuantity ?? "—"}</td>
                          <td className="p-2 text-right font-mono">{it.billQty}</td>
                          <td className="p-2 text-right font-mono">{money(it.rate)}</td>
                          <td className="p-2 text-right font-black">{money(it.lineTotal || it.billQty * it.rate)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-xl border border-border bg-muted/20 p-3 space-y-1">
              <Row left="Invoice Total" right={money(selectedPurchaseDetail.total)} strong />
              <Row left="Paid Amount" right={money(selectedPurchaseDetail.paidAmount || 0)} />
              <Row left="Pending to Supplier" right={money(selectedPurchaseDetail.pendingAmount || 0)} className="text-warning font-bold" />
              <Row left="Payment Status" right={(selectedPurchaseDetail.paymentStatus || "pending").toUpperCase()} />
            </div>

            {selectedPurchaseDetail.accountOpBalance !== undefined && (
              <div className="rounded-xl border border-border p-3 space-y-1 text-[11px] text-muted-foreground">
                <p className="font-bold text-foreground">Page 2 Account Ledger:</p>
                <div className="grid grid-cols-2 gap-1">
                  <span>Op. Balance: {money(selectedPurchaseDetail.accountOpBalance || 0)}</span>
                  <span>Cl. Balance: {money(selectedPurchaseDetail.accountClBalance || 0)}</span>
                  <span>Last Receipt: {money(selectedPurchaseDetail.accountLastRecAmount || 0)}</span>
                  <span>Last Crates: {selectedPurchaseDetail.accountLastCrateNos || 0}</span>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* FULL PHOTO VIEWER MODAL */}
      <Modal
        open={!!fullPhotoModal}
        onClose={() => setFullPhotoModal(null)}
        title="Purchase Invoice Photo Viewer"
      >
        {fullPhotoModal && (
          <div className="flex justify-center p-2 max-h-[80vh] overflow-auto">
            <img src={fullPhotoModal} alt="Invoice Document" className="max-w-full rounded-xl shadow-lg" />
          </div>
        )}
      </Modal>
    </div>
  );
}
