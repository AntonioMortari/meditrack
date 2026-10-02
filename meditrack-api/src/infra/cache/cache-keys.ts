export const CacheKeys = {
  user: (id: string) => `user:${id}`,
  usersMe: (id: string) => `users:me:${id}`,
  adminList: 'admin:list',
  // Raw resident rows with prescriptions/doseEvents; derived fields (nextDose) are computed per request.
  residentsStats: 'residents:stats',
  resident: (id: string) => `residents:${id}`,
  professionalsList: 'professionals:list',
  professional: (id: string) => `professionals:${id}`,
  prescriptionsList: 'prescriptions:list',
  prescription: (id: string) => `prescriptions:${id}`,
  reportsDashboard: 'reports:dashboard',
  reportsSummary: (period: string, residentId: string, drug: string) =>
    `reports:summary:${period}:${residentId}:${drug}`,
} as const;

/** Prefixes used with `delByPrefix`. */
export const CachePrefix = {
  prescriptions: 'prescriptions:',
  reports: 'reports:',
} as const;

export const CacheTtl = {
  user: 60,
  list: 300,
  prescriptions: 120,
  residentsStats: 120,
  reportsDashboard: 30,
  reportsSummary: 60,
} as const;
