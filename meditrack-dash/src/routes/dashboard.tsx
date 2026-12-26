import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AdminShell } from "@/components/AdminShell";
import { requireAuth } from "@/lib/auth";
import { useDashboard, useMe } from "@/lib/queries";

export const Route = createFileRoute("/dashboard")({
  beforeLoad: requireAuth,
  head: () => ({
    meta: [
      { title: "Painel — MediTrack" },
      {
        name: "description",
        content: "Acompanhe doses, alertas e adesão dos residentes em tempo real.",
      },
    ],
  }),
  component: Dashboard,
});

type EventStatus = "done" | "confirmed" | "pending" | "overdue" | "late" | "skipped" | "legacyLate";

const statusMap: Record<EventStatus, { label: string; cls: string; icon: string }> = {
  done: { label: "Confirmada", cls: "bg-success-soft text-success", icon: "check_circle" },
  confirmed: { label: "Confirmada", cls: "bg-success-soft text-success", icon: "check_circle" },
  pending: { label: "Pendente", cls: "bg-info-soft text-info", icon: "schedule" },
  overdue: { label: "Atrasada", cls: "bg-destructive-soft text-destructive", icon: "error" },
  late: {
    label: "Administrada com atraso",
    cls: "bg-warning-soft text-warning-foreground",
    icon: "schedule",
  },
  skipped: {
    label: "Não administrada",
    cls: "bg-destructive-soft text-destructive",
    icon: "error",
  },
  legacyLate: { label: "Ocorrência", cls: "bg-destructive-soft text-destructive", icon: "error" },
};

function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return "Bom dia";
  if (h < 18) return "Boa tarde";
  return "Boa noite";
}

