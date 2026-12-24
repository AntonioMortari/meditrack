import {
  keepPreviousData,
  QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import * as api from "./api";
import { getToken } from "./auth";
import { ApiError } from "./http";
import { can, type Action } from "./permissions";
import type {
  AdminInput,
  AuditParams,
  DosesParams,
  PrescriptionInput,
  PrescriptionsParams,
  ProfessionalInput,
  ProfessionalsParams,
  ResidentInput,
  ResidentsParams,
} from "./types";

export const queryKeys = {
  me: ["me"] as const,
  residents: (params?: ResidentsParams) => ["residents", "list", params ?? {}] as const,
  residentOptions: ["residents", "options"] as const,
  resident: (id: string) => ["residents", "detail", id] as const,
  prescriptions: (params?: PrescriptionsParams) => ["prescriptions", "list", params ?? {}] as const,
  drugs: ["prescriptions", "drugs"] as const,
  professionals: (params?: ProfessionalsParams) => ["professionals", "list", params ?? {}] as const,
  professional: (id: string) => ["professionals", "detail", id] as const,
  admins: ["admins", "list"] as const,
  admin: (id: string) => ["admins", "detail", id] as const,
  doses: (params: DosesParams) => ["doses", params] as const,
  audit: (params: AuditParams) => ["audit", params] as const,
  dashboard: ["reports", "dashboard"] as const,
  reports: (params: { period?: string; residentId?: string; drug?: string }) =>
    ["reports", "summary", params] as const,
};

/** Auth/permission errors and missing records will not fix themselves: do not retry them. */
function shouldRetry(failureCount: number, error: unknown) {
  if (error instanceof ApiError && [401, 403, 404, 429].includes(error.status)) return false;
  return failureCount < 1;
}

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { staleTime: 30_000, retry: shouldRetry, refetchOnWindowFocus: false },
    },
  });
}

// ---- Session ----
export function useMe() {
  const query = useQuery({
    queryKey: queryKeys.me,
    queryFn: api.getMe,
    enabled: !!getToken(),
    staleTime: 5 * 60_000,
  });
  const role = query.data?.role;
  return { ...query, user: query.data, role, can: (action: Action) => can(role, action) };
}

export function useChangePassword() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ current, next }: { current: string; next: string }) =>
      api.changePassword(current, next),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.me }),
  });
}

// ---- Residents ----
export const useResidents = (params: ResidentsParams) =>
  useQuery({
    queryKey: queryKeys.residents(params),
    queryFn: () => api.getResidents(params),
    placeholderData: keepPreviousData,
  });

export const useResidentOptions = () =>
  useQuery({ queryKey: queryKeys.residentOptions, queryFn: api.getResidentOptions });

export const useResident = (id: string) =>
  useQuery({ queryKey: queryKeys.resident(id), queryFn: () => api.getResident(id), staleTime: 0 });

// Resident writes also change prescriptions (embedded name) and every report.
const invalidateResidentData = (qc: QueryClient) =>
  Promise.all([
    qc.invalidateQueries({ queryKey: ["residents"] }),
    qc.invalidateQueries({ queryKey: ["prescriptions"] }),
    qc.invalidateQueries({ queryKey: ["reports"] }),
  ]);

export function useResidentMutations() {
  const qc = useQueryClient();
  const done = () => invalidateResidentData(qc);
  return {
    create: useMutation({
      mutationFn: (d: ResidentInput) => api.createResident(d),
      onSuccess: done,
    }),
    update: useMutation({
      mutationFn: ({ id, data }: { id: string; data: ResidentInput }) =>
        api.updateResident(id, data),
      onSuccess: done,
    }),
    remove: useMutation({ mutationFn: (id: string) => api.deleteResident(id), onSuccess: done }),
  };
}

// ---- Prescriptions ----
export const usePrescriptions = (params: PrescriptionsParams) =>
  useQuery({
    queryKey: queryKeys.prescriptions(params),
    queryFn: () => api.getPrescriptions(params),
    placeholderData: keepPreviousData,
  });

export const useDrugs = () => useQuery({ queryKey: queryKeys.drugs, queryFn: api.getDrugs });

export function usePrescriptionMutations() {
  const qc = useQueryClient();
  const done = () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: ["prescriptions"] }),
      qc.invalidateQueries({ queryKey: ["residents"] }),
      qc.invalidateQueries({ queryKey: ["doses"] }),
      qc.invalidateQueries({ queryKey: ["reports"] }),
    ]);
  return {
    create: useMutation({
      mutationFn: (d: PrescriptionInput) => api.createPrescription(d),
      onSuccess: done,
    }),
    update: useMutation({
      mutationFn: ({ id, data }: { id: string; data: Partial<PrescriptionInput> }) =>
        api.updatePrescription(id, data),
      onSuccess: done,
    }),
    remove: useMutation({
      mutationFn: (id: string) => api.deletePrescription(id),
      onSuccess: done,
    }),
  };
}

