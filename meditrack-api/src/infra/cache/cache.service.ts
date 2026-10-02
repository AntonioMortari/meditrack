import { Injectable, Logger } from '@nestjs/common';
import { RedisService } from '../redis/redis.service';

const PREFIX = 'meditrack:v1:';

/**
 * Thin, failure-tolerant wrapper around Redis. Every method swallows Redis
 * errors (logging them) so the API keeps working when the cache is down.
 */
@Injectable()
export class CacheService {
  private readonly logger = new Logger(CacheService.name);

  constructor(private readonly redis: RedisService) {}

  get enabled(): boolean {
    return this.redis.client !== null;
  }

  private key(key: string) {
    return PREFIX + key;
  }

  private async safe<T>(op: string, fn: () => Promise<T>, fallback: T): Promise<T> {
    if (!this.redis.client) return fallback;
    try {
      return await fn();
    } catch (err) {
      this.logger.warn(`${op} failed: ${(err as Error).message}`);
      return fallback;
    }
  }

  async get<T>(key: string): Promise<T | null> {
    const raw = await this.safe('get', () => this.redis.client!.get(this.key(key)), null);
    if (raw === null) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }

  async set(key: string, value: unknown, ttlSeconds: number): Promise<void> {
    await this.safe(
      'set',
      () => this.redis.client!.set(this.key(key), JSON.stringify(value), 'EX', ttlSeconds),
      null,
    );
  }

  /**
   * Cache-aside. `null`/`undefined` results are not cached so a later
   * create is visible immediately.
   */
  async getOrSet<T>(
    key: string,
    ttlSeconds: number,
    loader: () => Promise<T | null | undefined>,
  ): Promise<T | null> {
    const cached = await this.get<T>(key);
    if (cached !== null) return cached;

    const value = await loader();
    if (value === null || value === undefined) return null;
    await this.set(key, value, ttlSeconds);
    return value;
  }

  async del(...keys: string[]): Promise<void> {
    if (!keys.length) return;
    await this.safe('del', () => this.redis.client!.del(...keys.map((k) => this.key(k))), 0);
  }

  /** Deletes every key under `prefix` using SCAN (never KEYS). */
  async delByPrefix(prefix: string): Promise<void> {
    await this.safe(
      'delByPrefix',
      async () => {
        const client = this.redis.client!;
        let cursor = '0';
        do {
          const [next, keys] = await client.scan(
            cursor,
            'MATCH',
            `${this.key(prefix)}*`,
            'COUNT',
            100,
          );
          cursor = next;
          if (keys.length) await client.del(...keys);
        } while (cursor !== '0');
        return 0;
      },
      0,
    );
  }

  /** INCR a counter, setting the TTL on first hit. Returns 0 if Redis is down. */
  async incr(key: string, ttlSeconds: number): Promise<number> {
    return this.safe(
      'incr',
      async () => {
        const client = this.redis.client!;
        const k = this.key(key);
        const value = await client.incr(k);
        if (value === 1) await client.expire(k, ttlSeconds);
        return value;
      },
      0,
    );
  }

  async counter(key: string): Promise<number> {
    const raw = await this.safe('counter', () => this.redis.client!.get(this.key(key)), null);
    return raw ? Number(raw) : 0;
  }

  async ttl(key: string): Promise<number> {
    return this.safe('ttl', () => this.redis.client!.ttl(this.key(key)), -2);
  }

  async setFlag(key: string, ttlSeconds: number): Promise<void> {
    await this.safe(
      'setFlag',
      () => this.redis.client!.set(this.key(key), '1', 'EX', ttlSeconds),
      null,
    );
  }

  async hasFlag(key: string): Promise<boolean> {
    return this.safe('hasFlag', async () => (await this.redis.client!.exists(this.key(key))) === 1, false);
  }
}
