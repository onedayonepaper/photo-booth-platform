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
