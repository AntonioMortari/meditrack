import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { CreateAdminDto } from './dto/create-admin.dto';
import { UpdateAdminDto } from './dto/update-admin.dto';
import { UsersRepository } from '../users/repositories/users.repository';
import { CacheService } from '../../infra/cache/cache.service';
import { CacheKeys, CacheTtl } from '../../infra/cache/cache-keys';

@Injectable()
export class AdminService {
  constructor(
    private usersRepository: UsersRepository,
    private cache: CacheService,
  ) {}

  private async invalidateUser(id: string) {
    await this.cache.del(CacheKeys.user(id), CacheKeys.usersMe(id), CacheKeys.adminList);
  }

  async createAdmin(createAdminDto: CreateAdminDto) {
    const existing = await this.usersRepository.findByEmail(createAdminDto.email);
    if (existing) {
      throw new ConflictException('Email already in use');
    }

    const hashedPassword = await bcrypt.hash(createAdminDto.password, 10);
    const { password, name, initials, avatarCls, role, ...userData } = createAdminDto;

    const user = await this.usersRepository.create({
      ...userData,
      password: hashedPassword,
      role: role || 'ADMIN',
      profile: {
        create: {
          name,
          initials,
          avatarCls,
        },
      },
    });

    await this.cache.del(CacheKeys.adminList);
    const { password: _, ...result } = user;
    return result;
  }

  async findAll() {
    return this.cache.getOrSet(CacheKeys.adminList, CacheTtl.user, async () => {
      const users = await this.usersRepository.findMany();
      return users.map(({ password, ...user }) => user);
    });
  }

  async findOne(id: string) {
    const user = await this.usersRepository.findById(id);
    if (!user) {
      throw new NotFoundException('Admin not found');
    }
    const { password, ...result } = user;
    return result;
  }

  async update(id: string, updateAdminDto: UpdateAdminDto) {
    // Basic implementation
    const { name, initials, avatarCls, role, email } = updateAdminDto;
    const user = await this.usersRepository.findById(id);
    if (!user) throw new NotFoundException('Admin not found');

    const updateData: any = {};
    if (email) updateData.email = email;
    if (role) updateData.role = role;
    if (name || initials || avatarCls) {
      updateData.profile = {
        update: {
          name: name ?? user.profile?.name ?? undefined,
          initials: initials ?? user.profile?.initials ?? undefined,
          avatarCls: avatarCls ?? user.profile?.avatarCls ?? undefined,
        },
      };
    }

    const updatedUser = await this.usersRepository.update(id, updateData);
    await this.invalidateUser(id);
    const { password: _, ...result } = updatedUser;
    return result;
  }

  async remove(id: string) {
    const user = await this.usersRepository.findById(id);
    if (!user) throw new NotFoundException('Admin not found');
    await this.usersRepository.remove(id);
    await this.invalidateUser(id);
    return { success: true };
  }
}
