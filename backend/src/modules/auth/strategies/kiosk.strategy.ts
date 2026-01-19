import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-custom';
import { Request } from 'express';
import { PrismaService } from '@/common/prisma/prisma.service';
import { compareToken } from '@/common/utils/hash.util';

export interface KioskPayload {
  kioskId: string;
  storeId: string;
  tenantId: string;
}

@Injectable()
export class KioskStrategy extends PassportStrategy(Strategy, 'kiosk') {
  constructor(private prisma: PrismaService) {
    super();
  }

  async validate(req: Request): Promise<KioskPayload> {
    const token = req.headers['x-kiosk-token'] as string;

    if (!token) {
      throw new UnauthorizedException('Kiosk token required');
    }

    // Find all active kiosks and check token
    const kiosks = await this.prisma.kiosk.findMany({
      where: { isActive: true },
      include: {
        store: {
          include: {
            tenant: true,
          },
        },
      },
    });

    for (const kiosk of kiosks) {
      const isValid = await compareToken(token, kiosk.kioskTokenHash);
      if (isValid) {
        // Update last seen
        await this.prisma.kiosk.update({
          where: { id: kiosk.id },
          data: { lastSeenAt: new Date() },
        });

        return {
          kioskId: kiosk.id,
          storeId: kiosk.storeId,
          tenantId: kiosk.store.tenantId,
        };
      }
    }

    throw new UnauthorizedException('Invalid kiosk token');
  }
}
