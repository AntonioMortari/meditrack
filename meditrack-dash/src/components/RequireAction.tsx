import type { ReactNode } from "react";
import { AdminShell } from "@/components/AdminShell";
import { useMe } from "@/lib/queries";
import type { Action } from "@/lib/permissions";

/** Renders children only when the signed-in role may perform `action`; otherwise a clear "no access" page. */
export function RequireAction({ action, children }: { action: Action; children: ReactNode }) {
  const { isPending, can } = useMe();

  if (isPending) {
    return (
      <AdminShell title="Carregando…">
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

  if (!can(action)) {
    return (
      <AdminShell title="Acesso restrito" subtitle="Você não tem permissão para ver esta área">
        <section className="rounded-2xl border border-border bg-card p-10 text-center">
          <div className="mx-auto h-14 w-14 rounded-2xl bg-muted text-muted-foreground flex items-center justify-center mb-4">
            <span className="material-symbols-outlined" style={{ fontSize: 28 }}>
              lock
            </span>
          </div>
          <h2 className="text-base font-bold text-foreground">Esta área é restrita</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Peça a um administrador responsável para liberar o seu acesso.
          </p>
        </section>
      </AdminShell>
    );
  }

  return <>{children}</>;
}
