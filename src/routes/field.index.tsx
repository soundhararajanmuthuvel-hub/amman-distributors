import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2, ShoppingCart, Boxes, Undo2, AlertCircle, ShieldAlert, Truck, ChevronRight } from "lucide-react";
import { useStore, salesmanSummary, sumMap, money } from "@/lib/store";
import { useLang } from "@/lib/i18n";
import { Card, Stat, Btn, SectionTitle, StatusPill, Empty, useConfirm, Pill } from "@/components/kit";

export const Route = createFileRoute("/field/")({ component: FieldHome });

function FieldHome() {
  const { state, markAttendance, closeDay } = useStore();
  const { t, lang } = useLang();
  const { confirm, confirmNode } = useConfirm();
  const id = state.session?.salesmanId ?? state.salesmen[0]?.id ?? "";
  const sm = state.salesmen.find((s) => s.id === id);
  if (!sm) return <Empty title="No salesman selected" />;
  const s = salesmanSummary(state, sm.id);
  const att = s.attendance;

  // Check if this salesman is marked as unavailable/leave today
  const availability = (state.staffAvailability || []).find((a) => a.userId === sm.id);
  const isUnavailable = availability
    ? !availability.isAvailable || availability.attendanceStatus === "absent" || availability.leaveStatus === "leave_approved"
    : false;

  // Check if supervisor or senior management has temporary duty today
  const duty = state.activeDutyAssignment;
  const isDutyActive = duty && duty.status !== "NOT_REQUIRED" && duty.status !== "COMPLETED" && duty.status !== "CANCELLED";
  const isAssignedToMe = duty && (duty.primaryUserId === id || duty.secondaryUserId === id);

  return (
    <div className="space-y-4">
      {/* Salesman Unavailable Banner (Requirement 13) */}
      {isUnavailable && (
        <Card className="border-danger/40 bg-danger/10 p-4 space-y-2">
          <div className="flex items-center gap-2 text-danger">
            <AlertCircle className="size-5 shrink-0" />
            <span className="font-bold text-base">Leave / Unavailable Today</span>
          </div>
          <p className="text-sm text-foreground">
            You are marked on approved leave or unavailable for <strong>{state.today}</strong>.
          </p>
          <div className="rounded-xl bg-card/80 p-3 border border-border text-xs space-y-1">
            <p className="font-semibold text-foreground">
              Your route ({sm.routeName}) and stock supply duty will be reassigned automatically.
            </p>
            <p className="text-muted-foreground">
              Direct field sales entries and cash collections are suspended for this shift.
            </p>
          </div>
        </Card>
      )}

      {/* Supervisor / Senior Management Temporary Duty Banner (Requirement 14 & 15) */}
      {isDutyActive && (
        <Card className="border-warning/40 bg-warning/5 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-warning">
              <ShieldAlert className="size-5 shrink-0" />
              <span className="font-bold text-sm uppercase tracking-wide">
                Today's Temporary Duty Assignment
              </span>
            </div>
            <Pill tone={duty.status === "ACCEPTED" ? "success" : "warning"}>
              {duty.status}
            </Pill>
          </div>

          <div className="text-xs space-y-1">
            <p className="text-foreground font-semibold">
              Responsibility: Stock Supply & Route Distribution
            </p>
            <p className="text-muted-foreground">
              Reason: {duty.reason || "Operational staff unavailable"}
            </p>
            {duty.affectedRoutes && duty.affectedRoutes.length > 0 && (
              <p className="text-primary font-medium">
                Affected Routes: {duty.affectedRoutes.join(", ")}
              </p>
            )}
          </div>

          <div className="pt-1">
            <Link to="/admin/duty">
              <Btn size="sm" className="w-full gap-1.5" variant="primary">
                View Temporary Stock Supply Duty <ChevronRight className="size-4" />
              </Btn>
            </Link>
          </div>
        </Card>
      )}

      {!isUnavailable && (
        <Card className="flex items-center justify-between gap-3">
          <div>
            <p className="font-bold text-foreground">{sm.routeName}</p>
            <p className="text-xs text-muted-foreground">
              {att ? `${t.checkedInAt} ${att.checkIn}` : t.notCheckedIn}
            </p>
          </div>
          {att ? (
            <StatusPill status={att.status} />
          ) : (
            <Btn onClick={() => markAttendance(sm.id)}>
              <CheckCircle2 className="size-4" /> {t.checkInBtn}
            </Btn>
          )}
        </Card>
      )}


      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          label={t.salesStat}
          value={money(s.salesValue)}
          sub={`${s.sales.length} bills`}
          tone="primary"
          icon={<ShoppingCart className="size-4" />}
        />
        <Stat label={t.collectedStat} value={money(s.collected)} tone="success" />
        <Stat
          label={t.pendingStat}
          value={money(s.pending)}
          tone={s.pending > 0 ? "danger" : "success"}
        />
        <Stat
          label={t.stockInHandStat}
          value={`${sumMap(s.stock.current)} u`}
          tone="info"
          icon={<Boxes className="size-4" />}
        />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Link
          to="/field/sales"
          search={{ customerId: undefined }}
          className={isUnavailable ? "pointer-events-none opacity-50" : ""}
        >
          <Btn className="w-full" disabled={isUnavailable}>
            {t.newSaleTitle}
          </Btn>
        </Link>
        <Link to="/field/visits">
          <Btn variant="soft" className="w-full">
            {t.myRouteBtn}
          </Btn>
        </Link>
        <Link to="/field/stock">
          <Btn variant="soft" className="w-full">
            {t.myStockBtn}
          </Btn>
        </Link>
        <Link to="/field/more">
          <Btn variant="soft" className="w-full">
            <Undo2 className="size-4" /> {t.returnBtn}
          </Btn>
        </Link>
      </div>


      <SectionTitle>{t.recentBills}</SectionTitle>
      {s.sales.length === 0 ? (
        <Empty title={t.noBillsYet} sub={t.startRouteMsg} />
      ) : (
        <Card>
          {s.sales
            .slice()
            .reverse()
            .map((b) => (
              <div
                key={b.id}
                className="flex items-center justify-between border-b border-border py-2 last:border-0"
              >
                <span className="text-sm text-muted-foreground">
                  {b.time} · {state.customers.find((c) => c.id === b.customerId)?.name}
                </span>
                <span className="flex items-center gap-2 text-sm font-bold tabular-nums">
                  {money(b.total)} <StatusPill status={b.status} />
                </span>
              </div>
            ))}
        </Card>
      )}

      <Btn
        variant="outline"
        className="w-full"
        disabled={!att || att.status === "closed"}
        onClick={() =>
          confirm(
            t.closeDayConfirmTitle,
            `${t.salesStat} ${money(s.salesValue)} · ${t.collectedStat} ${money(s.collected)} · ${t.stockInHandStat} ${sumMap(s.stock.current)} u`,
            () => closeDay(sm.id),
            t.closeMyDayBtn,
          )
        }
      >
        {att?.status === "closed" ? t.dayClosedBadge : t.closeMyDayBtn}
      </Btn>
      {confirmNode}
    </div>
  );
}
