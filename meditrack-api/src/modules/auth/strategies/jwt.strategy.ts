import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../infra/database/prisma.service';
import { LastAccessService } from '../last-access.service';
import { TokenRevocationService } from '../token-revocation.service';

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
    private readonly tokenRevocation: TokenRevocationService,
    private readonly lastAccess: LastAccessService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.getOrThrow<string>('JWT_SECRET'),
    });
  }

  async validate(payload: JwtPayload) {
    if (payload.jti && (await this.tokenRevocation.isRevoked(payload.jti))) {
      throw new UnauthorizedException('Token revoked');
    }

    const found = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      include: { profile: { select: { name: true } } },
    });
    const user = found
      ? (({ password: _password, ...safe }) => safe)(found)
      : null;

    if (!user) {
      throw new UnauthorizedException();
    }

    this.lastAccess.touch(user.id);

    return { ...user, tokenJti: payload.jti, tokenExp: payload.exp };
  }
}
