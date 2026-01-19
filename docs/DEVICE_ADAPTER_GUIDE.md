# Device Adapter Guide

Photo Booth Platform 장치 연동 가이드

---

## Overview

Device Agent는 키오스크 현장에서 실행되는 프로그램으로, 서버와 WebSocket으로 통신하며 프린터, 카메라, 결제 장치 등을 제어합니다.

### Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     Cloud Server                             │
│  ┌─────────┐  ┌─────────┐  ┌─────────┐  ┌─────────┐        │
│  │   API   │  │   WS    │  │ Storage │  │  Queue  │        │
│  └────┬────┘  └────┬────┘  └────┬────┘  └────┬────┘        │
└───────┼────────────┼────────────┼────────────┼──────────────┘
        │            │            │            │
        └────────────┴─────┬──────┴────────────┘
                           │
                    ┌──────┴──────┐
                    │   Internet   │
                    └──────┬──────┘
                           │
┌──────────────────────────┼──────────────────────────────────┐
│              Kiosk Machine (Windows/Linux)                   │
│                          │                                   │
│  ┌───────────────────────┴───────────────────────────────┐  │
│  │                   Device Agent                         │  │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐   │  │
│  │  │  WS Client  │  │  Job Queue  │  │   Logger    │   │  │
│  │  └──────┬──────┘  └──────┬──────┘  └─────────────┘   │  │
│  │         │                │                            │  │
│  │  ┌──────┴────────────────┴──────────────────────┐    │  │
│  │  │              Adapter Layer                    │    │  │
│  │  │  ┌────────┐  ┌────────┐  ┌────────┐         │    │  │
│  │  │  │Printer │  │ Camera │  │Payment │         │    │  │
│  │  │  │Adapter │  │Adapter │  │Adapter │         │    │  │
│  │  │  └───┬────┘  └───┬────┘  └───┬────┘         │    │  │
│  │  └──────┼───────────┼───────────┼──────────────┘    │  │
│  └─────────┼───────────┼───────────┼───────────────────┘  │
│            │           │           │                       │
│  ┌─────────┴───┐ ┌─────┴─────┐ ┌───┴───────┐             │
│  │ DNP DS620   │ │   DSLR    │ │ 카드단말기 │             │
│  │  Printer    │ │  Camera   │ │ 지폐기     │             │
│  └─────────────┘ └───────────┘ └───────────┘             │
└──────────────────────────────────────────────────────────┘
```

---

## Adapter Interface

모든 장치 어댑터는 공통 인터페이스를 구현합니다.

### Base Adapter Interface

```typescript
// src/adapters/base.ts

export interface DeviceStatus {
  isConnected: boolean;
  isReady: boolean;
  errorCode?: string;
  errorMessage?: string;
  meta?: Record<string, unknown>;
}

export interface DeviceAdapter {
  /** 어댑터 이름 */
  readonly name: string;

  /** 장치 타입 */
  readonly type: 'printer' | 'camera' | 'payment' | 'cash';

  /** 장치 초기화 */
  initialize(): Promise<void>;

  /** 상태 조회 */
  getStatus(): Promise<DeviceStatus>;

  /** 연결 해제 */
  disconnect(): Promise<void>;
}
```

---

## 1. Printer Adapter

### Interface

```typescript
// src/adapters/printer/interface.ts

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

export interface PrinterAdapter extends DeviceAdapter {
  type: 'printer';

  /** 인쇄 실행 */
  print(job: PrintJob): Promise<PrintResult>;

  /** 인쇄 취소 */
  cancelJob(jobId: string): Promise<void>;

  /** 용지 상태 확인 */
  getPaperStatus(): Promise<{
    hasError: boolean;
    paperCount?: number;
    ribbonRemaining?: number;
  }>;
}
```

### Mock Adapter (개발용)

```typescript
// src/adapters/printer/mock.ts

import { PrinterAdapter, PrintJob, PrintResult, DeviceStatus } from './interface';
import { logger } from '../../core/logger';

export class MockPrinterAdapter implements PrinterAdapter {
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

    // 인쇄 시뮬레이션 (3초)
    await this.delay(3000);

