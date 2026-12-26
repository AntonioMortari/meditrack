import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../infra/database/database.module';
import { InstitutionController } from './institution.controller';
import { InstitutionService } from './institution.service';

@Module({
  imports: [DatabaseModule],
  controllers: [InstitutionController],
  providers: [InstitutionService],
})
export class InstitutionModule {}
