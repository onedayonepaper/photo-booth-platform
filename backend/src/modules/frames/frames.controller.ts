import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  UseInterceptors,
  UploadedFiles,
} from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import { FramesService } from './frames.service';
import { CreateFrameDto } from './dto/create-frame.dto';
import { UpdateFrameDto } from './dto/update-frame.dto';
import { JwtAuthGuard } from '@/modules/auth/guards/jwt-auth.guard';
import { CurrentUser } from '@/modules/auth/decorators/current-user.decorator';
import { JwtPayload } from '@/modules/auth/auth.service';

@Controller('frames')
@UseGuards(JwtAuthGuard)
export class FramesController {
  constructor(private framesService: FramesService) {}

  @Post()
  @UseInterceptors(
    FileFieldsInterceptor([
      { name: 'overlay', maxCount: 1 },
      { name: 'thumbnail', maxCount: 1 },
    ]),
  )
  async create(
    @CurrentUser() user: JwtPayload,
    @Body() dto: CreateFrameDto,
    @UploadedFiles()
    files: {
      overlay: Express.Multer.File[];
      thumbnail: Express.Multer.File[];
    },
  ) {
    return this.framesService.create(user.tenantId, dto, {
      overlay: files.overlay[0],
      thumbnail: files.thumbnail[0],
    });
  }

  @Get()
  async findAll(
    @CurrentUser() user: JwtPayload,
    @Query('storeId') storeId?: string,
    @Query('isActive') isActive?: string,
  ) {
    const isActiveBoolean =
      isActive === 'true' ? true : isActive === 'false' ? false : undefined;
    return this.framesService.findAll(user.tenantId, storeId, isActiveBoolean);
  }

  @Get(':id')
  async findById(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.framesService.findById(id, user.tenantId);
  }

  @Patch(':id')
  async update(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() dto: UpdateFrameDto,
  ) {
    return this.framesService.update(id, user.tenantId, dto);
  }

  @Delete(':id')
  async delete(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.framesService.delete(id, user.tenantId);
  }
}
