import { IsString, IsOptional, MaxLength } from 'class-validator';

export class CreateKioskDto {
  @IsString()
  storeId: string;

  @IsString()
  @MaxLength(100)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  locationNote?: string;
}
