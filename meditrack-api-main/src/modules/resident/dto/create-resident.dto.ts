import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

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

  @IsInt()
  @Min(0)
  age: number;

  @IsString()
  @IsOptional()
  status?: string;

  @IsString()
  @IsOptional()
  avatarCls?: string;
}
