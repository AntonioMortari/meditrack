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
import { ResidentService } from './resident.service';
import { CreateResidentDto } from './dto/create-resident.dto';
import { ListResidentsQueryDto } from './dto/list-residents-query.dto';
import { UpdateResidentDto } from './dto/update-resident.dto';
import { JwtAuthGuard } from '../../shared/guards/jwt-auth.guard';
import { RolesGuard } from '../../shared/guards/roles.guard';
import { Roles } from '../../shared/decorators/roles.decorator';

@Controller('residents')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ResidentController {
  constructor(private readonly residentService: ResidentService) {}

  @Get()
  findAll(@Query() query: ListResidentsQueryDto) {
    return this.residentService.findAll(query);
  }

  // Declared before ':id' so "options" is not captured as an id.
  @Get('options')
  options() {
    return this.residentService.options();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.residentService.findOne(id);
  }

  @Post()
  @Roles('ADMIN', 'SUPER_ADMIN')
  @Audit({
    action: 'resident.create',
    entity: 'Resident',
    label: (r) => r?.name,
    residentId: (r) => r?.id,
  })
  create(@Body() data: CreateResidentDto) {
    return this.residentService.create(data);
  }

  @Put(':id')
  @Roles('ADMIN', 'SUPER_ADMIN')
  @Audit({
    action: 'resident.update',
    entity: 'Resident',
    label: (r) => r?.name,
    residentId: (_r, q) => q.params.id,
  })
  update(@Param('id') id: string, @Body() data: UpdateResidentDto) {
    return this.residentService.update(id, data);
  }

  @Delete(':id')
  @Roles('ADMIN', 'SUPER_ADMIN')
  @Audit({
    action: 'resident.delete',
    entity: 'Resident',
    label: (r) => r?.name,
    residentId: (_r, q) => q.params.id,
  })
  remove(@Param('id') id: string) {
    return this.residentService.remove(id);
  }
}
