import { IsIn, IsOptional, IsString, IsUUID, Matches } from 'class-validator';
import { PaginationQueryDto } from '../../../shared/pagination/pagination';

export const AUDIT_ENTITIES = [
  'Dose',
  'Resident',
  'Prescription',
  'Professional',
  'Admin',
  'Auth',
  'Audit',
  'Institution',
] as const;

export class ListAuditQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsIn(AUDIT_ENTITIES)
  entity?: string;

  @IsOptional()
  @IsString()
  action?: string;

  @IsOptional()
  @IsUUID()
  actorId?: string;

  @IsOptional()
  @IsUUID()
  residentId?: string;

  @IsOptional()
  @IsIn(['true', 'false'])
  success?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  from?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  to?: string;
}
