import { IsString } from 'class-validator';

export class MockPaymentDto {
  @IsString()
  sessionId: string;
}
