import {
  IsIn,
  IsInt,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

export const RESIDENT_STATUSES = [
  'Em dia',
  'Atrasado',
  'Programado',
  'Pausado',
] as const;
export const RESIDENT_GENDERS = ['Feminino', 'Masculino', 'Outro'] as const;

export class CreateResidentDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsString()
  @IsOptional()
  initials?: string;

  @IsString()
  @IsOptional()
  condition?: string | null;

  @IsString()
  @IsNotEmpty()
  room: string;

  /** Required only when `birthDate` is not sent; otherwise it is derived from it. */
  @ValidateIf((o: CreateResidentDto) => !o.birthDate)
  @IsInt()
  @Min(0)
  @Max(150)
  age?: number;

  @IsISO8601()
  @IsOptional()
  birthDate?: string | null;

  @IsIn(RESIDENT_GENDERS)
  @IsOptional()
  gender?: string | null;

  @IsString()
  @MaxLength(1000)
  @IsOptional()
  allergies?: string | null;

  @IsString()
  @MaxLength(200)
  @IsOptional()
  caregiver?: string | null;

  @IsString()
  @MaxLength(200)
  @IsOptional()
  emergencyContact?: string | null;

  @IsString()
  @MaxLength(40)
  @IsOptional()
  emergencyPhone?: string | null;

  @IsString()
  @MaxLength(2000)
  @IsOptional()
  notes?: string | null;

  @IsIn(RESIDENT_STATUSES)
  @IsOptional()
  status?: string;

  @IsString()
  @IsOptional()
  avatarCls?: string;
}
