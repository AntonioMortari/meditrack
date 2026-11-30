import { Audit } from '../audit/audit.decorator';
import {
  Controller,
  Post,
  Body,
  UseGuards,
  Patch,
  Param,
  Delete,
  Get,
} from '@nestjs/common';
import { AdminService } from './admin.service';
import { CreateAdminDto } from './dto/create-admin.dto';
import { UpdateAdminDto } from './dto/update-admin.dto';
import { JwtAuthGuard } from '../../shared/guards/jwt-auth.guard';
import { RolesGuard } from '../../shared/guards/roles.guard';
import { Roles } from '../../shared/decorators/roles.decorator';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Roles('SUPER_ADMIN')
  @Get()
  async findAll() {
    return this.adminService.findAll();
  }

  @Roles('SUPER_ADMIN')
  @Get(':id')
  async findOne(@Param('id') id: string) {
    return this.adminService.findOne(id);
  }

  @Roles('SUPER_ADMIN')
  @Audit({
    action: 'admin.create',
    entity: 'Admin',
    label: (r) => r?.profile?.name ?? r?.email,
  })
  @Post('register')
  async register(@Body() createAdminDto: CreateAdminDto) {
    return this.adminService.createAdmin(createAdminDto);
  }

  @Roles('SUPER_ADMIN')
  @Audit({
    action: 'admin.update',
    entity: 'Admin',
    label: (r) => r?.profile?.name ?? r?.email,
  })
  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body() updateAdminDto: UpdateAdminDto,
  ) {
    return this.adminService.update(id, updateAdminDto);
  }

  @Roles('SUPER_ADMIN')
  @Audit({ action: 'admin.delete', entity: 'Admin' })
  @Delete(':id')
  async remove(@Param('id') id: string) {
    return this.adminService.remove(id);
  }
}
