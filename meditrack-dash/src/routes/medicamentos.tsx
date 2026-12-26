import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AdminShell } from "@/components/AdminShell";
import { FormSelect } from "@/components/FormSelect";
import { TablePagination } from "@/components/TablePagination";
import { useDebouncedValue } from "@/lib/debounce";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { fetchAllPages, getPrescriptions } from "@/lib/api";
import {
  useMe,
  usePrescriptionMutations,
  usePrescriptions,
  useResidentOptions,
} from "@/lib/queries";
import type { Prescription, PrescriptionInput, PrescriptionStatus } from "@/lib/types";
import { exportTablePdf } from "@/lib/pdf";
import { requireAuth } from "@/lib/auth";
import { validatePrescriptionSchedule } from "@/lib/prescription-validation";
import { calendarDateToIso, todayString } from "@/lib/time";

export const Route = createFileRoute("/medicamentos")({
  beforeLoad: requireAuth,
  head: () => ({
    meta: [
      { title: "Medicamentos — MediTrack" },
      { name: "description", content: "Prescrições de medicamentos dos residentes." },
    ],
  }),
  component: MedicamentosPage,
});

type Status = PrescriptionStatus;
const STATUS_OPTIONS: Status[] = ["Ativa", "Pausada", "Encerrada"];
const FREQUENCY_OPTIONS = ["1x ao dia", "2x ao dia", "3x ao dia", "1x por semana", "Se necessário"];
type DrugIcon = "pill" | "medication" | "vaccines";

type Resident = {
  id: string;
  name: string;
};

const PAGE_SIZE = 10;

const toneMap = {
  primary: "bg-primary-soft text-primary",
  info: "bg-info-soft text-info",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning-foreground",
};

function StatusBadge({ status }: { status: Status }) {
  const map: Record<Status, string> = {
    Ativa: "bg-success-soft text-success",
    Pausada: "bg-warning-soft text-warning-foreground",
    Encerrada: "bg-muted text-muted-foreground",
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider ${map[status]}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {status}
    </span>
  );
}

