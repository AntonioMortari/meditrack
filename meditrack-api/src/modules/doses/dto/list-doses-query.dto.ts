import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Min,
} from 'class-validator';
import { DATE_RE } from '../../../shared/time';

export const DOSE_FILTERS = [
  'pending',
  'overdue',
  'confirmed',
  'late',
  'skipped',
] as const;
export type DoseFilter = (typeof DOSE_FILTERS)[number];

const DATE_MSG = 'must be a date in YYYY-MM-DD format';

export class ListDosesQueryDto {
  /** A single day (default: today in the institution's time zone). */
  @IsOptional()
  @Matches(DATE_RE, { message: `date ${DATE_MSG}` })
  date?: string;

  /** Inclusive range, at most 31 days; replaces `date`. */
  @IsOptional()
  @Matches(DATE_RE, { message: `from ${DATE_MSG}` })
  from?: string;

  @IsOptional()
  @Matches(DATE_RE, { message: `to ${DATE_MSG}` })
  to?: string;

  @IsOptional()
  @IsUUID()
  residentId?: string;

  /** "pending" = every pending dose; "overdue" = pending past the tolerance. */
  @IsOptional()
  @IsIn(DOSE_FILTERS)
  status?: DoseFilter;
}

export class DoseRevisionDto {
  @IsOptional()
  @IsInt()
  @Min(0)
  revision?: number;
}

export class ConfirmDoseDto extends DoseRevisionDto {
  @IsOptional()
  @IsString()
  note?: string;
}

export class SkipDoseDto extends DoseRevisionDto {
  @IsString()
  @Matches(/\S{3,}/, { message: 'reason must have at least 3 characters' })
  reason: string;

  @IsOptional()
  @IsString()
  note?: string;
}
