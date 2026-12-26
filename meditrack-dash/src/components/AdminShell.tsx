import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { Logo } from "@/components/Logo";
import { QuickNavigation } from "@/components/QuickNavigation";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { signOut } from "@/lib/api";
import { useMe } from "@/lib/queries";
import type { Action } from "@/lib/permissions";
import type { Role } from "@/lib/types";

const ROLE_LABELS: Record<Role, string> = {
  SUPER_ADMIN: "Super Admin",
  ADMIN: "Administrador",
  USER: "Usuário",
};

type NavTo =
  | "/dashboard"
  | "/plantao"
  | "/admins"
  | "/residentes"
  | "/medicamentos"
  | "/equipe"
  | "/auditoria"
  | "/configuracoes"
  | "/relatorios";
const navItems: { icon: string; label: string; to: NavTo; match?: string; requires?: Action }[] = [
  { icon: "dashboard", label: "Painel", to: "/dashboard", match: "/dashboard" },
  { icon: "event_available", label: "Agenda do dia", to: "/plantao", match: "/plantao" },
  { icon: "group", label: "Residentes", to: "/residentes", match: "/residentes" },
  { icon: "medication", label: "Medicamentos", to: "/medicamentos", match: "/medicamentos" },
  { icon: "assessment", label: "Relatórios", to: "/relatorios", match: "/relatorios" },
  { icon: "badge", label: "Equipe", to: "/equipe", match: "/equipe" },
  {
    icon: "admin_panel_settings",
    label: "Administradores",
    to: "/admins",
    match: "/admins",
    requires: "admin:manage",
  },
  {
    icon: "history",
    label: "Auditoria",
    to: "/auditoria",
    match: "/auditoria",
    requires: "audit:read",
  },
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
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, can } = useMe();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  // A password set by an admin is temporary: nothing else is usable until the user replaces it.
  const mustChange = !!user?.mustChangePassword;
  useEffect(() => {
    if (mustChange && pathname !== "/configuracoes") navigate({ to: "/configuracoes" });
  }, [mustChange, pathname, navigate]);

  const handleLogout = async () => {
    try {
      await signOut();
    } finally {
      // Ending the local session must not depend on the network being available.
      queryClient.clear();
      navigate({ to: "/" });
    }
  };

  const displayName = user?.profile?.name ?? "Carregando…";
  const displayInitials = user?.profile?.initials ?? "…";
  const displayRole = user ? ROLE_LABELS[user.role] : "";

  const isActive = (match: string) => pathname === match || pathname.startsWith(`${match}/`);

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
          {navItems
            .filter((it) => !it.requires || can(it.requires))
            .map((it) => {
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
              <p className="text-sm font-semibold text-sidebar-foreground truncate">
                {displayName}
              </p>
              <p className="text-xs text-muted-foreground truncate">{displayRole}</p>
            </div>
            <button
              onClick={handleLogout}
              title="Sair"
              aria-label="Sair"
              className="rounded-lg p-1.5 text-muted-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-foreground transition"
            >
              <span className="material-symbols-outlined" style={{ fontSize: 20 }}>
                logout
              </span>
            </button>
          </div>
        </div>
      </aside>

      {open && (
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Fechar menu de navegação"
          className="lg:hidden fixed inset-0 z-30 w-full cursor-default bg-foreground/30 backdrop-blur-sm"
        />
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 bg-background/85 backdrop-blur border-b border-border">
          <div className="flex items-center gap-3 px-5 lg:px-8 py-4">
            <button
              type="button"
              onClick={() => setOpen(true)}
              aria-label="Abrir menu de navegação"
              className="lg:hidden -ml-1 rounded-lg p-1.5 hover:bg-accent"
            >
              <span className="material-symbols-outlined" style={{ fontSize: 22 }}>
                menu
              </span>
            </button>
            <div className="min-w-0">
              <h1 className="text-xl lg:text-2xl font-bold tracking-tight text-foreground truncate">
                {title}
              </h1>
              {subtitle && <p className="text-xs lg:text-sm text-muted-foreground">{subtitle}</p>}
            </div>
            <div className="ml-auto flex items-center gap-2">
              <QuickNavigation
                items={navItems.filter(
                  (it) =>
                    (!it.requires || can(it.requires)) &&
                    (!mustChange || it.to === "/configuracoes"),
                )}
              />
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    aria-label="Abrir menu da conta"
                    className="flex h-9 items-center gap-2 rounded-full pr-1 text-left outline-none transition hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-primary to-info text-xs font-bold text-primary-foreground">
                      {displayInitials}
                    </span>
                    <span className="hidden max-w-36 truncate text-sm font-semibold text-foreground md:block">
                      {displayName}
                    </span>
                    <span
                      className="material-symbols-outlined hidden text-muted-foreground md:block"
                      style={{ fontSize: 18 }}
                    >
                      expand_more
                    </span>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-60">
                  <DropdownMenuLabel className="font-normal">
                    <p className="truncate text-sm font-semibold text-foreground">{displayName}</p>
                    <p className="truncate text-xs text-muted-foreground">{displayRole}</p>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={() => navigate({ to: "/configuracoes" })}>
                    <span className="material-symbols-outlined">settings</span>
                    Configurações
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="text-destructive focus:text-destructive"
                    onSelect={() => void handleLogout()}
                  >
                    <span className="material-symbols-outlined">logout</span>
                    Sair
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </header>

        <main className="flex-1 px-5 lg:px-8 py-6 space-y-6">{children}</main>
      </div>
    </div>
  );
}