    // 10% 확률로 실패 시뮬레이션
    if (Math.random() < 0.1) {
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
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}
```

### DNP DS620 Adapter (실제 프린터)

```typescript
// src/adapters/printer/dnp-ds620.ts

import { exec } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs';
import * as path from 'path';
import { PrinterAdapter, PrintJob, PrintResult, DeviceStatus } from './interface';
import { logger } from '../../core/logger';
import { downloadFile } from '../../core/utils';

const execAsync = promisify(exec);

export class DnpDs620Adapter implements PrinterAdapter {
  readonly name = 'DNP DS620';
  readonly type = 'printer' as const;

  private printerName: string;
  private tempDir: string;

  constructor(config: { printerName?: string; tempDir?: string } = {}) {
    this.printerName = config.printerName || 'DNP_DS620';
    this.tempDir = config.tempDir || './temp/prints';
  }

  async initialize(): Promise<void> {
    // temp 디렉토리 생성
    if (!fs.existsSync(this.tempDir)) {
      fs.mkdirSync(this.tempDir, { recursive: true });
    }

    // 프린터 연결 확인 (Windows)
    if (process.platform === 'win32') {
      await this.checkWindowsPrinter();
    }

    logger.info(`DNP DS620: Initialized with printer "${this.printerName}"`);
  }

  private async checkWindowsPrinter(): Promise<void> {
    try {
      const { stdout } = await execAsync(
        `powershell -Command "Get-Printer -Name '${this.printerName}' | Select-Object -Property PrinterStatus"`
      );
      logger.debug(`Printer status: ${stdout}`);
    } catch (error) {
      logger.error(`Printer "${this.printerName}" not found`);
      throw new Error(`Printer not found: ${this.printerName}`);
    }
  }

