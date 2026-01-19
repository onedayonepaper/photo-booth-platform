import { IsString, IsOptional, IsInt, Min, MaxLength } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateFrameDto {
  @IsString()
  storeId: string;

  @IsString()
  @MaxLength(100)
  name: string;

  @IsString()
  metaJson: string; // JSON string from form-data

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  priceOverride?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  sortOrder?: number;
}
