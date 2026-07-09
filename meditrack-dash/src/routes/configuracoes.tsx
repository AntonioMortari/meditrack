import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { requireAuth } from "@/lib/auth";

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
  { key: "instituicao", icon: "apartment", label: "Instituição" },
  { key: "conta", icon: "person", label: "Conta e perfil" },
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
  const [active, setActive] = useState<SectionKey>("instituicao");

  return (
    <AdminShell title="Configurações" subtitle="Personalize o MediTrack para sua instituição">
      <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-6 items-start">
        {/* Side nav */}
        <aside className="rounded-2xl border border-border bg-card p-3 lg:sticky lg:top-6">
          <nav className="space-y-1">
            {sections.map((s) => {
              const isActive = active === s.key;
              return (
                <button
                  key={s.key}
                  onClick={() => setActive(s.key)}
                  className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                    isActive
                      ? "bg-primary-soft text-primary"
                      : "text-foreground hover:bg-muted"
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

        {/* Content */}
        <div className="space-y-6">
          {active === "instituicao" && <InstituicaoSection />}
          {active === "conta" && <Placeholder icon="person" title="Conta e perfil" />}
        </div>
      </div>
    </AdminShell>
  );
}

function InstituicaoSection() {
  return (
    <>
      {/* Dados da instituição */}
      <section className="rounded-2xl border border-border bg-card overflow-hidden">
        <header className="px-6 py-5 border-b border-border flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-primary-soft text-primary flex items-center justify-center">
            <span className="material-symbols-outlined icon-fill" style={{ fontSize: 22 }}>
              apartment
            </span>
          </div>
          <div>
            <h2 className="text-base font-bold text-foreground">Dados da instituição</h2>
            <p className="text-xs text-muted-foreground">Informações cadastrais e identidade visual</p>
          </div>
        </header>
        <div className="p-6 space-y-6">
          {/* Logo */}
          <div className="flex items-center gap-5">
            <div className="h-20 w-20 rounded-2xl border-2 border-dashed border-border bg-muted/40 flex items-center justify-center text-muted-foreground">
              <span className="material-symbols-outlined" style={{ fontSize: 28 }}>
                add_photo_alternate
              </span>
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">Logo</p>
              <p className="text-xs text-muted-foreground mb-2">PNG ou SVG, até 2MB</p>
              <button className="inline-flex items-center gap-2 rounded-xl border border-border bg-background px-3.5 py-1.5 text-sm font-semibold text-foreground hover:bg-muted transition">
                <span className="material-symbols-outlined" style={{ fontSize: 18 }}>upload</span>
                Alterar
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="Razão Social">
              <input className={inputClass} defaultValue="Casa de Repouso Bem Estar Ltda" />
            </Field>
            <Field label="Nome Fantasia">
              <input className={inputClass} defaultValue="Residencial Bem Estar" />
            </Field>
            <Field label="CNPJ">
              <input className={inputClass} defaultValue="12.345.678/0001-90" />
            </Field>
            <Field label="Inscrição Estadual">
              <input className={inputClass} defaultValue="123.456.789.000" />
            </Field>
          </div>
        </div>
      </section>

      {/* Endereço */}
      <section className="rounded-2xl border border-border bg-card overflow-hidden">
        <header className="px-6 py-5 border-b border-border flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-info-soft text-info flex items-center justify-center">
            <span className="material-symbols-outlined icon-fill" style={{ fontSize: 22 }}>
              location_on
            </span>
          </div>
          <div>
            <h2 className="text-base font-bold text-foreground">Endereço</h2>
            <p className="text-xs text-muted-foreground">Localização principal da instituição</p>
          </div>
        </header>
        <div className="p-6 grid grid-cols-1 md:grid-cols-6 gap-4">
          <Field label="CEP" className="md:col-span-2">
            <input className={inputClass} defaultValue="01310-100" />
          </Field>
          <Field label="Rua/Avenida" className="md:col-span-3">
            <input className={inputClass} defaultValue="Av. Paulista" />
          </Field>
          <Field label="Número" className="md:col-span-1">
            <input className={inputClass} defaultValue="1000" />
          </Field>
          <Field label="Complemento" className="md:col-span-2">
            <input className={inputClass} placeholder="Sala, andar..." />
          </Field>
          <Field label="Bairro" className="md:col-span-2">
            <input className={inputClass} defaultValue="Bela Vista" />
          </Field>
          <Field label="Cidade" className="md:col-span-2">
            <input className={inputClass} defaultValue="São Paulo" />
          </Field>
          <Field label="Estado" className="md:col-span-2">
            <select className={inputClass} defaultValue="SP">
              <option value="SP">SP</option>
              <option value="RJ">RJ</option>
              <option value="MG">MG</option>
            </select>
          </Field>
          <Field label="Telefone Principal" className="md:col-span-4">
            <input className={inputClass} defaultValue="(11) 3000-0000" />
          </Field>
        </div>
      </section>

      {/* Actions */}
      <div className="flex items-center justify-end gap-3">
        <button className="rounded-xl border border-border bg-background px-4 py-2.5 text-sm font-semibold text-foreground hover:bg-muted transition">
          Cancelar
        </button>
        <button className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90 transition">
          <span className="material-symbols-outlined" style={{ fontSize: 18 }}>save</span>
          Salvar alterações
        </button>
      </div>
    </>
  );
}

function Placeholder({ icon, title }: { icon: string; title: string }) {
  return (
    <section className="rounded-2xl border border-border bg-card p-10 text-center">
      <div className="mx-auto h-14 w-14 rounded-2xl bg-muted text-muted-foreground flex items-center justify-center mb-4">
        <span className="material-symbols-outlined" style={{ fontSize: 28 }}>{icon}</span>
      </div>
      <h2 className="text-base font-bold text-foreground">{title}</h2>
      <p className="text-sm text-muted-foreground mt-1">Em breve: configurações desta seção.</p>
    </section>
  );
}
