import * as dotenv from 'dotenv';
import { WsClient } from './core/ws-client';
import { JobQueue } from './core/job-queue';
import { logger } from './core/logger';
import { MockPrinterAdapter } from './adapters/printer/mock';
import { MockCameraAdapter } from './adapters/camera/mock';

dotenv.config();

const config = {
  wsUrl: process.env.WS_URL || 'ws://localhost:3000/ws',
  apiUrl: process.env.API_URL || 'http://localhost:3000',
  kioskToken: process.env.KIOSK_TOKEN || '',
  useMockDevices: process.env.USE_MOCK_DEVICES === 'true',
};

async function main() {
  logger.info('Device Agent starting...');
  logger.info(`Connecting to: ${config.wsUrl}`);

  // Initialize adapters
  const printerAdapter = new MockPrinterAdapter();
  const cameraAdapter = new MockCameraAdapter();

  await Promise.all([
    printerAdapter.initialize(),
    cameraAdapter.initialize(),
  ]);

  // Initialize job queue
  const jobQueue = new JobQueue();

  // Initialize WebSocket client
  const wsClient = new WsClient({
    url: config.wsUrl,
    kioskToken: config.kioskToken,
  });

  // Register event handlers
  wsClient.on('connected', () => {
    logger.info('Connected to server');
  });

  wsClient.on('disconnected', () => {
    logger.warn('Disconnected from server');
  });

  wsClient.on('print', async (data: { sessionId: string; pdfUrl: string }) => {
    logger.info(`Print command received: ${data.sessionId}`);

    const result = await printerAdapter.print({
      id: `print_${Date.now()}`,
      sessionId: data.sessionId,
      pdfUrl: data.pdfUrl,
      copies: 1,
    });

    wsClient.send('printStatus', {
      sessionId: data.sessionId,
      status: result.success ? 'COMPLETED' : 'FAILED',
      error: result.errorMessage,
    });
  });

  wsClient.on('configUpdated', () => {
    logger.info('Config update received');
  });

  wsClient.on('restart', (data: { reason: string; delay?: number }) => {
    logger.info(`Restart command: ${data.reason}`);
    setTimeout(() => process.exit(0), data.delay || 1000);
  });

  // Connect
  wsClient.connect();

  // Graceful shutdown
  const shutdown = async () => {
    logger.info('Shutting down...');
    wsClient.disconnect();
    await printerAdapter.disconnect();
    await cameraAdapter.disconnect();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  logger.info('Device Agent ready');
}

main().catch((error) => {
  logger.error(`Fatal error: ${error}`);
  process.exit(1);
});
