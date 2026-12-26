import {
  IsArray,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
} from 'class-validator';
import { TIME_RE } from '../../../shared/time';

export class CreatePrescriptionDto {
  @IsString()
  @IsNotEmpty()
  drug: string;

  @IsString()
  @IsOptional()
  drugIcon?: string;

  @IsString()
  @IsNotEmpty()
  residentId: string;

  @IsString()
  @IsNotEmpty()
  dose: string;

  @IsString()
  @IsNotEmpty()
  frequency: string;

  @IsArray()
  @IsString({ each: true })
  @Matches(TIME_RE, {
    each: true,
    message: 'Cada horário deve estar no formato HH:mm válido.',
  })
  times: string[];

  @IsString()
  @IsOptional()
  status?: string;

  @IsString()
  @IsOptional()
  notes?: string;

  @IsISO8601()
  @IsOptional()
  startDate?: string;

  @IsISO8601()
  @IsOptional()
  endDate?: string | null;
}
