import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@/common/prisma/prisma.service';
import { CreateStoreDto } from './dto/create-store.dto';
import { UpdateStoreDto } from './dto/update-store.dto';
import { PaginationDto, paginate } from '@/common/dto/pagination.dto';

@Injectable()
export class StoresService {
  constructor(private prisma: PrismaService) {}

  async create(tenantId: string, dto: CreateStoreDto) {
    const store = await this.prisma.store.create({
      data: {
        tenantId,
        name: dto.name,
        address: dto.address,
        timezone: dto.timezone || 'Asia/Seoul',
      },
    });

    // Create default pricing policy
    await this.prisma.pricingPolicy.create({
      data: {
        storeId: store.id,
        basePrice: 4000,
        retakeLimit: 1,
        downloadExpireHours: 24,
        sessionTimeoutSec: 180,
      },
    });

    return store;
  }

  async findAll(tenantId: string, pagination: PaginationDto) {
    const where = { tenantId };

    const [stores, total] = await Promise.all([
      this.prisma.store.findMany({
        where,
        skip: pagination.skip,
        take: pagination.limit,
        include: {
          _count: {
            select: { kiosks: true },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.store.count({ where }),
    ]);

    const data = stores.map((store) => ({
      id: store.id,
      name: store.name,
      address: store.address,
      timezone: store.timezone,
      isActive: store.isActive,
      kioskCount: store._count.kiosks,
      createdAt: store.createdAt,
    }));

    return paginate(data, total, pagination.page, pagination.limit);
  }

  async findById(id: string, tenantId: string) {
    const store = await this.prisma.store.findFirst({
      where: { id, tenantId },
      include: {
        pricingPolicy: true,
        _count: {
          select: { kiosks: true, frames: true },
        },
      },
    });

    if (!store) {
      throw new NotFoundException('Store not found');
    }

    return store;
  }

  async update(id: string, tenantId: string, dto: UpdateStoreDto) {
    await this.findById(id, tenantId);

    return this.prisma.store.update({
      where: { id },
      data: {
        name: dto.name,
        address: dto.address,
        timezone: dto.timezone,
        isActive: dto.isActive,
      },
    });
  }

  async getPricing(storeId: string, tenantId: string) {
    await this.findById(storeId, tenantId);

    return this.prisma.pricingPolicy.findUnique({
      where: { storeId },
    });
  }

  async updatePricing(
    storeId: string,
    tenantId: string,
    dto: {
      basePrice?: number;
      retakeLimit?: number;
      downloadExpireHours?: number;
      sessionTimeoutSec?: number;
    },
  ) {
    await this.findById(storeId, tenantId);

    return this.prisma.pricingPolicy.update({
      where: { storeId },
      data: dto,
    });
  }
}
