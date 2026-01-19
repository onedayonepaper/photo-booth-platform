import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  UseGuards,
  UseInterceptors,
  UploadedFiles,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { SessionsService } from './sessions.service';
import { CreateSessionDto } from './dto/create-session.dto';
import { KioskAuthGuard } from '@/modules/auth/guards/kiosk-auth.guard';
import { CurrentKiosk } from '@/modules/auth/decorators/current-kiosk.decorator';
import { KioskPayload } from '@/modules/auth/strategies/kiosk.strategy';

@Controller('sessions')
@UseGuards(KioskAuthGuard)
export class SessionsController {
  constructor(private sessionsService: SessionsService) {}

  @Post()
  async create(
    @CurrentKiosk() kiosk: KioskPayload,
    @Body() dto: CreateSessionDto,
  ) {
    return this.sessionsService.create(kiosk.kioskId, kiosk.storeId, dto);
  }

  @Get(':id')
  async findById(@Param('id') id: string) {
    return this.sessionsService.findById(id);
  }

  @Post(':id/photos')
  @UseInterceptors(FilesInterceptor('photos', 4))
  async uploadPhotos(
    @CurrentKiosk() kiosk: KioskPayload,
    @Param('id') sessionId: string,
    @UploadedFiles() photos: Express.Multer.File[],
  ) {
    return this.sessionsService.uploadPhotos(sessionId, kiosk.kioskId, photos);
  }
}
