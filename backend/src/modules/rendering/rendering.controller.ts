import { Controller, Post, Param, UseGuards } from '@nestjs/common';
import { RenderingService } from './rendering.service';
import { KioskAuthGuard } from '@/modules/auth/guards/kiosk-auth.guard';
import { CurrentKiosk } from '@/modules/auth/decorators/current-kiosk.decorator';
import { KioskPayload } from '@/modules/auth/strategies/kiosk.strategy';

@Controller('sessions')
@UseGuards(KioskAuthGuard)
export class RenderingController {
  constructor(private renderingService: RenderingService) {}

  @Post(':id/render')
  async render(
    @CurrentKiosk() kiosk: KioskPayload,
    @Param('id') sessionId: string,
  ) {
    return this.renderingService.render(sessionId, kiosk.kioskId);
  }
}
