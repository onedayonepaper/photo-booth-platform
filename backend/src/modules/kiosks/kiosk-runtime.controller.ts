import { Controller, Post, UseGuards } from '@nestjs/common';
import { KiosksService } from './kiosks.service';
import { KioskAuthGuard } from '@/modules/auth/guards/kiosk-auth.guard';
import { CurrentKiosk } from '@/modules/auth/decorators/current-kiosk.decorator';
import { KioskPayload } from '@/modules/auth/strategies/kiosk.strategy';

@Controller('kiosk')
@UseGuards(KioskAuthGuard)
export class KioskRuntimeController {
  constructor(private kiosksService: KiosksService) {}

  @Post('bootstrap')
  async bootstrap(@CurrentKiosk() kiosk: KioskPayload) {
    return this.kiosksService.bootstrap(kiosk.kioskId);
  }
}
