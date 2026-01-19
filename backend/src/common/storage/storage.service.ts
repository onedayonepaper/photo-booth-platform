import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs';
import * as path from 'path';
import { ulid } from 'ulid';

@Injectable()
export class StorageService {
  private readonly storageType: string;
  private readonly localPath: string;

  constructor(private configService: ConfigService) {
    this.storageType = this.configService.get('STORAGE_TYPE', 'local');
    this.localPath = this.configService.get('STORAGE_LOCAL_PATH', './uploads');

    // Ensure local directory exists
    if (this.storageType === 'local') {
      this.ensureDir(this.localPath);
    }
  }

  private ensureDir(dirPath: string): void {
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true });
    }
  }

  async uploadFile(
    file: Buffer,
    options: {
      folder?: string;
      filename?: string;
      extension?: string;
    } = {},
  ): Promise<string> {
    const folder = options.folder || 'misc';
    const extension = options.extension || 'bin';
    const filename = options.filename || `${ulid()}.${extension}`;

    if (this.storageType === 'local') {
      return this.uploadLocal(file, folder, filename);
    }

    // TODO: Add S3 support
    throw new Error(`Storage type ${this.storageType} not supported`);
  }

  private async uploadLocal(
    file: Buffer,
    folder: string,
    filename: string,
  ): Promise<string> {
    const folderPath = path.join(this.localPath, folder);
    this.ensureDir(folderPath);

    const filePath = path.join(folderPath, filename);
    fs.writeFileSync(filePath, file);

    // Return relative URL
    return `/uploads/${folder}/${filename}`;
  }

  async deleteFile(fileUrl: string): Promise<void> {
    if (this.storageType === 'local') {
      const relativePath = fileUrl.replace('/uploads/', '');
      const fullPath = path.join(this.localPath, relativePath);

      if (fs.existsSync(fullPath)) {
        fs.unlinkSync(fullPath);
      }
    }
  }

  getFullPath(fileUrl: string): string {
    if (this.storageType === 'local') {
      const relativePath = fileUrl.replace('/uploads/', '');
      return path.join(this.localPath, relativePath);
    }
    return fileUrl;
  }

  async readFile(fileUrl: string): Promise<Buffer> {
    const fullPath = this.getFullPath(fileUrl);
    return fs.readFileSync(fullPath);
  }
}
