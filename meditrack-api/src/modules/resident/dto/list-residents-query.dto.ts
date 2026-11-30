import { IsIn, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../../shared/pagination/pagination';
import { RESIDENT_STATUSES } from './create-resident.dto';

export class ListResidentsQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsIn(RESIDENT_STATUSES)
  status?: string;
}
