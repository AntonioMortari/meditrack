import {
  IsArray,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
} from 'class-validator';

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
