import { Controller, Get, Query, Res, UseGuards } from '@nestjs/common';
import { Roles } from '../../shared/decorators/roles.decorator';
import { JwtAuthGuard } from '../../shared/guards/jwt-auth.guard';
import { RolesGuard } from '../../shared/guards/roles.guard';
import type { Response } from 'express';
import { Audit } from './audit.decorator';
import { AuditService } from './audit.service';
import { ListAuditQueryDto } from './dto/list-audit-query.dto';

// Read-only on purpose: there is no endpoint to edit or delete trail entries.
@Controller('audit')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN', 'SUPER_ADMIN')
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  @Get()
  list(@Query() query: ListAuditQueryDto) {
    return this.audit.list(query);
  }

  // Exporting the trail is itself an audited action (who took a copy, with which filters).
  @Get('export')
  @Audit({
    action: 'audit.export',
    entity: 'Audit',
    details: (_res, req) => ({ filters: req.query }),
  })
  async export(
    @Query() query: ListAuditQueryDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { csv, truncated } = await this.audit.exportCsv(query);
    res.set({
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="auditoria.csv"',
      'X-Export-Truncated': String(truncated),
      'Access-Control-Expose-Headers':
        'X-Export-Truncated, Content-Disposition',
    });
    return csv;
  }
}
