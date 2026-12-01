import { ApiProperty } from '@nestjs/swagger';

const CONTEO = { type: 'object', additionalProperties: { type: 'integer' } } as const;

class PeriodoRespuesta {
  @ApiProperty({ example: '2026-11-01' }) desde!: string;
  @ApiProperty({ example: '2026-11-30' }) hasta!: string;
}

class SolicitudesRespuesta {
  @ApiProperty({ example: 42 }) total!: number;
  @ApiProperty({ example: 18 }) emitidas!: number;
  @ApiProperty({ example: 2 }) rechazadas!: number;
  @ApiProperty({ example: 22 }) enCurso!: number;
  @ApiProperty({ example: 3, description: 'En curso que superaron su plazo legal en días hábiles' }) enCursoConPlazoVencido!: number;
  @ApiProperty({ ...CONTEO, example: { EMISION: 35, REVALIDACION: 5, DUPLICADO: 2 } }) porTipo!: Record<string, number>;
  @ApiProperty({ ...CONTEO, example: { II_B: 30, II_C: 12 } }) porCategoria!: Record<string, number>;
  @ApiProperty({ ...CONTEO, example: { DOCUMENTOS: 8, PAGO: 4, EMITIDA: 18 } }) porEtapa!: Record<string, number>;
}

class PagoEstadoRespuesta {
  @ApiProperty({ example: 'VERIFICADO' }) estado!: string;
  @ApiProperty({ example: 20 }) cantidad!: number;
  @ApiProperty({ example: 1386.0 }) monto!: number;
}

class PagosRespuesta {
  @ApiProperty({ type: PagoEstadoRespuesta, isArray: true }) porEstado!: PagoEstadoRespuesta[];
  @ApiProperty({ example: 1386.0, description: 'Suma de los pagos verificados, en soles' }) recaudado!: number;
}

class CitasRespuesta {
  @ApiProperty({ example: 'CONOCIMIENTOS' }) tipo!: string;
  @ApiProperty({ example: 25, description: 'Citas reservadas en el periodo' }) reservadas!: number;
  @ApiProperty({ example: 120, description: 'Capacidad de los cupos con fecha en el periodo' }) capacidad!: number;
  @ApiProperty({ example: 25 }) ocupados!: number;
  @ApiProperty({ example: 20.8, description: 'Porcentaje de cupos ocupados' }) ocupacion!: number;
}

class EvaluacionesRespuesta {
  @ApiProperty({ example: 'MANEJO' }) tipo!: string;
  @ApiProperty({ example: 15 }) aprobados!: number;
  @ApiProperty({ example: 1 }) agotados!: number;
  @ApiProperty({ example: 4 }) enCurso!: number;
  @ApiProperty({ example: 6 }) intentosDesaprobados!: number;
  @ApiProperty({ example: 11 }) aprobadosAlPrimerIntento!: number;
  @ApiProperty({ example: 18 }) conIntentos!: number;
  @ApiProperty({ example: 61.1, description: 'Porcentaje aprobado al primer intento' }) aprobacionPrimerIntento!: number;
}

export class ReporteRespuesta {
  @ApiProperty({ type: PeriodoRespuesta }) periodo!: PeriodoRespuesta;
  @ApiProperty({ type: SolicitudesRespuesta }) solicitudes!: SolicitudesRespuesta;
  @ApiProperty({ type: PagosRespuesta }) pagos!: PagosRespuesta;
  @ApiProperty({ type: CitasRespuesta, isArray: true }) citas!: CitasRespuesta[];
  @ApiProperty({ type: EvaluacionesRespuesta, isArray: true }) evaluaciones!: EvaluacionesRespuesta[];
}
