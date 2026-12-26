import { getToken, logout, setToken } from "./auth";
import { request } from "./http";
import type {
  AuditEntry,
  AuditParams,
  Admin,
  AdminInput,
  CurrentUser,
  Institution,
  DashboardSummary,
  Dose,
  DosesParams,
  DosesResponse,
  Paginated,
  Prescription,
  PrescriptionInput,
  PrescriptionsParams,
  PrescriptionsStats,
  Professional,
  ProfessionalInput,
  ProfessionalsParams,
  ProfessionalsStats,
  ReportsSummary,
  Resident,
  ResidentInput,
  ResidentListItem,
  ResidentsParams,
  ResidentsStats,
} from "./types";

export type * from "./types";
export { ApiError } from "./http";

// ---- Auth ----
export async function login(email: string, password: string) {
  const data = await request<{ access_token: string }>("/auth/login", {
    method: "POST",
    body: { email, password },
    skipAuthRedirect: true,
  });
  setToken(data.access_token);
  return data;
}

/** Revokes the original token (best effort), without clearing a newer session. */
export async function signOut() {
  const token = getToken();
  try {
    await request<unknown>("/auth/logout", { method: "POST", skipAuthRedirect: true });
  } catch {
    // A network failure does not prevent local logout.
  }
  if (getToken() !== token) return false;
  logout();
  return true;
}

export const changePassword = (currentPassword: string, newPassword: string) =>
  request<{ success: boolean }>("/users/me/password", {
    method: "PATCH",
    body: { currentPassword, newPassword },
  });

export const getMe = () => request<CurrentUser>("/users/me");
export const getInstitution = () => request<Institution | null>("/institution");
export const saveInstitution = (data: Institution) =>
  request<Institution>("/institution", { method: "PUT", body: data });
export const updateMyProfile = (name: string) =>
  request<CurrentUser>("/users/me", { method: "PATCH", body: { name } });

// ---- Admins ----
export const getAdmins = () => request<Admin[]>("/admin");
export const getAdmin = (id: string) => request<Admin>(`/admin/${id}`);
export const createAdmin = (data: AdminInput) =>
  request<Admin>("/admin/register", { method: "POST", body: data });
export const updateAdmin = (id: string, data: Partial<AdminInput>) =>
  request<Admin>(`/admin/${id}`, { method: "PATCH", body: data });
export const deleteAdmin = (id: string) =>
  request<{ success: boolean }>(`/admin/${id}`, { method: "DELETE" });

// ---- Residents ----
export const getResidents = (params: ResidentsParams = {}) =>
  request<Paginated<ResidentListItem, ResidentsStats>>("/residents", { query: params });
export const getResidentOptions = () =>
  request<{ id: string; name: string }[]>("/residents/options");
export const getResident = (id: string) => request<Resident>(`/residents/${id}`);
export const createResident = (data: ResidentInput) =>
  request<Resident>("/residents", { method: "POST", body: data });
export const updateResident = (id: string, data: ResidentInput) =>
  request<Resident>(`/residents/${id}`, { method: "PUT", body: data });
export const deleteResident = (id: string) =>
  request<Resident>(`/residents/${id}`, { method: "DELETE" });

// ---- Prescriptions ----
export const getPrescriptions = (params: PrescriptionsParams = {}) =>
  request<Paginated<Prescription, PrescriptionsStats>>("/prescriptions", { query: params });
export const getDrugs = () => request<string[]>("/prescriptions/drugs");
export const createPrescription = (data: PrescriptionInput) =>
  request<Prescription>("/prescriptions", { method: "POST", body: data });
export const updatePrescription = (id: string, data: Partial<PrescriptionInput>) =>
  request<Prescription>(`/prescriptions/${id}`, { method: "PATCH", body: data });
export const deletePrescription = (id: string) =>
  request<Prescription>(`/prescriptions/${id}`, { method: "DELETE" });

// ---- Professionals ----
export const getProfessionals = (params: ProfessionalsParams = {}) =>
  request<Paginated<Professional, ProfessionalsStats>>("/professionals", { query: params });
export const getProfessional = (id: string) => request<Professional>(`/professionals/${id}`);
export const createProfessional = (data: Partial<ProfessionalInput>) =>
  request<Professional>("/professionals", { method: "POST", body: data });
export const updateProfessional = (id: string, data: Partial<ProfessionalInput>) =>
  request<Professional>(`/professionals/${id}`, { method: "PUT", body: data });
export const deleteProfessional = (id: string) =>
  request<Professional>(`/professionals/${id}`, { method: "DELETE" });

// ---- Doses ----
export const getDoses = (params: DosesParams = {}) =>
  request<DosesResponse>("/doses", { query: params });
export const confirmDose = (id: string, note?: string) =>
  request<Dose>(`/doses/${id}/confirm`, { method: "PATCH", body: { note } });
export const skipDose = (id: string, reason: string, note?: string) =>
  request<Dose>(`/doses/${id}/skip`, { method: "PATCH", body: { reason, note } });
export const reopenDose = (id: string) => request<Dose>(`/doses/${id}/reopen`, { method: "PATCH" });

// ---- Audit ----
export const getAudit = (params: AuditParams = {}) =>
  request<Paginated<AuditEntry>>("/audit", { query: params });

export const exportAudit = async (params: AuditParams = {}) => {
  let truncated = false;
  const csv = await request<string>("/audit/export", {
    query: { ...params, page: undefined, pageSize: undefined },
    responseType: "text",
    onResponse: (response) => {
      truncated = response.headers.get("X-Export-Truncated") === "true";
    },
  });
  return { csv, truncated };
};

// ---- Reports ----
export const getReportsSummary = (params: {
  period?: string;
  residentId?: string;
  drug?: string;
}) => request<ReportsSummary>("/reports/summary", { query: params });
export const getDashboardSummary = () => request<DashboardSummary>("/reports/dashboard");

/** Walks every page of a list endpoint (used for PDF exports). Server caps pageSize at 100. */
export async function fetchAllPages<T>(
  load: (page: number) => Promise<{ items: T[]; pageCount: number }>,
): Promise<T[]> {
  const all: T[] = [];
  let page = 1;
  let pageCount = 1;
  do {
    const res = await load(page);
    all.push(...res.items);
    pageCount = res.pageCount;
    page += 1;
  } while (page <= pageCount);
  return all;
}
