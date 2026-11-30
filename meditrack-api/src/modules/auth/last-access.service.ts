import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../infra/database/prisma.service';

const MIN_INTERVAL_MS = 60_000;

/** Records `User.lastAccess`, writing at most once per user per minute. */
@Injectable()
export class LastAccessService {
  private readonly logger = new Logger(LastAccessService.name);
  private readonly lastWrite = new Map<string, number>();

  constructor(private readonly prisma: PrismaService) {}

  touch(userId: string): void {
    const now = Date.now();
    const previous = this.lastWrite.get(userId) ?? 0;
    if (now - previous < MIN_INTERVAL_MS) return;
    this.lastWrite.set(userId, now);
    this.prisma.user
      .updateMany({
        where: { id: userId },
        data: { lastAccess: new Date(now) },
      })
      .catch((err: Error) =>
        this.logger.warn(`lastAccess update failed: ${err.message}`),
      );
  }
}