function MedicamentosPage() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Prescription | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Prescription | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  // Remonta o formulário a cada abertura; editing/deleteTarget não são limpos ao fechar
  // para o conteúdo continuar visível durante a animação de saída.
  const [formKey, setFormKey] = useState(0);

  const query = useDebouncedValue(search.trim());
  useEffect(() => setPage(1), [query]);

  const { can } = useMe();
  const canWrite = can("prescription:write");
  const {
    data,
    isPending: loading,
    isError,
    error,
    refetch,
  } = usePrescriptions({
    page,
    pageSize: PAGE_SIZE,
    q: query || undefined,
  });
  const { data: residents = [] } = useResidentOptions();
  const { create, update, remove } = usePrescriptionMutations();

  const rows = data?.items ?? [];
  const stats = data?.stats;

  const openNew = () => {
    setEditing(null);
    setFormKey((k) => k + 1);
    setShowModal(true);
  };
  const openEdit = (p: Prescription) => {
    setEditing(p);
    setFormKey((k) => k + 1);
    setShowModal(true);
  };

  const handleSave = async (input: PrescriptionInput) => {
    try {
      if (editing) {
        await update.mutateAsync({ id: editing.id, data: input });
        toast.success("Prescrição atualizada com sucesso!");
      } else {
        await create.mutateAsync(input);
        toast.success("Prescrição cadastrada com sucesso!");
      }
      setShowModal(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha ao salvar prescrição");
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await remove.mutateAsync(deleteTarget.id);
      toast.success("Prescrição removida com sucesso");
      setDeleteOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha ao remover prescrição");
    }
  };

  const [exporting, setExporting] = useState(false);
  const handleExport = async () => {
    if (!data || data.total === 0) {
      toast.error("Não há prescrições para exportar");
      return;
    }
    setExporting(true);
    try {
      // Export everything that matches the current search, not only the visible page.
      const all = await fetchAllPages((p) =>
        getPrescriptions({ page: p, pageSize: 100, q: query || undefined }),
      );
      exportTablePdf({
        title: "Prescrições de Medicamentos",
        subtitle: `${all.length} prescrições${query ? " (filtradas)" : " cadastradas"}`,
        filename: `meditrack-prescricoes-${new Date().toISOString().split("T")[0]}.pdf`,
        head: ["Medicamento", "Residente", "Dosagem", "Frequência", "Horários", "Status"],
        body: all.map((r) => [
          r.drug,
          r.resident,
          r.dose,
          r.frequency,
          (r.times ?? []).join(", "),
          r.status,
        ]),
      });
      toast.success("PDF gerado com sucesso");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha ao gerar PDF");
    } finally {
      setExporting(false);
    }
  };

  const dynamicStats = [
    {
      icon: "prescriptions",
      label: "Prescrições ativas",
      value: String(stats?.active ?? 0),
      tone: "primary" as const,
    },
    {
      icon: "medication",
      label: "Total de prescrições",
      value: String(stats?.total ?? 0),
      tone: "info" as const,
    },
    {
      icon: "inventory_2",
      label: "Medicamentos únicos",
      value: String(stats?.uniqueDrugs ?? 0),
      tone: "success" as const,
    },
    {
      icon: "group",
      label: "Residentes atendidos",
      value: String(stats?.uniqueResidents ?? 0),
      tone: "warning" as const,
    },
  ];

  return (
    <AdminShell title="Medicamentos" subtitle={`${stats?.total ?? 0} prescrições cadastradas`}>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {dynamicStats.map((s) => (
          <div
            key={s.label}
            className="rounded-2xl border border-border bg-card p-5 flex items-center gap-4"
          >
            <div
              className={`h-12 w-12 shrink-0 rounded-xl flex items-center justify-center ${toneMap[s.tone]}`}
            >
              <span className="material-symbols-outlined icon-fill" style={{ fontSize: 24 }}>
                {s.icon}
              </span>
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground truncate">
                {s.label}
              </p>
              <p className="text-2xl font-bold text-foreground tabular-nums">{s.value}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="flex-1 flex items-center gap-2 rounded-xl border border-input bg-card px-3 py-2.5">
          <span
            className="material-symbols-outlined text-muted-foreground"
            style={{ fontSize: 20 }}
          >
            search
          </span>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Buscar prescrições"
            placeholder="Buscar medicamento, residente ou prescrição…"
            className="flex-1 bg-transparent text-sm focus:outline-none placeholder:text-muted-foreground"
          />
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleExport}
            disabled={exporting}
            className="inline-flex disabled:opacity-60 items-center gap-2 rounded-xl border border-input bg-card px-4 py-2.5 text-sm font-semibold text-foreground hover:bg-accent transition"
          >
            <span className="material-symbols-outlined text-destructive" style={{ fontSize: 18 }}>
              picture_as_pdf
            </span>
            Exportar PDF
          </button>
          {canWrite && (
            <button
              onClick={openNew}
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition"
            >
              <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
                add
              </span>
              Nova prescrição
            </button>
          )}
        </div>
      </div>

      <section className="rounded-2xl border border-border bg-card overflow-hidden">
        <div className="overflow-x-auto min-h-[200px] flex flex-col">
          {loading ? (
            <div className="flex-1 flex items-center justify-center p-10">
              <span
                className="material-symbols-outlined animate-spin text-primary"
                style={{ fontSize: 40 }}
              >
                progress_activity
              </span>
            </div>
          ) : isError ? (
            <div className="flex-1 p-10 text-center">
              <p className="text-sm font-semibold text-foreground">
                Não foi possível carregar as prescrições
              </p>
              <p className="text-sm text-muted-foreground mt-1">{error.message}</p>
              <button
                onClick={() => refetch()}
                className="mt-4 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition"
              >
                Tentar novamente
              </button>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-muted/50 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <th className="px-5 py-3">Medicamento</th>
                  <th className="px-3 py-3">Residente</th>
                  <th className="px-3 py-3">Dosagem</th>
                  <th className="px-3 py-3">Frequência</th>
                  <th className="px-3 py-3">Horários</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-muted/30 transition">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 shrink-0 rounded-xl bg-primary-soft text-primary flex items-center justify-center">
                          <span
                            className="material-symbols-outlined icon-fill"
                            style={{ fontSize: 22 }}
                          >
                            {r.drugIcon}
                          </span>
                        </div>
                        <p className="font-semibold text-foreground">{r.drug}</p>
                      </div>
                    </td>
                    <td className="px-3 py-4 text-foreground">{r.resident}</td>
                    <td className="px-3 py-4 text-foreground font-medium">{r.dose}</td>
                    <td className="px-3 py-4 text-muted-foreground">{r.frequency}</td>
                    <td className="px-3 py-4">
                      <div className="flex flex-wrap gap-1">
                        {r.times.map((t) => (
                          <span
                            key={t}
                            className="inline-flex items-center rounded-md bg-muted px-2 py-0.5 text-xs font-semibold text-foreground tabular-nums"
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-3 py-4">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center justify-end gap-1">
                        {canWrite && (
                          <>
                            <button
                              aria-label="Editar"
                              onClick={() => openEdit(r)}
                              className="rounded-lg p-2 text-muted-foreground hover:bg-accent hover:text-foreground transition"
                            >
                              <span className="material-symbols-outlined" style={{ fontSize: 20 }}>
                                edit
                              </span>
                            </button>
                            <button
                              aria-label="Excluir"
                              onClick={() => {
                                setDeleteTarget(r);
                                setDeleteOpen(true);
                              }}
                              className="rounded-lg p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition"
                            >
                              <span className="material-symbols-outlined" style={{ fontSize: 20 }}>
                                delete
                              </span>
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {rows.length === 0 && (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-5 py-10 text-center text-sm text-muted-foreground"
                    >
                      {query
                        ? `Nenhum resultado para “${query}”.`
                        : "Nenhuma prescrição cadastrada."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </div>

        {data && (
          <TablePagination
            page={data.page}
            pageCount={data.pageCount}
            total={data.total}
            pageSize={data.pageSize}
            onPageChange={setPage}
            noun={{ singular: "prescrição", plural: "prescrições" }}
          />
        )}
      </section>

      <PrescriptionModal
        key={formKey}
        open={showModal}
        initial={editing}
        residents={residents}
        onClose={() => setShowModal(false)}
        onSave={handleSave}
      />

      <ConfirmDeleteDialog
        target={deleteTarget}
        open={deleteOpen}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
      />
    </AdminShell>
  );
}

function PrescriptionModal({
  open,
  initial,
  residents,
  onClose,
  onSave,
}: {
  open: boolean;
  initial: Prescription | null;
  residents: Resident[];
  onClose: () => void;
  onSave: (p: PrescriptionInput) => void;
}) {
  const isEdit = !!initial;

  const initialResidentId = initial?.residentId ?? "";

  const [drug, setDrug] = useState(initial?.drug ?? "");
  const [residentId, setResidentId] = useState(initialResidentId);
  const [dose, setDose] = useState(initial?.dose ?? "");
  const [frequency, setFrequency] = useState(initial?.frequency ?? "1x ao dia");
  const [status, setStatus] = useState<Status>(initial?.status ?? "Ativa");
  const [times, setTimes] = useState<string[]>(initial?.times ?? ["08:00"]);
  const [newTime, setNewTime] = useState("");
  const [startDate, setStartDate] = useState(initial?.startDate?.split("T")[0] ?? todayString());
  const [endDate, setEndDate] = useState(initial?.endDate?.split("T")[0] ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [scheduleError, setScheduleError] = useState<string | null>(null);

  const addTime = () => {
    if (newTime && !times.includes(newTime)) {
      setTimes([...times, newTime].sort());
      setNewTime("");
    }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!drug.trim() || !residentId || !dose.trim()) return;
    const problem = validatePrescriptionSchedule(frequency, times, startDate, endDate);
    setScheduleError(problem);
    if (problem) return;
    onSave({
      drug: drug.trim(),
      drugIcon: initial?.drugIcon ?? "pill",
      residentId,
      dose: dose.trim(),
      frequency,
      times,
      status,
      notes,
      startDate: calendarDateToIso(startDate),
      endDate: endDate ? calendarDateToIso(endDate) : null,
    });
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        hideClose
        className="max-w-2xl max-h-[90vh] gap-0 overflow-y-auto p-0 sm:rounded-2xl"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-border sticky top-0 bg-background z-10">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-primary-soft text-primary flex items-center justify-center">
              <span className="material-symbols-outlined icon-fill" style={{ fontSize: 22 }}>
                prescriptions
              </span>
            </div>
            <div>
              <DialogTitle className="text-lg font-bold text-foreground">
                {isEdit ? "Editar Prescrição" : "Nova Prescrição"}
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                {isEdit ? "Atualize os dados da prescrição" : "Cadastre uma nova prescrição médica"}
              </DialogDescription>
            </div>
          </div>
          <DialogClose
            aria-label="Fechar"
            className="rounded-lg p-2 text-muted-foreground hover:bg-accent hover:text-foreground transition"
          >
            <span className="material-symbols-outlined" style={{ fontSize: 22 }}>
              close
            </span>
          </DialogClose>
        </div>

        <form className="p-6 space-y-5" onSubmit={submit}>
          <Field label="Residente" icon="person">
            <FormSelect
              bare
              value={residentId}
              onChange={setResidentId}
              options={residents.map((r) => ({ value: r.id, label: r.name }))}
              placeholder="Selecione um residente…"
            />
          </Field>

          <Field label="Medicamento" icon="medication">
            <input
              value={drug}
              onChange={(e) => setDrug(e.target.value)}
              placeholder="Buscar medicamento no catálogo…"
              className="w-full bg-transparent text-sm focus:outline-none placeholder:text-muted-foreground"
            />
          </Field>

          <div className="grid sm:grid-cols-2 gap-5">
            <Field label="Dosagem" icon="straighten">
              <input
                value={dose}
                onChange={(e) => setDose(e.target.value)}
                placeholder="Ex.: 50mg"
                className="w-full bg-transparent text-sm focus:outline-none placeholder:text-muted-foreground"
              />
            </Field>

            <Field label="Frequência" icon="schedule">
              <FormSelect
                bare
                value={frequency}
                onChange={setFrequency}
                options={FREQUENCY_OPTIONS.map((f) => ({ value: f, label: f }))}
              />
            </Field>
          </div>

          {frequency === "Se necessário" && (
            <p className="text-sm text-muted-foreground">
              Prescrições “Se necessário” não geram doses automáticas na agenda.
            </p>
          )}
          {scheduleError && (
            <p role="alert" className="text-sm font-medium text-destructive">
              {scheduleError}
            </p>
          )}

          <div>
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Horários
            </span>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 rounded-xl border border-input bg-card p-3">
              {times.map((t) => (
                <span
                  key={t}
                  className="inline-flex items-center gap-1 rounded-full bg-primary-soft text-primary px-2.5 py-1 text-xs font-semibold tabular-nums"
                >
                  {t}
                  <button type="button" onClick={() => setTimes(times.filter((x) => x !== t))}>
                    <span className="material-symbols-outlined" style={{ fontSize: 14 }}>
                      close
                    </span>
                  </button>
                </span>
              ))}
              <input
                type="time"
                value={newTime}
                onChange={(e) => setNewTime(e.target.value)}
                className="bg-transparent text-sm focus:outline-none"
              />
              <button
                type="button"
                onClick={addTime}
                className="inline-flex items-center gap-1 rounded-full border border-dashed border-input px-2.5 py-1 text-xs font-semibold text-muted-foreground hover:bg-accent hover:text-foreground transition"
              >
                <span className="material-symbols-outlined" style={{ fontSize: 14 }}>
                  add
                </span>
                Adicionar horário
              </button>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-5">
            <Field label="Início" icon="event">
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full bg-transparent text-sm focus:outline-none"
              />
            </Field>
            <Field label="Fim previsto (opcional)" icon="event_available">
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full bg-transparent text-sm focus:outline-none"
              />
            </Field>
          </div>

          <Field label="Status" icon="flag">
            <FormSelect
              bare
              value={status}
              onChange={(v) => setStatus(v as Status)}
              options={STATUS_OPTIONS.map((st) => ({ value: st, label: st }))}
            />
          </Field>

          <label className="block">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Observações
            </span>
            <div className="mt-1.5 rounded-xl border border-input bg-card px-3 py-2.5 focus-within:ring-2 focus-within:ring-primary/30 focus-within:border-primary transition">
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Orientações para a equipe…"
                className="w-full bg-transparent text-sm focus:outline-none placeholder:text-muted-foreground resize-none"
              />
            </div>
          </label>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center justify-center rounded-xl border border-input bg-card px-4 py-2.5 text-sm font-semibold hover:bg-accent transition"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition"
            >
              <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
                check
              </span>
              {isEdit ? "Salvar alterações" : "Salvar prescrição"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ConfirmDeleteDialog({
  target,
  open,
  onCancel,
  onConfirm,
}: {
  target: Prescription | null;
  open: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog open={open} onOpenChange={(o) => !o && onCancel()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 shrink-0 rounded-full bg-destructive-soft text-destructive flex items-center justify-center">
              <span className="material-symbols-outlined icon-fill" style={{ fontSize: 22 }}>
                warning
              </span>
            </div>
            <div className="flex-1">
              <AlertDialogTitle>Excluir prescrição?</AlertDialogTitle>
              <AlertDialogDescription className="mt-1">
                Esta ação não pode ser desfeita. A prescrição de{" "}
                <span className="font-semibold text-foreground">{target?.drug}</span> para{" "}
                <span className="font-semibold text-foreground">{target?.resident}</span> será
                removida permanentemente, junto com todos os registros de doses associados.
              </AlertDialogDescription>
            </div>
          </div>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            onClick={onConfirm}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            <span className="material-symbols-outlined mr-1" style={{ fontSize: 18 }}>
              delete
            </span>
            Excluir
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function Field({
  label,
  icon,
  children,
}: {
  label: string;
  icon: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
        {label}
      </span>
      <div className="mt-1.5 flex items-center gap-2 rounded-xl border border-input bg-card px-3 py-2.5 focus-within:ring-2 focus-within:ring-primary/30 focus-within:border-primary transition">
        <span className="material-symbols-outlined text-muted-foreground" style={{ fontSize: 20 }}>
          {icon}
        </span>
        {children}
      </div>
    </label>
  );
}
