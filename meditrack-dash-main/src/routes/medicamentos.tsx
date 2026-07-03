import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AdminShell } from "@/components/AdminShell";
import { getPrescriptions, createPrescription, updatePrescription, deletePrescription, getResidents } from "@/lib/api";
import { exportTablePdf } from "@/lib/pdf";
import { requireAuth } from "@/lib/auth";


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

type Status = "Ativa" | "Pausada" | "Encerrada";
type DrugIcon = "pill" | "medication" | "vaccines";

type Prescription = {
  id: string;
  drug: string;
  drugIcon: DrugIcon;
  resident: string;
  dose: string;
  frequency: string;
  times: string[];
  status: Status;
  notes?: string;
  startDate?: string;
  endDate?: string;
};

type Resident = {
  id: string;
  name: string;
};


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
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider ${map[status]}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {status}
    </span>
  );
}

function MedicamentosPage() {
  const [rows, setRows] = useState<Prescription[]>([]);
  const [residents, setResidents] = useState<Resident[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Prescription | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Prescription | null>(null);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [pData, rData] = await Promise.all([getPrescriptions(), getResidents()]);
      setRows(pData);
      setResidents(rData);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);


  const openNew = () => { setEditing(null); setShowModal(true); };
  const openEdit = (p: Prescription) => { setEditing(p); setShowModal(true); };

  const handleSave = async (data: any) => {
    try {
      if (editing) {
        await updatePrescription(editing.id, data);
        toast.success("Prescrição atualizada com sucesso!");
      } else {
        await createPrescription(data);
        toast.success("Prescrição cadastrada com sucesso!");
      }
      fetchData();
      setShowModal(false);
      setEditing(null);
    } catch (err: any) {
      toast.error(err.message || "Falha ao salvar prescrição");
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deletePrescription(deleteTarget.id);
      setRows((prev) => prev.filter((r) => r.id !== deleteTarget.id));
      toast.success("Prescrição removida com sucesso");
      setDeleteTarget(null);
    } catch (err: any) {
      toast.error(err.message || "Falha ao remover prescrição");
    }
  };

  const handleExport = () => {
    if (rows.length === 0) {
      toast.error("Não há prescrições para exportar");
      return;
    }
    exportTablePdf({
      title: "Prescrições de Medicamentos",
      subtitle: `${rows.length} prescrições cadastradas`,
      filename: `meditrack-prescricoes-${new Date().toISOString().split("T")[0]}.pdf`,
      head: ["Medicamento", "Residente", "Dosagem", "Frequência", "Horários", "Status"],
      body: rows.map((r) => [
        r.drug,
        r.resident,
        r.dose,
        r.frequency,
        (r.times ?? []).join(", "),
        r.status,
      ]),
    });
    toast.success("PDF gerado com sucesso");
  };

  const activePrescriptions = rows.filter(r => r.status === "Ativa").length;
  const uniqueDrugs = new Set(rows.map(r => r.drug)).size;
  const uniqueResidents = new Set(rows.map(r => r.resident)).size;

  const dynamicStats = [
    { icon: "prescriptions", label: "Prescrições ativas", value: activePrescriptions.toString(), tone: "primary" as const },
    { icon: "medication", label: "Total de prescrições", value: rows.length.toString(), tone: "info" as const },
    { icon: "inventory_2", label: "Medicamentos únicos", value: uniqueDrugs.toString(), tone: "success" as const },
    { icon: "group", label: "Residentes atendidos", value: uniqueResidents.toString(), tone: "warning" as const },
  ];

  return (
    <AdminShell title="Medicamentos" subtitle={`${rows.length} prescrições listadas`}>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {dynamicStats.map((s) => (
          <div key={s.label} className="rounded-2xl border border-border bg-card p-5 flex items-center gap-4">
            <div className={`h-12 w-12 shrink-0 rounded-xl flex items-center justify-center ${toneMap[s.tone]}`}>
              <span className="material-symbols-outlined icon-fill" style={{ fontSize: 24 }}>{s.icon}</span>
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground truncate">{s.label}</p>
              <p className="text-2xl font-bold text-foreground tabular-nums">{s.value}</p>
            </div>
          </div>
        ))}
      </div>


      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="flex-1 flex items-center gap-2 rounded-xl border border-input bg-card px-3 py-2.5">
          <span className="material-symbols-outlined text-muted-foreground" style={{ fontSize: 20 }}>search</span>
          <input
            placeholder="Buscar medicamento, residente ou prescrição…"
            className="flex-1 bg-transparent text-sm focus:outline-none placeholder:text-muted-foreground"
          />
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleExport}
            className="inline-flex items-center gap-2 rounded-xl border border-input bg-card px-4 py-2.5 text-sm font-semibold text-foreground hover:bg-accent transition"
          >
            <span className="material-symbols-outlined text-destructive" style={{ fontSize: 18 }}>picture_as_pdf</span>
            Exportar PDF
          </button>
          <button
            onClick={openNew}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition"
          >
            <span className="material-symbols-outlined" style={{ fontSize: 18 }}>add</span>
            Nova prescrição
          </button>
        </div>
      </div>

      <section className="rounded-2xl border border-border bg-card overflow-hidden">
        <div className="overflow-x-auto min-h-[200px] flex flex-col">
          {loading ? (
            <div className="flex-1 flex items-center justify-center p-10">
              <span className="material-symbols-outlined animate-spin text-primary" style={{ fontSize: 40 }}>
                progress_activity
              </span>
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
                        <span className="material-symbols-outlined icon-fill" style={{ fontSize: 22 }}>{r.drugIcon}</span>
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
                        <span key={t} className="inline-flex items-center rounded-md bg-muted px-2 py-0.5 text-xs font-semibold text-foreground tabular-nums">
                          {t}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-3 py-4"><StatusBadge status={r.status} /></td>
                  <td className="px-5 py-4">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        aria-label="Editar"
                        onClick={() => openEdit(r)}
                        className="rounded-lg p-2 text-muted-foreground hover:bg-accent hover:text-foreground transition"
                      >
                        <span className="material-symbols-outlined" style={{ fontSize: 20 }}>edit</span>
                      </button>
                      <button
                        aria-label="Excluir"
                        onClick={() => setDeleteTarget(r)}
                        className="rounded-lg p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition"
                      >
                        <span className="material-symbols-outlined" style={{ fontSize: 20 }}>delete</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-sm text-muted-foreground">
                    Nenhuma prescrição cadastrada.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>

        <div className="flex items-center justify-between gap-3 px-5 py-4 border-t border-border">
          <p className="text-sm text-muted-foreground">
            <span className="font-semibold text-foreground">{rows.length}</span>{" "}
            {rows.length === 1 ? "prescrição cadastrada" : "prescrições cadastradas"}
          </p>
        </div>
      </section>

      {showModal && (
        <PrescriptionModal
          initial={editing}
          residents={residents}
          onClose={() => { setShowModal(false); setEditing(null); }}
          onSave={handleSave}
        />

      )}

      {deleteTarget && (
        <ConfirmDeleteDialog
          target={deleteTarget}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={handleDelete}
        />
      )}
    </AdminShell>
  );
}

function PrescriptionModal({
  initial,
  residents,
  onClose,
  onSave,
}: {
  initial: Prescription | null;
  residents: Resident[];
  onClose: () => void;
  onSave: (p: any) => void;
}) {
  const isEdit = !!initial;

  // We need to find the residentId from the name if it's an edit, 
  // or handle the fact that the backend wants residentId.
  const initialResidentId = initial 
    ? residents.find(r => r.name === (initial as any).resident)?.id ?? ""
    : "";

  const [drug, setDrug] = useState(initial?.drug ?? "");
  const [residentId, setResidentId] = useState(initialResidentId);
  const [dose, setDose] = useState(initial?.dose ?? "");
  const [frequency, setFrequency] = useState(initial?.frequency ?? "1x ao dia");
  const [status, setStatus] = useState<Status>(initial?.status ?? "Ativa");
  const [times, setTimes] = useState<string[]>(initial?.times ?? ["08:00"]);
  const [newTime, setNewTime] = useState("");
  const [startDate, setStartDate] = useState(initial?.startDate?.split("T")[0] ?? new Date().toISOString().split("T")[0]);
  const [endDate, setEndDate] = useState(initial?.endDate?.split("T")[0] ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");


  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const addTime = () => {
    if (newTime && !times.includes(newTime)) {
      setTimes([...times, newTime].sort());
      setNewTime("");
    }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!drug.trim() || !residentId || !dose.trim()) return;
    onSave({
      drug: drug.trim(),
      drugIcon: initial?.drugIcon ?? "pill",
      residentId,
      dose: dose.trim(),
      frequency,
      times,
      status,
      notes,
      startDate: new Date(startDate).toISOString(),
      endDate: endDate ? new Date(endDate).toISOString() : null,
    });
  };


  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-foreground/40 backdrop-blur-sm" onClick={onClose}>
      <div
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-card border border-border shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-border sticky top-0 bg-card z-10">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-primary-soft text-primary flex items-center justify-center">
              <span className="material-symbols-outlined icon-fill" style={{ fontSize: 22 }}>prescriptions</span>
            </div>
            <div>
              <h3 className="text-lg font-bold text-foreground">{isEdit ? "Editar Prescrição" : "Nova Prescrição"}</h3>
              <p className="text-xs text-muted-foreground">
                {isEdit ? "Atualize os dados da prescrição" : "Cadastre uma nova prescrição médica"}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg p-2 text-muted-foreground hover:bg-accent hover:text-foreground transition">
            <span className="material-symbols-outlined" style={{ fontSize: 22 }}>close</span>
          </button>
        </div>

        <form className="p-6 space-y-5" onSubmit={submit}>
          <Field label="Residente" icon="person">
            <select
              value={residentId}
              onChange={(e) => setResidentId(e.target.value)}
              className="w-full bg-transparent text-sm focus:outline-none"
            >
              <option value="">Selecione um residente…</option>
              {residents.map(r => (
                <option key={r.id} value={r.id}>{r.name}</option>
              ))}
            </select>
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
              <select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value)}
                className="w-full bg-transparent text-sm focus:outline-none"
              >
                <option>1x ao dia</option>
                <option>2x ao dia</option>
                <option>3x ao dia</option>
                <option>1x por semana</option>
                <option>Se necessário</option>
              </select>
            </Field>
          </div>

          <div>
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Horários</span>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 rounded-xl border border-input bg-card p-3">
              {times.map((t) => (
                <span key={t} className="inline-flex items-center gap-1 rounded-full bg-primary-soft text-primary px-2.5 py-1 text-xs font-semibold tabular-nums">
                  {t}
                  <button type="button" onClick={() => setTimes(times.filter((x) => x !== t))}>
                    <span className="material-symbols-outlined" style={{ fontSize: 14 }}>close</span>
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
                <span className="material-symbols-outlined" style={{ fontSize: 14 }}>add</span>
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
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as Status)}
              className="w-full bg-transparent text-sm focus:outline-none"
            >
              <option>Ativa</option>
              <option>Pausada</option>
              <option>Encerrada</option>
            </select>
          </Field>

          <label className="block">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Observações</span>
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
              <span className="material-symbols-outlined" style={{ fontSize: 18 }}>check</span>
              {isEdit ? "Salvar alterações" : "Salvar prescrição"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ConfirmDeleteDialog({
  target,
  onCancel,
  onConfirm,
}: {
  target: Prescription;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-foreground/40 backdrop-blur-sm"
      onClick={onCancel}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-md rounded-2xl bg-card border border-border shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6">
          <div className="flex items-start gap-4">
            <div className="h-12 w-12 shrink-0 rounded-xl bg-destructive/10 text-destructive flex items-center justify-center">
              <span className="material-symbols-outlined icon-fill" style={{ fontSize: 26 }}>warning</span>
            </div>
            <div className="min-w-0">
              <h3 className="text-lg font-bold text-foreground">Excluir prescrição?</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Esta ação não pode ser desfeita. A prescrição de{" "}
                <span className="font-semibold text-foreground">{target.drug}</span> para{" "}
                <span className="font-semibold text-foreground">{target.resident}</span> será removida permanentemente.
              </p>
            </div>
          </div>
        </div>
        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-3 px-6 py-4 border-t border-border bg-muted/30 rounded-b-2xl">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center justify-center rounded-xl border border-input bg-card px-4 py-2.5 text-sm font-semibold hover:bg-accent transition"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-destructive px-5 py-2.5 text-sm font-semibold text-destructive-foreground hover:bg-destructive/90 transition"
          >
            <span className="material-symbols-outlined" style={{ fontSize: 18 }}>delete</span>
            Excluir
          </button>
        </div>
      </div>
    </div>
  );
}

function Field({ label, icon, children }: { label: string; icon: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{label}</span>
      <div className="mt-1.5 flex items-center gap-2 rounded-xl border border-input bg-card px-3 py-2.5 focus-within:ring-2 focus-within:ring-primary/30 focus-within:border-primary transition">
        <span className="material-symbols-outlined text-muted-foreground" style={{ fontSize: 20 }}>{icon}</span>
        {children}
      </div>
    </label>
  );
}
