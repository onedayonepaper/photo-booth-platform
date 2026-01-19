import { Injectable, NotFoundException, GoneException } from '@nestjs/common';
import { PrismaService } from '@/common/prisma/prisma.service';
import { StorageService } from '@/common/storage/storage.service';

@Injectable()
export class DownloadsService {
  constructor(
    private prisma: PrismaService,
    private storageService: StorageService,
  ) {}

  async getDownloadPage(token: string) {
    const download = await this.prisma.download.findUnique({
      where: { token },
      include: {
        session: {
          include: {
            render: true,
            frame: { select: { name: true } },
            store: { select: { name: true } },
          },
        },
      },
    });

    if (!download) {
      throw new NotFoundException('Download not found');
    }

    if (new Date() > download.expiresAt) {
      throw new GoneException('Download link has expired');
    }

    return {
      token: download.token,
      expiresAt: download.expiresAt,
      downloadCount: download.downloadCount,
      session: {
        id: download.session.id,
        frameName: download.session.frame.name,
        storeName: download.session.store.name,
        createdAt: download.session.createdAt,
      },
      imageUrl: download.session.render?.finalImageUrl,
    };
  }

  async downloadFile(token: string, type: 'image' | 'pdf' = 'image') {
    const download = await this.prisma.download.findUnique({
      where: { token },
      include: {
        session: {
          include: { render: true },
        },
      },
    });

    if (!download) {
      throw new NotFoundException('Download not found');
    }

    if (new Date() > download.expiresAt) {
      throw new GoneException('Download link has expired');
    }

    if (!download.session.render) {
      throw new NotFoundException('Render not found');
    }

    // Check max downloads
    if (
      download.maxDownloads &&
      download.downloadCount >= download.maxDownloads
    ) {
      throw new GoneException('Maximum download limit reached');
    }

    // Increment download count
    await this.prisma.download.update({
      where: { id: download.id },
      data: { downloadCount: { increment: 1 } },
    });

    const fileUrl =
      type === 'pdf'
        ? download.session.render.finalPdfUrl
        : download.session.render.finalImageUrl;

    const fileBuffer = await this.storageService.readFile(fileUrl);

    return {
      buffer: fileBuffer,
      contentType: type === 'pdf' ? 'application/pdf' : 'image/png',
      filename:
        type === 'pdf'
          ? `photo_${download.session.id}.pdf`
          : `photo_${download.session.id}.png`,
    };
  }
}
