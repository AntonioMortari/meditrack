import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { AdminShell } from "@/components/AdminShell";
import { DoseRow } from "@/components/DoseRow";
import { FormSelect } from "@/components/FormSelect";
import { SkipDoseDialog } from "@/components/SkipDoseDialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { requireAuth } from "@/lib/auth";
import { doseStatusMeta, groupByTime } from "@/lib/doses";
import { exportTablePdf } from "@/lib/pdf";
import { useDoseMutations, useDoses, useMe, useResidentOptions } from "@/lib/queries";
import { addDays, formatDateLong, formatTime, isCalendarDate, todayString } from "@/lib/time";
import type { Dose } from "@/lib/types";

const FILTERS = ["all", "overdue", "pending", "done", "skipped"] as const;
type Filter = (typeof FILTERS)[number];

type Search = { date?: string; filter?: Filter; residentId?: string };

export const Route = createFileRoute("/plantao")({
  beforeLoad: requireAuth,
  validateSearch: (s: Record<string, unknown>): Search => ({
    date: isCalendarDate(s.date) ? s.date : undefined,
    filter: FILTERS.includes(s.filter as Filter) ? (s.filter as Filter) : undefined,
    residentId: typeof s.residentId === "string" && s.residentId ? s.residentId : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Agenda do dia — MediTrack" },
      { name: "description", content: "Registre as doses do plantão: confirmar ou justificar." },
    ],
  }),
  component: PlantaoPage,
});

const matches = (d: Dose, f: Filter) =>
  f === "all" ||
  (f === "overdue" && d.overdue) ||
  (f === "pending" && d.status === "pending") ||
  (f === "done" && (d.status === "confirmed" || d.status === "late")) ||
  (f === "skipped" && d.status === "skipped");

