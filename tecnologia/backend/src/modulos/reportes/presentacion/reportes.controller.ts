import { Controller, Get, Query, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { IsOptional, Matches } from 'class-validator';
import type { Response } from 'express';
import { Rol } from '../../../compartido/dominio/rol';
import { Contrato, OpcionesContrato } from '../../../compartido/presentacion/contrato';
import { Roles } from '../../../compartido/seguridad/decoradores';
import { GenerarReporteUseCase } from '../aplicacion/casos-de-uso';
import { ReporteRespuesta } from './respuestas';

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

class PeriodoDto {
  @ApiPropertyOptional({ example: '2026-11-01', description: 'Incluida. Por defecto, 29 días antes de «hasta»' }) @IsOptional() @Matches(FECHA, { message: 'desde debe tener el formato AAAA-MM-DD' }) desde?: string;
  @ApiPropertyOptional({ example: '2026-11-30', description: 'Incluida. Por defecto, hoy' }) @IsOptional() @Matches(FECHA, { message: 'hasta debe tener el formato AAAA-MM-DD' }) hasta?: string;
}

const ERRORES: OpcionesContrato['errores'] = [400, 403, [422, 'Periodo invertido, fecha inexistente o mayor a 366 días']];

@ApiTags('Reportes')
@ApiBearerAuth()
@Roles(Rol.SUPERVISOR, Rol.ADMINISTRADOR)
@Controller('reportes')
export class ReportesController {
  constructor(private readonly generar: GenerarReporteUseCase) {}

  @Get('resumen')
  @Contrato({ resumen: 'Reporte de solicitudes, pagos, citas y evaluaciones en un periodo (RF18)', descripcion: 'Solo conteos y montos agregados, sin datos personales.', exito: { descripcion: 'Indicadores del periodo', tipo: ReporteRespuesta }, errores: ERRORES })
  resumen(@Query() periodo: PeriodoDto) {
    return this.generar.ejecutar(periodo.desde, periodo.hasta);
  }

  @Get('resumen.csv')
  @Contrato({ resumen: 'Descargar el reporte del periodo en CSV (RF18)', descripcion: 'Separado por punto y coma, con BOM UTF-8 para abrirlo en Excel.', exito: { descripcion: 'Archivo CSV', archivo: ['text/csv'] }, errores: ERRORES })
  async csv(@Query() periodo: PeriodoDto, @Res() res: Response) {
    const { nombre, contenido } = await this.generar.csv(periodo.desde, periodo.hasta);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${nombre}"`);
    res.send(contenido);
  }
}
