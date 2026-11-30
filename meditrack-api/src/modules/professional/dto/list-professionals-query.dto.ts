import { IsIn, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../../shared/pagination/pagination';

export const PROFESSIONAL_GROUPS = [
  'enfermagem',
  'cuidadores',
  'outros',
] as const;
export type ProfessionalGroup = (typeof PROFESSIONAL_GROUPS)[number];

export class ListProfessionalsQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsIn(PROFESSIONAL_GROUPS)
  group?: ProfessionalGroup;
}
