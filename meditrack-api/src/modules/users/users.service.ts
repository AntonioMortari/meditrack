import { Injectable, NotFoundException } from '@nestjs/common';
import { UsersRepository } from './repositories/users.repository';
import { CacheService } from '../../infra/cache/cache.service';
import { CacheKeys, CacheTtl } from '../../infra/cache/cache-keys';

@Injectable()
export class UsersService {
  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly cache: CacheService,
  ) {}

  async getProfile(userId: string) {
    const profile = await this.cache.getOrSet(CacheKeys.usersMe(userId), CacheTtl.user, async () => {
      const user = await this.usersRepository.findById(userId);
      if (!user) return null;
      // Remove password before caching/returning
      const { password, ...result } = user;
      return result;
    });
    if (!profile) {
      throw new NotFoundException('User not found');
    }
    return profile;
  }
}