  async getStatus(): Promise<DeviceStatus> {
    try {
      if (process.platform === 'win32') {
        const { stdout } = await execAsync(
          `powershell -Command "Get-Printer -Name '${this.printerName}' | ConvertTo-Json"`
        );
        const printerInfo = JSON.parse(stdout);

        return {
          isConnected: true,
          isReady: printerInfo.PrinterStatus === 0, // 0 = Ready
          meta: {
            model: 'DNP DS620',
            status: printerInfo.PrinterStatus,
          },
        };
      }

      return {
        isConnected: true,
        isReady: true,
      };
    } catch (error) {
      return {
        isConnected: false,
        isReady: false,
        errorMessage: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  async print(job: PrintJob): Promise<PrintResult> {
    const localPath = path.join(this.tempDir, `${job.id}.pdf`);

    try {
      // 1. PDF 다운로드
      logger.info(`Downloading PDF: ${job.pdfUrl}`);
      await downloadFile(job.pdfUrl, localPath);

      // 2. 인쇄 명령 실행
      logger.info(`Printing to ${this.printerName}...`);

      if (process.platform === 'win32') {
        // Windows: SumatraPDF 또는 Adobe Reader 사용
        const sumatraPath = 'C:\\Program Files\\SumatraPDF\\SumatraPDF.exe';

        for (let i = 0; i < job.copies; i++) {
          await execAsync(
            `"${sumatraPath}" -print-to "${this.printerName}" -silent "${localPath}"`
          );
        }
      } else {
        // Linux: lp 명령 사용
        await execAsync(
          `lp -d ${this.printerName} -n ${job.copies} "${localPath}"`
        );
      }

      logger.info(`Print job ${job.id} completed`);

      return {
        success: true,
        jobId: job.id,
      };
    } catch (error) {
      logger.error(`Print failed: ${error}`);

      return {
        success: false,
        jobId: job.id,
        errorCode: 'PRINT_FAILED',
        errorMessage: error instanceof Error ? error.message : 'Unknown error',
      };
    } finally {
      // 임시 파일 정리
      if (fs.existsSync(localPath)) {
        fs.unlinkSync(localPath);
      }
    }
  }

  async cancelJob(jobId: string): Promise<void> {
    if (process.platform === 'win32') {
      await execAsync(
        `powershell -Command "Remove-PrintJob -PrinterName '${this.printerName}' -ID ${jobId}"`
      );
    } else {
      await execAsync(`cancel ${jobId}`);
    }
  }

  async getPaperStatus() {
    // DNP 프린터 상태 조회 (프린터별 SDK 필요)
    // 여기서는 기본값 반환
    return {
      hasError: false,
      paperCount: undefined,
      ribbonRemaining: undefined,
    };
  }

  async disconnect(): Promise<void> {
    logger.info('DNP DS620: Disconnected');
  }
}
```

---

## 2. Camera Adapter

### Interface

```typescript
// src/adapters/camera/interface.ts

export interface CaptureOptions {
  quality?: number;       // 1-100
  format?: 'jpeg' | 'png';
  width?: number;
  height?: number;
}

export interface CaptureResult {
  success: boolean;
  imagePath?: string;
  imageBuffer?: Buffer;
  errorCode?: string;
  errorMessage?: string;
}

export interface CameraAdapter extends DeviceAdapter {
  type: 'camera';

  /** 사진 촬영 */
  capture(options?: CaptureOptions): Promise<CaptureResult>;

  /** 라이브 프리뷰 시작 (웹캠용) */
  startPreview?(): Promise<MediaStream>;

  /** 라이브 프리뷰 중지 */
  stopPreview?(): Promise<void>;
}
```

### Mock Adapter (개발용)

```typescript
// src/adapters/camera/mock.ts

import * as fs from 'fs';
import * as path from 'path';
import { CameraAdapter, CaptureOptions, CaptureResult, DeviceStatus } from './interface';
import { logger } from '../../core/logger';

export class MockCameraAdapter implements CameraAdapter {
  readonly name = 'MockCamera';
  readonly type = 'camera' as const;

  private connected = false;
  private sampleImages: string[] = [];
  private captureCount = 0;

  constructor(private sampleDir: string = './samples/photos') {}

  async initialize(): Promise<void> {
    logger.info('MockCamera: Initializing...');

    // 샘플 이미지 로드
    if (fs.existsSync(this.sampleDir)) {
      this.sampleImages = fs.readdirSync(this.sampleDir)
        .filter(f => /\.(jpg|jpeg|png)$/i.test(f))
        .map(f => path.join(this.sampleDir, f));
    }

    if (this.sampleImages.length === 0) {
      logger.warn('MockCamera: No sample images found, will generate placeholder');
    }

    this.connected = true;
    logger.info('MockCamera: Ready');
  }

  async getStatus(): Promise<DeviceStatus> {
    return {
      isConnected: this.connected,
      isReady: this.connected,
      meta: {
        model: 'Mock Camera v1.0',
        sampleCount: this.sampleImages.length,
      },
    };
  }

  async capture(options?: CaptureOptions): Promise<CaptureResult> {
    logger.info('MockCamera: Capturing...');

    // 촬영 시뮬레이션 (500ms)
    await new Promise(resolve => setTimeout(resolve, 500));

    if (this.sampleImages.length > 0) {
      const imagePath = this.sampleImages[this.captureCount % this.sampleImages.length];
      this.captureCount++;

      return {
        success: true,
        imagePath,
        imageBuffer: fs.readFileSync(imagePath),
      };
    }

    // 샘플 이미지 없으면 placeholder 반환
    return {
      success: true,
      imageBuffer: this.generatePlaceholder(),
    };
  }

  private generatePlaceholder(): Buffer {
    // 간단한 placeholder 이미지 (실제로는 sharp 등 사용)
    const width = 800;
    const height = 600;

    // PPM 포맷으로 간단히 생성 (빨간색 사각형)
    const header = `P6\n${width} ${height}\n255\n`;
    const pixels = Buffer.alloc(width * height * 3, 0);

    // 빨간색으로 채우기
    for (let i = 0; i < pixels.length; i += 3) {
      pixels[i] = 255;     // R
      pixels[i + 1] = 100; // G
      pixels[i + 2] = 100; // B
    }

    return Buffer.concat([Buffer.from(header), pixels]);
  }

  async disconnect(): Promise<void> {
    this.connected = false;
    logger.info('MockCamera: Disconnected');
  }
}
```

### gPhoto2 Adapter (DSLR)

```typescript
// src/adapters/camera/gphoto2.ts

import { exec } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs';
import * as path from 'path';
import { CameraAdapter, CaptureOptions, CaptureResult, DeviceStatus } from './interface';
import { logger } from '../../core/logger';

const execAsync = promisify(exec);

export class GPhoto2Adapter implements CameraAdapter {
  readonly name = 'gPhoto2 DSLR';
  readonly type = 'camera' as const;

  private outputDir: string;
  private cameraModel?: string;

  constructor(config: { outputDir?: string } = {}) {
    this.outputDir = config.outputDir || './temp/captures';
  }

  async initialize(): Promise<void> {
    // 디렉토리 생성
    if (!fs.existsSync(this.outputDir)) {
      fs.mkdirSync(this.outputDir, { recursive: true });
    }

    // gPhoto2 설치 확인
    try {
      await execAsync('gphoto2 --version');
    } catch {
      throw new Error('gPhoto2 is not installed');
    }

    // 카메라 감지
    try {
      const { stdout } = await execAsync('gphoto2 --auto-detect');
      const lines = stdout.split('\n').filter(l => l.trim());

      if (lines.length > 2) {
        this.cameraModel = lines[2].split(/\s{2,}/)[0].trim();
        logger.info(`gPhoto2: Detected camera: ${this.cameraModel}`);
      } else {
        throw new Error('No camera detected');
      }
    } catch (error) {
      logger.error('gPhoto2: Camera detection failed');
      throw error;
    }
  }

  async getStatus(): Promise<DeviceStatus> {
    try {
      const { stdout } = await execAsync('gphoto2 --auto-detect');
      const hasCamera = stdout.includes('usb:');

      return {
        isConnected: hasCamera,
        isReady: hasCamera,
        meta: {
          model: this.cameraModel,
        },
      };
    } catch {
      return {
        isConnected: false,
        isReady: false,
        errorMessage: 'Camera not detected',
      };
    }
  }

  async capture(options?: CaptureOptions): Promise<CaptureResult> {
    const filename = `capture_${Date.now()}.jpg`;
    const outputPath = path.join(this.outputDir, filename);

    try {
      logger.info('gPhoto2: Capturing image...');

      // 촬영 및 다운로드
      await execAsync(
        `gphoto2 --capture-image-and-download --filename="${outputPath}" --force-overwrite`
      );

      if (!fs.existsSync(outputPath)) {
        throw new Error('Capture file not found');
      }

      logger.info(`gPhoto2: Captured to ${outputPath}`);

      return {
        success: true,
        imagePath: outputPath,
        imageBuffer: fs.readFileSync(outputPath),
      };
    } catch (error) {
      logger.error(`gPhoto2: Capture failed - ${error}`);

      return {
        success: false,
        errorCode: 'CAPTURE_FAILED',
        errorMessage: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  async disconnect(): Promise<void> {
    logger.info('gPhoto2: Disconnected');
  }
}
```

---

## 3. Payment Adapter

### Interface

```typescript
// src/adapters/payment/interface.ts

export interface PaymentRequest {
  sessionId: string;
  amount: number;
  orderId?: string;
}

export interface PaymentResult {
  success: boolean;
  transactionId?: string;
  method?: 'CARD' | 'CASH' | 'DEVICE';
  errorCode?: string;
  errorMessage?: string;
}

export interface PaymentAdapter extends DeviceAdapter {
  type: 'payment' | 'cash';

  /** 결제 요청 */
  requestPayment(request: PaymentRequest): Promise<PaymentResult>;

  /** 결제 취소 */
  cancelPayment(transactionId: string): Promise<void>;
}
```

### Mock Adapter (개발용)

```typescript
// src/adapters/payment/mock.ts

import { PaymentAdapter, PaymentRequest, PaymentResult, DeviceStatus } from './interface';
import { logger } from '../../core/logger';

export class MockPaymentAdapter implements PaymentAdapter {
  readonly name = 'MockPayment';
  readonly type = 'payment' as const;

  private connected = false;

  async initialize(): Promise<void> {
    logger.info('MockPayment: Initializing...');
    await new Promise(resolve => setTimeout(resolve, 300));
    this.connected = true;
    logger.info('MockPayment: Ready');
  }

  async getStatus(): Promise<DeviceStatus> {
    return {
      isConnected: this.connected,
      isReady: this.connected,
    };
  }

  async requestPayment(request: PaymentRequest): Promise<PaymentResult> {
    logger.info(`MockPayment: Processing payment of ${request.amount}원`);

    // 결제 시뮬레이션 (2초)
    await new Promise(resolve => setTimeout(resolve, 2000));

    // 5% 확률로 실패
    if (Math.random() < 0.05) {
      return {
        success: false,
        errorCode: 'PAYMENT_DECLINED',
        errorMessage: 'Simulated payment decline',
      };
    }

    const transactionId = `mock_tx_${Date.now()}`;

    logger.info(`MockPayment: Payment successful - ${transactionId}`);

    return {
      success: true,
      transactionId,
      method: 'CARD',
    };
  }

  async cancelPayment(transactionId: string): Promise<void> {
    logger.info(`MockPayment: Cancelling transaction ${transactionId}`);
  }

  async disconnect(): Promise<void> {
    this.connected = false;
    logger.info('MockPayment: Disconnected');
  }
}
```

### Cash Acceptor Adapter (지폐기)

```typescript
// src/adapters/payment/cash-acceptor.ts

import { EventEmitter } from 'events';
import { PaymentAdapter, PaymentRequest, PaymentResult, DeviceStatus } from './interface';
import { logger } from '../../core/logger';

// 실제 지폐기 SDK에 따라 구현 필요
// 여기서는 시리얼 통신 기반 예시

export class CashAcceptorAdapter extends EventEmitter implements PaymentAdapter {
  readonly name = 'Cash Acceptor';
  readonly type = 'cash' as const;

  private serialPort: any; // serialport 라이브러리 사용
  private connected = false;
  private acceptedAmount = 0;
  private targetAmount = 0;

  constructor(private portPath: string = 'COM3') {}

  async initialize(): Promise<void> {
    // 시리얼 포트 연결 (예시)
    // const SerialPort = require('serialport');
    // this.serialPort = new SerialPort({ path: this.portPath, baudRate: 9600 });

    logger.info(`CashAcceptor: Connecting to ${this.portPath}...`);
    this.connected = true;
    logger.info('CashAcceptor: Ready');
  }

  async getStatus(): Promise<DeviceStatus> {
    return {
      isConnected: this.connected,
      isReady: this.connected,
      meta: {
        port: this.portPath,
        acceptedAmount: this.acceptedAmount,
      },
    };
  }

  async requestPayment(request: PaymentRequest): Promise<PaymentResult> {
    this.targetAmount = request.amount;
    this.acceptedAmount = 0;

    logger.info(`CashAcceptor: Waiting for ${request.amount}원...`);

    // 지폐 투입 대기 (타임아웃 60초)
    return new Promise((resolve) => {
      const timeout = setTimeout(() => {
        if (this.acceptedAmount < this.targetAmount) {
          resolve({
            success: false,
            errorCode: 'PAYMENT_TIMEOUT',
            errorMessage: `Only ${this.acceptedAmount}원 received`,
          });
        }
      }, 60000);

      // 지폐 감지 이벤트 리스너 (실제로는 시리얼 데이터 파싱)
      const onBillAccepted = (amount: number) => {
        this.acceptedAmount += amount;
        this.emit('billAccepted', { amount, total: this.acceptedAmount });

        logger.info(`CashAcceptor: Received ${amount}원 (Total: ${this.acceptedAmount}원)`);

        if (this.acceptedAmount >= this.targetAmount) {
          clearTimeout(timeout);
          resolve({
            success: true,
            transactionId: `cash_${Date.now()}`,
            method: 'CASH',
          });
        }
      };

      this.on('_billDetected', onBillAccepted);
    });
  }

  async cancelPayment(transactionId: string): Promise<void> {
    // 지폐 반환 처리
    logger.info(`CashAcceptor: Returning ${this.acceptedAmount}원`);
    this.acceptedAmount = 0;
    this.targetAmount = 0;
  }

  async disconnect(): Promise<void> {
    if (this.serialPort) {
      this.serialPort.close();
    }
    this.connected = false;
    logger.info('CashAcceptor: Disconnected');
  }
}
```

---

## 4. Device Agent Core

### WebSocket Client

```typescript
// src/core/ws-client.ts

import WebSocket from 'ws';
import { EventEmitter } from 'events';
import { logger } from './logger';

interface WsConfig {
  url: string;
  kioskToken: string;
  reconnectInterval?: number;
  heartbeatInterval?: number;
}

export class WsClient extends EventEmitter {
  private ws?: WebSocket;
  private reconnectTimer?: NodeJS.Timeout;
  private heartbeatTimer?: NodeJS.Timeout;
  private isConnected = false;

  constructor(private config: WsConfig) {
    super();
    this.config.reconnectInterval = config.reconnectInterval || 5000;
    this.config.heartbeatInterval = config.heartbeatInterval || 30000;
  }

  connect(): void {
    logger.info(`Connecting to ${this.config.url}...`);

    this.ws = new WebSocket(this.config.url, {
      headers: {
        'X-KIOSK-TOKEN': this.config.kioskToken,
      },
    });

    this.ws.on('open', () => {
      logger.info('WebSocket connected');
      this.isConnected = true;
      this.startHeartbeat();
      this.emit('connected');
    });

    this.ws.on('message', (data) => {
      try {
        const message = JSON.parse(data.toString());
        logger.debug(`Received: ${message.event}`);
        this.emit(message.event, message.data);
      } catch (error) {
        logger.error(`Failed to parse message: ${error}`);
      }
    });

    this.ws.on('close', () => {
      logger.warn('WebSocket disconnected');
      this.isConnected = false;
      this.stopHeartbeat();
      this.scheduleReconnect();
      this.emit('disconnected');
    });

    this.ws.on('error', (error) => {
      logger.error(`WebSocket error: ${error.message}`);
      this.emit('error', error);
    });
  }

  send(event: string, data: unknown): void {
    if (!this.isConnected || !this.ws) {
      logger.warn(`Cannot send ${event}: not connected`);
      return;
    }

    const message = JSON.stringify({ event, data });
    this.ws.send(message);
  }

  private startHeartbeat(): void {
    this.heartbeatTimer = setInterval(() => {
      this.send('heartbeat', {
        status: 'IDLE',
        timestamp: new Date().toISOString(),
      });
    }, this.config.heartbeatInterval);
  }

  private stopHeartbeat(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer) return;

    logger.info(`Reconnecting in ${this.config.reconnectInterval}ms...`);
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = undefined;
      this.connect();
    }, this.config.reconnectInterval);
  }

  disconnect(): void {
    this.stopHeartbeat();
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
    }
    if (this.ws) {
      this.ws.close();
    }
  }
}
```

### Job Queue

```typescript
// src/core/job-queue.ts

import { EventEmitter } from 'events';
import { logger } from './logger';

interface Job<T = unknown> {
  id: string;
  type: string;
  data: T;
  retries: number;
  createdAt: Date;
}

export class JobQueue extends EventEmitter {
  private queue: Job[] = [];
  private processing = false;
  private maxRetries = 3;

  add<T>(type: string, data: T): string {
    const job: Job<T> = {
      id: `job_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      type,
      data,
      retries: 0,
      createdAt: new Date(),
    };

    this.queue.push(job);
    logger.info(`Job added: ${job.id} (${type})`);

    this.process();

    return job.id;
  }

  private async process(): Promise<void> {
    if (this.processing || this.queue.length === 0) return;

    this.processing = true;

    while (this.queue.length > 0) {
      const job = this.queue[0];

      try {
        logger.info(`Processing job: ${job.id}`);
        this.emit(`process:${job.type}`, job);

        // 작업 완료 대기 (핸들러에서 complete 호출 필요)
        await this.waitForCompletion(job.id);

        this.queue.shift();
        logger.info(`Job completed: ${job.id}`);
      } catch (error) {
        logger.error(`Job failed: ${job.id} - ${error}`);

        if (job.retries < this.maxRetries) {
          job.retries++;
          logger.info(`Retrying job: ${job.id} (attempt ${job.retries})`);
        } else {
          this.queue.shift();
          logger.error(`Job abandoned: ${job.id}`);
          this.emit('failed', job);
        }
      }
    }

    this.processing = false;
  }

  complete(jobId: string): void {
    this.emit(`complete:${jobId}`);
  }

  fail(jobId: string, error: Error): void {
    this.emit(`fail:${jobId}`, error);
  }

  private waitForCompletion(jobId: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Job timeout'));
      }, 60000);

      this.once(`complete:${jobId}`, () => {
        clearTimeout(timeout);
        resolve();
      });

      this.once(`fail:${jobId}`, (error) => {
        clearTimeout(timeout);
        reject(error);
      });
    });
  }

  getQueueLength(): number {
    return this.queue.length;
  }
}
```

### Main Entry Point

```typescript
// src/main.ts

import { WsClient } from './core/ws-client';
import { JobQueue } from './core/job-queue';
import { logger } from './core/logger';
import { MockPrinterAdapter } from './adapters/printer/mock';
import { DnpDs620Adapter } from './adapters/printer/dnp-ds620';
import { MockCameraAdapter } from './adapters/camera/mock';
import { MockPaymentAdapter } from './adapters/payment/mock';
import { config } from './config';

async function main() {
  logger.info('Device Agent starting...');

  // 어댑터 초기화
  const printerAdapter = config.useMockDevices
    ? new MockPrinterAdapter()
    : new DnpDs620Adapter({ printerName: config.printerName });

  const cameraAdapter = new MockCameraAdapter();
  const paymentAdapter = new MockPaymentAdapter();

  await Promise.all([
    printerAdapter.initialize(),
    cameraAdapter.initialize(),
    paymentAdapter.initialize(),
  ]);

  // Job Queue 설정
  const jobQueue = new JobQueue();

  // WebSocket 연결
  const wsClient = new WsClient({
    url: config.wsUrl,
    kioskToken: config.kioskToken,
  });

  // 이벤트 핸들러 등록
  wsClient.on('print', async (data) => {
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
    logger.info('Config update received, reloading...');
    // 설정 리로드 로직
  });

  wsClient.on('restart', (data) => {
    logger.info(`Restart command received: ${data.reason}`);
    setTimeout(() => {
      process.exit(0);
    }, data.delay || 1000);
  });

  // 연결 시작
  wsClient.connect();

  // Graceful shutdown
  process.on('SIGINT', async () => {
    logger.info('Shutting down...');
    wsClient.disconnect();
    await printerAdapter.disconnect();
    await cameraAdapter.disconnect();
    await paymentAdapter.disconnect();
    process.exit(0);
  });
}

main().catch((error) => {
  logger.error(`Fatal error: ${error}`);
  process.exit(1);
});
```

---

## 5. Configuration

### Environment Variables

```bash
# .env.example

# Server
WS_URL=wss://api.photobooth.example.com/ws
API_URL=https://api.photobooth.example.com

# Authentication
KIOSK_TOKEN=kt_your_kiosk_token_here

# Device Settings
USE_MOCK_DEVICES=true
PRINTER_NAME=DNP_DS620
CAMERA_TYPE=mock  # mock, gphoto2, webcam

# Paths
TEMP_DIR=./temp
LOG_DIR=./logs

# Debug
LOG_LEVEL=debug
```

### Config Loader

```typescript
// src/config.ts

import * as dotenv from 'dotenv';

dotenv.config();

export const config = {
  wsUrl: process.env.WS_URL || 'ws://localhost:3000/ws',
  apiUrl: process.env.API_URL || 'http://localhost:3000',
  kioskToken: process.env.KIOSK_TOKEN || '',

  useMockDevices: process.env.USE_MOCK_DEVICES === 'true',
  printerName: process.env.PRINTER_NAME || 'DNP_DS620',
  cameraType: process.env.CAMERA_TYPE || 'mock',

  tempDir: process.env.TEMP_DIR || './temp',
  logDir: process.env.LOG_DIR || './logs',
  logLevel: process.env.LOG_LEVEL || 'info',
};
```

---

## 6. Installation & Deployment

### Windows 설치

```powershell
# 1. Node.js 설치 (v18+)
# https://nodejs.org/

# 2. 프로젝트 클론 및 의존성 설치
git clone https://github.com/your-org/photo-booth-device-agent.git
cd photo-booth-device-agent
npm install

# 3. 환경 변수 설정
copy .env.example .env
# .env 파일 편집하여 KIOSK_TOKEN 등 설정

# 4. 빌드
npm run build

# 5. 실행
npm start

# 6. Windows 서비스로 등록 (옵션)
npm install -g node-windows
node install-service.js
```

### Linux 설치 (미니PC)

```bash
# 1. Node.js 설치
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# 2. gPhoto2 설치 (DSLR용)
sudo apt-get install -y gphoto2

# 3. 프로젝트 설정
git clone https://github.com/your-org/photo-booth-device-agent.git
cd photo-booth-device-agent
npm install

# 4. 환경 변수 설정
cp .env.example .env
nano .env

# 5. systemd 서비스 등록
sudo cp device-agent.service /etc/systemd/system/
sudo systemctl enable device-agent
sudo systemctl start device-agent
```

### systemd Service File

```ini
# /etc/systemd/system/device-agent.service

[Unit]
Description=Photo Booth Device Agent
After=network.target

[Service]
Type=simple
User=photobooth
WorkingDirectory=/home/photobooth/device-agent
ExecStart=/usr/bin/node dist/main.js
Restart=always
RestartSec=10
Environment=NODE_ENV=production

[Install]
WantedBy=multi-user.target
```

---

## 7. Troubleshooting

### 프린터 문제

| 증상 | 원인 | 해결 |
|------|------|------|
| 프린터 감지 안됨 | USB 연결 문제 | 케이블 확인, 재연결 |
| 인쇄 품질 저하 | 용지/리본 문제 | 소모품 교체 |
| 용지 걸림 | 용지 정렬 불량 | 용지 재장전 |

### 카메라 문제

| 증상 | 원인 | 해결 |
|------|------|------|
| gPhoto2 감지 실패 | USB 모드 설정 | PTP 모드로 변경 |
| 촬영 실패 | SD 카드 문제 | SD 카드 확인/교체 |
| 연결 끊김 | USB 절전 모드 | 절전 모드 비활성화 |

### 네트워크 문제

| 증상 | 원인 | 해결 |
|------|------|------|
| WebSocket 연결 실패 | 방화벽 | 포트 개방 확인 |
| 간헐적 끊김 | 불안정한 네트워크 | 유선 연결 권장 |
| 인증 실패 | 토큰 만료 | 토큰 재발급 |

---

## 8. Supported Devices

### Printers

| 제조사 | 모델 | 지원 상태 | 비고 |
|--------|------|-----------|------|
| DNP | DS620 | ✅ 지원 | 권장 |
| DNP | DS820 | ✅ 지원 | |
| HiTi | P525L | 🔄 예정 | |
| Mitsubishi | CP-D90DW | 🔄 예정 | |

### Cameras

| 제조사 | 모델 | 지원 상태 | 비고 |
|--------|------|-----------|------|
| Canon | EOS 시리즈 | ✅ gPhoto2 | |
| Nikon | D 시리즈 | ✅ gPhoto2 | |
| Sony | Alpha 시리즈 | ⚠️ 제한적 | SDK 필요 |
| Webcam | USB Webcam | ✅ 지원 | MVP용 |

### Payment Devices

| 유형 | 제조사 | 지원 상태 | 비고 |
|------|--------|-----------|------|
| 카드 단말기 | KICC | 🔄 예정 | |
| 카드 단말기 | KIS정보통신 | 🔄 예정 | |
| 지폐기 | ICT | 🔄 예정 | |
| 지폐기 | JCM | 🔄 예정 | |
