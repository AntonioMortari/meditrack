import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { CreateAdminDto } from './dto/create-admin.dto';
import { UpdateAdminDto } from './dto/update-admin.dto';
import { UsersRepository } from '../users/repositories/users.repository';

@Injectable()
export class AdminService {
  constructor(private usersRepository: UsersRepository) {}

  async createAdmin(createAdminDto: CreateAdminDto) {
    const existing = await this.usersRepository.findByEmail(
      createAdminDto.email,
    );
    if (existing) {
      throw new ConflictException('E-mail já está em uso.');
    }

    const hashedPassword = await bcrypt.hash(createAdminDto.password, 10);
    const { password, name, initials, avatarCls, role, ...userData } =
      createAdminDto;

    const user = await this.usersRepository.create({
      ...userData,
      password: hashedPassword,
      mustChangePassword: true,
      role: role || 'ADMIN',
      profile: {
        create: {
          name,
          initials,
          avatarCls,
        },
      },
    });

    const { password: _, ...result } = user;
    return result;
  }

  async findAll() {
    const users = await this.usersRepository.findAdministrators();
    return users.map(({ password, ...user }) => user);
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
    const { name, initials, avatarCls, role, email, password } = updateAdminDto;
    const user = await this.usersRepository.findById(id);
    if (!user) throw new NotFoundException('Admin not found');

    const updateData: any = {};
    if (email) updateData.email = email;
    if (role) updateData.role = role;
    if (password) {
      // A password set by an admin is temporary: the owner must replace it on next access.
      updateData.password = await bcrypt.hash(password, 10);
      updateData.mustChangePassword = true;
    }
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
    const { password: _, ...result } = updatedUser;
    return result;
  }

  async remove(id: string) {
    const user = await this.usersRepository.findById(id);
    if (!user) throw new NotFoundException('Admin not found');
    await this.usersRepository.remove(id);
    return { success: true };
  }
}