function PlantaoPage() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/plantao" });
  const today = todayString();
  const date = search.date ?? today;
  const filter = search.filter ?? "all";
  const residentId = search.residentId ?? "all";

  const setSearch = (patch: Partial<Search>) =>
    navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true });

  const { can } = useMe();
  const { data, isPending, isError, error, refetch, isFetching } = useDoses({
    date,
    residentId: residentId === "all" ? undefined : residentId,
  });
  const { data: residents = [] } = useResidentOptions();
  const { confirm, skip, reopen } = useDoseMutations();

  const [skipping, setSkipping] = useState<Dose | null>(null);
  const [reopening, setReopening] = useState<Dose | null>(null);
  const busy = confirm.isPending || skip.isPending || reopen.isPending;

  const items = data?.items ?? [];
  const summary = data?.summary;
  const visible = items.filter((d) => matches(d, filter));
  const groups = groupByTime(visible);
  const done = (summary?.confirmed ?? 0) + (summary?.late ?? 0);
  const progress = summary?.total
    ? Math.round(((done + (summary?.skipped ?? 0)) / summary.total) * 100)
    : 0;

  const tabs: { key: Filter; label: string; count?: number }[] = [
    { key: "all", label: "Todas", count: summary?.total },
    { key: "overdue", label: "Atrasadas", count: summary?.overdue },
    {
      key: "pending",
      label: "Pendentes",
      count: (summary?.pending ?? 0) + (summary?.overdue ?? 0),
    },
    { key: "done", label: "Concluídas", count: done },
    { key: "skipped", label: "Não administradas", count: summary?.skipped },
  ];

  const run = async (action: Promise<unknown>, success: string) => {
    try {
      await action;
      toast.success(success);
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível registrar a dose");
      return false;
    }
  };

  const label = (d: Dose) => `${d.prescription.drug} para ${d.resident.name}`;
  const capitalized = formatDateLong(date).replace(/^./, (c) => c.toUpperCase());
  const exportShift = () => {
    if (!data || isFetching || isError || data.truncated || visible.length === 0) return;
    exportTablePdf({
      title: "Agenda de medicação",
      subtitle: "Retrato da agenda no momento da exportação; confira alterações no sistema.",
      filename: `meditrack-agenda-${date}.pdf`,
      meta: [
        { label: "Data", value: date },
        {
          label: "Residente",
          value:
            residentId === "all"
              ? "Todos"
              : (residents.find((r) => r.id === residentId)?.name ?? "Selecionado"),
        },
        { label: "Filtro", value: tabs.find((tab) => tab.key === filter)?.label ?? "Todas" },
      ],
      head: [
        "Horário",
        "Residente / quarto",
        "Medicamento / dose",
        "Alergias",
        "Situação",
        "Responsável / motivo",
      ],
      body: visible.map((dose) => [
        formatTime(dose.scheduledFor),
        `${dose.resident.name} / ${dose.resident.room}`,
        `${dose.prescription.drug} / ${dose.prescription.dose}${dose.prescription.notes ? ` — ${dose.prescription.notes}` : ""}`,
        dose.resident.allergies || "—",
        doseStatusMeta(dose).label,
        [dose.administeredBy?.name, dose.skipReason].filter(Boolean).join(" — ") || "—",
      ]),
    });
  };

  return (
    <AdminShell
      title="Agenda do dia"
      subtitle="Registre cada dose no momento em que for administrada"
    >
      <section className="rounded-2xl border border-border bg-card p-4 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-label="Dia anterior"
            onClick={() => setSearch({ date: addDays(date, -1) })}
            className="rounded-xl border border-input p-2 hover:bg-accent transition"
          >
            <span className="material-symbols-outlined" style={{ fontSize: 20 }}>
              chevron_left
            </span>
          </button>
          <div className="min-w-0 px-1">
            <p className="font-bold text-foreground">{capitalized}</p>
            <p className="text-xs text-muted-foreground">{date === today ? "Hoje" : date}</p>
          </div>
          <button
            type="button"
            aria-label="Próximo dia"
            onClick={() => setSearch({ date: addDays(date, 1) })}
            className="rounded-xl border border-input p-2 hover:bg-accent transition"
          >
            <span className="material-symbols-outlined" style={{ fontSize: 20 }}>
              chevron_right
            </span>
          </button>
          {date !== today && (
            <button
              type="button"
              onClick={() => setSearch({ date: undefined })}
              className="rounded-xl border border-input px-3 py-2 text-sm font-semibold hover:bg-accent transition"
            >
              Hoje
            </button>
          )}
          <input
            type="date"
            value={date}
            aria-label="Escolher data"
            onChange={(e) => e.target.value && setSearch({ date: e.target.value })}
            className="rounded-xl border border-input bg-background px-3 py-2 text-sm"
          />
          <div className="ml-auto w-full sm:w-64">
            <FormSelect
              value={residentId}
              onChange={(v) => setSearch({ residentId: v === "all" ? undefined : v })}
              options={[
                { value: "all", label: "Todos os residentes" },
                ...residents.map((r) => ({ value: r.id, label: r.name })),
              ]}
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between text-xs text-muted-foreground mb-1.5">
            <span>
              {done} concluídas · {summary?.skipped ?? 0} não administradas ·{" "}
              {(summary?.pending ?? 0) + (summary?.overdue ?? 0)} pendentes
            </span>
            <span className="font-semibold text-foreground tabular-nums">{progress}%</span>
          </div>
          <div className="h-2 rounded-full bg-muted overflow-hidden">
            <div className="h-full bg-primary transition-all" style={{ width: `${progress}%` }} />
          </div>
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-2 border-b border-border pb-3">
        {tabs.map((t) => {
          const active = filter === t.key;
          return (
            <button
              key={t.key}
              onClick={() => setSearch({ filter: t.key === "all" ? undefined : t.key })}
              className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${
                active ? "bg-primary-soft text-primary" : "text-muted-foreground hover:bg-muted"
              }`}
            >
              {t.label}
              {t.count !== undefined && (
                <span
                  className={`rounded-full px-1.5 text-[11px] font-bold ${
                    active
                      ? "bg-primary text-primary-foreground"
                      : t.key === "overdue" && t.count > 0
                        ? "bg-destructive text-destructive-foreground"
                        : "bg-muted text-muted-foreground"
                  }`}
                >
                  {t.count}
                </span>
              )}
            </button>
          );
        })}
        <button
          type="button"
          onClick={exportShift}
          disabled={isFetching || isError || !data || data.truncated || visible.length === 0}
          className="ml-auto rounded-xl border border-input px-3 py-2 text-sm font-semibold hover:bg-accent disabled:opacity-50"
        >
          Exportar PDF
        </button>
        {isFetching && !isPending && (
          <span className="ml-auto text-xs text-muted-foreground">Atualizando…</span>
        )}
      </div>

      {data?.truncated && !isPending && !isError && (
        <p role="status" className="text-sm text-warning-foreground">
          Muitas doses neste dia: mostrando as primeiras 1000. Filtre por residente para exportar.
        </p>
      )}
      {isPending ? (
        <div className="flex items-center justify-center p-20">
          <span
            className="material-symbols-outlined animate-spin text-primary"
            style={{ fontSize: 40 }}
          >
            progress_activity
          </span>
        </div>
      ) : isError ? (
        <section className="rounded-2xl border border-border bg-card p-10 text-center">
          <h2 className="text-base font-bold text-foreground">
            Não foi possível carregar a agenda
          </h2>
          <p className="text-sm text-muted-foreground mt-1">{error.message}</p>
          <button
            onClick={() => refetch()}
            className="mt-4 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition"
          >
            Tentar novamente
          </button>
        </section>
      ) : groups.length === 0 ? (
        <section className="rounded-2xl border border-border bg-card p-10 text-center text-sm text-muted-foreground">
          {items.length === 0
            ? "Nenhuma dose programada para este dia."
            : "Nenhuma dose neste filtro."}
        </section>
      ) : (
        <div className="space-y-6">
          {groups.map((g) => (
            <section key={g.time} aria-label={`Doses das ${g.time}`}>
              <h2 className="mb-2 flex items-center gap-2 text-sm font-bold text-foreground">
                <span className="material-symbols-outlined text-primary" style={{ fontSize: 20 }}>
                  schedule
                </span>
                {g.time}
                <span className="text-xs font-medium text-muted-foreground">
                  {g.doses.length} {g.doses.length === 1 ? "dose" : "doses"}
                </span>
              </h2>
              <div className="space-y-2">
                {g.doses.map((d) => (
                  <DoseRow
                    key={d.id}
                    dose={d}
                    busy={busy}
                    canReopen={can("dose:reopen")}
                    onConfirm={(dose) =>
                      run(confirm.mutateAsync({ id: dose.id }), `${label(dose)}: dose confirmada`)
                    }
                    onSkip={setSkipping}
                    onReopen={setReopening}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      <SkipDoseDialog
        key={skipping?.id ?? "none"}
        open={!!skipping}
        title={skipping ? label(skipping) : ""}
        busy={skip.isPending}
        onClose={() => setSkipping(null)}
        onSubmit={async (reason, note) => {
          if (!skipping) return;
          const saved = await run(
            skip.mutateAsync({ id: skipping.id, reason, note }),
            "Registro salvo",
          );
          if (saved) setSkipping(null);
        }}
      />

      <AlertDialog open={!!reopening} onOpenChange={(o) => !o && setReopening(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Desfazer o registro desta dose?</AlertDialogTitle>
            <AlertDialogDescription>
              {reopening ? label(reopening) : ""} voltará a ficar pendente e quem registrou, o
              horário e o motivo serão apagados.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                if (reopening) await run(reopen.mutateAsync(reopening.id), "Registro desfeito");
                setReopening(null);
              }}
            >
              Desfazer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AdminShell>
  );
}
