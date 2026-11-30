import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { AdminShell } from "@/components/AdminShell";
import { useAdminMutations, useAdmins, useMe } from "@/lib/queries";
import type { Admin } from "@/lib/types";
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

export const Route = createFileRoute("/admins/")({
  head: () => ({
    meta: [
      { title: "Administradores — MediTrack" },
      { name: "description", content: "Gerencie quem tem acesso ao painel da instituição." },
    ],
  }),
  component: AdminsPage,
});

function AdminsPage() {
  const [toDelete, setToDelete] = useState<Admin | null>(null);
  const { data: admins = [], isError, error, refetch } = useAdmins();
  const { remove } = useAdminMutations();
  const { user: me } = useMe();

  const confirmDelete = async () => {
    if (!toDelete) return;
    try {
      await remove.mutateAsync(toDelete.id);
      toast.success("Administrador removido");
      setToDelete(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha ao remover administrador");
    }
  };

  return (
    <AdminShell title="Painel Administrativo" subtitle="Controle de acessos e permissões">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">Administradores</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Gerencie quem tem acesso ao painel da instituição
          </p>
        </div>
        <Link
          to="/admins/new"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition"
        >
          <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
            person_add
          </span>
          Novo administrador
        </Link>
      </div>

      <div className="rounded-2xl border border-border bg-primary-soft/60 px-5 py-4 flex items-start gap-3">
        <span
          className="material-symbols-outlined icon-fill text-primary mt-0.5"
          style={{ fontSize: 22 }}
        >
          info
        </span>
        <div className="text-sm">
          <p className="text-foreground">
            <span className="font-semibold">Apenas Super Admins</span> podem cadastrar, editar ou
            remover administradores.
          </p>
          <p className="text-muted-foreground mt-0.5">
            Você está logada como <span className="font-semibold text-primary">Super Admin</span>.
          </p>
        </div>
      </div>

      <section className="rounded-2xl border border-border bg-card overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <div className="flex items-center gap-2">
            <h3 className="text-base font-bold text-foreground">Admins Ativos</h3>
            <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground">
              {admins.length}
            </span>
          </div>
          <button className="text-sm font-semibold text-primary hover:underline">
            Ver auditoria
          </button>
        </div>
        <ul className="divide-y divide-border">
          {admins.map((a) => (
            <li key={a.id} className="px-5 py-4 hover:bg-muted/30 transition">
              <div className="flex items-center gap-4">
                <div
                  className={`h-12 w-12 shrink-0 rounded-full flex items-center justify-center text-sm font-bold ${a.profile?.avatarCls ?? "bg-accent text-accent-foreground"}`}
                >
                  {a.profile?.initials ?? "??"}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-semibold text-foreground truncate">
                      {a.profile?.name ?? a.email}
                    </p>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider ${
                        a.role === "SUPER_ADMIN"
                          ? "bg-primary-soft text-primary"
                          : "bg-info-soft text-info"
                      }`}
                    >
                      {a.role === "SUPER_ADMIN" ? "Super Admin" : "Admin"}
                    </span>
                    {a.id === me?.id && (
                      <span className="rounded-full bg-success-soft text-success px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider">
                        Você
                      </span>
                    )}
                  </div>
                  <p className="mt-1 inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <span className="material-symbols-outlined" style={{ fontSize: 14 }}>
                      history
                    </span>
                    Último acesso:{" "}
                    {a.lastAccess ? new Date(a.lastAccess).toLocaleString("pt-BR") : "—"}
                  </p>
                </div>
                {a.id !== me?.id && (
                  <div className="flex items-center gap-1">
                    <Link
                      to="/admins/$id/edit"
                      params={{ id: a.id }}
                      aria-label="Editar"
                      className="rounded-lg p-2 text-muted-foreground hover:bg-accent hover:text-foreground transition"
                    >
                      <span className="material-symbols-outlined" style={{ fontSize: 20 }}>
                        edit
                      </span>
                    </Link>
                    <button
                      onClick={() => setToDelete(a)}
                      aria-label="Remover"
                      className="rounded-lg p-2 text-muted-foreground hover:bg-destructive-soft hover:text-destructive transition"
                    >
                      <span className="material-symbols-outlined" style={{ fontSize: 20 }}>
                        delete
                      </span>
                    </button>
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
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
                <AlertDialogTitle>Remover administrador?</AlertDialogTitle>
                <AlertDialogDescription className="mt-1">
                  Tem certeza que deseja remover{" "}
                  <span className="font-semibold text-foreground">
                    {toDelete?.profile?.name ?? toDelete?.email}
                  </span>
                  ? Esta ação não pode ser desfeita e o acesso ao painel será revogado
                  imediatamente.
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
