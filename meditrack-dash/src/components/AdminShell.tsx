import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { Logo } from "@/components/Logo";
import { getMe, type CurrentUser } from "@/lib/api";
import { logout } from "@/lib/auth";

const ROLE_LABELS: Record<CurrentUser["role"], string> = {
  SUPER_ADMIN: "Super Admin",
  ADMIN: "Administrador",
  USER: "Usuário",
};

type NavTo = "/dashboard" | "/admins" | "/residentes" | "/medicamentos" | "/equipe" | "/configuracoes" | "/relatorios";
const navItems: { icon: string; label: string; to: NavTo; match?: string; badge?: number }[] = [
  { icon: "dashboard", label: "Painel", to: "/dashboard", match: "/dashboard" },
  { icon: "group", label: "Residentes", to: "/residentes", match: "/residentes" },
  { icon: "medication", label: "Medicamentos", to: "/medicamentos", match: "/medicamentos" },
  { icon: "assessment", label: "Relatórios", to: "/relatorios", match: "/relatorios" },
  { icon: "badge", label: "Equipe", to: "/equipe", match: "/equipe" },
  { icon: "admin_panel_settings", label: "Administradores", to: "/admins", match: "/admins" },
  { icon: "settings", label: "Configurações", to: "/configuracoes", match: "/configuracoes" },
];

export function AdminShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [user, setUser] = useState<CurrentUser | null>(null);
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  useEffect(() => {
    let active = true;
    getMe()
      .then((u) => active && setUser(u))
      .catch(() => {
        // Token missing/expired → back to login.
        logout();
        navigate({ to: "/" });
      });
    return () => {
      active = false;
    };
  }, [navigate]);

  const handleLogout = () => {
    logout();
    navigate({ to: "/" });
  };

  const displayName = user?.profile?.name ?? "Carregando…";
  const displayInitials = user?.profile?.initials ?? "…";
  const displayRole = user ? ROLE_LABELS[user.role] : "";

  const isActive = (match: string) =>
    match === "/admins" ? pathname.startsWith("/admins")
    : match === "/residentes" ? pathname.startsWith("/residentes")
    : match === "/medicamentos" ? pathname.startsWith("/medicamentos")
    : match === "/equipe" ? pathname.startsWith("/equipe")
    : match === "/configuracoes" ? pathname.startsWith("/configuracoes")
    : match === "/relatorios" ? pathname.startsWith("/relatorios")
    : pathname === match;

  return (
    <div className="min-h-screen flex bg-background">
      <aside
        className={`fixed lg:sticky top-0 z-40 h-screen w-72 shrink-0 bg-sidebar border-r border-sidebar-border flex flex-col transition-transform ${
          open ? "translate-x-0" : "-translate-x-full"
        } lg:translate-x-0`}
      >
        <div className="px-6 py-5 border-b border-sidebar-border">
          <Logo />
        </div>
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((it) => {
            const active = isActive(it.match ?? it.to);
            return (
              <Link
                key={it.label}
                to={it.to}
                className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  active
                    ? "bg-sidebar-accent text-sidebar-accent-foreground"
                    : "text-sidebar-foreground hover:bg-sidebar-accent/50"
                }`}
              >
                <span
                  className={`material-symbols-outlined ${active ? "icon-fill" : ""}`}
                  style={{ fontSize: 22 }}
                >
                  {it.icon}
                </span>
                <span className="flex-1">{it.label}</span>
                {it.badge && (
                  <span className="rounded-full bg-destructive px-2 py-0.5 text-[10px] font-bold text-destructive-foreground">
                    {it.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
        <div className="p-4 border-t border-sidebar-border">
          <div className="flex items-center gap-3 rounded-xl p-2">
            <div className="h-10 w-10 rounded-full bg-gradient-to-br from-primary to-info flex items-center justify-center text-primary-foreground font-bold text-sm">
              {displayInitials}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-sidebar-foreground truncate">{displayName}</p>
              <p className="text-xs text-muted-foreground truncate">{displayRole}</p>
            </div>
            <button
              onClick={handleLogout}
              title="Sair"
              aria-label="Sair"
              className="rounded-lg p-1.5 text-muted-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-foreground transition"
            >
              <span className="material-symbols-outlined" style={{ fontSize: 20 }}>logout</span>
            </button>
          </div>
        </div>
      </aside>

      {open && (
        <div
          onClick={() => setOpen(false)}
          className="lg:hidden fixed inset-0 z-30 bg-foreground/30 backdrop-blur-sm"
        />
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 bg-background/85 backdrop-blur border-b border-border">
          <div className="flex items-center gap-3 px-5 lg:px-8 py-4">
            <button
              onClick={() => setOpen(true)}
              className="lg:hidden -ml-1 rounded-lg p-1.5 hover:bg-accent"
            >
              <span className="material-symbols-outlined" style={{ fontSize: 22 }}>menu</span>
            </button>
            <div className="min-w-0">
              <h1 className="text-xl lg:text-2xl font-bold tracking-tight text-foreground truncate">
                {title}
              </h1>
              {subtitle && (
                <p className="text-xs lg:text-sm text-muted-foreground">{subtitle}</p>
              )}
            </div>
            <div className="ml-auto flex items-center gap-2">
              <div className="hidden md:flex items-center gap-2 rounded-xl border border-input bg-card px-3 py-2 w-72">
                <span className="material-symbols-outlined text-muted-foreground" style={{ fontSize: 20 }}>
                  search
                </span>
                <input
                  placeholder="Buscar…"
                  className="flex-1 bg-transparent text-sm focus:outline-none placeholder:text-muted-foreground"
                />
                <kbd className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-mono text-muted-foreground">
                  ⌘K
                </kbd>
              </div>
              <button className="relative rounded-xl border border-input bg-card p-2 hover:bg-accent">
                <span className="material-symbols-outlined" style={{ fontSize: 20 }}>notifications</span>
                <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-destructive ring-2 ring-card" />
              </button>
              <button className="rounded-xl border border-input bg-card p-2 hover:bg-accent">
                <span className="material-symbols-outlined" style={{ fontSize: 20 }}>help_outline</span>
              </button>
              <div className="ml-1 hidden sm:flex h-9 w-9 rounded-full bg-gradient-to-br from-primary to-info items-center justify-center text-primary-foreground font-bold text-xs">
                {displayInitials}
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 px-5 lg:px-8 py-6 space-y-6">{children}</main>
      </div>
    </div>
  );
}
