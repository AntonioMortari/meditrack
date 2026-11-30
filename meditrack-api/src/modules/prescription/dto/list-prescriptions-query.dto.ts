import { IsIn, IsOptional, IsUUID } from 'class-validator';
import { PaginationQueryDto } from '../../../shared/pagination/pagination';

export const PRESCRIPTION_STATUSES = ['Ativa', 'Pausada', 'Encerrada'] as const;

export class ListPrescriptionsQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsIn(PRESCRIPTION_STATUSES)
  status?: string;

  @IsOptional()
  @IsUUID()
  residentId?: string;
}
