import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '@/common/prisma/prisma.service';
import { StorageService } from '@/common/storage/storage.service';
import { CreateSessionDto } from './dto/create-session.dto';

@Injectable()
export class SessionsService {
  constructor(
    private prisma: PrismaService,
    private storageService: StorageService,
  ) {}

  async create(kioskId: string, storeId: string, dto: CreateSessionDto) {
    // Get frame and pricing
    const frame = await this.prisma.frame.findFirst({
      where: { id: dto.frameId, storeId, isActive: true },
    });

    if (!frame) {
      throw new NotFoundException('Frame not found or inactive');
    }

    const pricingPolicy = await this.prisma.pricingPolicy.findUnique({
      where: { storeId },
    });

    const amount = frame.priceOverride ?? pricingPolicy?.basePrice ?? 4000;

    // Create session and payment in transaction
    const session = await this.prisma.$transaction(async (tx) => {
      const session = await tx.session.create({
        data: {
          kioskId,
          storeId,
          frameId: dto.frameId,
          status: 'CREATED',
          amount,
        },
      });

      await tx.payment.create({
        data: {
          sessionId: session.id,
          status: 'PENDING',
          amount,
        },
      });

      return session;
    });

    return {
      id: session.id,
      kioskId: session.kioskId,
      storeId: session.storeId,
      frameId: session.frameId,
      status: session.status,
      payment: {
        status: 'PENDING',
        amount,
      },
      createdAt: session.createdAt,
    };
  }

  async findById(sessionId: string) {
    const session = await this.prisma.session.findUnique({
      where: { id: sessionId },
      include: {
        payment: true,
        photos: { orderBy: { idx: 'asc' } },
        render: true,
        download: true,
        frame: { select: { name: true, thumbnailUrl: true } },
      },
    });

    if (!session) {
      throw new NotFoundException('Session not found');
    }

    return session;
  }

  async uploadPhotos(
    sessionId: string,
    kioskId: string,
    photos: Express.Multer.File[],
  ) {
    const session = await this.prisma.session.findFirst({
      where: { id: sessionId, kioskId },
      include: { payment: true },
    });

    if (!session) {
      throw new NotFoundException('Session not found');
    }

    if (session.payment?.status !== 'PAID') {
      throw new BadRequestException('Payment required before uploading photos');
    }

    if (photos.length !== 4) {
      throw new BadRequestException('Exactly 4 photos required');
    }

    // Upload photos
    const photoRecords = await Promise.all(
      photos.map(async (photo, idx) => {
        const imageUrl = await this.storageService.uploadFile(photo.buffer, {
          folder: `photos/${sessionId}`,
          filename: `photo_${idx + 1}.jpg`,
          extension: 'jpg',
        });

        return this.prisma.photo.upsert({
          where: {
            sessionId_idx: { sessionId, idx: idx + 1 },
          },
          update: { imageUrl },
          create: {
            sessionId,
            idx: idx + 1,
            imageUrl,
          },
        });
      }),
    );

    // Update session status
    await this.prisma.session.update({
      where: { id: sessionId },
      data: { status: 'CAPTURING' },
    });

    return {
      sessionId,
      uploaded: true,
      photos: photoRecords.map((p) => ({
        idx: p.idx,
        url: p.imageUrl,
      })),
    };
  }

  async updateStatus(sessionId: string, status: string) {
    return this.prisma.session.update({
      where: { id: sessionId },
      data: { status },
    });
  }
}
