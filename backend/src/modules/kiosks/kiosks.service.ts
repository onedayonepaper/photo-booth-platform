import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@/common/prisma/prisma.service';
import { CreateKioskDto } from './dto/create-kiosk.dto';
import { UpdateKioskDto } from './dto/update-kiosk.dto';
import { generateToken, hashToken } from '@/common/utils/hash.util';

@Injectable()
export class KiosksService {
  constructor(private prisma: PrismaService) {}

  async create(tenantId: string, dto: CreateKioskDto) {
    // Verify store belongs to tenant
    const store = await this.prisma.store.findFirst({
      where: { id: dto.storeId, tenantId },
    });

    if (!store) {
      throw new NotFoundException('Store not found');
    }

    // Generate kiosk token
    const kioskToken = `kt_${generateToken(24)}`;
    const kioskTokenHash = await hashToken(kioskToken);

    const kiosk = await this.prisma.kiosk.create({
      data: {
        storeId: dto.storeId,
        name: dto.name,
        locationNote: dto.locationNote,
        kioskTokenHash,
      },
    });

    // Return token only once
    return {
      id: kiosk.id,
      storeId: kiosk.storeId,
      name: kiosk.name,
      locationNote: kiosk.locationNote,
      kioskToken, // Only returned on creation
      isActive: kiosk.isActive,
      createdAt: kiosk.createdAt,
    };
  }

  async findAll(tenantId: string, storeId?: string) {
    const stores = await this.prisma.store.findMany({
      where: { tenantId },
      select: { id: true },
    });

    const storeIds = stores.map((s) => s.id);

    const where: any = { storeId: { in: storeIds } };
    if (storeId) {
      where.storeId = storeId;
    }

    const kiosks = await this.prisma.kiosk.findMany({
      where,
      include: {
        store: {
          select: { name: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return {
      data: kiosks.map((kiosk) => ({
        id: kiosk.id,
        storeId: kiosk.storeId,
        storeName: kiosk.store.name,
        name: kiosk.name,
        locationNote: kiosk.locationNote,
        isActive: kiosk.isActive,
        lastSeenAt: kiosk.lastSeenAt,
        lastStatus: kiosk.lastStatus,
      })),
    };
  }

  async findById(id: string, tenantId: string) {
    const kiosk = await this.prisma.kiosk.findFirst({
      where: {
        id,
        store: { tenantId },
      },
      include: {
        store: true,
      },
    });

    if (!kiosk) {
      throw new NotFoundException('Kiosk not found');
    }

    return kiosk;
  }

  async update(id: string, tenantId: string, dto: UpdateKioskDto) {
    await this.findById(id, tenantId);

    return this.prisma.kiosk.update({
      where: { id },
      data: {
        name: dto.name,
        locationNote: dto.locationNote,
        isActive: dto.isActive,
      },
    });
  }

  async regenerateToken(id: string, tenantId: string) {
    await this.findById(id, tenantId);

    const kioskToken = `kt_${generateToken(24)}`;
    const kioskTokenHash = await hashToken(kioskToken);

    await this.prisma.kiosk.update({
      where: { id },
      data: { kioskTokenHash },
    });

    return { kioskToken };
  }

  // Kiosk Runtime Methods
  async bootstrap(kioskId: string) {
    const kiosk = await this.prisma.kiosk.findUnique({
      where: { id: kioskId },
      include: {
        store: {
          include: {
            pricingPolicy: true,
            frames: {
              where: { isActive: true },
              orderBy: { sortOrder: 'asc' },
            },
          },
        },
      },
    });

    if (!kiosk) {
      throw new NotFoundException('Kiosk not found');
    }

    const pricingPolicy = kiosk.store.pricingPolicy;

    return {
      kiosk: {
        id: kiosk.id,
        name: kiosk.name,
        storeId: kiosk.storeId,
      },
      store: {
        id: kiosk.store.id,
        name: kiosk.store.name,
        timezone: kiosk.store.timezone,
      },
      activeFrames: kiosk.store.frames.map((frame) => ({
        id: frame.id,
        name: frame.name,
        thumbnailUrl: frame.thumbnailUrl,
        overlayUrl: frame.overlayUrl,
        metaJson: frame.metaJson,
        price: frame.priceOverride ?? pricingPolicy?.basePrice ?? 4000,
      })),
      pricingPolicy: pricingPolicy
        ? {
            basePrice: pricingPolicy.basePrice,
            retakeLimit: pricingPolicy.retakeLimit,
            downloadExpireHours: pricingPolicy.downloadExpireHours,
            sessionTimeoutSec: pricingPolicy.sessionTimeoutSec,
          }
        : null,
      serverTime: new Date().toISOString(),
    };
  }

  async updateStatus(kioskId: string, status: string) {
    return this.prisma.kiosk.update({
      where: { id: kioskId },
      data: {
        lastSeenAt: new Date(),
        lastStatus: status,
      },
    });
  }
}
