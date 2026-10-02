import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../../infra/database/prisma.service';
import { RedisService } from '../../infra/redis/redis.service';

const PENDING_KEY = 'meditrack:v1:lastaccess';
const FLUSHING_KEY = 'meditrack:v1:lastaccess:flushing';
const FLUSH_INTERVAL_MS = 60_000;

/**
 * Records `User.lastAccess` in a Redis hash on every authenticated request
 * and flushes it to Postgres in a single batch, instead of one write per request.
 */
@Injectable()
export class LastAccessService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(LastAccessService.name);
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly redis: RedisService,
    private readonly prisma: PrismaService,
  ) {}

  onModuleInit() {
    if (!this.redis.client) return;
    this.timer = setInterval(() => void this.flush(), FLUSH_INTERVAL_MS);
    this.timer.unref();
  }

  async onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
    await this.flush();
  }

  touch(userId: string): void {
    this.redis.client?.hset(PENDING_KEY, userId, Date.now()).catch(() => undefined);
  }

  async flush(): Promise<number> {
    const client = this.redis.client;
    if (!client) return 0;
    try {
      // RENAMENX keeps a leftover batch from a crashed flush instead of overwriting it,
      // and makes concurrent instances pick distinct batches.
      await client.renamenx(PENDING_KEY, FLUSHING_KEY).catch(() => 0);
      const entries = Object.entries(await client.hgetall(FLUSHING_KEY));
      if (!entries.length) return 0;

      await this.prisma.$transaction(
        entries.map(([id, ts]) => {
          const date = new Date(Number(ts));
          return this.prisma.user.updateMany({
            where: { id, lastAccess: { lt: date } },
            data: { lastAccess: date },
          });
        }),
      );
      await client.del(FLUSHING_KEY);
      return entries.length;
    } catch (err) {
      this.logger.warn(`lastAccess flush failed: ${(err as Error).message}`);
      return 0;
    }
  }
}
