import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '@/common/prisma/prisma.service';
import { StorageService } from '@/common/storage/storage.service';
import * as sharp from 'sharp';
import * as QRCode from 'qrcode';
import { ConfigService } from '@nestjs/config';
import { generateToken } from '@/common/utils/hash.util';

interface FrameMeta {
  printSize: { width: number; height: number; dpi: number };
  slots: { x: number; y: number; width: number; height: number }[];
  logoPosition?: { x: number; y: number };
  datePosition?: { x: number; y: number };
}

@Injectable()
export class RenderingService {
  constructor(
    private prisma: PrismaService,
    private storageService: StorageService,
    private configService: ConfigService,
  ) {}

  async render(sessionId: string, kioskId: string) {
    // Get session with all related data
    const session = await this.prisma.session.findFirst({
      where: { id: sessionId, kioskId },
      include: {
        photos: { orderBy: { idx: 'asc' } },
        frame: true,
        store: { include: { pricingPolicy: true } },
        render: true,
      },
    });

    if (!session) {
      throw new NotFoundException('Session not found');
    }

    if (session.photos.length !== 4) {
      throw new BadRequestException('4 photos required for rendering');
    }

    if (session.render) {
      // Already rendered, return existing
      const download = await this.prisma.download.findUnique({
        where: { sessionId },
      });

      return {
        sessionId,
        status: 'RENDERED',
        finalImageUrl: session.render.finalImageUrl,
        finalPdfUrl: session.render.finalPdfUrl,
        download: download
          ? {
              token: download.token,
              url: `${this.configService.get('API_URL', 'http://localhost:3000')}/d/${download.token}`,
              expiresAt: download.expiresAt,
            }
          : null,
      };
    }

    const frameMeta = session.frame.metaJson as unknown as FrameMeta;

    // Create composite image
    const finalImage = await this.compositeImage(
      session.photos.map((p) => p.imageUrl),
      session.frame.overlayUrl,
      frameMeta,
    );

    // Save final image
    const finalImageUrl = await this.storageService.uploadFile(finalImage, {
      folder: `renders/${sessionId}`,
      filename: 'final.png',
      extension: 'png',
    });

    // For MVP, just use PNG as PDF placeholder
    // TODO: Implement proper PDF generation with PDFKit
    const finalPdfUrl = finalImageUrl.replace('.png', '.pdf');

    // Create render record
    await this.prisma.render.create({
      data: {
        sessionId,
        finalImageUrl,
        finalPdfUrl,
      },
    });

    // Create download token
    const downloadExpireHours =
      session.store.pricingPolicy?.downloadExpireHours ?? 24;
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + downloadExpireHours);

    const downloadToken = `dl_${generateToken(16)}`;

    const download = await this.prisma.download.create({
      data: {
        sessionId,
        token: downloadToken,
        expiresAt,
      },
    });

    // Generate QR code
    const downloadUrl = `${this.configService.get('API_URL', 'http://localhost:3000')}/d/${downloadToken}`;
    const qrDataUrl = await QRCode.toDataURL(downloadUrl, {
      width: 256,
      margin: 2,
    });

    // Update session status
    await this.prisma.session.update({
      where: { id: sessionId },
      data: { status: 'RENDERED' },
    });

    return {
      sessionId,
      status: 'RENDERED',
      finalImageUrl,
      finalPdfUrl,
      download: {
        token: downloadToken,
        url: downloadUrl,
        qrDataUrl,
        expiresAt: download.expiresAt,
      },
    };
  }

  private async compositeImage(
    photoUrls: string[],
    overlayUrl: string,
    meta: FrameMeta,
  ): Promise<Buffer> {
    const { printSize, slots } = meta;

    // Create base image (white background)
    let composite = sharp({
      create: {
        width: printSize.width,
        height: printSize.height,
        channels: 4,
        background: { r: 255, g: 255, b: 255, alpha: 1 },
      },
    });

    // Prepare photo composites
    const photoComposites: sharp.OverlayOptions[] = await Promise.all(
      photoUrls.map(async (url, idx) => {
        const slot = slots[idx];
        const photoBuffer = await this.storageService.readFile(url);

        // Resize photo to fit slot
        const resizedPhoto = await sharp(photoBuffer)
          .resize(slot.width, slot.height, { fit: 'cover' })
          .toBuffer();

        return {
          input: resizedPhoto,
          left: slot.x,
          top: slot.y,
        };
      }),
    );

    // Try to load overlay (if exists)
    let overlayComposite: sharp.OverlayOptions | null = null;
    try {
      const overlayBuffer = await this.storageService.readFile(overlayUrl);
      const resizedOverlay = await sharp(overlayBuffer)
        .resize(printSize.width, printSize.height)
        .toBuffer();
      overlayComposite = { input: resizedOverlay };
    } catch {
      // Overlay not found, skip
    }

    // Compose all layers
    const composites = [...photoComposites];
    if (overlayComposite) {
      composites.push(overlayComposite);
    }

    return composite.composite(composites).png().toBuffer();
  }
}
