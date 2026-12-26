import { Link } from "@tanstack/react-router";
import { FormSelect } from "@/components/FormSelect";

export type ProfessionalFormValues = {
  name: string;
  role: string;
  registry: string;
  email: string;
  phone: string;
  bio: string;
  active: boolean;
};

export const emptyProfessional: ProfessionalFormValues = {
  name: "",
  role: "",
  registry: "",
  email: "",
  phone: "",
  bio: "",
  active: true,
};

const roleOptions = [
  "Enfermeira Chefe",
  "Enfermeiro(a)",
  "Técnico de Enfermagem",
  "Cuidador(a) Sênior",
  "Cuidador(a)",
  "Fisioterapeuta",
  "Nutricionista",
  "Médico(a)",
  "Outro",
];

const inputClass =
  "w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary transition";

function Field({
  label,
  required,
  children,
  className = "",
  hint,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
  hint?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
        {label} {required && <span className="text-destructive normal-case">*</span>}
      </span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted-foreground">{hint}</span>}
    </label>
  );
}

export function ProfessionalForm({
  mode,
  values,
  onChange,
  onSubmit,
  onDelete,
  initials,
  emailRequired = true,
}: {
  mode: "create" | "edit";
  values: ProfessionalFormValues;
  onChange: (v: ProfessionalFormValues) => void;
  onSubmit: (e: React.FormEvent) => void;
  onDelete?: () => void;
  initials: string;
  emailRequired?: boolean;
}) {
  const set = <K extends keyof ProfessionalFormValues>(k: K, v: ProfessionalFormValues[K]) =>
    onChange({ ...values, [k]: v });

  return (
    <>
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Link
          to="/equipe"
          className="hover:text-foreground transition inline-flex items-center gap-1"
        >
          <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
            arrow_back
          </span>
          Voltar para Equipe
        </Link>
      </div>

      <form
        onSubmit={onSubmit}
        className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6 items-start"
      >
        <div className="space-y-6">
          <section className="rounded-2xl border border-border bg-card overflow-hidden">
            <header className="px-6 py-5 border-b border-border flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-primary-soft text-primary flex items-center justify-center">
                <span className="material-symbols-outlined icon-fill" style={{ fontSize: 22 }}>
                  badge
                </span>
              </div>
              <div>
                <h2 className="text-base font-bold text-foreground">Identificação</h2>
                <p className="text-xs text-muted-foreground">Informações profissionais</p>
              </div>
            </header>
            <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field label="Nome completo" required className="md:col-span-2">
                <input
                  className={inputClass}
                  placeholder="Ex.: Beatriz Almeida"
                  value={values.name}
                  onChange={(e) => set("name", e.target.value)}
                  required
                />
              </Field>
              <Field label="Função" required>
                <FormSelect
                  value={values.role}
                  onChange={(v) => set("role", v)}
                  options={roleOptions.map((r) => ({ value: r, label: r }))}
                  placeholder="Selecione..."
                  required
                />
              </Field>
              <Field label="Registro profissional" hint="Ex.: COREN-SP 12345">
                <input
                  className={inputClass}
                  placeholder="Conselho e número"
                  value={values.registry}
                  onChange={(e) => set("registry", e.target.value)}
                />
              </Field>
            </div>
          </section>

          <section className="rounded-2xl border border-border bg-card overflow-hidden">
            <header className="px-6 py-5 border-b border-border flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-info-soft text-info flex items-center justify-center">
                <span className="material-symbols-outlined icon-fill" style={{ fontSize: 22 }}>
                  contact_mail
                </span>
              </div>
              <div>
                <h2 className="text-base font-bold text-foreground">Contato</h2>
                <p className="text-xs text-muted-foreground">Canais de comunicação</p>
              </div>
            </header>
            <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field
                label={emailRequired ? "E-mail" : "E-mail (opcional)"}
                required={emailRequired}
              >
                <input
                  type="email"
                  className={inputClass}
                  placeholder="nome@meditrack.com"
                  value={values.email}
                  onChange={(e) => set("email", e.target.value)}
                  required={emailRequired}
                />
              </Field>
              <Field label="Telefone">
                <input
                  className={inputClass}
                  placeholder="(11) 99999-0000"
                  value={values.phone}
                  onChange={(e) => set("phone", e.target.value)}
                />
              </Field>
            </div>
          </section>

          <section className="rounded-2xl border border-border bg-card overflow-hidden">
            <header className="px-6 py-5 border-b border-border flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-warning-soft text-warning-foreground flex items-center justify-center">
                <span className="material-symbols-outlined icon-fill" style={{ fontSize: 22 }}>
                  edit_note
                </span>
              </div>
              <div>
                <h2 className="text-base font-bold text-foreground">Observações</h2>
                <p className="text-xs text-muted-foreground">Notas internas sobre o profissional</p>
              </div>
            </header>
            <div className="p-6">
              <Field label="Observações">
                <textarea
                  className={`${inputClass} min-h-[110px] resize-y`}
                  placeholder="Especialidades, restrições, anotações..."
                  value={values.bio}
                  onChange={(e) => set("bio", e.target.value)}
                />
              </Field>
            </div>
          </section>

          <div className="flex flex-wrap items-center justify-between gap-3">
            {mode === "edit" && onDelete ? (
              <button
                type="button"
                onClick={onDelete}
                className="inline-flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-2.5 text-sm font-semibold text-destructive hover:bg-destructive/15 transition"
              >
                <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
                  delete
                </span>
                Remover profissional
              </button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-3">
              <Link
                to="/equipe"
                className="rounded-xl border border-border bg-background px-4 py-2.5 text-sm font-semibold text-foreground hover:bg-muted transition"
              >
                Cancelar
              </Link>
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90 transition"
              >
                <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
                  save
                </span>
                {mode === "edit" ? "Salvar alterações" : "Salvar profissional"}
              </button>
            </div>
          </div>
        </div>

        <aside className="rounded-2xl border border-border bg-card p-5 lg:sticky lg:top-6 space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Pré-visualização
          </p>
          <div className="flex items-center gap-3">
            <div className="h-14 w-14 rounded-full bg-gradient-to-br from-primary to-info flex items-center justify-center text-primary-foreground font-bold">
              {initials || "?"}
            </div>
            <div className="min-w-0">
              <p className="text-base font-bold text-foreground truncate">
                {values.name || "Nome do profissional"}
              </p>
              <p className="text-xs text-muted-foreground truncate">{values.role || "Função"}</p>
            </div>
          </div>

          <div className="space-y-2 text-sm">
            <div className="flex items-center gap-2 text-muted-foreground">
              <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
                badge
              </span>
              <span className="text-foreground truncate">{values.registry || "Sem registro"}</span>
            </div>
            <div className="flex items-center gap-2 text-muted-foreground">
              <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
                mail
              </span>
              <span className="text-foreground truncate">
                {values.email || "email@exemplo.com"}
              </span>
            </div>
            <div className="flex items-center gap-2 text-muted-foreground">
              <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
                call
              </span>
              <span className="text-foreground tabular-nums">
                {values.phone || "(00) 00000-0000"}
              </span>
            </div>
          </div>

          <label className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/30 px-3 py-2.5">
            <div>
              <p className="text-sm font-semibold text-foreground">Ativo</p>
              <p className="text-xs text-muted-foreground">Permite acesso ao sistema</p>
            </div>
            <input
              type="checkbox"
              checked={values.active}
              onChange={(e) => set("active", e.target.checked)}
              className="h-5 w-5 rounded text-primary focus:ring-primary/40"
            />
          </label>
        </aside>
      </form>
    </>
  );
}
