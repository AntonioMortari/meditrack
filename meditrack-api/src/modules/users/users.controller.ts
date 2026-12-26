import { Audit } from '../audit/audit.decorator';
import {
  Body,
  Controller,
  Get,
  Patch,
  Request,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { UsersService } from './users.service';
import { ChangePasswordDto } from './dto/change-password.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { JwtAuthGuard } from '../../shared/guards/jwt-auth.guard';
import { AllowTemporaryPassword } from '../../shared/decorators/allow-temporary-password.decorator';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @UseGuards(JwtAuthGuard)
  @AllowTemporaryPassword()
  @Get('me')
  getProfile(@Request() req: any) {
    return this.usersService.getProfile(req.user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Audit({ action: 'user.profile_update', entity: 'User' })
  @Patch('me')
  updateProfile(@Request() req: any, @Body() dto: UpdateProfileDto) {
    return this.usersService.updateProfile(req.user.id, dto);
  }

  // Tighter limit: this endpoint verifies the current password, so it must not be brute-forceable.
  @UseGuards(JwtAuthGuard)
  @AllowTemporaryPassword()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Audit({ action: 'auth.password_change', entity: 'Auth' })
  @Patch('me/password')
  changePassword(@Request() req: any, @Body() dto: ChangePasswordDto) {
    return this.usersService.changePassword(req.user.id, dto);
  }
}
