import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { TablePagination } from "@/components/TablePagination";
import { toast } from "sonner";
import { useDebouncedValue } from "@/lib/debounce";
import { useMe, useProfessionalMutations, useProfessionals } from "@/lib/queries";
import type { Professional, ProfessionalGroup } from "@/lib/types";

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

export const Route = createFileRoute("/equipe/")({
  head: () => ({
    meta: [
      { title: "Equipe — MediTrack" },
      { name: "description", content: "Profissionais de saúde da instituição." },
    ],
  }),
  component: EquipePage,
});

const PAGE_SIZE = 12;

const tabs: { key: "todos" | ProfessionalGroup; label: string }[] = [
  { key: "todos", label: "Todos os profissionais" },
  { key: "enfermagem", label: "Enfermagem" },
  { key: "cuidadores", label: "Cuidadores" },
  { key: "outros", label: "Outros" },
];

const toneMap = {
  primary: "bg-primary-soft text-primary",
  info: "bg-info-soft text-info",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning-foreground",
};

function EquipePage() {
  const [active, setActive] = useState<"todos" | ProfessionalGroup>("todos");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<Professional | null>(null);

  const q = useDebouncedValue(search.trim());
  useEffect(() => setPage(1), [q, active]);

  const { can } = useMe();
  const canWrite = can("professional:write");
  const {
    data,
    isPending: loading,
    isError,
    error,
    refetch,
  } = useProfessionals({
    page,
    pageSize: PAGE_SIZE,
    q: q || undefined,
    group: active === "todos" ? undefined : active,
  });
  const { remove } = useProfessionalMutations();

  const confirmDelete = async () => {
    if (!toDelete) return;
    try {
      await remove.mutateAsync(toDelete.id);
      toast.success(`${toDelete.name} removido da equipe`);
      setToDelete(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha ao remover profissional");
    }
  };

  const copyEmail = async (email?: string | null) => {
    if (!email) return;
    try {
      await navigator.clipboard.writeText(email);
      toast.success("E-mail copiado");
    } catch {
      toast.error("Não foi possível copiar o e-mail");
    }
  };

  const team = data?.items ?? [];
  const stats = data?.stats;

  const dynamicStats = [
    {
      icon: "badge",
      label: "Profissionais ativos",
      value: String(stats?.active ?? 0),
      hint: "No sistema",
      tone: "primary" as const,
    },
    {
      icon: "medical_services",
      label: "Equipe de enfermagem",
      value: String(stats?.nursing ?? 0),
      hint: "Profissionais",
      tone: "success" as const,
    },
    {
      icon: "health_and_safety",
      label: "Cuidadores",
      value: String(stats?.caregivers ?? 0),
      hint: "Profissionais",
      tone: "info" as const,
    },
    {
      icon: "group",
      label: "Total da equipe",
      value: String(stats?.total ?? 0),
      hint: "Profissionais cadastrados",
      tone: "warning" as const,
    },
  ];

  return (
    <AdminShell title="Equipe" subtitle={`${stats?.total ?? 0} profissionais na instituição`}>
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
              <p className="text-xs text-muted-foreground truncate">{s.hint}</p>
            </div>
          </div>
        ))}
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
            </button>
          );
        })}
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
            aria-label="Buscar profissionais"
            placeholder="Buscar profissional, registro ou função…"
            className="flex-1 bg-transparent text-sm focus:outline-none placeholder:text-muted-foreground"
          />
        </div>
        <div className="flex items-center gap-2">
          {canWrite && (
            <Link
              to="/equipe/new"
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition"
            >
              <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
                add
              </span>
              Novo profissional
            </Link>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {loading ? (
          <div className="col-span-full flex items-center justify-center p-10">
            <span
              className="material-symbols-outlined animate-spin text-primary"
              style={{ fontSize: 40 }}
            >
              progress_activity
            </span>
          </div>
        ) : isError ? (
          <div className="col-span-full text-center py-20">
            <p className="text-sm font-semibold text-foreground">
              Não foi possível carregar a equipe
            </p>
            <p className="text-sm text-muted-foreground mt-1">{error.message}</p>
            <button
              onClick={() => refetch()}
              className="mt-4 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition"
            >
              Tentar novamente
            </button>
          </div>
        ) : team.length === 0 ? (
          <div className="col-span-full text-center py-20 text-muted-foreground">
            Nenhum profissional encontrado.
          </div>
        ) : (
          team.map((p) => (
            <article
              key={p.id}
              className="rounded-2xl border border-border bg-card p-5 flex flex-col gap-4"
            >
              <header className="flex items-start gap-3">
                <div className="h-12 w-12 shrink-0 rounded-full bg-gradient-to-br from-primary to-info flex items-center justify-center text-primary-foreground font-bold text-sm">
                  {p.initials}
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-base font-bold text-foreground truncate">{p.name}</h3>
                  <p className="text-xs text-muted-foreground truncate">{p.role}</p>
                </div>
              </header>

              <dl className="grid grid-cols-1 gap-2 text-sm">
                <div className="rounded-xl bg-muted/40 p-3">
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Registro
                  </dt>
                  <dd className="font-semibold text-foreground tabular-nums">
                    {p.registry || "—"}
                  </dd>
                </div>
                <div className="flex items-center gap-2 text-muted-foreground">
                  <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
                    mail
                  </span>
                  <span className="text-sm text-foreground truncate">{p.email || "—"}</span>
                </div>
                <div className="flex items-center gap-2 text-muted-foreground">
                  <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
                    call
                  </span>
                  <span className="text-sm text-foreground tabular-nums">{p.phone || "—"}</span>
                </div>
              </dl>

              <footer className="flex items-center justify-end gap-2 pt-1">
                {canWrite && (
                  <>
                    <Link
                      to="/equipe/$id/edit"
                      params={{ id: p.id }}
                      aria-label="Editar"
                      className="rounded-xl p-2 text-muted-foreground hover:bg-accent hover:text-foreground transition"
                    >
                      <span className="material-symbols-outlined" style={{ fontSize: 20 }}>
                        edit
                      </span>
                    </Link>
                    <div className="relative">
                      <button
                        type="button"
                        aria-label="Mais opções"
                        onClick={() => setOpenMenu((cur) => (cur === p.id ? null : p.id))}
                        className="rounded-xl p-2 text-muted-foreground hover:bg-accent hover:text-foreground transition"
                      >
                        <span className="material-symbols-outlined" style={{ fontSize: 20 }}>
                          more_vert
                        </span>
                      </button>
                      {openMenu === p.id && (
                        <>
                          <div
                            className="fixed inset-0 z-10"
                            onClick={() => setOpenMenu(null)}
                            aria-hidden
                          />
                          <div
                            role="menu"
                            className="absolute right-0 bottom-full mb-2 z-20 w-52 rounded-xl border border-border bg-card shadow-lg overflow-hidden"
                          >
                            <Link
                              to="/equipe/$id/edit"
                              params={{ id: p.id }}
                              onClick={() => setOpenMenu(null)}
                              className="flex items-center gap-2 px-3 py-2.5 text-sm text-foreground hover:bg-muted transition"
                            >
                              <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
                                edit
                              </span>
                              Editar profissional
                            </Link>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenu(null);
                                void copyEmail(p.email);
                              }}
                              className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-foreground hover:bg-muted transition text-left"
                            >
                              <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
                                content_copy
                              </span>
                              Copiar e-mail
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenu(null);
                                setToDelete(p);
                              }}
                              className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-destructive hover:bg-destructive/10 transition text-left border-t border-border"
                            >
                              <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
                                delete
                              </span>
                              Remover
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </>
                )}
              </footer>
            </article>
          ))
        )}
      </div>

      {data && (
        <div className="rounded-2xl border border-border bg-card overflow-hidden">
          <TablePagination
            page={data.page}
            pageCount={data.pageCount}
            total={data.total}
            pageSize={data.pageSize}
            onPageChange={setPage}
            noun={{ singular: "profissional", plural: "profissionais" }}
          />
        </div>
      )}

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
                <AlertDialogTitle>Remover profissional?</AlertDialogTitle>
                <AlertDialogDescription className="mt-1">
                  Tem certeza que deseja remover{" "}
                  <span className="font-semibold text-foreground">{toDelete?.name}</span> da equipe?
                  Esta ação não pode ser desfeita.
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
