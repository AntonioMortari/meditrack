import { Global, Module } from '@nestjs/common';
import { RedisService } from '../redis/redis.service';
import { CacheService } from './cache.service';

@Global()
@Module({
  providers: [RedisService, CacheService],
  exports: [RedisService, CacheService],
})
export class CacheModule {}
