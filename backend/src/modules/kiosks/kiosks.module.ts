import { Module } from '@nestjs/common';
import { KiosksController } from './kiosks.controller';
import { KiosksService } from './kiosks.service';
import { KioskRuntimeController } from './kiosk-runtime.controller';

@Module({
  controllers: [KiosksController, KioskRuntimeController],
  providers: [KiosksService],
  exports: [KiosksService],
})
export class KiosksModule {}
