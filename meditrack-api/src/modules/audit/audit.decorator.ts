import { SetMetadata } from '@nestjs/common';

export const AUDIT_KEY = 'audit';

export interface AuditMeta {
  action: string;
  entity: string;
  /** Pull the display label (e.g. a resident's name) from the response. */
  label?: (res: any, req: any) => string | null | undefined;
  /** Resident the action concerns, when it is not the entity itself. */
  residentId?: (res: any, req: any) => string | null | undefined;
  /** Extra non-sensitive facts to keep (never passwords or clinical text). */
  details?: (res: any, req: any) => Record<string, unknown> | undefined;
  /** Also record failed attempts (login). */
  recordFailures?: boolean;
}

export const Audit = (meta: AuditMeta) => SetMetadata(AUDIT_KEY, meta);
