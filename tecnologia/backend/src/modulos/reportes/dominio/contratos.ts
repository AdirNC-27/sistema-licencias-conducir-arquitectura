import { DatosReporte, Periodo } from './reporte';

/** Modelo de lectura del reporte (CQRS ligero, ADR-017): consultas de solo lectura sobre las tablas de los módulos. */
export interface LecturaReportes {
  datos(periodo: Periodo, hoy: Date): Promise<DatosReporte>;
}

export const LECTURA_REPORTES = Symbol('LecturaReportes');
