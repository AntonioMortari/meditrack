import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { PrismaService } from '../../infra/database/prisma.service';

@Injectable()
export class TokenRevocationService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(TokenRevocationService.name);
  private timer?: NodeJS.Timeout;

  constructor(private readonly prisma: PrismaService) {}

  onModuleInit() {
    this.timer = setInterval(() => void this.purgeExpired(), 60 * 60 * 1000);
    this.timer.unref();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  async revoke(jti: string, expiresAtSeconds: number): Promise<void> {
    await this.prisma.revokedToken.upsert({
      where: { jti },
      create: { jti, expiresAt: new Date(expiresAtSeconds * 1000) },
      update: {},
    });
  }

  async isRevoked(jti: string): Promise<boolean> {
    return (await this.prisma.revokedToken.count({ where: { jti } })) > 0;
  }

  /** Expired tokens are rejected by the JWT check anyway, so their rows can go. */
  async purgeExpired(): Promise<void> {
    try {
      const { count } = await this.prisma.revokedToken.deleteMany({
        where: { expiresAt: { lt: new Date() } },
      });
      if (count) this.logger.log(`Purged ${count} expired revoked tokens`);
    } catch (err) {
      this.logger.warn(`purgeExpired failed: ${(err as Error).message}`);
    }
  }
}
