import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { FormSelect } from "@/components/FormSelect";

export type ResidentStatus = "Em dia" | "Atrasado" | "Programado" | "Pausado";

export type ResidentFormValues = {
  name: string;
  birthDate: string;
  gender: "" | "Feminino" | "Masculino" | "Outro";
  room: string;
  condition: string;
  allergies: string;
  caregiver: string;
  emergencyContact: string;
  emergencyPhone: string;
  status: ResidentStatus;
  notes: string;
};

export const emptyResident: ResidentFormValues = {
  name: "",
  birthDate: "",
  gender: "",
  room: "",
  condition: "",
  allergies: "",
  caregiver: "",
  emergencyContact: "",
  emergencyPhone: "",
  status: "Em dia",
  notes: "",
};

export function ResidentForm({
  mode,
  values,
  onChange,
  onSubmit,
  initials,
  loading = false,
  birthDateRequired = true,
}: {
  mode: "create" | "edit";
  values: ResidentFormValues;
  onChange: (next: ResidentFormValues) => void;
  onSubmit: (e: React.FormEvent) => void;
  initials: string;
  loading?: boolean;
  birthDateRequired?: boolean;
}) {
  const set = <K extends keyof ResidentFormValues>(k: K, v: ResidentFormValues[K]) =>
    onChange({ ...values, [k]: v });

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            to="/residentes"
            className="rounded-lg p-2 text-muted-foreground hover:bg-accent hover:text-foreground transition"
            aria-label="Voltar"
          >
            <span className="material-symbols-outlined" style={{ fontSize: 22 }}>
              arrow_back
            </span>
          </Link>
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-foreground">
              {mode === "create" ? "Novo residente" : "Editar residente"}
            </h2>
            <p className="text-sm text-muted-foreground mt-1">
              {mode === "create"
                ? "Cadastre um residente e seus dados clínicos básicos"
                : "Atualize os dados clínicos e contatos do residente"}
            </p>
          </div>
        </div>
      </div>

      <section className="rounded-2xl border border-border bg-card overflow-hidden">
        <div className="px-5 py-4 border-b border-border flex items-center gap-3">
          <div className="h-12 w-12 shrink-0 rounded-full bg-gradient-to-br from-primary to-info flex items-center justify-center text-primary-foreground font-bold text-sm">
            {initials || "?"}
          </div>
          <div>
            <h3 className="text-base font-bold text-foreground">Dados pessoais</h3>
            <p className="text-xs text-muted-foreground">
              Informações básicas usadas em prontuários e relatórios.
            </p>
          </div>
        </div>

        <div className="p-5 grid gap-5 sm:grid-cols-2">
          <Field label="Nome completo" icon="person">
            <input
              required
              value={values.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder="Ex.: Maria Aparecida Silva"
              className="w-full bg-transparent text-sm focus:outline-none placeholder:text-muted-foreground"
            />
          </Field>

          <Field
            label={birthDateRequired ? "Data de nascimento" : "Data de nascimento (opcional)"}
            icon="cake"
          >
            <input
              required={birthDateRequired}
              type="date"
              value={values.birthDate}
              onChange={(e) => set("birthDate", e.target.value)}
              className="w-full bg-transparent text-sm focus:outline-none placeholder:text-muted-foreground"
            />
          </Field>

          <Field label="Gênero" icon="wc">
            <FormSelect
              bare
              value={values.gender || "not-informed"}
              onChange={(v) =>
                set("gender", v === "not-informed" ? "" : (v as ResidentFormValues["gender"]))
              }
              options={[
                { value: "not-informed", label: "Não informado" },
                { value: "Feminino", label: "Feminino" },
                { value: "Masculino", label: "Masculino" },
                { value: "Outro", label: "Outro" },
              ]}
            />
          </Field>

          <Field label="Quarto" icon="bed">
            <input
              required
              value={values.room}
              onChange={(e) => set("room", e.target.value)}
              placeholder="Ex.: 12"
              className="w-full bg-transparent text-sm focus:outline-none placeholder:text-muted-foreground"
            />
          </Field>
        </div>
      </section>

      <section className="rounded-2xl border border-border bg-card overflow-hidden">
        <div className="px-5 py-4 border-b border-border">
          <h3 className="text-base font-bold text-foreground">Quadro clínico</h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Condições e alergias relevantes para a administração de medicamentos.
          </p>
        </div>

        <div className="p-5 grid gap-5 sm:grid-cols-2">
          <Field label="Condições principais" icon="monitor_heart">
            <input
              value={values.condition}
              onChange={(e) => set("condition", e.target.value)}
              placeholder="Ex.: Hipertensão e Diabetes"
              className="w-full bg-transparent text-sm focus:outline-none placeholder:text-muted-foreground"
            />
          </Field>

          <Field label="Alergias" icon="warning">
            <input
              value={values.allergies}
              onChange={(e) => set("allergies", e.target.value)}
              placeholder="Ex.: Penicilina, Dipirona"
              className="w-full bg-transparent text-sm focus:outline-none placeholder:text-muted-foreground"
            />
          </Field>

          <Field label="Cuidador responsável" icon="health_and_safety">
            <input
              value={values.caregiver}
              onChange={(e) => set("caregiver", e.target.value)}
              placeholder="Ex.: Equipe Ala A — Enf. Paula"
              className="w-full bg-transparent text-sm focus:outline-none placeholder:text-muted-foreground"
            />
          </Field>

          <Field label="Status atual" icon="flag">
            <FormSelect
              bare
              value={values.status}
              onChange={(v) => set("status", v as ResidentStatus)}
              options={[
                { value: "Em dia", label: "Em dia" },
                { value: "Atrasado", label: "Atrasado" },
                { value: "Programado", label: "Programado" },
                { value: "Pausado", label: "Pausado" },
              ]}
            />
          </Field>
        </div>
      </section>

      <section className="rounded-2xl border border-border bg-card overflow-hidden">
        <div className="px-5 py-4 border-b border-border">
          <h3 className="text-base font-bold text-foreground">Contato de emergência</h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Pessoa a ser acionada em caso de intercorrências.
          </p>
        </div>

        <div className="p-5 grid gap-5 sm:grid-cols-2">
          <Field label="Nome" icon="contact_emergency">
            <input
              value={values.emergencyContact}
              onChange={(e) => set("emergencyContact", e.target.value)}
              placeholder="Ex.: João Silva (filho)"
              className="w-full bg-transparent text-sm focus:outline-none placeholder:text-muted-foreground"
            />
          </Field>

          <Field label="Telefone" icon="call">
            <input
              value={values.emergencyPhone}
              onChange={(e) => set("emergencyPhone", e.target.value)}
              placeholder="(00) 00000-0000"
              className="w-full bg-transparent text-sm focus:outline-none placeholder:text-muted-foreground"
            />
          </Field>

          <label className="block sm:col-span-2">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Observações
            </span>
            <div className="mt-1.5 rounded-xl border border-input bg-card px-3 py-2.5 focus-within:ring-2 focus-within:ring-primary/30 focus-within:border-primary transition">
              <textarea
                value={values.notes}
                onChange={(e) => set("notes", e.target.value)}
                rows={3}
                placeholder="Informações adicionais relevantes para a equipe…"
                className="w-full bg-transparent text-sm focus:outline-none placeholder:text-muted-foreground resize-none"
              />
            </div>
          </label>
        </div>
      </section>

      <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-3">
        <Link
          to="/residentes"
          className="inline-flex items-center justify-center rounded-xl border border-input bg-card px-4 py-2.5 text-sm font-semibold hover:bg-accent transition"
        >
          Cancelar
        </Link>
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition disabled:opacity-70"
        >
          <span
            className={`material-symbols-outlined ${loading ? "animate-spin" : ""}`}
            style={{ fontSize: 18 }}
          >
            {loading ? "progress_activity" : mode === "create" ? "person_add" : "save"}
          </span>
          {mode === "create" ? "Cadastrar residente" : "Salvar alterações"}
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
