import {
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'crypto';
import * as bcrypt from 'bcrypt';
import { UsersRepository } from '../users/repositories/users.repository';
import { LoginDto } from './dto/login.dto';
import { LastAccessService } from './last-access.service';
import {
  LoginAttemptsService,
  LOGIN_MAX_FAILURES,
  LOGIN_WINDOW_SECONDS,
} from './login-attempts.service';
import { TokenRevocationService } from './token-revocation.service';

export { LOGIN_MAX_FAILURES, LOGIN_WINDOW_SECONDS };

@Injectable()
export class AuthService {
  constructor(
    private usersRepository: UsersRepository,
    private jwtService: JwtService,
    private loginAttempts: LoginAttemptsService,
    private tokenRevocation: TokenRevocationService,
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
    const email = String(loginDto.email);

    const retryAfter = this.loginAttempts.retryAfter(ip, email);
    if (retryAfter > 0) {
      throw new HttpException(
        `Too many login attempts. Try again in ${retryAfter} seconds`,
        HttpStatus.TOO_MANY_REQUESTS,
        { cause: { retryAfter } },
      );
    }

    const user = await this.validateUser(loginDto.email, loginDto.password);
    if (!user) {
      this.loginAttempts.registerFailure(ip, email);
      throw new UnauthorizedException('Invalid credentials');
    }

    this.loginAttempts.reset(ip, email);
    this.lastAccess.touch(user.id);

    const payload = { email: user.email, sub: user.id, role: user.role };
    return {
      access_token: this.jwtService.sign(payload, { jwtid: randomUUID() }),
    };
  }

  async logout(jti?: string, exp?: number) {
    if (jti && exp && exp > Math.floor(Date.now() / 1000)) {
      await this.tokenRevocation.revoke(jti, exp);
    }
    return { success: true };
  }
}
