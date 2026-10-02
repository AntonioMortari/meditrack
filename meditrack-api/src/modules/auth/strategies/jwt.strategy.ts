import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../infra/database/prisma.service';
import { CacheService } from '../../../infra/cache/cache.service';
import { CacheKeys, CacheTtl } from '../../../infra/cache/cache-keys';
import { LastAccessService } from '../last-access.service';

interface JwtPayload {
  sub: string;
  email: string;
  jti?: string;
  exp?: number;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService,
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
    private readonly lastAccess: LastAccessService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.getOrThrow<string>('JWT_SECRET'),
    });
  }

  async validate(payload: JwtPayload) {
    if (payload.jti && (await this.cache.hasFlag(`revoked:${payload.jti}`))) {
      throw new UnauthorizedException('Token revoked');
    }

    // Cached without the password hash; invalidated by AdminService on update/remove.
    const user = await this.cache.getOrSet(CacheKeys.user(payload.sub), CacheTtl.user, async () => {
      const found = await this.prisma.user.findUnique({ where: { id: payload.sub } });
      if (!found) return null;
      const { password: _password, ...safe } = found;
      return safe;
    });

    if (!user) {
      throw new UnauthorizedException();
    }

    this.lastAccess.touch(user.id);

    return { ...user, tokenJti: payload.jti, tokenExp: payload.exp };
  }
}