// ---- Professionals ----
export const useProfessionals = (params: ProfessionalsParams) =>
  useQuery({
    queryKey: queryKeys.professionals(params),
    queryFn: () => api.getProfessionals(params),
    placeholderData: keepPreviousData,
  });

export const useProfessional = (id: string) =>
  useQuery({
    queryKey: queryKeys.professional(id),
    queryFn: () => api.getProfessional(id),
    staleTime: 0,
  });

export function useProfessionalMutations() {
  const qc = useQueryClient();
  const done = () => qc.invalidateQueries({ queryKey: ["professionals"] });
  return {
    create: useMutation({
      mutationFn: (d: Partial<ProfessionalInput>) => api.createProfessional(d),
      onSuccess: done,
    }),
    update: useMutation({
      mutationFn: ({ id, data }: { id: string; data: Partial<ProfessionalInput> }) =>
        api.updateProfessional(id, data),
      onSuccess: done,
    }),
    remove: useMutation({
      mutationFn: (id: string) => api.deleteProfessional(id),
      onSuccess: done,
    }),
  };
}

// ---- Admins ----
export const useAdmins = () => useQuery({ queryKey: queryKeys.admins, queryFn: api.getAdmins });

export const useAdmin = (id: string) =>
  useQuery({ queryKey: queryKeys.admin(id), queryFn: () => api.getAdmin(id), staleTime: 0 });

export function useAdminMutations() {
  const qc = useQueryClient();
  const done = () => qc.invalidateQueries({ queryKey: ["admins"] });
  return {
    create: useMutation({ mutationFn: (d: AdminInput) => api.createAdmin(d), onSuccess: done }),
    update: useMutation({
      mutationFn: ({ id, data }: { id: string; data: Partial<AdminInput> }) =>
        api.updateAdmin(id, data),
      onSuccess: done,
    }),
    remove: useMutation({ mutationFn: (id: string) => api.deleteAdmin(id), onSuccess: done }),
  };
}

// ---- Doses ----
/** The agenda polls: the shift team sees each other's registrations within 30 s. */
export const useDoses = (params: DosesParams) =>
  useQuery({
    queryKey: queryKeys.doses(params),
    queryFn: () => api.getDoses(params),
    placeholderData: keepPreviousData,
    refetchInterval: 30_000,
  });

export function useDoseMutations() {
  const qc = useQueryClient();
  // A dose changes the resident's status and every report/dashboard number.
  const done = () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: ["doses"] }),
      qc.invalidateQueries({ queryKey: ["residents"] }),
      qc.invalidateQueries({ queryKey: ["reports"] }),
    ]);
  const refreshOnConflict = (error: Error) =>
    error instanceof ApiError && error.status === 409 ? done() : undefined;
  return {
    confirm: useMutation({
      mutationFn: ({ id, note, revision }: { id: string; note?: string; revision?: number }) =>
        api.confirmDose(id, note, revision),
      onSuccess: done,
      onError: refreshOnConflict,
    }),
    skip: useMutation({
      mutationFn: ({
        id,
        reason,
        note,
        revision,
      }: {
        id: string;
        reason: string;
        note?: string;
        revision?: number;
      }) => api.skipDose(id, reason, note, revision),
      onSuccess: done,
      onError: refreshOnConflict,
    }),
    reopen: useMutation({
      mutationFn: ({ id, revision }: { id: string; revision?: number }) =>
        api.reopenDose(id, revision),
      onSuccess: done,
      onError: refreshOnConflict,
    }),
  };
}

// ---- Audit ----
export const useAudit = (params: AuditParams) =>
  useQuery({
    queryKey: queryKeys.audit(params),
    queryFn: () => api.getAudit(params),
    placeholderData: keepPreviousData,
  });

// ---- Reports ----
/** The dashboard polls so "real time" actually is. */
export const useDashboard = () =>
  useQuery({
    queryKey: queryKeys.dashboard,
    queryFn: api.getDashboardSummary,
    refetchInterval: 30_000,
  });

export const useReports = (params: { period?: string; residentId?: string; drug?: string }) =>
  useQuery({
    queryKey: queryKeys.reports(params),
    queryFn: () => api.getReportsSummary(params),
    placeholderData: keepPreviousData,
  });
