import { Audit } from '../audit/audit.decorator';
import { Controller, Post, Body, Req, UseGuards } from '@nestjs/common';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { Public } from '../../shared/decorators/public.decorator';
import { JwtAuthGuard } from '../../shared/guards/jwt-auth.guard';
import { AllowTemporaryPassword } from '../../shared/decorators/allow-temporary-password.decorator';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Audit({ action: 'auth.login', entity: 'Auth', recordFailures: true })
  @Post('login')
  async login(@Body() loginDto: LoginDto, @Req() req: any) {
    return this.authService.login(loginDto, req.ip);
  }

  @UseGuards(JwtAuthGuard)
  @AllowTemporaryPassword()
  @Audit({ action: 'auth.logout', entity: 'Auth' })
  @Post('logout')
  async logout(@Req() req: any) {
    return this.authService.logout(req.user.tokenJti, req.user.tokenExp);
  }
}
