import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AdminShell } from "@/components/AdminShell";
import { TablePagination } from "@/components/TablePagination";
import { useDebouncedValue } from "@/lib/debounce";
import { useResidentMutations, useResidents, useMe } from "@/lib/queries";
import { RESIDENT_STATUSES, type ResidentListItem, type ResidentStatus } from "@/lib/types";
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

type Status = ResidentStatus;
type Resident = ResidentListItem;

const PAGE_SIZE = 10;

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
    value >= 90
      ? "bg-success"
      : value >= 80
        ? "bg-info"
        : value >= 70
          ? "bg-warning"
          : "bg-destructive";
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
  const [active, setActive] = useState<"all" | ResidentStatus>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [toDelete, setToDelete] = useState<Resident | null>(null);

  const q = useDebouncedValue(search.trim());
  useEffect(() => setPage(1), [q, active]);

  const { can } = useMe();
  const {
    data,
    isPending: loading,
    isError,
    error,
    refetch,
  } = useResidents({
    page,
    pageSize: PAGE_SIZE,
    q: q || undefined,
    status: active === "all" ? undefined : active,
  });
  const { remove } = useResidentMutations();

  const confirmDelete = async () => {
    if (!toDelete) return;
    try {
      await remove.mutateAsync(toDelete.id);
      toast.success(`${toDelete.name} removido com sucesso`);
      setToDelete(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha ao remover residente");
    }
  };

  const residents = data?.items ?? [];
  const stats = data?.stats;
  const canWrite = can("resident:write");

  const tabs = [
    { key: "all" as const, label: "Todos", count: stats?.total },
    ...RESIDENT_STATUSES.map((st) => ({ key: st, label: st, count: stats?.byStatus[st] ?? 0 })),
  ];

  return (
    <AdminShell title="Residentes" subtitle={`${stats?.total ?? 0} residentes na instituição`}>
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">Residentes</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Acompanhe medicamentos, adesão e status de cada residente
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 rounded-xl border border-input bg-card px-3 py-2 w-64">
            <span
              className="material-symbols-outlined text-muted-foreground"
              style={{ fontSize: 20 }}
            >
              search
            </span>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar nome, quarto ou condição…"
              aria-label="Buscar residentes"
              className="flex-1 bg-transparent text-sm focus:outline-none placeholder:text-muted-foreground"
            />
          </div>
          {canWrite && (
            <Link
              to="/residentes/new"
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition"
            >
              <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
                person_add
              </span>
              Novo residente
            </Link>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-b border-border pb-3">
        {tabs.map((t) => {
          const isActive = active === t.key;
          return (
            <button
              key={t.key}
              onClick={() => setActive(t.key)}
              className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${
                isActive ? "bg-primary-soft text-primary" : "text-muted-foreground hover:bg-muted"
              }`}
            >
              {t.label}
              {t.count !== undefined && (
                <span
                  className={`rounded-full px-1.5 text-[11px] font-bold ${
                    isActive
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground"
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
              <span
                className="material-symbols-outlined animate-spin text-primary"
                style={{ fontSize: 40 }}
              >
                progress_activity
              </span>
            </div>
          ) : isError ? (
            <div className="p-10 text-center">
              <p className="text-sm font-semibold text-foreground">
                Não foi possível carregar os residentes
              </p>
              <p className="text-sm text-muted-foreground mt-1">{error.message}</p>
              <button
                onClick={() => refetch()}
                className="mt-4 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition"
              >
                Tentar novamente
              </button>
            </div>
          ) : residents.length === 0 ? (
            <p className="p-10 text-center text-sm text-muted-foreground">
              {q || active !== "all"
                ? "Nenhum residente encontrado com esses filtros."
                : "Nenhum residente cadastrado."}
            </p>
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
                {residents.map((r) => (
                  <tr key={r.id} className="hover:bg-muted/30 transition">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div
                          className={`h-10 w-10 shrink-0 rounded-full flex items-center justify-center text-xs font-bold ${r.avatarCls || "bg-primary-soft text-primary"}`}
                        >
                          {r.initials}
                        </div>
                        <div className="min-w-0">
                          <Link
                            to="/residentes/$id"
                            params={{ id: r.id }}
                            className="block font-semibold text-foreground truncate hover:underline"
                          >
                            {r.name}
                          </Link>
                          <p className="text-xs text-muted-foreground truncate">{r.condition}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-4 text-foreground font-medium">{r.room}</td>
                    <td className="px-3 py-4 text-muted-foreground">{r.age} anos</td>
                    <td className="px-3 py-4">
                      <span className="inline-flex items-center gap-1.5 text-foreground">
                        <span
                          className="material-symbols-outlined text-primary"
                          style={{ fontSize: 18 }}
                        >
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
                        <Link
                          to="/residentes/$id"
                          params={{ id: r.id }}
                          aria-label="Ver perfil"
                          className="rounded-lg p-2 text-muted-foreground hover:bg-accent hover:text-foreground transition"
                        >
                          <span className="material-symbols-outlined" style={{ fontSize: 20 }}>
                            visibility
                          </span>
                        </Link>
                        {canWrite && (
                          <>
                            <Link
                              to="/residentes/$id/edit"
                              params={{ id: r.id }}
                              aria-label="Editar"
                              className="rounded-lg p-2 text-muted-foreground hover:bg-accent hover:text-foreground transition"
                            >
                              <span className="material-symbols-outlined" style={{ fontSize: 20 }}>
                                edit
                              </span>
                            </Link>
                            <button
                              onClick={() => setToDelete(r)}
                              aria-label="Remover"
                              className="rounded-lg p-2 text-muted-foreground hover:bg-destructive-soft hover:text-destructive transition"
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
            noun={{ singular: "residente", plural: "residentes" }}
          />
        )}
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
                  não pode ser desfeita. As prescrições e os registros de doses deste residente
                  serão excluídos permanentemente.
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
              <span className="material-symbols-outlined mr-1" style={{ fontSize: 18 }}>
                delete
              </span>
              Remover
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AdminShell>
  );
}
