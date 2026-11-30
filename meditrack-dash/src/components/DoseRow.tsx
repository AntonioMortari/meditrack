import { Link } from "@tanstack/react-router";
import { doseStatusMeta, TONE_CLASSES } from "@/lib/doses";
import { formatDateTime, formatTime } from "@/lib/time";
import type { Dose } from "@/lib/types";

/** One scheduled dose with its status, audit trail and (for pending doses) the register actions. */
export function DoseRow({
  dose,
  canReopen = false,
  busy = false,
  showResidentLink = true,
  onConfirm,
  onSkip,
  onReopen,
}: {
  dose: Dose;
  canReopen?: boolean;
  busy?: boolean;
  showResidentLink?: boolean;
  onConfirm: (dose: Dose) => void;
  onSkip: (dose: Dose) => void;
  onReopen: (dose: Dose) => void;
}) {
  const meta = doseStatusMeta(dose);
  const { resident, prescription } = dose;

  return (
    <article
      className={`rounded-2xl border bg-card p-4 flex flex-col gap-3 sm:flex-row sm:items-center ${
        dose.overdue ? "border-destructive/40" : "border-border"
      }`}
    >
      <div className="flex items-center gap-3 sm:w-72 sm:shrink-0">
        <div className="h-11 w-11 shrink-0 rounded-full bg-accent text-accent-foreground flex items-center justify-center text-sm font-bold">
          {resident.initials}
        </div>
        <div className="min-w-0">
          {showResidentLink ? (
            <Link
              to="/residentes/$id"
              params={{ id: resident.id }}
              className="block font-semibold text-foreground truncate hover:underline"
            >
              {resident.name}
            </Link>
          ) : (
            <p className="font-semibold text-foreground truncate">{resident.name}</p>
          )}
          <p className="text-xs text-muted-foreground">Quarto {resident.room}</p>
        </div>
      </div>

      <div className="min-w-0 flex-1 space-y-1">
        <p className="font-semibold text-foreground">
          <span
            className="material-symbols-outlined icon-fill align-middle text-primary mr-1"
            style={{ fontSize: 18 }}
          >
            {prescription.drugIcon}
          </span>
          {prescription.drug}{" "}
          <span className="font-medium text-muted-foreground">· {prescription.dose}</span>
        </p>
        {resident.allergies && (
          <p className="inline-flex items-center gap-1 rounded-md bg-destructive-soft px-2 py-0.5 text-xs font-semibold text-destructive">
            <span className="material-symbols-outlined icon-fill" style={{ fontSize: 14 }}>
              warning
            </span>
            Alergia: {resident.allergies}
          </p>
        )}
        {prescription.notes && (
          <p className="text-xs text-muted-foreground">{prescription.notes}</p>
        )}
        {dose.autoClosed ? (
          <p className="text-xs text-warning-foreground">
            Ninguém registrou esta dose e ela foi fechada automaticamente.
            {canReopen
              ? " Use “Desfazer” para registrá-la agora."
              : " Peça a um administrador para registrá-la."}
          </p>
        ) : (
          dose.status !== "pending" && (
            <p className="text-xs text-muted-foreground">
              {dose.status === "skipped" ? "Registrado" : "Administrada"}
              {dose.administeredAt ? ` às ${formatTime(dose.administeredAt)}` : ""}
              {dose.administeredBy ? ` por ${dose.administeredBy.name}` : ""}
              {dose.skipReason ? ` · Motivo: ${dose.skipReason}` : ""}
              {dose.note ? ` · ${dose.note}` : ""}
            </p>
          )
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 sm:justify-end">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${TONE_CLASSES[meta.tone]}`}
          title={dose.administeredAt ? formatDateTime(dose.administeredAt) : undefined}
        >
          <span className="material-symbols-outlined icon-fill" style={{ fontSize: 14 }}>
            {meta.icon}
          </span>
          {meta.label}
        </span>

        {dose.status === "pending" ? (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => onConfirm(dose)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition disabled:opacity-60"
            >
              <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
                check
              </span>
              Confirmar
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => onSkip(dose)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3.5 py-2 text-sm font-semibold text-foreground hover:bg-muted transition disabled:opacity-60"
            >
              Não administrar
            </button>
          </>
        ) : (
          canReopen && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onReopen(dose)}
              className="rounded-xl border border-border px-3 py-2 text-sm font-semibold text-muted-foreground hover:bg-muted transition disabled:opacity-60"
            >
              Desfazer
            </button>
          )
        )}
      </div>
    </article>
  );
}
