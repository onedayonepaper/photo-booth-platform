import { Controller, Get, Param, Query, Res } from '@nestjs/common';
import { Response } from 'express';
import { DownloadsService } from './downloads.service';

@Controller()
export class DownloadsController {
  constructor(private downloadsService: DownloadsService) {}

  // Public download page
  @Get('d/:token')
  async getDownloadPage(@Param('token') token: string) {
    return this.downloadsService.getDownloadPage(token);
  }

  // File download endpoint
  @Get('api/downloads/:token/file')
  async downloadFile(
    @Param('token') token: string,
    @Query('type') type: 'image' | 'pdf' = 'image',
    @Res() res: Response,
  ) {
    const file = await this.downloadsService.downloadFile(token, type);

    res.set({
      'Content-Type': file.contentType,
      'Content-Disposition': `attachment; filename="${file.filename}"`,
      'Content-Length': file.buffer.length,
    });

    res.send(file.buffer);
  }
}
