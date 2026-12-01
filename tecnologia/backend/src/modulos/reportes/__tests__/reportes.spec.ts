import { ReglaNegocioError } from '../../../compartido/dominio/errores';
import { GenerarReporteUseCase } from '../aplicacion/casos-de-uso';
import { DatosReporte, armarReporte, reporteCsv, resolverPeriodo } from '../dominio/reporte';
import { ReportesController } from '../presentacion/reportes.controller';

const HOY = new Date('2026-11-30T15:00:00Z');

const datos = (): DatosReporte => ({
  solicitudes: {
    porTipo: { EMISION: 8, REVALIDACION: 1, DUPLICADO: 1 },
    porCategoria: { II_B: 6, II_C: 4 },
    porEtapa: { DOCUMENTOS: 3, PAGO: 1, EMITIDA: 5, RECHAZADA: 1 },
    enCursoConPlazoVencido: 2,
  },
  pagos: [
    { estado: 'PENDIENTE', cantidad: 1, monto: 69.4 },
    { estado: 'VERIFICADO', cantidad: 3, monto: 199.0000001 },
  ],
  citas: [
    { tipo: 'CONOCIMIENTOS', reservadas: 4, capacidad: 30, ocupados: 4 },
    { tipo: 'MANEJO', reservadas: 0, capacidad: 0, ocupados: 0 },
  ],
  evaluaciones: [{ tipo: 'MANEJO', aprobados: 2, agotados: 1, enCurso: 1, intentosDesaprobados: 4, aprobadosAlPrimerIntento: 1, conIntentos: 3 }],
});

/** RF18 · HU27 · SDD-15: reporte del supervisor y del administrador. */
describe('Reportes · periodo (RF18)', () => {
  it('sin fechas toma los últimos 30 días hasta hoy (CA2)', () => {
    expect(resolverPeriodo(undefined, undefined, HOY)).toEqual({ desde: '2026-11-01', hasta: '2026-11-30' });
    expect(resolverPeriodo(undefined, '2026-03-01', HOY)).toEqual({ desde: '2026-01-31', hasta: '2026-03-01' });
    expect(resolverPeriodo('2026-11-15', '2026-11-15', HOY)).toEqual({ desde: '2026-11-15', hasta: '2026-11-15' });
    // 21:00 en Huamanga ya es el día siguiente en UTC: el periodo termina en la fecha local
    expect(resolverPeriodo(undefined, undefined, new Date('2026-12-01T02:00:00Z')).hasta).toBe('2026-11-30');
  });

  it('rechaza un periodo invertido, una fecha inexistente o más de 366 días (CA3)', () => {
    expect(() => resolverPeriodo('2026-11-30', '2026-11-01', HOY)).toThrow('no puede ser posterior');
    expect(() => resolverPeriodo('2026-02-30', '2026-03-01', HOY)).toThrow('Fecha inválida: 2026-02-30');
    expect(() => resolverPeriodo('30/11/2026', undefined, HOY)).toThrow(ReglaNegocioError);
    expect(() => resolverPeriodo('2025-01-01', '2026-01-02', HOY)).toThrow('366 días');
    expect(resolverPeriodo('2025-01-01', '2026-01-01', HOY).desde).toBe('2025-01-01');
  });
});

describe('Reportes · indicadores (RF18)', () => {
  it('calcula totales, en curso, recaudado verificado y porcentajes (CA1)', () => {
    const r = armarReporte({ desde: '2026-11-01', hasta: '2026-11-30' }, datos());
    expect(r.solicitudes).toMatchObject({ total: 10, emitidas: 5, rechazadas: 1, enCurso: 4, enCursoConPlazoVencido: 2 });
    expect(r.pagos.recaudado).toBe(199);
    expect(r.pagos.porEstado[1].monto).toBe(199);
    expect(r.citas.map((c) => c.ocupacion)).toEqual([13.3, 0]);
    expect(r.evaluaciones[0].aprobacionPrimerIntento).toBe(33.3);
  });

  it('sin datos en el periodo responde ceros, no errores', () => {
    const r = armarReporte({ desde: '2026-11-01', hasta: '2026-11-30' }, { solicitudes: { porTipo: {}, porCategoria: {}, porEtapa: {}, enCursoConPlazoVencido: 0 }, pagos: [], citas: [], evaluaciones: [] });
    expect(r.solicitudes).toMatchObject({ total: 0, emitidas: 0, rechazadas: 0, enCurso: 0 });
    expect(r.pagos.recaudado).toBe(0);
  });

  it('el CSV usa punto y coma, BOM y escapa los textos con separadores (CA4)', () => {
    const d = datos();
    d.solicitudes.porTipo = { 'A;"B"': 1 };
    const csv = reporteCsv(armarReporte({ desde: '2026-11-01', hasta: '2026-11-30' }, d));
    expect(csv.startsWith('﻿Sección;Indicador;Valor\r\n')).toBe(true);
    expect(csv).toContain('Periodo;Desde;2026-11-01');
    expect(csv).toContain('Solicitudes por trámite;"A;""B""";1');
    expect(csv).toContain('Pagos;Recaudado verificado (S/);199.00');
    expect(csv).toContain('Citas;CONOCIMIENTOS: ocupación de cupos (%);13.3');
    expect(csv).toContain('Evaluaciones;MANEJO: aprobación al primer intento (%);33.3');
  });
});

describe('Reportes · caso de uso y controlador (RF18)', () => {
  const crear = () => {
    const lectura = { datos: jest.fn(async () => datos()) };
    const uc = new GenerarReporteUseCase(lectura);
    return { lectura, uc, controlador: new ReportesController(uc) };
  };

  it('valida el periodo antes de consultar la base de datos', async () => {
    const { lectura, uc } = crear();
    await expect(uc.ejecutar('2026-12-01', '2026-11-01', HOY)).rejects.toThrow(ReglaNegocioError);
    expect(lectura.datos).not.toHaveBeenCalled();
    await uc.ejecutar('2026-11-01', '2026-11-30', HOY);
    expect(lectura.datos).toHaveBeenCalledWith({ desde: '2026-11-01', hasta: '2026-11-30' }, HOY);
  });

  it('el CSV se descarga como adjunto con el periodo en el nombre', async () => {
    const { controlador } = crear();
    const res = { setHeader: jest.fn(), send: jest.fn() };
    await controlador.csv({ desde: '2026-11-01', hasta: '2026-11-30' }, res as never);
    expect(res.setHeader).toHaveBeenCalledWith('Content-Type', 'text/csv; charset=utf-8');
    expect(res.setHeader).toHaveBeenCalledWith('Content-Disposition', 'attachment; filename="reporte-licencias-2026-11-01-a-2026-11-30.csv"');
    expect((res.send.mock.calls[0] as string[])[0]).toContain('Solicitudes;Total;10');
    await expect(controlador.resumen({ desde: '2026-11-01', hasta: '2026-11-30' })).resolves.toMatchObject({ solicitudes: { total: 10 } });
  });
});
