import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { KiosksService } from './kiosks.service';
import { CreateKioskDto } from './dto/create-kiosk.dto';
import { UpdateKioskDto } from './dto/update-kiosk.dto';
import { JwtAuthGuard } from '@/modules/auth/guards/jwt-auth.guard';
import { CurrentUser } from '@/modules/auth/decorators/current-user.decorator';
import { JwtPayload } from '@/modules/auth/auth.service';

@Controller('kiosks')
@UseGuards(JwtAuthGuard)
export class KiosksController {
  constructor(private kiosksService: KiosksService) {}

  @Post()
  async create(@CurrentUser() user: JwtPayload, @Body() dto: CreateKioskDto) {
    return this.kiosksService.create(user.tenantId, dto);
  }

  @Get()
  async findAll(
    @CurrentUser() user: JwtPayload,
    @Query('storeId') storeId?: string,
  ) {
    return this.kiosksService.findAll(user.tenantId, storeId);
  }

  @Get(':id')
  async findById(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.kiosksService.findById(id, user.tenantId);
  }

  @Patch(':id')
  async update(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() dto: UpdateKioskDto,
  ) {
    return this.kiosksService.update(id, user.tenantId, dto);
  }

  @Post(':id/regenerate-token')
  async regenerateToken(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
  ) {
    return this.kiosksService.regenerateToken(id, user.tenantId);
  }
}
