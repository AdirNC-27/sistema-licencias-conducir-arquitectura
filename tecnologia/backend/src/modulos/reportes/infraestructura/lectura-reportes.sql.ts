import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { PLAZO_POR_TRAMITE, TipoTramite } from '../../../compartido/dominio/categoria';
import { ETAPAS_FINALES } from '../../expedientes/dominio/etapa';
import { calcularPlazo } from '../../expedientes/dominio/plazo';
import { LecturaReportes } from '../dominio/contratos';
import { DatosReporte, Periodo } from '../dominio/reporte';

/** Fecha local de Huamanga (UTC-5) de una columna timestamptz. */
const local = (columna: string) => `(${columna} AT TIME ZONE 'America/Lima')::date`;
const enPeriodo = (columna: string) => `${local(columna)} BETWEEN $1::date AND $2::date`;
const n = (v: unknown) => Number(v ?? 0);
const mapa = (filas: { clave: string; total: string }[]) => Object.fromEntries(filas.map((f) => [f.clave, n(f.total)]));

/**
 * Modelo de lectura del reporte (ADR-017). Solo SELECT con agregados: no devuelve nombres, DNI ni
 * archivos, y no pasa por los repositorios de los demás módulos para no cargar entidades completas.
 */
@Injectable()
export class LecturaReportesSql implements LecturaReportes {
  constructor(private readonly db: DataSource) {}

  async datos(periodo: Periodo, hoy: Date): Promise<DatosReporte> {
    const p = [periodo.desde, periodo.hasta];
    const agrupar = (columna: string) =>
      this.db.query(`SELECT ${columna}::text AS clave, count(*) AS total FROM expedientes WHERE ${enPeriodo('creado_en')} GROUP BY 1 ORDER BY 1`, p);
    const [porTipo, porCategoria, porEtapa, abiertos, pagos, citas, evaluaciones] = await Promise.all([
      agrupar('tipo_tramite'),
      agrupar('categoria'),
      agrupar('etapa'),
      this.db.query(`SELECT creado_en, tipo_tramite FROM expedientes WHERE ${enPeriodo('creado_en')} AND etapa::text <> ALL($3)`, [...p, ETAPAS_FINALES]),
      this.db.query(`SELECT estado::text AS estado, count(*) AS cantidad, coalesce(sum(monto), 0) AS monto FROM pagos WHERE ${enPeriodo('creado_en')} GROUP BY 1 ORDER BY 1`, p),
      this.db.query(
        `SELECT t.tipo,
           (SELECT count(*) FROM citas c JOIN cupos x ON x.id = c.cupo_id WHERE x.tipo::text = t.tipo AND ${enPeriodo('c.creado_en')}) AS reservadas,
           coalesce(sum(u.capacidad), 0) AS capacidad, coalesce(sum(u.ocupados), 0) AS ocupados
         FROM unnest(ARRAY['CONOCIMIENTOS', 'MANEJO']) AS t(tipo)
         LEFT JOIN cupos u ON u.tipo::text = t.tipo AND u.fecha BETWEEN $1::date AND $2::date
         GROUP BY t.tipo ORDER BY 1`,
        p,
      ),
      this.db.query(
        `SELECT tipo::text AS tipo,
           count(*) FILTER (WHERE estado = 'VALIDADO') AS aprobados,
           count(*) FILTER (WHERE estado = 'AGOTADO') AS agotados,
           count(*) FILTER (WHERE estado IN ('PENDIENTE', 'REGISTRADO')) AS en_curso,
           coalesce(sum((SELECT count(*) FROM jsonb_array_elements(historial) h WHERE (h->>'aprobado')::boolean IS FALSE)), 0) AS desaprobados,
           count(*) FILTER (WHERE (historial->0->>'aprobado')::boolean IS TRUE) AS primer_intento,
           count(*) FILTER (WHERE jsonb_array_length(historial) > 0) AS con_intentos
         FROM evaluaciones WHERE ${enPeriodo('actualizado_en')} GROUP BY tipo ORDER BY 1`,
        p,
      ),
    ]);
    return {
      solicitudes: {
        porTipo: mapa(porTipo),
        porCategoria: mapa(porCategoria),
        porEtapa: mapa(porEtapa),
        enCursoConPlazoVencido: (abiertos as { creado_en: Date; tipo_tramite: TipoTramite }[]).filter(
          (e) => calcularPlazo(new Date(e.creado_en), hoy, PLAZO_POR_TRAMITE[e.tipo_tramite]).vencido,
        ).length,
      },
      pagos: (pagos as { estado: string; cantidad: string; monto: string }[]).map((f) => ({ estado: f.estado, cantidad: n(f.cantidad), monto: n(f.monto) })),
      citas: (citas as { tipo: string; reservadas: string; capacidad: string; ocupados: string }[]).map((f) => ({
        tipo: f.tipo,
        reservadas: n(f.reservadas),
        capacidad: n(f.capacidad),
        ocupados: n(f.ocupados),
      })),
      evaluaciones: (evaluaciones as Record<string, string>[]).map((f) => ({
        tipo: f.tipo,
        aprobados: n(f.aprobados),
        agotados: n(f.agotados),
        enCurso: n(f.en_curso),
        intentosDesaprobados: n(f.desaprobados),
        aprobadosAlPrimerIntento: n(f.primer_intento),
        conIntentos: n(f.con_intentos),
      })),
    };
  }
}
