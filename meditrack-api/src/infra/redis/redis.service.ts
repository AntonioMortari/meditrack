import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

/**
 * Owns the ioredis connection. When REDIS_URL is not set the client is null
 * and every consumer must behave as if Redis were unavailable (cache miss).
 */
@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private lastErrorLog = 0;
  readonly client: Redis | null;

  constructor(config: ConfigService) {
    const url = config.get<string>('REDIS_URL');
    if (!url) {
      this.logger.warn('REDIS_URL not set: cache and rate limit are disabled');
      this.client = null;
      return;
    }

    this.client = new Redis(url, {
      // Fail fast instead of queueing commands while Redis is down:
      // callers treat the error as a cache miss.
      enableOfflineQueue: false,
      maxRetriesPerRequest: 1,
      retryStrategy: (times) => Math.min(times * 200, 5000),
    });
    this.client.on('error', (err) => {
      const now = Date.now();
      if (now - this.lastErrorLog > 10_000) {
        this.lastErrorLog = now;
        this.logger.error(`Redis error: ${err.message}`);
      }
    });
  }

  /** Waits briefly for the connection so the first requests don't all miss. Never blocks boot if Redis is down. */
  async onModuleInit() {
    const client = this.client;
    if (!client || client.status === 'ready') return;
    await new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, 2000);
      client.once('ready', () => {
        clearTimeout(timer);
        resolve();
      });
    });
  }

  async onModuleDestroy() {
    await this.client?.quit().catch(() => this.client?.disconnect());
  }
}
