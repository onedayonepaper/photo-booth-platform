import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@/common/prisma/prisma.service';
import { StorageService } from '@/common/storage/storage.service';
import { CreateFrameDto } from './dto/create-frame.dto';
import { UpdateFrameDto } from './dto/update-frame.dto';

@Injectable()
export class FramesService {
  constructor(
    private prisma: PrismaService,
    private storageService: StorageService,
  ) {}

  async create(
    tenantId: string,
    dto: CreateFrameDto,
    files: {
      overlay: Express.Multer.File;
      thumbnail: Express.Multer.File;
    },
  ) {
    // Verify store belongs to tenant
    const store = await this.prisma.store.findFirst({
      where: { id: dto.storeId, tenantId },
    });

    if (!store) {
      throw new NotFoundException('Store not found');
    }

    // Upload files
    const overlayUrl = await this.storageService.uploadFile(files.overlay.buffer, {
      folder: `frames/${dto.storeId}`,
      extension: 'png',
    });

    const thumbnailUrl = await this.storageService.uploadFile(files.thumbnail.buffer, {
      folder: `frames/${dto.storeId}`,
      extension: 'jpg',
    });

    // Parse meta JSON
    const metaJson = typeof dto.metaJson === 'string'
      ? JSON.parse(dto.metaJson)
      : dto.metaJson;

    return this.prisma.frame.create({
      data: {
        storeId: dto.storeId,
        name: dto.name,
        overlayUrl,
        thumbnailUrl,
        metaJson,
        priceOverride: dto.priceOverride,
        sortOrder: dto.sortOrder ?? 0,
      },
    });
  }

  async findAll(tenantId: string, storeId?: string, isActive?: boolean) {
    const stores = await this.prisma.store.findMany({
      where: { tenantId },
      select: { id: true },
    });

    const storeIds = stores.map((s) => s.id);

    const where: any = { storeId: { in: storeIds } };
    if (storeId) {
      where.storeId = storeId;
    }
    if (typeof isActive === 'boolean') {
      where.isActive = isActive;
    }

    const frames = await this.prisma.frame.findMany({
      where,
      orderBy: [{ storeId: 'asc' }, { sortOrder: 'asc' }],
    });

    return {
      data: frames.map((frame) => ({
        id: frame.id,
        storeId: frame.storeId,
        name: frame.name,
        thumbnailUrl: frame.thumbnailUrl,
        isActive: frame.isActive,
        priceOverride: frame.priceOverride,
        sortOrder: frame.sortOrder,
        version: frame.version,
      })),
    };
  }

  async findById(id: string, tenantId: string) {
    const frame = await this.prisma.frame.findFirst({
      where: {
        id,
        store: { tenantId },
      },
      include: {
        store: {
          select: { name: true },
        },
      },
    });

    if (!frame) {
      throw new NotFoundException('Frame not found');
    }

    return frame;
  }

  async update(id: string, tenantId: string, dto: UpdateFrameDto) {
    await this.findById(id, tenantId);

    const updateData: any = {};

    if (dto.name !== undefined) updateData.name = dto.name;
    if (dto.isActive !== undefined) updateData.isActive = dto.isActive;
    if (dto.priceOverride !== undefined) updateData.priceOverride = dto.priceOverride;
    if (dto.sortOrder !== undefined) updateData.sortOrder = dto.sortOrder;

    // Increment version if activating
    if (dto.isActive === true) {
      const current = await this.prisma.frame.findUnique({ where: { id } });
      updateData.version = (current?.version ?? 0) + 1;
    }

    return this.prisma.frame.update({
      where: { id },
      data: updateData,
    });
  }

  async delete(id: string, tenantId: string) {
    const frame = await this.findById(id, tenantId);

    // Delete files
    await this.storageService.deleteFile(frame.overlayUrl);
    await this.storageService.deleteFile(frame.thumbnailUrl);

    // Soft delete by deactivating
    return this.prisma.frame.update({
      where: { id },
      data: { isActive: false },
    });
  }
}
