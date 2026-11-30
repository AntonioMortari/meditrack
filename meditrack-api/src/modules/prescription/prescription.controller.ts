import { Audit } from '../audit/audit.decorator';
import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  UseGuards,
} from '@nestjs/common';
import { PrescriptionService } from './prescription.service';
import { CreatePrescriptionDto } from './dto/create-prescription.dto';
import { ListPrescriptionsQueryDto } from './dto/list-prescriptions-query.dto';
import { UpdatePrescriptionDto } from './dto/update-prescription.dto';
import { JwtAuthGuard } from '../../shared/guards/jwt-auth.guard';
import { RolesGuard } from '../../shared/guards/roles.guard';

@Controller('prescriptions')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PrescriptionController {
  constructor(private readonly prescriptionService: PrescriptionService) {}

  @Post()
  @Audit({
    action: 'prescription.create',
    entity: 'Prescription',
    label: (r) => r?.drug,
    residentId: (r, q) => r?.residentId ?? q.body?.residentId,
  })
  create(@Body() data: CreatePrescriptionDto) {
    return this.prescriptionService.create(data);
  }

  @Get()
  findAll(@Query() query: ListPrescriptionsQueryDto) {
    return this.prescriptionService.findAll(query);
  }

  // Declared before ':id' so "drugs" is not captured as an id.
  @Get('drugs')
  drugs() {
    return this.prescriptionService.drugs();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.prescriptionService.findOne(id);
  }

  @Patch(':id')
  @Audit({
    action: 'prescription.update',
    entity: 'Prescription',
    label: (r) => r?.drug,
    residentId: (r) => r?.residentId,
  })
  update(@Param('id') id: string, @Body() data: UpdatePrescriptionDto) {
    return this.prescriptionService.update(id, data);
  }

  @Delete(':id')
  @Audit({
    action: 'prescription.delete',
    entity: 'Prescription',
    label: (r) => r?.drug,
    residentId: (r) => r?.residentId,
  })
  remove(@Param('id') id: string) {
    return this.prescriptionService.remove(id);
  }
}
