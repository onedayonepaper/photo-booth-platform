import { IsString, IsOptional, IsBoolean, MaxLength } from 'class-validator';

export class UpdateKioskDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  locationNote?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
