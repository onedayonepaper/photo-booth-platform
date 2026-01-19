import { Controller, Post, Body, UseGuards } from '@nestjs/common';
import { PaymentsService } from './payments.service';
import { MockPaymentDto } from './dto/mock-payment.dto';
import { KioskAuthGuard } from '@/modules/auth/guards/kiosk-auth.guard';
import { CurrentKiosk } from '@/modules/auth/decorators/current-kiosk.decorator';
import { KioskPayload } from '@/modules/auth/strategies/kiosk.strategy';

@Controller('payments')
@UseGuards(KioskAuthGuard)
export class PaymentsController {
  constructor(private paymentsService: PaymentsService) {}

  @Post('mock')
  async mockPayment(
    @CurrentKiosk() kiosk: KioskPayload,
    @Body() dto: MockPaymentDto,
  ) {
    return this.paymentsService.mockPayment(dto.sessionId, kiosk.kioskId);
  }
}
