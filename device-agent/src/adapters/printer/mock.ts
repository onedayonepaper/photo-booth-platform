import { logger } from '../../core/logger';

export interface PrintJob {
  id: string;
  sessionId: string;
  pdfUrl: string;
  copies: number;
}

export interface PrintResult {
  success: boolean;
  jobId: string;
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

export class MockPrinterAdapter {
  readonly name = 'MockPrinter';
  readonly type = 'printer' as const;

  private connected = false;

  async initialize(): Promise<void> {
    logger.info('MockPrinter: Initializing...');
    await this.delay(500);
    this.connected = true;
    logger.info('MockPrinter: Ready');
  }

  async getStatus(): Promise<DeviceStatus> {
    return {
      isConnected: this.connected,
      isReady: this.connected,
      meta: {
        model: 'Mock Printer v1.0',
      },
    };
  }

  async print(job: PrintJob): Promise<PrintResult> {
    logger.info(`MockPrinter: Printing job ${job.id}`);
    logger.info(`MockPrinter: PDF URL: ${job.pdfUrl}`);

    // Simulate printing (3 seconds)
    await this.delay(3000);

    // 10% chance of failure simulation
    if (Math.random() < 0.1) {
      logger.warn(`MockPrinter: Job ${job.id} failed (simulated)`);
      return {
        success: false,
        jobId: job.id,
        errorCode: 'PAPER_JAM',
        errorMessage: 'Simulated paper jam',
      };
    }

    logger.info(`MockPrinter: Job ${job.id} completed`);
    return {
      success: true,
      jobId: job.id,
    };
  }

  async cancelJob(jobId: string): Promise<void> {
    logger.info(`MockPrinter: Cancelling job ${jobId}`);
  }

  async getPaperStatus() {
    return {
      hasError: false,
      paperCount: 100,
      ribbonRemaining: 80,
    };
  }

  async disconnect(): Promise<void> {
    this.connected = false;
    logger.info('MockPrinter: Disconnected');
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
