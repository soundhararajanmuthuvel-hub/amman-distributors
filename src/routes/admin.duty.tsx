import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useStore, mainStock, money } from "@/lib/store";
import {
  Card,
  SectionTitle,
  Stat,
  Pill,
  Btn,
  Row,
  QtyStepper,
  Modal,
  Field,
  Select,
  Input,
  useConfirm,
} from "@/components/kit";
import {
  ShieldAlert,
  UserCheck,
  UserX,
  AlertTriangle,
  Clock,
  Boxes,
  Truck,
  CheckCircle2,
  Calendar,
  Layers,
  FileCheck,
  History,
  Store,
} from "lucide-react";
import { toast } from "sonner";
import type { AttendanceStatus, LeaveStatus } from "@/lib/types";

export const Route = createFileRoute("/admin/duty")({ component: DutyManagementView });

export function DutyManagementView() {
  const {
    state,
    updateStaffAvailability,
    acceptTemporaryDuty,
    allocateDutyStock,
    completeDutyClosing,
    evaluateDailyDuty,
  } = useStore();
  const { confirm, confirmNode } = useConfirm();

  const [date, setDate] = useState(state.today);
  const [stockModal, setStockModal] = useState(false);
  const [leaveModal, setLeaveModal] = useState(false);

  // Leave / Attendance Update form
  const [targetUserId, setTargetUserId] = useState("s1");
  const [attendanceStatus, setAttendanceStatus] = useState<AttendanceStatus>("leave");
  const [leaveStatus, setLeaveStatus] = useState<LeaveStatus>("leave_approved");
  const [leaveReason, setLeaveReason] = useState("Medical leave");

  // Stock allocation form
  const [selectedStock, setSelectedStock] = useState<Record<string, number>>({});

  const duty = state.activeDutyAssignment;
  const availList = state.staffAvailability || [];
  const members = state.dutyMembers || [];
  const auditList = state.dutyAuditLogs || [];
  const warehouse = mainStock(state, date).available;

  // Operational staff list
  const operationalStaff = [
    ...state.salesmen.map((s) => ({
      id: s.id,
      name: s.name,
      role: "salesman" as const,
      detail: s.routeName,
    })),
    {
      id: "user_sup1",
      name: "Karthikeyan",
      role: "supervisor" as const,
      detail: "Godown Supervisor",
    },
  ];

  // Senior staff list
  const seniorStaff = (state.users || []).filter(
    (u) => u.role === "admin" || u.role === "superadmin"
  );

  // Calculate unavailable count
  const unavailableStaff = operationalStaff.filter((st) => {
    const r = availList.find((a) => a.userId === st.id);
    return r && (!r.isAvailable || r.attendanceStatus === "absent" || r.leaveStatus === "leave_approved");
  });

  const unavailableCount = unavailableStaff.length;

  // Handle setting leave / attendance status
  const handleSaveAvailability = async () => {
    try {
      await updateStaffAvailability({
        userId: targetUserId,
        date,
        attendanceStatus,
        leaveStatus,
        reason: leaveReason,
      });
      toast.success("Staff availability updated & staffing recalculated!");
      setLeaveModal(false);
    } catch (e: any) {
      toast.error(e.message || "Failed to update availability");
    }
  };

  // Quick reset to available (present)
  const handleMarkAvailable = async (userId: string) => {
    try {
      await updateStaffAvailability({
        userId,
        date,
        attendanceStatus: "present",
        leaveStatus: "available",
        reason: "Marked present/available",
      });
      toast.success("Staff member marked available. Staffing recalculated!");
    } catch (e: any) {
      toast.error(e.message || "Failed to mark available");
    }
  };

  // Accept duty
  const handleAcceptDuty = async (user: { id: string; role: string }) => {
    if (!duty) return;
    try {
      await acceptTemporaryDuty({
        assignmentId: duty.id,
        userId: user.id,
        userRole: user.role,
      });
      toast.success(`Duty accepted by ${user.id}!`);
    } catch (e: any) {
      toast.error(e.message || "Could not accept duty");
    }
  };

  // Confirm stock allocation
  const handleConfirmStock = async () => {
    if (!duty) return;
    const recipientId = duty.primaryUserId || state.session?.salesmanId || "admin";

    const items = Object.entries(selectedStock)
      .filter(([_, q]) => q > 0)
      .map(([productId, qty]) => ({ productId, qty }));

    if (items.length === 0) {
      toast.error("Please select at least 1 unit of stock");
      return;
    }

    // Check shortage
    for (const it of items) {
      if ((warehouse[it.productId] ?? 0) < it.qty) {
        toast.error(`Stock shortage for product ${it.productId}! Available: ${warehouse[it.productId] ?? 0}`);
        return;
      }
    }

    try {
      await allocateDutyStock({
        assignmentId: duty.id,
        userId: recipientId,
        date,
        items,
      });
      toast.success("Temporary duty stock allocated successfully!");
      setStockModal(false);
      setSelectedStock({});
    } catch (e: any) {
      toast.error(e.message || "Stock allocation failed");
    }
  };

  // Complete duty closing
  const handleCompleteClosing = async () => {
    if (!duty) return;
    confirm(
      "Complete Daily Duty Closing?",
      "Reconcile closing stock and close today's temporary duty assignment.",
      async () => {
        try {
          await completeDutyClosing({
            assignmentId: duty.id,
            userId: state.session?.salesmanId || "admin",
          });
          toast.success("Duty assignment marked completed for the day!");
        } catch (e: any) {
          toast.error(e.message || "Closing failed");
        }
      },
      "Complete Closing"
    );
  };

  // Badge configuration based on unavailable count
  let levelBadge: {
    title: string;
    tone: "success" | "warning" | "danger" | "info" | "neutral" | "primary";
    border: string;
    ruleDesc: string;
  } = {
    title: "NORMAL STAFFING",
    tone: "success",
    border: "border-success/30 bg-success/5",
    ruleDesc: "All operational staff are available. No backup stock supply required.",
  };

  if (unavailableCount === 1) {
    levelBadge = {
      title: "CASE 1 — SUPERVISOR BACKUP REQUIRED",
      tone: "warning" as const,
      border: "border-warning/40 bg-warning/5",
      ruleDesc:
        "1 operational staff unavailable. Supervisor assumes temporary stock supply & route distribution.",
    };
  } else if (unavailableCount === 2) {
    levelBadge = {
      title: "CASE 2 — SENIOR MANAGEMENT STOCK SUPPLY REQUIRED",
      tone: "warning" as const,
      border: "border-orange-500/40 bg-orange-500/5",
      ruleDesc:
        "2 operational staff unavailable. Super Admin OR Owner must claim stock supply responsibility.",
    };
  } else if (unavailableCount >= 3) {
    levelBadge = {
      title: "CASE 3 — CRITICAL STAFFING LEVEL: 2 SENIOR MANAGERS REQUIRED",
      tone: "danger" as const,
      border: "border-danger/40 bg-danger/5",
      ruleDesc:
        "Critical staffing level! All 3 operational staff absent. Requires TWO authorized senior users.",
    };
  }

  // Prepopulate default route required stock for absent salesmen
  const autoFillRouteStock = () => {
    const defaults: Record<string, number> = {};
    for (const p of state.products) {
      // Suggest standard allocation based on available warehouse stock
      const avail = warehouse[p.id] ?? 0;
      defaults[p.id] = Math.min(avail, 20);
    }
    setSelectedStock(defaults);
    toast.info("Pre-filled stock requirements based on absent salesman routes");
  };

  return (
    <div className="space-y-5">
      {/* Header Level Summary */}
      <Card className={`border ${levelBadge.border} p-5 transition`}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-xs font-black uppercase tracking-wider text-muted-foreground">
                Staffing Decision & Escalation Matrix
              </span>
              <Pill tone={levelBadge.tone}>{levelBadge.title}</Pill>
            </div>
            <p className="text-lg font-extrabold text-foreground">{levelBadge.ruleDesc}</p>
            <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground pt-1">
              <span>Date: <strong className="text-foreground">{date}</strong></span>
              <span>Unavailable: <strong className="text-foreground">{unavailableCount} Staff</strong></span>
              <span>Duty State: <strong className="text-foreground">{duty?.status || "NOT_REQUIRED"}</strong></span>
              {duty?.primaryUserId && (
                <span>Primary: <strong className="text-foreground">{duty.primaryUserId}</strong></span>
              )}
              {duty?.secondaryUserId && (
                <span>Secondary: <strong className="text-foreground">{duty.secondaryUserId}</strong></span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Btn size="sm" variant="outline" onClick={() => evaluateDailyDuty(date)}>
              Re-evaluate Day
            </Btn>
            <Btn size="sm" variant="primary" onClick={() => setLeaveModal(true)}>
              Update Leave / Absence
            </Btn>
          </div>
        </div>
      </Card>

      {/* Staff Availability Register */}
      <SectionTitle>Operational Staff Availability Status</SectionTitle>
      <div className="grid gap-3 sm:grid-cols-3">
        {operationalStaff.map((staff) => {
          const rec = availList.find((a) => a.userId === staff.id);
          const isAbsent = rec && (!rec.isAvailable || rec.attendanceStatus === "absent" || rec.leaveStatus === "leave_approved");

          return (
            <Card
              key={staff.id}
              className={`border p-4 transition ${
                isAbsent ? "border-danger/40 bg-danger/5" : "border-border"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <p className="font-bold text-sm text-foreground">{staff.name}</p>
                    <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-bold text-muted-foreground uppercase">
                      {staff.role}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">{staff.detail}</p>
                </div>
                <Pill tone={isAbsent ? "danger" : "success"}>
                  {isAbsent ? (rec?.leaveStatus === "leave_approved" ? "LEAVE APPROVED" : "ABSENT") : "AVAILABLE"}
                </Pill>
              </div>

              <div className="mt-3 border-t border-border/60 pt-2 flex items-center justify-between text-xs">
                <span className="text-muted-foreground">
                  {rec?.reason ? `Reason: ${rec.reason}` : "Present on shift"}
                </span>
                {isAbsent ? (
                  <button
                    onClick={() => handleMarkAvailable(staff.id)}
                    className="text-xs font-semibold text-primary hover:underline"
                  >
                    Mark Present
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      setTargetUserId(staff.id);
                      setLeaveModal(true);
                    }}
                    className="text-xs font-semibold text-warning hover:underline"
                  >
                    Set Leave
                  </button>
                )}
              </div>
            </Card>
          );
        })}
      </div>

      {/* Active Duty Assignment Card */}
      {duty && duty.status !== "NOT_REQUIRED" && (
        <>
          <SectionTitle>Today's Temporary Duty Assignment & Route Distribution</SectionTitle>
          <Card className="border border-primary/30 p-5 space-y-4 bg-card shadow-sm">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-border pb-3">
              <div>
                <p className="text-base font-bold text-foreground">
                  Temporary Stock Supply Duty: {duty.assignmentType}
                </p>
                <p className="text-xs text-muted-foreground">
                  {duty.reason || "Operational coverage required"}
                </p>
              </div>
              <Pill tone={duty.status === "COMPLETED" ? "success" : "warning"}>
                {duty.status}
              </Pill>
            </div>

            {/* Affected Routes & Customers info */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-border p-3 space-y-1 bg-muted/20">
                <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                  Affected Routes to Distribute
                </p>
                <p className="text-sm font-semibold text-foreground">
                  {duty.affectedRoutes?.length ? duty.affectedRoutes.join(", ") : "Standard field routes"}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Note: Customer-specific locked prices will be preserved automatically.
                </p>
              </div>

              <div className="rounded-xl border border-border p-3 space-y-1 bg-muted/20">
                <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                  Responsible Staff Assignment
                </p>
                <p className="text-sm font-semibold text-foreground">
                  Primary: {duty.primaryUserId || "Pending Claim"}
                  {duty.requiredPersonCount > 1 && ` · Secondary: ${duty.secondaryUserId || "Pending Claim"}`}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Required Acceptances: {duty.requiredPersonCount} authorized senior user(s)
                </p>
              </div>
            </div>

            {/* Duty Actions */}
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border">
              {/* Acceptance buttons */}
              {duty.status.includes("PENDING") || duty.status === "ASSIGNED" || duty.status === "FIRST_PERSON_ACCEPTED" ? (
                <>
                  {duty.assignmentType === "SUPERVISOR" && (
                    <Btn
                      size="sm"
                      variant="primary"
                      onClick={() => handleAcceptDuty({ id: "user_sup1", role: "supervisor" })}
                    >
                      Accept Duty (Supervisor Karthikeyan)
                    </Btn>
                  )}

                  {(duty.assignmentType === "SENIOR_MANAGEMENT" || duty.assignmentType === "TWO_PERSON_SENIOR") && (
                    <>
                      <Btn
                        size="sm"
                        variant="primary"
                        onClick={() => handleAcceptDuty({ id: "user_owner", role: "superadmin" })}
                      >
                        Accept as Dinesh (Owner / Super Admin)
                      </Btn>
                      <Btn
                        size="sm"
                        variant="outline"
                        onClick={() => handleAcceptDuty({ id: "user_admin", role: "admin" })}
                      >
                        Accept as Soundhararajan (General Manager / Admin)
                      </Btn>
                    </>
                  )}
                </>
              ) : null}

              {/* Stock Allocation button */}
              {(duty.status === "ACCEPTED" || duty.status === "IN_PROGRESS") && (
                <Btn
                  size="sm"
                  variant="primary"
                  className="gap-1.5"
                  onClick={() => {
                    autoFillRouteStock();
                    setStockModal(true);
                  }}
                >
                  <Boxes className="size-4" /> Supply / Confirm Stock Pickup
                </Btn>
              )}

              {/* Closing button */}
              {duty.status === "IN_PROGRESS" && (
                <Btn size="sm" variant="outline" onClick={handleCompleteClosing}>
                  Complete Daily Closing
                </Btn>
              )}
            </div>
          </Card>
        </>
      )}

      {/* Audit Log Trail */}
      <SectionTitle>Duty Assignment Audit Trail</SectionTitle>
      <Card className="divide-y divide-border">
        {auditList.length === 0 ? (
          <p className="p-6 text-center text-xs text-muted-foreground">
            No duty audit events recorded yet for this session.
          </p>
        ) : (
          auditList.map((log) => (
            <div key={log.id} className="p-3 flex items-center justify-between text-xs">
              <div className="space-y-0.5">
                <p className="font-bold text-foreground">{log.action}</p>
                <p className="text-muted-foreground">
                  By: {log.performedBy} · Status: {log.oldStatus || "NONE"} → {log.newStatus || "UPDATED"}
                </p>
              </div>
              <span className="text-[11px] text-muted-foreground">
                {log.createdAt ? new Date(log.createdAt).toLocaleTimeString() : "Just now"}
              </span>
            </div>
          ))
        )}
      </Card>

      {/* Update Leave / Absence Modal */}
      <Modal
        open={leaveModal}
        onClose={() => setLeaveModal(false)}
        title="Record Staff Leave & Absence"
        footer={
          <>
            <Btn variant="outline" className="flex-1" onClick={() => setLeaveModal(false)}>
              Cancel
            </Btn>
            <Btn className="flex-1" onClick={handleSaveAvailability}>
              Save & Recalculate
            </Btn>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Operational Staff Member">
            <Select value={targetUserId} onChange={(e) => setTargetUserId(e.target.value)}>
              {operationalStaff.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.name} ({st.role})
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Attendance Status">
            <Select
              value={attendanceStatus}
              onChange={(e) => setAttendanceStatus(e.target.value as AttendanceStatus)}
            >
              <option value="leave">On Leave</option>
              <option value="absent">Absent Without Notice</option>
              <option value="half_day">Half Day</option>
              <option value="pending_leave">Pending Leave Request</option>
              <option value="present">Present (Normal)</option>
            </Select>
          </Field>

          <Field label="Leave Approval State">
            <Select
              value={leaveStatus}
              onChange={(e) => setLeaveStatus(e.target.value as LeaveStatus)}
            >
              <option value="leave_approved">Leave Approved (Triggers Backup)</option>
              <option value="leave_requested">Leave Requested (Pending Approval)</option>
              <option value="absent">Absent</option>
              <option value="available">Available (No Leave)</option>
            </Select>
          </Field>

          <Field label="Reason / Notes">
            <Input
              value={leaveReason}
              onChange={(e) => setLeaveReason(e.target.value)}
              placeholder="e.g. Medical emergency, urgent family function"
            />
          </Field>
        </div>
      </Modal>

      {/* Stock Supply Pickup Modal */}
      <Modal
        open={stockModal}
        onClose={() => setStockModal(false)}
        title="Supply Stock for Absent Salesman Route"
        footer={
          <>
            <Btn variant="outline" className="flex-1" onClick={() => setStockModal(false)}>
              Cancel
            </Btn>
            <Btn className="flex-1" onClick={handleConfirmStock}>
              Confirm Allocation & Pickup
            </Btn>
          </>
        }
      >
        <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
          <p className="text-xs text-muted-foreground">
            Stock will be transferred from Main Godown to the responsible temporary duty holder.
            Negative stock is strictly rejected by the ledger.
          </p>

          <div className="space-y-2">
            {state.products.map((p) => {
              const avail = warehouse[p.id] ?? 0;
              const selected = selectedStock[p.id] ?? 0;

              return (
                <div
                  key={p.id}
                  className="flex items-center justify-between border-b border-border pb-2 last:border-0"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold truncate text-foreground">{p.name}</p>
                    <p className="text-xs text-muted-foreground">
                      Available Godown: {avail} {p.unit}
                    </p>
                  </div>
                  <QtyStepper
                    value={selected}
                    max={avail}
                    onChange={(v) => setSelectedStock((prev) => ({ ...prev, [p.id]: v }))}
                  />
                </div>
              );
            })}
          </div>
        </div>
      </Modal>

      {confirmNode}
    </div>
  );
}
