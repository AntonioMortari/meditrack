import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Link } from "@tanstack/react-router";
import { FormSelect } from "@/components/FormSelect";
import { generatePassword, MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from "@/lib/password";

export type AdminFormValues = {
  name: string;
  email: string;
  role: "Super Admin" | "Admin";
  /** Temporary password. Required on create; on edit, empty keeps the current one. */
  password: string;
};

export function AdminForm({
  mode,
  values,
  onChange,
  onSubmit,
  initials,
  rightHeader,
}: {
  mode: "create" | "edit";
  values: AdminFormValues;
  onChange: (next: AdminFormValues) => void;
  onSubmit: (e: React.FormEvent) => void;
  initials: string;
  rightHeader?: ReactNode;
}) {
  const set = <K extends keyof AdminFormValues>(k: K, v: AdminFormValues[K]) =>
    onChange({ ...values, [k]: v });
  const [showPassword, setShowPassword] = useState(false);

  const copyPassword = async () => {
    try {
      await navigator.clipboard.writeText(values.password);
      toast.success("Senha copiada");
    } catch {
      toast.error("Não foi possível copiar a senha");
    }
  };

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            to="/admins"
            className="rounded-lg p-2 text-muted-foreground hover:bg-accent hover:text-foreground transition"
            aria-label="Voltar"
          >
            <span className="material-symbols-outlined" style={{ fontSize: 22 }}>
              arrow_back
            </span>
          </Link>
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-foreground">
              {mode === "create" ? "Novo administrador" : "Editar administrador"}
            </h2>
            <p className="text-sm text-muted-foreground mt-1">
              {mode === "create"
                ? "Cadastre um novo acesso ao painel da instituição"
                : "Atualize as informações e o nível de acesso"}
            </p>
          </div>
        </div>
        {rightHeader}
      </div>

      <section className="rounded-2xl border border-border bg-card overflow-hidden">
        <div className="px-5 py-4 border-b border-border flex items-center gap-3">
          <div className="h-12 w-12 shrink-0 rounded-full bg-gradient-to-br from-primary to-info flex items-center justify-center text-primary-foreground font-bold text-sm">
            {initials || "?"}
          </div>
          <div>
            <h3 className="text-base font-bold text-foreground">Dados do administrador</h3>
            <p className="text-xs text-muted-foreground">
              As informações ficam visíveis para a equipe gestora.
            </p>
          </div>
        </div>

        <div className="p-5 grid gap-5 sm:grid-cols-2">
          <Field label="Nome completo" icon="person">
            <input
              required
              value={values.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder="Ex.: Roberto Bastos"
              className="w-full bg-transparent text-sm focus:outline-none placeholder:text-muted-foreground"
            />
          </Field>

          <Field label="E-mail corporativo" icon="mail">
            <input
              required
              type="email"
              value={values.email}
              onChange={(e) => set("email", e.target.value)}
              placeholder="nome@instituicao.com.br"
              className="w-full bg-transparent text-sm focus:outline-none placeholder:text-muted-foreground"
            />
          </Field>

          <Field label="Nível de acesso" icon="admin_panel_settings">
            <FormSelect
              bare
              value={values.role}
              onChange={(v) => set("role", v as AdminFormValues["role"])}
              options={[
                { value: "Admin", label: "Admin" },
                { value: "Super Admin", label: "Super Admin" },
              ]}
            />
          </Field>
        </div>
      </section>

      <section className="rounded-2xl border border-border bg-card p-5 space-y-4">
        <div>
          <h3 className="text-base font-bold text-foreground">
            {mode === "create" ? "Senha temporária" : "Redefinir senha"}
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            {mode === "create"
              ? "Entregue esta senha ao novo administrador em mãos ou por um canal seguro. No primeiro acesso ele será obrigado a escolher a própria senha."
              : "Deixe em branco para manter a senha atual. Se preencher, a pessoa precisará trocá-la no próximo acesso."}
          </p>
        </div>

        <Field label={mode === "create" ? "Senha" : "Nova senha temporária"} icon="lock">
          <input
            required={mode === "create"}
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            minLength={MIN_PASSWORD_LENGTH}
            maxLength={MAX_PASSWORD_LENGTH}
            value={values.password}
            onChange={(e) => set("password", e.target.value)}
            placeholder={`Mínimo de ${MIN_PASSWORD_LENGTH} caracteres`}
            className="w-full bg-transparent text-sm font-mono focus:outline-none placeholder:font-sans placeholder:text-muted-foreground"
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
            className="text-muted-foreground hover:text-foreground"
          >
            <span className="material-symbols-outlined" style={{ fontSize: 20 }}>
              {showPassword ? "visibility_off" : "visibility"}
            </span>
          </button>
        </Field>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              set("password", generatePassword());
              setShowPassword(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-input bg-card px-3.5 py-2 text-sm font-semibold hover:bg-accent transition"
          >
            <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
              autorenew
            </span>
            Gerar senha
          </button>
          <button
            type="button"
            disabled={!values.password}
            onClick={copyPassword}
            className="inline-flex items-center gap-2 rounded-xl border border-input bg-card px-3.5 py-2 text-sm font-semibold hover:bg-accent transition disabled:opacity-50"
          >
            <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
              content_copy
            </span>
            Copiar
          </button>
        </div>

        <div className="rounded-xl border border-border bg-primary-soft/60 px-4 py-3 flex items-start gap-3">
          <span
            className="material-symbols-outlined icon-fill text-primary mt-0.5"
            style={{ fontSize: 20 }}
          >
            shield_person
          </span>
          <p className="text-xs text-foreground">
            <span className="font-semibold">Super Admins</span> podem cadastrar, editar e remover
            outros administradores.{" "}
            <span className="text-muted-foreground">
              Admins têm acesso ao painel sem permissões de gestão.
            </span>
          </p>
        </div>
      </section>

      <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-3">
        <Link
          to="/admins"
          className="inline-flex items-center justify-center rounded-xl border border-input bg-card px-4 py-2.5 text-sm font-semibold hover:bg-accent transition"
        >
          Cancelar
        </Link>
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition"
        >
          <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
            {mode === "create" ? "person_add" : "save"}
          </span>
          {mode === "create" ? "Cadastrar administrador" : "Salvar alterações"}
        </button>
      </div>
    </form>
  );
}

function Field({ label, icon, children }: { label: string; icon: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
        {label}
      </span>
      <div className="mt-1.5 flex items-center gap-2 rounded-xl border border-input bg-card px-3 py-2.5 focus-within:ring-2 focus-within:ring-primary/30 focus-within:border-primary transition">
        <span className="material-symbols-outlined text-muted-foreground" style={{ fontSize: 20 }}>
          {icon}
        </span>
        {children}
      </div>
    </label>
  );
}
