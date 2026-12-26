// Contract with meditrack-api. Keep in sync with the DTOs in meditrack-api/src/modules/*/dto.

export type Role = "USER" | "ADMIN" | "SUPER_ADMIN";

export type Institution = {
  name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
};

export type CurrentUser = {
  id: string;
  email: string;
  role: Role;
  /** True until the user replaces a password that an admin set for them. */
  mustChangePassword: boolean;
  profile?: { name: string; initials: string; avatarCls?: string | null } | null;
};

export type Paginated<T, S = undefined> = {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
} & (S extends undefined ? unknown : { stats: S });

export type ListParams = { page?: number; pageSize?: number; q?: string };

// ---- Residents ----
export const RESIDENT_STATUSES = ["Em dia", "Atrasado", "Programado", "Pausado"] as const;
export type ResidentStatus = (typeof RESIDENT_STATUSES)[number];
export const RESIDENT_GENDERS = ["Feminino", "Masculino", "Outro"] as const;
export type ResidentGender = (typeof RESIDENT_GENDERS)[number];

/** Persisted fields of a resident (GET /residents/:id). */
export type Resident = {
  id: string;
  name: string;
  initials: string;
  condition: string | null;
  room: string;
  age: number;
  birthDate: string | null;
  gender: ResidentGender | null;
  allergies: string | null;
  caregiver: string | null;
  emergencyContact: string | null;
  emergencyPhone: string | null;
  notes: string | null;
  status: ResidentStatus;
  avatarCls: string | null;
};

/** Row of GET /residents: the resident plus per-request derived fields. */
export type ResidentListItem = Resident & {
  meds: number;
  adherence: number;
  nextDose: string;
  nextDoseHint: "late" | "ok" | "scheduled";
};

export type ResidentsStats = { total: number; byStatus: Partial<Record<ResidentStatus, number>> };
export type ResidentsParams = ListParams & { status?: ResidentStatus };

/** Body of POST/PUT /residents. */
export type ResidentInput = {
  name: string;
  initials: string;
  room: string;
  condition: string | null;
  birthDate: string | null;
  gender: ResidentGender | null;
  allergies: string | null;
  caregiver: string | null;
  emergencyContact: string | null;
  emergencyPhone: string | null;
  notes: string | null;
  status: ResidentStatus;
  avatarCls?: string;
  /** Only used as a fallback when there is no birth date. */
  age?: number;
};

// ---- Prescriptions ----
export type PrescriptionStatus = "Ativa" | "Pausada" | "Encerrada";
export type DrugIcon = "pill" | "medication" | "vaccines";

export type Prescription = {
  id: string;
  drug: string;
  drugIcon: DrugIcon;
  residentId: string;
  /** Resident name (flattened by the API). */
  resident: string;
  dose: string;
  frequency: string;
  times: string[];
  status: PrescriptionStatus;
  notes?: string | null;
  startDate?: string | null;
  endDate?: string | null;
};

export type PrescriptionsStats = {
  total: number;
  active: number;
  uniqueDrugs: number;
  uniqueResidents: number;
};
export type PrescriptionsParams = ListParams & { status?: PrescriptionStatus; residentId?: string };

export type PrescriptionInput = {
  drug: string;
  drugIcon?: DrugIcon;
  residentId: string;
  dose: string;
  frequency: string;
  times: string[];
  status: PrescriptionStatus;
  notes?: string;
  startDate?: string;
  endDate?: string | null;
};

// ---- Professionals ----
export type Professional = {
  id: string;
  name: string;
  role: string;
  initials: string;
  registry?: string | null;
  email?: string | null;
  phone?: string | null;
  bio?: string | null;
  active: boolean;
};

export type ProfessionalGroup = "enfermagem" | "cuidadores" | "outros";
export type ProfessionalsStats = {
  total: number;
  active: number;
  nursing: number;
  caregivers: number;
  others: number;
};
export type ProfessionalsParams = ListParams & { group?: ProfessionalGroup };
export type ProfessionalInput = Omit<Professional, "id">;

// ---- Admins ----
export type Admin = {
  id: string;
  email: string;
  role: Role;
  lastAccess?: string;
  profile?: { name: string; initials: string; avatarCls?: string | null } | null;
};

export type AdminInput = {
  email?: string;
  password?: string;
  role: "ADMIN" | "SUPER_ADMIN";
  name: string;
  initials: string;
  avatarCls?: string;
};

// ---- Reports ----
export type ReportsSummary = {
  kpis: {
    adherenceRate: number;
    adherenceDelta: number;
    previousProgrammed?: number;
    confirmed: number;
    skipped: number;
    late: number;
    programmed: number;
    avgLateMin: number;
  };
  dailyAdhesion: { day: string; date: string; value: number; total?: number }[];
  residents: {
    id: string;
    name: string;
    initials: string;
    room: string;
    programmed: number;
    confirmed: number;
    skipped: number;
    delayed: number;
    rate: number;
  }[];
  periodDays: number;
};

export type DashboardSummary = {
  stats: {
    confirmedToday: number;
    programmedToday: number;
    pendingToday: number;
    lateResidents: number;
    monthAdherence: number;
  };
  events: {
    id: string;
    residentId?: string;
    status: string;
    kind?: "confirmed" | "pending" | "overdue" | "late" | "skipped";
    name: string;
    initials: string;
    detail: string;
    time: string;
  }[];
  alerts: {
    id: string;
    residentId?: string;
    name: string;
    message: string;
    urgent: boolean;
    filter?: "done" | "skipped" | "overdue";
  }[];
};

// ---- Doses (agenda) ----
export type DoseStatus = "pending" | "confirmed" | "late" | "skipped";
/** "pending" = every pending dose; "overdue" = pending past the 30 min tolerance. */
export type DoseFilter = "pending" | "overdue" | DoseStatus;

export type Dose = {
  id: string;
  scheduledFor: string;
  status: DoseStatus;
  overdue: boolean;
  /** Nobody registered it and the system closed it (as opposed to a caregiver skipping it). */
  autoClosed: boolean;
  administeredAt: string | null;
  administeredBy: { id: string; name: string } | null;
  note: string | null;
  skipReason: string | null;
  resident: { id: string; name: string; initials: string; room: string; allergies: string | null };
  prescription: {
    id: string;
    drug: string;
    dose: string;
    drugIcon: DrugIcon;
    notes: string | null;
  };
};

export type DosesSummary = {
  total: number;
  pending: number;
  overdue: number;
  confirmed: number;
  late: number;
  skipped: number;
};

export type DosesResponse = {
  from: string;
  to: string;
  items: Dose[];
  summary: DosesSummary;
  truncated: boolean;
};

export type DosesParams = {
  date?: string;
  from?: string;
  to?: string;
  residentId?: string;
  status?: DoseFilter;
};

// ---- Audit trail ----
export const AUDIT_ENTITIES = [
  "Dose",
  "Resident",
  "Prescription",
  "Professional",
  "Admin",
  "Auth",
  "Audit",
  "Institution",
] as const;
export type AuditEntity = (typeof AUDIT_ENTITIES)[number];

export type AuditEntry = {
  id: string;
  createdAt: string;
  actorId: string | null;
  actorEmail: string | null;
  actorName: string | null;
  actorRole: Role | null;
  action: string;
  entity: AuditEntity;
  entityId: string | null;
  entityLabel: string | null;
  residentId: string | null;
  success: boolean;
  ip: string | null;
  details: Record<string, unknown> | null;
};

export type AuditParams = ListParams & {
  entity?: AuditEntity;
  residentId?: string;
  success?: "true" | "false";
  from?: string;
  to?: string;
};
