import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import { AdminShell } from "@/components/AdminShell";
import { getResidents, deleteResident } from "@/lib/api";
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

export const Route = createFileRoute("/residentes/")({
  head: () => ({
    meta: [
      { title: "Residentes — MediTrack" },
      { name: "description", content: "Gerencie os residentes ativos da instituição." },
    ],
  }),
  component: ResidentesPage,
});

type Status = "Em dia" | "Atrasado" | "Programado" | "Pausado";

type Resident = {
  id: string;
  initials: string;
  name: string;
  condition: string;
  room: string;
  age: number;
  meds: number;
  adherence: number;
  nextDose: string;
  nextDoseHint?: "late" | "ok" | "scheduled";
  status: Status;
  avatarCls: string;
};

const tabs = [
  { label: "Todos", count: 0, key: "all" },
  { label: "Em atraso hoje", count: 0, key: "late" },
  { label: "Aniversariantes", count: 0, key: "birthday" },
  { label: "Recém cadastrados", key: "new" },
  { label: "Alta médica próxima", key: "discharge" },
];

function StatusBadge({ status }: { status: Status }) {
  const map: Record<Status, string> = {
    "Em dia": "bg-success-soft text-success",
    Atrasado: "bg-destructive-soft text-destructive",
    Programado: "bg-info-soft text-info",
    Pausado: "bg-muted text-muted-foreground",
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider ${map[status] || "bg-muted text-muted-foreground"}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {status}
    </span>
  );
}

function AdherenceBar({ value }: { value: number }) {
  const tone =
    value >= 90 ? "bg-success" : value >= 80 ? "bg-info" : value >= 70 ? "bg-warning" : "bg-destructive";
  return (
    <div className="flex items-center gap-2 min-w-[110px]">
      <div className="flex-1 h-1.5 rounded-full bg-muted overflow-hidden">
        <div className={`h-full ${tone}`} style={{ width: `${value}%` }} />
      </div>
      <span className="text-xs font-semibold text-foreground tabular-nums">{value}%</span>
    </div>
  );
}

