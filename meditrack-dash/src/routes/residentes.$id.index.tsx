import { createFileRoute, Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { AdminShell } from "@/components/AdminShell";
import { adherenceOf, doseStatusMeta, TONE_CLASSES } from "@/lib/doses";
import { useDoses, useMe, usePrescriptions, useResident } from "@/lib/queries";
import { addDays, dateString, formatDayShort, formatTime, todayString } from "@/lib/time";
import type { Dose, Resident } from "@/lib/types";

export const Route = createFileRoute("/residentes/$id/")({
  head: () => ({
    meta: [
      { title: "Residente — MediTrack" },
      {
        name: "description",
        content: "Perfil clínico, prescrições e histórico de doses do residente.",
      },
    ],
  }),
  component: ResidentProfilePage,
});

const STATUS_TONE: Record<Resident["status"], string> = {
  "Em dia": "bg-success-soft text-success",
  Atrasado: "bg-destructive-soft text-destructive",
  Programado: "bg-info-soft text-info",
  Pausado: "bg-muted text-muted-foreground",
};

const HISTORY_DAYS = 7;

function InfoItem({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </dt>
      <dd className="mt-0.5 text-sm font-medium text-foreground">{children || "—"}</dd>
    </div>
  );
}

function ResidentProfilePage() {
  const { id } = Route.useParams();
  const { can } = useMe();
  const { data: resident, isPending, isError, error } = useResident(id);
  const prescriptions = usePrescriptions({ residentId: id, status: "Ativa", pageSize: 50 });

  const today = todayString();
  const history = useDoses({
    from: addDays(today, -(HISTORY_DAYS - 1)),
    to: today,
    residentId: id,
  });

  if (isPending) {
    return (
      <AdminShell title="Residente">
        <div className="flex items-center justify-center p-20">
          <span
            className="material-symbols-outlined animate-spin text-primary"
            style={{ fontSize: 40 }}
          >
            progress_activity
          </span>
        </div>
      </AdminShell>
    );
  }
  if (isError) {
    return (
      <AdminShell title="Residente">
        <p className="text-destructive">{error.message}</p>
      </AdminShell>
    );
  }

  const doses = history.data?.items ?? [];
  const byDay = new Map<string, Dose[]>();
  for (const d of doses) {
    const day = dateString(new Date(d.scheduledFor));
    byDay.set(day, [...(byDay.get(day) ?? []), d]);
  }
  const days = [...byDay.keys()].sort().reverse();
  const overdue = doses.filter((d) => d.overdue).length;

  return (
    <AdminShell title={resident.name} subtitle={`Quarto ${resident.room} · ${resident.age} anos`}>
      <div className="flex flex-wrap items-center gap-3">
        <Link
          to="/residentes"
          className="inline-flex items-center gap-1 text-sm font-semibold text-muted-foreground hover:text-foreground"
        >
          <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
            arrow_back
          </span>
          Residentes
        </Link>
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider ${STATUS_TONE[resident.status] ?? "bg-muted text-muted-foreground"}`}
        >
          <span className="h-1.5 w-1.5 rounded-full bg-current" />
          {resident.status}
        </span>
        <div className="ml-auto flex items-center gap-2">
          <Link
            to="/plantao"
            search={{ residentId: id }}
            className="inline-flex items-center gap-2 rounded-xl border border-input bg-card px-4 py-2 text-sm font-semibold hover:bg-accent transition"
          >
            <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
              event_available
            </span>
            Registrar doses
          </Link>
          {can("resident:write") && (
            <Link
              to="/residentes/$id/edit"
              params={{ id }}
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition"
            >
              <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
                edit
              </span>
              Editar
            </Link>
          )}
        </div>
      </div>

      {resident.allergies && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-destructive/40 bg-destructive-soft p-4"
        >
          <span
            className="material-symbols-outlined icon-fill text-destructive"
            style={{ fontSize: 24 }}
          >
            warning
          </span>
          <div>
            <p className="text-sm font-bold text-destructive">Alergias</p>
            <p className="text-sm text-foreground">{resident.allergies}</p>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="rounded-2xl border border-border bg-card p-5 space-y-4">
          <h2 className="text-base font-bold text-foreground">Dados</h2>
          <dl className="grid grid-cols-2 gap-4">
            <InfoItem label="Condições">{resident.condition}</InfoItem>
            <InfoItem label="Gênero">{resident.gender}</InfoItem>
            <InfoItem label="Nascimento">
              {resident.birthDate
                ? new Date(resident.birthDate).toLocaleDateString("pt-BR", { timeZone: "UTC" })
                : null}
            </InfoItem>
            <InfoItem label="Responsável">{resident.caregiver}</InfoItem>
          </dl>
          <div className="border-t border-border pt-4">
            <h3 className="text-sm font-bold text-foreground mb-3">Contato de emergência</h3>
            <dl className="grid grid-cols-2 gap-4">
              <InfoItem label="Nome">{resident.emergencyContact}</InfoItem>
              <InfoItem label="Telefone">
                {resident.emergencyPhone && (
                  <a
                    className="text-primary hover:underline"
                    href={`tel:${resident.emergencyPhone.replace(/[^\d+]/g, "")}`}
                  >
                    {resident.emergencyPhone}
                  </a>
                )}
              </InfoItem>
            </dl>
          </div>
          {resident.notes && (
            <div className="border-t border-border pt-4">
              <h3 className="text-sm font-bold text-foreground mb-1">Observações</h3>
              <p className="text-sm text-muted-foreground whitespace-pre-line">{resident.notes}</p>
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-border bg-card p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-foreground">Prescrições ativas</h2>
            <Link to="/medicamentos" className="text-sm font-semibold text-primary hover:underline">
              Gerenciar
            </Link>
          </div>
          {prescriptions.isPending || prescriptions.isPlaceholderData ? (
            <p className="text-sm text-muted-foreground">Carregando…</p>
          ) : prescriptions.isError ? (
            <div role="alert" className="text-sm text-destructive">
              Não foi possível carregar as prescrições.{" "}
              <button
                type="button"
                onClick={() => prescriptions.refetch()}
                className="font-semibold underline"
              >
                Tentar novamente
              </button>
            </div>
          ) : (prescriptions.data?.items.length ?? 0) === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma prescrição ativa.</p>
          ) : (
            <ul className="divide-y divide-border">
              {(prescriptions.data?.total ?? 0) > (prescriptions.data?.items.length ?? 0) && (
                <li role="status" className="pb-2 text-sm text-warning-foreground">
                  Exibindo as primeiras 50 prescrições ativas. Consulte Medicamentos para a lista
                  completa.
                </li>
              )}
              {prescriptions.data?.items.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                  <span
                    className="material-symbols-outlined icon-fill text-primary"
                    style={{ fontSize: 22 }}
                  >
                    {p.drugIcon}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-foreground">
                      {p.drug} <span className="font-medium text-muted-foreground">· {p.dose}</span>
                    </p>
                    <p className="text-xs text-muted-foreground">{p.frequency}</p>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {p.times.map((t) => (
                      <span
                        key={t}
                        className="rounded-md bg-muted px-2 py-0.5 text-xs font-semibold tabular-nums"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-bold text-foreground">Histórico de doses</h2>
            <p className="text-xs text-muted-foreground">Últimos {HISTORY_DAYS} dias</p>
          </div>
          <div className="flex items-center gap-4 text-sm">
            {!history.isPending &&
              !history.isPlaceholderData &&
              !history.isError &&
              !history.data?.truncated && (
                <span>
                  Adesão{" "}
                  <strong className="tabular-nums">
                    {doses.some((dose) => dose.status !== "pending")
                      ? `${adherenceOf(doses)}%`
                      : "Sem dados"}
                  </strong>
                </span>
              )}
            {!history.isError && !history.isPlaceholderData && overdue > 0 && (
              <span className="font-semibold text-destructive">{overdue} em atraso</span>
            )}
          </div>
        </div>

        {history.isPending || history.isPlaceholderData ? (
          <p className="text-sm text-muted-foreground">Carregando…</p>
        ) : history.isError ? (
          <div role="alert" className="text-sm text-destructive">
            Não foi possível carregar o histórico.{" "}
            <button
              type="button"
              onClick={() => history.refetch()}
              className="font-semibold underline"
            >
              Tentar novamente
            </button>
          </div>
        ) : days.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhuma dose registrada neste período.</p>
        ) : (
          <div className="space-y-5">
            {history.data?.truncated && (
              <p role="status" className="text-sm text-warning-foreground">
                Histórico incompleto: o limite de registros foi atingido.
              </p>
            )}
            {days.map((day) => (
              <div key={day}>
                <h3 className="mb-2 text-sm font-bold text-foreground">
                  {day === today ? "Hoje" : formatDayShort(day)}
                  {!history.data?.truncated && (
                    <span className="ml-2 text-xs font-medium text-muted-foreground">
                      {(byDay.get(day) ?? []).some((dose) => dose.status !== "pending")
                        ? `${adherenceOf(byDay.get(day) ?? [])}% de adesão`
                        : "Sem doses concluídas"}
                    </span>
                  )}
                </h3>
                <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                  {(byDay.get(day) ?? []).map((d) => {
                    const meta = doseStatusMeta(d);
                    return (
                      <li
                        key={d.id}
                        className="flex items-center gap-3 rounded-xl border border-border px-3 py-2"
                      >
                        <span className="font-mono text-sm tabular-nums text-foreground">
                          {formatTime(d.scheduledFor)}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-sm text-foreground">
                          {d.prescription.drug}
                        </span>
                        <span
                          title={d.skipReason ?? d.administeredBy?.name ?? undefined}
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${TONE_CLASSES[meta.tone]}`}
                        >
                          {meta.label}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>
    </AdminShell>
  );
}
