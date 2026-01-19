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
  private config: Required<WsConfig>;

  constructor(config: WsConfig) {
    super();
    this.config = {
      url: config.url,
      kioskToken: config.kioskToken,
      reconnectInterval: config.reconnectInterval || 5000,
      heartbeatInterval: config.heartbeatInterval || 30000,
    };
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
    logger.debug(`Sent: ${event}`);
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
      this.heartbeatTimer = undefined;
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
      this.reconnectTimer = undefined;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = undefined;
    }
    this.isConnected = false;
  }
}
