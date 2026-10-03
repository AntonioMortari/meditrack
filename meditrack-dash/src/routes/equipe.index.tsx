import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { toast } from "sonner";
import { getProfessionals, deleteProfessional } from "@/lib/api";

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

type Professional = {
  id: string;
  name: string;
  role: string;
  initials: string;
  registry: string;
  email: string;
  phone: string;
  active: boolean;
  confirmations?: string;
  residents?: string;
};


const tabs = [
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
  const [active, setActive] = useState("todos");
  const [professionals, setProfessionals] = useState<Professional[]>([]);
  const [loading, setLoading] = useState(true);
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<Professional | null>(null);

  const fetchData = async () => {
    setLoading(true);
    try {
      const data = await getProfessionals();
      setProfessionals(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const confirmDelete = async () => {
    if (!toDelete) return;
    try {
      await deleteProfessional(toDelete.id);
      setProfessionals((prev) => prev.filter((p) => p.id !== toDelete.id));
      toast.success(`${toDelete.name} removido da equipe`);
      setToDelete(null);
    } catch (err: any) {
      toast.error(err.message || "Falha ao remover profissional");
    }
  };

  const nursingCount = professionals.filter(p => p.role.toLowerCase().includes("enferm")).length;
  const caregiverCount = professionals.filter(p => p.role.toLowerCase().includes("cuidador")).length;
  const activeCount = professionals.filter(p => p.active).length;

  const dynamicStats = [
    { icon: "badge", label: "Profissionais ativos", value: activeCount.toString(), hint: "No sistema", tone: "primary" as const },
    { icon: "medical_services", label: "Equipe de enfermagem", value: nursingCount.toString(), hint: "Profissionais", tone: "success" as const },
    { icon: "health_and_safety", label: "Cuidadores", value: caregiverCount.toString(), hint: "Profissionais", tone: "info" as const },
    { icon: "group", label: "Total da equipe", value: professionals.length.toString(), hint: "Profissionais cadastrados", tone: "warning" as const },
  ];

  const filteredTeam = professionals.filter((p) => {
    if (active === "todos") return true;
    if (active === "enfermagem") return p.role.toLowerCase().includes("enferm");
    if (active === "cuidadores") return p.role.toLowerCase().includes("cuidador");
    if (active === "outros") return !p.role.toLowerCase().includes("enferm") && !p.role.toLowerCase().includes("cuidador");
    return true;
  });


  return (
    <AdminShell title="Equipe" subtitle={`${professionals.length} profissionais ativos na instituição`}>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {dynamicStats.map((s) => (

          <div key={s.label} className="rounded-2xl border border-border bg-card p-5 flex items-center gap-4">
            <div className={`h-12 w-12 shrink-0 rounded-xl flex items-center justify-center ${toneMap[s.tone]}`}>
              <span className="material-symbols-outlined icon-fill" style={{ fontSize: 24 }}>{s.icon}</span>
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground truncate">{s.label}</p>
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
          <span className="material-symbols-outlined text-muted-foreground" style={{ fontSize: 20 }}>search</span>
          <input
            placeholder="Buscar profissional, registro ou função…"
            className="flex-1 bg-transparent text-sm focus:outline-none placeholder:text-muted-foreground"
          />
        </div>
        <div className="flex items-center gap-2">
          <button className="inline-flex items-center gap-2 rounded-xl border border-input bg-card px-4 py-2.5 text-sm font-semibold text-foreground hover:bg-accent transition">
            <span className="material-symbols-outlined" style={{ fontSize: 18 }}>tune</span>
            Filtros
          </button>
          <Link to="/equipe/new" className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition">
            <span className="material-symbols-outlined" style={{ fontSize: 18 }}>add</span>
            Novo profissional
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {loading ? (
          <div className="col-span-full flex items-center justify-center p-10">
            <span className="material-symbols-outlined animate-spin text-primary" style={{ fontSize: 40 }}>
              progress_activity
            </span>
          </div>
        ) : filteredTeam.length === 0 ? (
          <div className="col-span-full text-center py-20 text-muted-foreground">
            Nenhum profissional encontrado.
          </div>
        ) : (
          filteredTeam.map((p) => (

          <article key={p.id} className="rounded-2xl border border-border bg-card p-5 flex flex-col gap-4">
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
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Registro</dt>
                <dd className="font-semibold text-foreground tabular-nums">{p.registry}</dd>
              </div>
              <div className="flex items-center gap-2 text-muted-foreground">
                <span className="material-symbols-outlined" style={{ fontSize: 18 }}>mail</span>
                <span className="text-sm text-foreground truncate">{p.email}</span>
              </div>
              <div className="flex items-center gap-2 text-muted-foreground">
                <span className="material-symbols-outlined" style={{ fontSize: 18 }}>call</span>
                <span className="text-sm text-foreground tabular-nums">{p.phone}</span>
              </div>
            </dl>

            <footer className="flex items-center gap-2 pt-1">
              <button className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-input bg-card px-3 py-2 text-sm font-semibold text-foreground hover:bg-accent transition">
                <span className="material-symbols-outlined" style={{ fontSize: 18 }}>visibility</span>
                Ver perfil
              </button>
              <Link
                to="/equipe/$id/edit"
                params={{ id: p.id }}
                aria-label="Editar"
                className="rounded-xl p-2 text-muted-foreground hover:bg-accent hover:text-foreground transition"
              >
                <span className="material-symbols-outlined" style={{ fontSize: 20 }}>edit</span>
              </Link>
              <div className="relative">
                <button
                  type="button"
                  aria-label="Mais opções"
                  onClick={() => setOpenMenu((cur) => (cur === p.id ? null : p.id))}
                  className="rounded-xl p-2 text-muted-foreground hover:bg-accent hover:text-foreground transition"
                >
                  <span className="material-symbols-outlined" style={{ fontSize: 20 }}>more_vert</span>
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
                        <span className="material-symbols-outlined" style={{ fontSize: 18 }}>edit</span>
                        Editar profissional
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          setOpenMenu(null);
                          alert(`E-mail copiado: ${p.email}`);
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-foreground hover:bg-muted transition text-left"
                      >
                        <span className="material-symbols-outlined" style={{ fontSize: 18 }}>content_copy</span>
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
                        <span className="material-symbols-outlined" style={{ fontSize: 18 }}>delete</span>
                        Remover
                      </button>
                    </div>
                  </>
                )}
              </div>
            </footer>
          </article>
        ))

        )}
      </div>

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
                  Tem certeza que deseja remover <span className="font-semibold text-foreground">{toDelete?.name}</span> da equipe?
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
              <span className="material-symbols-outlined mr-1" style={{ fontSize: 18 }}>delete</span>
              Remover
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AdminShell>
  );
}
