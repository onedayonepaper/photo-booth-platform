import { IsInt, IsOptional, Min, Max } from 'class-validator';

export class UpdatePricingDto {
  @IsOptional()
  @IsInt()
  @Min(0)
  basePrice?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(5)
  retakeLimit?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(168)
  downloadExpireHours?: number;

  @IsOptional()
  @IsInt()
  @Min(60)
  @Max(600)
  sessionTimeoutSec?: number;
}
