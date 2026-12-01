import { ReglaNegocioError } from '../../../compartido/dominio/errores';

/**
 * RF18 · HU27: reporte del trámite en un periodo. El modelo de lectura entrega los conteos tal como
 * están en la base de datos; aquí se validan el periodo y se calculan los indicadores.
 */
export const DIAS_MAXIMOS_PERIODO = 366;
export const DIAS_PERIODO_POR_DEFECTO = 30;

export interface Periodo {
  desde: string; // AAAA-MM-DD, incluido
  hasta: string; // AAAA-MM-DD, incluido
}

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const DIA_MS = 86_400_000;
const aFecha = (iso: string) => new Date(`${iso}T00:00:00Z`);
const aIso = (d: Date) => d.toISOString().slice(0, 10);

/** Huamanga está en UTC-5 todo el año (sin horario de verano). */
const DESFASE_LIMA_MS = 5 * 3_600_000;

/** Sin fechas, los últimos 30 días hasta hoy (fecha de Huamanga). El periodo no puede invertirse ni pasar de un año. */
export function resolverPeriodo(desde: string | undefined, hasta: string | undefined, hoy = new Date()): Periodo {
  const fin = hasta ?? aIso(new Date(hoy.getTime() - DESFASE_LIMA_MS));
  const inicio = desde ?? aIso(new Date(aFecha(fin).getTime() - (DIAS_PERIODO_POR_DEFECTO - 1) * DIA_MS));
  for (const f of [inicio, fin]) {
    if (!FECHA.test(f) || Number.isNaN(aFecha(f).getTime()) || aIso(aFecha(f)) !== f) throw new ReglaNegocioError(`Fecha inválida: ${f} (use AAAA-MM-DD)`);
  }
  const dias = Math.round((aFecha(fin).getTime() - aFecha(inicio).getTime()) / DIA_MS) + 1;
  if (dias < 1) throw new ReglaNegocioError('La fecha «desde» no puede ser posterior a «hasta»');
  if (dias > DIAS_MAXIMOS_PERIODO) throw new ReglaNegocioError(`El periodo no puede superar ${DIAS_MAXIMOS_PERIODO} días`);
  return { desde: inicio, hasta: fin };
}

/** Conteos que entrega el modelo de lectura (solo lectura, sin datos personales). */
export interface DatosReporte {
  solicitudes: {
    porTipo: Record<string, number>;
    porCategoria: Record<string, number>;
    porEtapa: Record<string, number>;
    enCursoConPlazoVencido: number;
  };
  pagos: { estado: string; cantidad: number; monto: number }[];
  citas: { tipo: string; reservadas: number; capacidad: number; ocupados: number }[];
  evaluaciones: { tipo: string; aprobados: number; agotados: number; enCurso: number; intentosDesaprobados: number; aprobadosAlPrimerIntento: number; conIntentos: number }[];
}

export interface Reporte {
  periodo: Periodo;
  solicitudes: DatosReporte['solicitudes'] & { total: number; emitidas: number; rechazadas: number; enCurso: number };
  pagos: { porEstado: DatosReporte['pagos']; recaudado: number };
  citas: (DatosReporte['citas'][number] & { ocupacion: number })[];
  evaluaciones: (DatosReporte['evaluaciones'][number] & { aprobacionPrimerIntento: number })[];
}

const porcentaje = (parte: number, total: number) => (total === 0 ? 0 : Math.round((parte / total) * 1000) / 10);
const redondear = (n: number) => Math.round(n * 100) / 100;

export function armarReporte(periodo: Periodo, d: DatosReporte): Reporte {
  const total = Object.values(d.solicitudes.porTipo).reduce((a, b) => a + b, 0);
  const emitidas = d.solicitudes.porEtapa.EMITIDA ?? 0;
  const rechazadas = d.solicitudes.porEtapa.RECHAZADA ?? 0;
  return {
    periodo,
    solicitudes: { ...d.solicitudes, total, emitidas, rechazadas, enCurso: total - emitidas - rechazadas },
    pagos: {
      porEstado: d.pagos.map((p) => ({ ...p, monto: redondear(p.monto) })),
      recaudado: redondear(d.pagos.filter((p) => p.estado === 'VERIFICADO').reduce((a, p) => a + p.monto, 0)),
    },
    citas: d.citas.map((c) => ({ ...c, ocupacion: porcentaje(c.ocupados, c.capacidad) })),
    evaluaciones: d.evaluaciones.map((e) => ({ ...e, aprobacionPrimerIntento: porcentaje(e.aprobadosAlPrimerIntento, e.conIntentos) })),
  };
}

const celda = (v: string | number) => {
  const s = String(v);
  return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** CSV con punto y coma (Excel en español lo abre en columnas) y BOM para las tildes. */
export function reporteCsv(r: Reporte): string {
  const filas: (string | number)[][] = [
    ['Sección', 'Indicador', 'Valor'],
    ['Periodo', 'Desde', r.periodo.desde],
    ['Periodo', 'Hasta', r.periodo.hasta],
    ['Solicitudes', 'Total', r.solicitudes.total],
    ['Solicitudes', 'Emitidas', r.solicitudes.emitidas],
    ['Solicitudes', 'Rechazadas', r.solicitudes.rechazadas],
    ['Solicitudes', 'En curso', r.solicitudes.enCurso],
    ['Solicitudes', 'En curso con plazo vencido', r.solicitudes.enCursoConPlazoVencido],
    ...Object.entries(r.solicitudes.porTipo).map(([k, v]) => ['Solicitudes por trámite', k, v]),
    ...Object.entries(r.solicitudes.porCategoria).map(([k, v]) => ['Solicitudes por categoría', k, v]),
    ...Object.entries(r.solicitudes.porEtapa).map(([k, v]) => ['Solicitudes por etapa', k, v]),
    ...r.pagos.porEstado.flatMap((p) => [
      ['Pagos', `${p.estado} (cantidad)`, p.cantidad],
      ['Pagos', `${p.estado} (S/)`, p.monto.toFixed(2)],
    ]),
    ['Pagos', 'Recaudado verificado (S/)', r.pagos.recaudado.toFixed(2)],
    ...r.citas.flatMap((c) => [
      ['Citas', `${c.tipo}: reservadas`, c.reservadas],
      ['Citas', `${c.tipo}: ocupación de cupos (%)`, c.ocupacion],
    ]),
    ...r.evaluaciones.flatMap((e) => [
      ['Evaluaciones', `${e.tipo}: aprobados`, e.aprobados],
      ['Evaluaciones', `${e.tipo}: intentos agotados`, e.agotados],
      ['Evaluaciones', `${e.tipo}: en curso`, e.enCurso],
      ['Evaluaciones', `${e.tipo}: intentos desaprobados`, e.intentosDesaprobados],
      ['Evaluaciones', `${e.tipo}: aprobación al primer intento (%)`, e.aprobacionPrimerIntento],
    ]),
  ];
  return '﻿' + filas.map((f) => f.map(celda).join(';')).join('\r\n') + '\r\n';
}
