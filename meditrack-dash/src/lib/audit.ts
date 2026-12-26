import type { AuditEntry } from "./types";

export type AuditTone = "success" | "warning" | "danger" | "info" | "muted";

type ActionMeta = { label: string; icon: string; tone: AuditTone };

const ACTIONS: Record<string, ActionMeta> = {
  "dose.confirm": { label: "Dose registrada", icon: "check_circle", tone: "success" },
  "dose.skip": { label: "Dose não administrada", icon: "do_not_disturb_on", tone: "warning" },
  "dose.reopen": { label: "Registro de dose desfeito", icon: "undo", tone: "danger" },
  "resident.create": { label: "Residente cadastrado", icon: "person_add", tone: "info" },
  "resident.update": { label: "Residente alterado", icon: "edit", tone: "info" },
  "resident.delete": { label: "Residente excluído", icon: "person_remove", tone: "danger" },
  "prescription.create": { label: "Prescrição criada", icon: "medication", tone: "info" },
  "prescription.update": { label: "Prescrição alterada", icon: "edit", tone: "info" },
  "prescription.delete": { label: "Prescrição excluída", icon: "delete", tone: "danger" },
  "professional.create": { label: "Profissional cadastrado", icon: "badge", tone: "info" },
  "professional.update": { label: "Profissional alterado", icon: "edit", tone: "info" },
  "professional.delete": { label: "Profissional excluído", icon: "delete", tone: "danger" },
  "admin.create": { label: "Administrador criado", icon: "admin_panel_settings", tone: "info" },
  "admin.update": { label: "Administrador alterado", icon: "edit", tone: "info" },
  "admin.delete": { label: "Administrador excluído", icon: "delete", tone: "danger" },
  "audit.export": { label: "Auditoria exportada", icon: "download", tone: "muted" },
  "auth.login": { label: "Entrada no sistema", icon: "login", tone: "muted" },
  "auth.logout": { label: "Saída do sistema", icon: "logout", tone: "muted" },
  "auth.password_change": { label: "Senha alterada", icon: "key", tone: "info" },
  "institution.update": { label: "Instituição alterada", icon: "apartment", tone: "info" },
  "user.profile_update": { label: "Perfil alterado", icon: "person", tone: "info" },
};

export const ENTITY_LABELS: Record<string, string> = {
  Dose: "Doses",
  Resident: "Residentes",
  Prescription: "Prescrições",
  Professional: "Equipe",
  Admin: "Administradores",
  Auth: "Acesso",
  Audit: "Auditoria",
  Institution: "Instituição",
  User: "Usuários",
};

const FIELD_LABELS: Record<string, string> = {
  name: "nome",
  room: "quarto",
  age: "idade",
  birthDate: "nascimento",
  gender: "sexo",
  allergies: "alergias",
  caregiver: "cuidador",
  emergencyContact: "contato de emergência",
  emergencyPhone: "telefone de emergência",
  notes: "observações",
  condition: "condição",
  status: "status",
  drug: "medicamento",
  dose: "dose",
  times: "horários",
  startDate: "início",
  endDate: "fim",
  residentId: "residente",
  role: "função",
  registry: "registro",
  email: "e-mail",
  phone: "telefone",
  bio: "sobre",
  active: "ativo",
  password: "senha",
};

export function auditMeta(action: string): ActionMeta {
  return ACTIONS[action] ?? { label: action, icon: "info", tone: "muted" };
}

export function auditActor(e: Pick<AuditEntry, "actorName" | "actorEmail">): string {
  return e.actorName ?? e.actorEmail ?? "Sistema";
}

const str = (v: unknown) => (typeof v === "string" && v ? v : null);

/** Human sentence for the details column. Never shows values, only what the API chose to keep. */
export function auditDetail(e: AuditEntry): string | null {
  const d = e.details ?? {};

  if (e.action === "auth.login" && !e.success) {
    return d.httpStatus === 429
      ? "Bloqueado por excesso de tentativas"
      : "Tentativa recusada (senha ou e-mail incorretos)";
  }

  if (e.action === "dose.confirm") {
    const late = d.status === "late";
    return late ? "Dada com atraso" : "Dada no horário";
  }
  if (e.action === "dose.skip") {
    const reason = str(d.skipReason);
    return reason ? `Motivo: ${reason}` : null;
  }
  if (e.action === "dose.reopen") {
    const by = str(d.previousAdministeredBy);
    const was =
      d.previousStatus === "skipped"
        ? "não administrada"
        : d.previousStatus === "late"
          ? "dada com atraso"
          : "confirmada";
    if (by) return `Estava ${was} por ${by}`;
    if (str(d.previousSkipReason)?.startsWith("Sem registro")) {
      return "Estava sem registro (fechada pelo sistema)";
    }
    return `Estava ${was}`;
  }

  const parts: string[] = [];
  if (Array.isArray(d.fields) && d.fields.length) {
    const names = d.fields.map((f) => FIELD_LABELS[String(f)] ?? String(f));
    parts.push(`Campos: ${names.join(", ")}`);
  }
  if (d.passwordChanged) parts.push("senha redefinida");
  return parts.length ? parts.join(" · ") : null;
}

/** Saves text as a file through a temporary link (the export needs the auth header, so a plain <a href> cannot be used). */
export function downloadText(filename: string, text: string, mime = "text/csv;charset=utf-8") {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
