import { logger } from '../../core/logger';

export interface CaptureResult {
  success: boolean;
  imagePath?: string;
  imageBuffer?: Buffer;
  errorCode?: string;
  errorMessage?: string;
}

export interface DeviceStatus {
  isConnected: boolean;
  isReady: boolean;
  errorCode?: string;
  errorMessage?: string;
  meta?: Record<string, unknown>;
}

export class MockCameraAdapter {
  readonly name = 'MockCamera';
  readonly type = 'camera' as const;

  private connected = false;
  private captureCount = 0;

  async initialize(): Promise<void> {
    logger.info('MockCamera: Initializing...');
    await this.delay(300);
    this.connected = true;
    logger.info('MockCamera: Ready');
  }

  async getStatus(): Promise<DeviceStatus> {
    return {
      isConnected: this.connected,
      isReady: this.connected,
      meta: {
        model: 'Mock Camera v1.0',
        captureCount: this.captureCount,
      },
    };
  }

  async capture(): Promise<CaptureResult> {
    logger.info('MockCamera: Capturing...');

    // Simulate capture (500ms)
    await this.delay(500);

    this.captureCount++;

    // Generate placeholder image buffer
    const placeholderBuffer = this.generatePlaceholder();

    logger.info(`MockCamera: Capture ${this.captureCount} completed`);

    return {
      success: true,
      imageBuffer: placeholderBuffer,
    };
  }

  private generatePlaceholder(): Buffer {
    // Simple 1x1 pixel PNG placeholder
    // In real implementation, use sharp or canvas to generate proper image
    return Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
      0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
      0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53, 0xde, 0x00, 0x00, 0x00,
      0x0c, 0x49, 0x44, 0x41, 0x54, 0x08, 0xd7, 0x63, 0xf8, 0xff, 0xff, 0x3f,
      0x00, 0x05, 0xfe, 0x02, 0xfe, 0xdc, 0xcc, 0x59, 0xe7, 0x00, 0x00, 0x00,
      0x00, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82,
    ]);
  }

  async disconnect(): Promise<void> {
    this.connected = false;
    logger.info('MockCamera: Disconnected');
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