function StatCard({
  label,
  icon,
  iconBg,
  value,
  sub,
  badge,
  badgeCls,
}: {
  label: string;
  icon: string;
  iconBg: string;
  value: React.ReactNode;
  sub: React.ReactNode;
  badge: string;
  badgeCls: string;
}) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5 hover:shadow-md hover:shadow-foreground/5 transition">
      <div className="flex items-start justify-between">
        <p className="text-sm font-medium text-muted-foreground">{label}</p>
        <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${iconBg}`}>
          <span className="material-symbols-outlined icon-fill" style={{ fontSize: 20 }}>
            {icon}
          </span>
        </span>
      </div>
      <div className="mt-3 flex items-baseline gap-2">
        <span className="text-3xl font-bold tracking-tight text-foreground">{value}</span>
        <span className="text-sm text-muted-foreground">{sub}</span>
      </div>
      <span
        className={`mt-3 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider ${badgeCls}`}
      >
        {badge}
      </span>
    </div>
  );
}

export function Dashboard() {
  const navigate = useNavigate();
  const { data, isPending: loading, isError, error, refetch } = useDashboard();
  const { user } = useMe();
  const firstName = user?.profile?.name?.trim().split(/\s+/)[0];

  const today = new Date().toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const stats = data?.stats;
  const events = data?.events ?? [];
  const alerts = data?.alerts ?? [];

  return (
    <AdminShell
      title={firstName ? `${greeting()}, ${firstName} 👋` : greeting()}
      subtitle={today.charAt(0).toUpperCase() + today.slice(1)}
    >
      {loading ? (
        <div className="flex items-center justify-center p-20">
          <span
            className="material-symbols-outlined animate-spin text-primary"
            style={{ fontSize: 40 }}
          >
            progress_activity
          </span>
        </div>
      ) : isError ? (
        <section className="rounded-2xl border border-border bg-card p-10 text-center">
          <h2 className="text-base font-bold text-foreground">
            Não foi possível carregar o painel
          </h2>
          <p className="text-sm text-muted-foreground mt-1">{error.message}</p>
          <button
            onClick={() => refetch()}
            className="mt-4 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition"
          >
            Tentar novamente
          </button>
        </section>
      ) : (
        <>
          <section className="grid gap-4 grid-cols-1 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Doses confirmadas hoje"
              icon="check_circle"
              iconBg="bg-success-soft text-success"
              value={stats?.confirmedToday ?? 0}
              sub={`de ${stats?.programmedToday ?? 0} programadas`}
              badge="Hoje"
              badgeCls="bg-success-soft text-success"
            />
            <StatCard
              label="Doses pendentes"
              icon="schedule"
              iconBg="bg-info-soft text-info"
              value={stats?.pendingToday ?? 0}
              sub="ainda hoje"
              badge="Em andamento"
              badgeCls="bg-info-soft text-info"
            />
            <StatCard
              label="Residentes com ocorrências"
              icon="warning"
              iconBg="bg-destructive-soft text-destructive"
              value={stats?.lateResidents ?? 0}
              sub="hoje"
              badge="Acompanhar"
              badgeCls="bg-destructive-soft text-destructive"
            />
            <StatCard
              label="Adesão no horário (mês)"
              icon="trending_up"
              iconBg="bg-primary-soft text-primary"
              value={`${stats?.monthAdherence ?? 0}%`}
              sub="das doses finalizadas"
              badge="Mês atual"
              badgeCls="bg-primary-soft text-primary"
            />
          </section>

          <section className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2 rounded-2xl border border-border bg-card overflow-hidden">
              <div className="flex items-center justify-between px-5 py-4 border-b border-border">
                <div>
                  <h2 className="text-base font-bold text-foreground">Eventos de hoje</h2>
                  <p className="text-xs text-muted-foreground">
                    Doses de hoje, atualizadas a cada 30 segundos
                  </p>
                </div>
                <button
                  onClick={() => navigate({ to: "/plantao" })}
                  className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
                >
                  Ver todos
                  <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
                    arrow_forward
                  </span>
                </button>
              </div>
              <div className="overflow-x-auto">
                {events.length === 0 ? (
                  <p className="px-5 py-10 text-center text-sm text-muted-foreground">
                    Nenhum evento de dose registrado hoje.
                  </p>
                ) : (
                  <table className="min-w-full text-sm">
                    <thead>
                      <tr className="text-left text-xs uppercase tracking-wider text-muted-foreground bg-muted/40">
                        <th className="px-5 py-3 font-semibold">Status</th>
                        <th className="px-5 py-3 font-semibold">Residente</th>
                        <th className="px-5 py-3 font-semibold">Medicamento / Local</th>
                        <th className="px-5 py-3 font-semibold text-right">Horário</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {events.map((e) => {
                        const status = e.kind ?? (e.status === "late" ? "legacyLate" : e.status);
                        const s = statusMap[status as EventStatus] ?? statusMap.pending;
                        return (
                          <tr key={e.id} className="hover:bg-muted/30 transition">
                            <td className="px-5 py-3.5">
                              <span
                                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${s.cls}`}
                              >
                                <span
                                  className="material-symbols-outlined icon-fill"
                                  style={{ fontSize: 14 }}
                                >
                                  {s.icon}
                                </span>
                                {s.label}
                              </span>
                            </td>
                            <td className="px-5 py-3.5">
                              <div className="flex items-center gap-3">
                                <div className="h-8 w-8 rounded-full bg-accent text-accent-foreground flex items-center justify-center text-xs font-bold">
                                  {e.initials}
                                </div>
                                <Link
                                  to="/plantao"
                                  search={{ residentId: e.residentId }}
                                  className="font-medium text-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                                >
                                  {e.name}
                                  <span className="sr-only">
                                    {" "}
                                    — ver dose de {e.detail} na agenda
                                  </span>
                                </Link>
                              </div>
                            </td>
                            <td className="px-5 py-3.5 text-muted-foreground">{e.detail}</td>
                            <td className="px-5 py-3.5 text-right font-mono text-foreground tabular-nums">
                              {e.time}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-card overflow-hidden flex flex-col">
              <div className="flex items-center justify-between px-5 py-4 border-b border-border">
                <div className="flex items-center gap-2">
                  <span
                    className="material-symbols-outlined icon-fill text-destructive"
                    style={{ fontSize: 22 }}
                  >
                    warning
                  </span>
                  <h2 className="text-base font-bold text-foreground">Ocorrências de hoje</h2>
                </div>
                <span className="rounded-full bg-destructive px-2 py-0.5 text-xs font-bold text-destructive-foreground">
                  {alerts.length}
                </span>
              </div>
              <ul className="flex-1 divide-y divide-border">
                {alerts.length === 0 ? (
                  <li className="px-5 py-10 text-center text-sm text-muted-foreground">
                    Nenhuma ocorrência no momento.
                  </li>
                ) : (
                  alerts.map((a) => (
                    <li key={a.id}>
                      <Link
                        to="/plantao"
                        search={{ filter: a.filter ?? "all", residentId: a.residentId }}
                        className="px-5 py-4 hover:bg-muted/30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary transition flex items-start gap-3"
                      >
                        <span
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${a.urgent ? "bg-destructive-soft text-destructive" : "bg-warning-soft text-warning-foreground"}`}
                        >
                          <span
                            className="material-symbols-outlined icon-fill"
                            style={{ fontSize: 20 }}
                          >
                            {a.urgent ? "error" : "schedule_send"}
                          </span>
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-foreground truncate">{a.name}</p>
                          <p className="text-xs text-muted-foreground">{a.message}</p>
                        </div>
                      </Link>
                    </li>
                  ))
                )}
              </ul>
              <div className="p-4 border-t border-border space-y-2">
                <button
                  onClick={() => navigate({ to: "/plantao" })}
                  className="w-full rounded-xl bg-primary text-primary-foreground py-2.5 text-sm font-semibold hover:bg-primary/90 transition inline-flex items-center justify-center gap-2"
                >
                  <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
                    event_available
                  </span>
                  Abrir agenda do dia
                </button>
                <button
                  onClick={() => navigate({ to: "/relatorios" })}
                  className="w-full rounded-xl bg-foreground text-background py-2.5 text-sm font-semibold hover:bg-foreground/90 transition inline-flex items-center justify-center gap-2"
                >
                  <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
                    assessment
                  </span>
                  Ver relatórios de adesão
                </button>
              </div>
            </div>
          </section>
        </>
      )}

      <footer className="pt-4 pb-2 text-center text-xs text-muted-foreground">
        © 2026 MediTrack. Todos os direitos reservados.
      </footer>
    </AdminShell>
  );
}
