import { Audit } from '../audit/audit.decorator';
import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Delete,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ProfessionalService } from './professional.service';
import { CreateProfessionalDto } from './dto/create-professional.dto';
import { ListProfessionalsQueryDto } from './dto/list-professionals-query.dto';
import { UpdateProfessionalDto } from './dto/update-professional.dto';
import { JwtAuthGuard } from '../../shared/guards/jwt-auth.guard';
import { RolesGuard } from '../../shared/guards/roles.guard';
import { Roles } from '../../shared/decorators/roles.decorator';

@Controller('professionals')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ProfessionalController {
  constructor(private readonly professionalService: ProfessionalService) {}

  @Get()
  findAll(@Query() query: ListProfessionalsQueryDto) {
    return this.professionalService.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.professionalService.findOne(id);
  }

  @Post()
  @Roles('ADMIN', 'SUPER_ADMIN')
  @Audit({
    action: 'professional.create',
    entity: 'Professional',
    label: (r) => r?.name,
  })
  create(@Body() data: CreateProfessionalDto) {
    return this.professionalService.create(data);
  }

  @Put(':id')
  @Roles('ADMIN', 'SUPER_ADMIN')
  @Audit({
    action: 'professional.update',
    entity: 'Professional',
    label: (r) => r?.name,
  })
  update(@Param('id') id: string, @Body() data: UpdateProfessionalDto) {
    return this.professionalService.update(id, data);
  }

  @Delete(':id')
  @Roles('ADMIN', 'SUPER_ADMIN')
  @Audit({
    action: 'professional.delete',
    entity: 'Professional',
    label: (r) => r?.name,
  })
  remove(@Param('id') id: string) {
    return this.professionalService.remove(id);
  }
}