function ResidentesPage() {
  const [active, setActive] = useState("all");
  const [residents, setResidents] = useState<Resident[]>([]);
  const [loading, setLoading] = useState(true);
  const [toDelete, setToDelete] = useState<Resident | null>(null);

  const fetchResidents = () => {
    setLoading(true);
    getResidents().then(data => {
      setResidents(data);
      setLoading(false);
    }).catch(err => {
      console.error(err);
      setLoading(false);
    });
  };

  useEffect(() => {
    fetchResidents();
  }, []);

  const confirmDelete = async () => {
    if (!toDelete) return;
    try {
      await deleteResident(toDelete.id);
      setResidents((curr) => curr.filter((r) => r.id !== toDelete.id));
      toast.success(`${toDelete.name} removido com sucesso`);
      setToDelete(null);
    } catch (err: any) {
      toast.error(err.message || "Falha ao remover residente");
    }
  };

  const filteredResidents = residents.filter(r => {
    if (active === "all") return true;
    if (active === "late") return r.status === "Atrasado";
    return true;
  });

  const lateCount = residents.filter(r => r.status === "Atrasado").length;

  const dynamicTabs = tabs.map(t => {
    if (t.key === "all") return { ...t, count: residents.length };
    if (t.key === "late") return { ...t, count: lateCount };
    return t;
  });

  return (
    <AdminShell title="Residentes" subtitle={`${residents.length} residentes ativos na instituição`}>
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">Residentes</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Acompanhe medicamentos, adesão e status de cada residente
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button className="inline-flex items-center gap-2 rounded-xl border border-input bg-card px-4 py-2.5 text-sm font-semibold text-foreground hover:bg-accent transition">
            <span className="material-symbols-outlined" style={{ fontSize: 18 }}>filter_list</span>
            Filtros
          </button>
          <Link
            to="/residentes/new"
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition"
          >
            <span className="material-symbols-outlined" style={{ fontSize: 18 }}>person_add</span>
            Novo residente
          </Link>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-b border-border pb-3">
        {dynamicTabs.map((t) => {
          const isActive = active === t.key;
          return (
            <button
              key={t.key}
              onClick={() => setActive(t.key)}
              className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${
                isActive
                  ? "bg-primary-soft text-primary"
                  : "text-muted-foreground hover:bg-muted"
              }`}
            >
              {t.label}
              {t.count !== undefined && (
                <span
                  className={`rounded-full px-1.5 text-[11px] font-bold ${
                    isActive ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                  }`}
                >
                  {t.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <section className="rounded-2xl border border-border bg-card overflow-hidden">
        <div className="overflow-x-auto">
          {loading ? (
            <div className="flex items-center justify-center p-10">
              <span className="material-symbols-outlined animate-spin text-primary" style={{ fontSize: 40 }}>
                progress_activity
              </span>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-muted/50 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <th className="px-5 py-3">Residente</th>
                  <th className="px-3 py-3">Quarto</th>
                  <th className="px-3 py-3">Idade</th>
                  <th className="px-3 py-3">Medicamentos ativos</th>
                  <th className="px-3 py-3">Adesão (30d)</th>
                  <th className="px-3 py-3">Próxima dose</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredResidents.map((r) => (
                  <tr key={r.id} className="hover:bg-muted/30 transition">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className={`h-10 w-10 shrink-0 rounded-full flex items-center justify-center text-xs font-bold ${r.avatarCls || "bg-primary-soft text-primary"}`}>
                          {r.initials}
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-foreground truncate">{r.name}</p>
                          <p className="text-xs text-muted-foreground truncate">{r.condition}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-4 text-foreground font-medium">{r.room}</td>
                    <td className="px-3 py-4 text-muted-foreground">{r.age} anos</td>
                    <td className="px-3 py-4">
                      <span className="inline-flex items-center gap-1.5 text-foreground">
                        <span className="material-symbols-outlined text-primary" style={{ fontSize: 18 }}>
                          medical_services
                        </span>
                        <span className="font-semibold">{r.meds || 0}</span>
                        <span className="text-muted-foreground">med</span>
                      </span>
                    </td>
                    <td className="px-3 py-4">
                      <AdherenceBar value={r.adherence || 0} />
                    </td>
                    <td className="px-3 py-4">
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-medium ${
                          r.nextDoseHint === "late"
                            ? "text-destructive"
                            : r.nextDoseHint === "scheduled"
                              ? "text-info"
                              : r.nextDoseHint === "ok"
                                ? "text-foreground"
                                : "text-muted-foreground"
                        }`}
                      >
                        <span className="material-symbols-outlined" style={{ fontSize: 16 }}>
                          {r.nextDoseHint === "late" ? "timer" : "schedule"}
                        </span>
                        {r.nextDose || "Sem doses"}
                      </span>
                    </td>
                    <td className="px-3 py-4">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          aria-label="Ver"
                          className="rounded-lg p-2 text-muted-foreground hover:bg-accent hover:text-foreground transition"
                        >
                          <span className="material-symbols-outlined" style={{ fontSize: 20 }}>visibility</span>
                        </button>
                        <Link
                          to="/residentes/$id/edit"
                          params={{ id: r.id }}
                          aria-label="Editar"
                          className="rounded-lg p-2 text-muted-foreground hover:bg-accent hover:text-foreground transition"
                        >
                          <span className="material-symbols-outlined" style={{ fontSize: 20 }}>edit</span>
                        </Link>
                        <button
                          onClick={() => setToDelete(r)}
                          aria-label="Remover"
                          className="rounded-lg p-2 text-muted-foreground hover:bg-destructive-soft hover:text-destructive transition"
                        >
                          <span className="material-symbols-outlined" style={{ fontSize: 20 }}>delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 px-5 py-4 border-t border-border">
          <p className="text-sm text-muted-foreground">
            Mostrando <span className="font-semibold text-foreground">{filteredResidents.length}</span> de{" "}
            <span className="font-semibold text-foreground">{residents.length}</span> residentes
          </p>
        </div>
      </section>

      <footer className="pt-4 pb-2 text-center text-xs text-muted-foreground">
        © 2026 MediTrack. Todos os direitos reservados.
      </footer>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <div className="flex items-start gap-3">
              <div className="h-10 w-10 shrink-0 rounded-full bg-destructive-soft text-destructive flex items-center justify-center">
                <span className="material-symbols-outlined icon-fill" style={{ fontSize: 22 }}>
                  warning
                </span>
              </div>
              <div className="flex-1">
                <AlertDialogTitle>Remover residente?</AlertDialogTitle>
                <AlertDialogDescription className="mt-1">
                  Tem certeza que deseja remover{" "}
                  <span className="font-semibold text-foreground">{toDelete?.name}</span>? Esta ação
                  não pode ser desfeita e todo o histórico de medicação será arquivado.
                </AlertDialogDescription>
              </div>
            </div>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              <span className="material-symbols-outlined mr-1" style={{ fontSize: 18 }}>delete</span>
              Remover
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AdminShell>
  );
}
