import { Module } from '@nestjs/common';
import { GenerarReporteUseCase } from './aplicacion/casos-de-uso';
import { LECTURA_REPORTES } from './dominio/contratos';
import { LecturaReportesSql } from './infraestructura/lectura-reportes.sql';
import { ReportesController } from './presentacion/reportes.controller';

/** RF18 · HU27: reportes para el supervisor y el administrador (ADR-017). */
@Module({
  controllers: [ReportesController],
  providers: [GenerarReporteUseCase, { provide: LECTURA_REPORTES, useClass: LecturaReportesSql }],
})
export class ReportesModule {}
