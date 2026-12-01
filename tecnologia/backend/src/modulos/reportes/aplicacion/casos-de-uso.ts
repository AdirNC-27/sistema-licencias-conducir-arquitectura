import { Inject, Injectable } from '@nestjs/common';
import { LECTURA_REPORTES, LecturaReportes } from '../dominio/contratos';
import { armarReporte, Reporte, reporteCsv, resolverPeriodo } from '../dominio/reporte';

/** RF18 · HU27: reporte de solicitudes, pagos, citas, evaluaciones y estados en un periodo. */
@Injectable()
export class GenerarReporteUseCase {
  constructor(@Inject(LECTURA_REPORTES) private readonly lectura: LecturaReportes) {}

  async ejecutar(desde?: string, hasta?: string, hoy = new Date()): Promise<Reporte> {
    const periodo = resolverPeriodo(desde, hasta, hoy);
    return armarReporte(periodo, await this.lectura.datos(periodo, hoy));
  }

  async csv(desde?: string, hasta?: string, hoy = new Date()): Promise<{ nombre: string; contenido: string }> {
    const reporte = await this.ejecutar(desde, hasta, hoy);
    return { nombre: `reporte-licencias-${reporte.periodo.desde}-a-${reporte.periodo.hasta}.csv`, contenido: reporteCsv(reporte) };
  }
}
