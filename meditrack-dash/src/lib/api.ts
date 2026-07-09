import { getToken, setToken } from './auth';

const BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

function getAuthHeader(): Record<string, string> {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function login(email: string, password: string) {
  const res = await fetch(`${BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) throw new Error('E-mail ou senha inválidos');
  const data = await res.json();
  setToken(data.access_token);
  return data;
}

export type CurrentUser = {
  id: string;
  email: string;
  role: 'USER' | 'ADMIN' | 'SUPER_ADMIN';
  profile?: { name: string; initials: string; avatarCls?: string | null } | null;
};

export async function getMe(): Promise<CurrentUser> {
  const res = await fetch(`${BASE_URL}/users/me`, {
    headers: { ...getAuthHeader() },
  });
  if (!res.ok) throw new Error('Falha ao carregar usuário');
  return res.json();
}

export async function getAdmins() {
  const res = await fetch(`${BASE_URL}/admin`, {
    headers: { ...getAuthHeader() },
  });
  if (!res.ok) throw new Error('Falha ao buscar administradores');
  return res.json();
}

export async function getAdmin(id: string) {
  const res = await fetch(`${BASE_URL}/admin/${id}`, {
    headers: { ...getAuthHeader() },
  });
  if (!res.ok) throw new Error('Falha ao buscar administrador');
  return res.json();
}

export async function createAdmin(data: any) {
  const res = await fetch(`${BASE_URL}/admin/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAuthHeader() },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('Falha ao criar administrador');
  return res.json();
}

export async function updateAdmin(id: string, data: any) {
  const res = await fetch(`${BASE_URL}/admin/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...getAuthHeader() },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('Falha ao atualizar administrador');
  return res.json();
}

export async function deleteAdmin(id: string) {
  const res = await fetch(`${BASE_URL}/admin/${id}`, {
    method: 'DELETE',
    headers: { ...getAuthHeader() },
  });
  if (!res.ok) throw new Error('Falha ao remover administrador');
  return res.json();
}

// Residents
export async function getResidents() {
  const res = await fetch(`${BASE_URL}/residents`, {
    headers: { ...getAuthHeader() },
  });
  if (!res.ok) throw new Error('Falha ao buscar residentes');
  return res.json();
}

export async function getResident(id: string) {
  const res = await fetch(`${BASE_URL}/residents/${id}`, {
    headers: { ...getAuthHeader() },
  });
  if (!res.ok) throw new Error('Falha ao buscar residente');
  return res.json();
}

export async function createResident(data: any) {
  const res = await fetch(`${BASE_URL}/residents`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAuthHeader() },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('Falha ao criar residente');
  return res.json();
}

export async function updateResident(id: string, data: any) {
  const res = await fetch(`${BASE_URL}/residents/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...getAuthHeader() },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('Falha ao atualizar residente');
  return res.json();
}

export async function deleteResident(id: string) {
  const res = await fetch(`${BASE_URL}/residents/${id}`, {
    method: 'DELETE',
    headers: { ...getAuthHeader() },
  });
  if (!res.ok) throw new Error('Falha ao remover residente');
  return res.json();
}

// Prescriptions
export async function getPrescriptions() {
  const res = await fetch(`${BASE_URL}/prescriptions`, {
    headers: { ...getAuthHeader() },
  });
  if (!res.ok) throw new Error('Falha ao buscar prescrições');
  return res.json();
}

export async function createPrescription(data: any) {
  const res = await fetch(`${BASE_URL}/prescriptions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAuthHeader() },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('Falha ao criar prescrição');
  return res.json();
}

export async function updatePrescription(id: string, data: any) {
  const res = await fetch(`${BASE_URL}/prescriptions/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...getAuthHeader() },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('Falha ao atualizar prescrição');
  return res.json();
}

export async function deletePrescription(id: string) {
  const res = await fetch(`${BASE_URL}/prescriptions/${id}`, {
    method: 'DELETE',
    headers: { ...getAuthHeader() },
  });
  if (!res.ok) throw new Error('Falha ao remover prescrição');
  return res.json();
}

// Professionals
export async function getProfessionals() {
  const res = await fetch(`${BASE_URL}/professionals`, {
    headers: { ...getAuthHeader() },
  });
  if (!res.ok) throw new Error('Falha ao buscar profissionais');
  return res.json();
}

export async function getProfessional(id: string) {
  const res = await fetch(`${BASE_URL}/professionals/${id}`, {
    headers: { ...getAuthHeader() },
  });
  if (!res.ok) throw new Error('Falha ao buscar profissional');
  return res.json();
}

export async function createProfessional(data: any) {
  const res = await fetch(`${BASE_URL}/professionals`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAuthHeader() },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('Falha ao criar profissional');
  return res.json();
}

export async function updateProfessional(id: string, data: any) {
  const res = await fetch(`${BASE_URL}/professionals/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...getAuthHeader() },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('Falha ao atualizar profissional');
  return res.json();
}

export async function deleteProfessional(id: string) {
  const res = await fetch(`${BASE_URL}/professionals/${id}`, {
    method: 'DELETE',
    headers: { ...getAuthHeader() },
  });
  if (!res.ok) throw new Error('Falha ao remover profissional');
  return res.json();
}

// Reports
export type ReportsSummary = {
  kpis: {
    adherenceRate: number;
    adherenceDelta: number;
    confirmed: number;
    skipped: number;
    late: number;
    programmed: number;
    avgLateMin: number;
  };
  dailyAdhesion: { day: string; date: string; value: number }[];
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

export async function getReportsSummary(params: {
  period?: string;
  residentId?: string;
  drug?: string;
}): Promise<ReportsSummary> {
  const qs = new URLSearchParams();
  if (params.period) qs.set('period', params.period);
  if (params.residentId) qs.set('residentId', params.residentId);
  if (params.drug) qs.set('drug', params.drug);
  const res = await fetch(`${BASE_URL}/reports/summary?${qs.toString()}`, {
    headers: { ...getAuthHeader() },
  });
  if (!res.ok) throw new Error('Falha ao gerar relatório');
  return res.json();
}

export type DashboardSummary = {
  stats: {
    confirmedToday: number;
    programmedToday: number;
    pendingToday: number;
    lateResidents: number;
    monthAdherence: number;
  };
  events: { id: string; status: string; name: string; initials: string; detail: string; time: string }[];
  alerts: { id: string; name: string; message: string; urgent: boolean }[];
};

export async function getDashboardSummary(): Promise<DashboardSummary> {
  const res = await fetch(`${BASE_URL}/reports/dashboard`, {
    headers: { ...getAuthHeader() },
  });
  if (!res.ok) throw new Error('Falha ao carregar painel');
  return res.json();
}


