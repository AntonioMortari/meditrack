import { HttpException, HttpStatus, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'crypto';
import * as bcrypt from 'bcrypt';
import { UsersRepository } from '../users/repositories/users.repository';
import { CacheService } from '../../infra/cache/cache.service';
import { LoginDto } from './dto/login.dto';
import { LastAccessService } from './last-access.service';

export const LOGIN_MAX_FAILURES = 5;
export const LOGIN_WINDOW_SECONDS = 15 * 60;

@Injectable()
export class AuthService {
  constructor(
    private usersRepository: UsersRepository,
    private jwtService: JwtService,
    private cache: CacheService,
    private lastAccess: LastAccessService,
  ) {}

  async validateUser(email: string, pass: string): Promise<any> {
    const user = await this.usersRepository.findByEmail(email);
    if (user && (await bcrypt.compare(pass, user.password))) {
      const { password, ...result } = user;
      return result;
    }
    return null;
  }

  async login(loginDto: LoginDto, ip = 'unknown') {
    const failKey = `login:fail:${ip}:${String(loginDto.email).toLowerCase()}`;

    if ((await this.cache.counter(failKey)) >= LOGIN_MAX_FAILURES) {
      const retryAfter = Math.max(await this.cache.ttl(failKey), 1);
      throw new HttpException(
        `Too many login attempts. Try again in ${retryAfter} seconds`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const user = await this.validateUser(loginDto.email, loginDto.password);
    if (!user) {
      await this.cache.incr(failKey, LOGIN_WINDOW_SECONDS);
      throw new UnauthorizedException('Invalid credentials');
    }

    await this.cache.del(failKey);
    this.lastAccess.touch(user.id);

    const payload = { email: user.email, sub: user.id, role: user.role };
    return {
      access_token: this.jwtService.sign(payload, { jwtid: randomUUID() }),
    };
  }

  /** Denylists the token's jti until it would have expired anyway. */
  async logout(jti?: string, exp?: number) {
    if (jti && exp) {
      const ttl = exp - Math.floor(Date.now() / 1000);
      if (ttl > 0) await this.cache.setFlag(`revoked:${jti}`, ttl);
    }
    return { success: true };
  }
}
