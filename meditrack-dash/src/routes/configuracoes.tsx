import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { requireAuth } from "@/lib/auth";
import { ChangePasswordForm } from "@/components/ChangePasswordForm";
import { useMe } from "@/lib/queries";

export const Route = createFileRoute("/configuracoes")({
  beforeLoad: requireAuth,
  head: () => ({
    meta: [
      { title: "Configurações — MediTrack" },
      { name: "description", content: "Personalize o MediTrack para sua instituição." },
    ],
  }),
  component: ConfiguracoesPage,
});

type SectionKey = "instituicao" | "conta";

const sections: { key: SectionKey; icon: string; label: string }[] = [
  { key: "conta", icon: "person", label: "Conta e perfil" },
  { key: "instituicao", icon: "apartment", label: "Instituição" },
];

function Field({
  label,
  children,
  className = "",
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
        {label}
      </span>
      {children}
    </label>
  );
}

const inputClass =
  "w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary transition";

function ConfiguracoesPage() {
  const [active, setActive] = useState<SectionKey>("conta");

  return (
    <AdminShell title="Configurações" subtitle="Personalize o MediTrack para sua instituição">
      <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-6 items-start">
        <aside className="rounded-2xl border border-border bg-card p-3 lg:sticky lg:top-6">
          <nav className="space-y-1">
            {sections.map((s) => {
              const isActive = active === s.key;
              return (
                <button
                  key={s.key}
                  onClick={() => setActive(s.key)}
                  className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                    isActive ? "bg-primary-soft text-primary" : "text-foreground hover:bg-muted"
                  }`}
                >
                  <span
                    className={`material-symbols-outlined ${isActive ? "icon-fill" : ""}`}
                    style={{ fontSize: 20 }}
                  >
                    {s.icon}
                  </span>
                  <span className="flex-1 text-left">{s.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        <div className="space-y-6">
          {active === "conta" && <ContaSection />}
          {active === "instituicao" && (
            <Placeholder icon="apartment" title="Dados da instituição" />
          )}
        </div>
      </div>
    </AdminShell>
  );
}

function ContaSection() {
  const { user, isPending } = useMe();
  const roleLabel = user
    ? { SUPER_ADMIN: "Super Admin", ADMIN: "Administrador", USER: "Usuário" }[user.role]
    : "";

  return (
    <>
      <section className="rounded-2xl border border-border bg-card overflow-hidden">
        <header className="px-6 py-5 border-b border-border flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-primary-soft text-primary flex items-center justify-center">
            <span className="material-symbols-outlined icon-fill" style={{ fontSize: 22 }}>
              person
            </span>
          </div>
          <div>
            <h2 className="text-base font-bold text-foreground">Conta e perfil</h2>
            <p className="text-xs text-muted-foreground">
              Dados da conta com a qual você está conectado
            </p>
          </div>
        </header>
        <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="Nome">
            <input
              className={inputClass}
              readOnly
              value={isPending ? "Carregando…" : (user?.profile?.name ?? "—")}
            />
          </Field>
          <Field label="E-mail">
            <input
              className={inputClass}
              readOnly
              value={isPending ? "Carregando…" : (user?.email ?? "—")}
            />
          </Field>
          <Field label="Perfil de acesso">
            <input
              className={inputClass}
              readOnly
              value={isPending ? "Carregando…" : roleLabel || "—"}
            />
          </Field>
        </div>
        <p className="px-6 pb-6 text-xs text-muted-foreground">
          Para alterar nome ou e-mail, peça a um administrador responsável.
        </p>
      </section>

      <section id="senha" className="rounded-2xl border border-border bg-card overflow-hidden">
        <header className="px-6 py-5 border-b border-border">
          <h2 className="text-base font-bold text-foreground">Alterar senha</h2>
          <p className="text-xs text-muted-foreground">Use uma senha que só você conheça.</p>
        </header>
        <div className="p-6 max-w-md">
          {user?.mustChangePassword && (
            <p
              role="status"
              className="mb-4 rounded-xl border border-warning/40 bg-warning-soft px-4 py-3 text-sm font-medium text-warning-foreground"
            >
              Sua senha foi definida por um administrador. Escolha uma nova senha para continuar
              usando o sistema.
            </p>
          )}
          <ChangePasswordForm forced={user?.mustChangePassword} />
        </div>
      </section>
    </>
  );
}

function Placeholder({ icon, title }: { icon: string; title: string }) {
  return (
    <section className="rounded-2xl border border-border bg-card p-10 text-center">
      <div className="mx-auto h-14 w-14 rounded-2xl bg-muted text-muted-foreground flex items-center justify-center mb-4">
        <span className="material-symbols-outlined" style={{ fontSize: 28 }}>
          {icon}
        </span>
      </div>
      <h2 className="text-base font-bold text-foreground">{title}</h2>
      <p className="text-sm text-muted-foreground mt-1">Em breve: configurações desta seção.</p>
    </section>
  );
}
