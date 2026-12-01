import { TipoTramite } from '../../../compartido/dominio/categoria';

/** Etapas del trámite. Cada tipo de trámite recorre las suyas en orden obligatorio (RF20). */
export enum Etapa {
  DOCUMENTOS = 'DOCUMENTOS',
  PAGO = 'PAGO',
  CITA = 'CITA',
  EXAMEN_CONOCIMIENTOS = 'EXAMEN_CONOCIMIENTOS',
  EXAMEN_MANEJO = 'EXAMEN_MANEJO',
  EMISION = 'EMISION',
  EMITIDA = 'EMITIDA',
  /** RF26: el trámite termina sin licencia (por ejemplo, la licencia está retenida o suspendida). */
  RECHAZADA = 'RECHAZADA',
}

/**
 * Ruta de cada trámite (TUPA MPH):
 * - Emisión: los dos exámenes.
 * - Revalidación (RF25): sin examen de manejo; el de conocimientos sí se rinde.
 * - Duplicado (RF26): sin exámenes; solo la declaración, el pago y la verificación.
 */
export const RUTA_DEL_TRAMITE: Record<TipoTramite, Etapa[]> = {
  [TipoTramite.EMISION]: [Etapa.DOCUMENTOS, Etapa.PAGO, Etapa.CITA, Etapa.EXAMEN_CONOCIMIENTOS, Etapa.EXAMEN_MANEJO, Etapa.EMISION, Etapa.EMITIDA],
  [TipoTramite.REVALIDACION]: [Etapa.DOCUMENTOS, Etapa.PAGO, Etapa.CITA, Etapa.EXAMEN_CONOCIMIENTOS, Etapa.EMISION, Etapa.EMITIDA],
  [TipoTramite.DUPLICADO]: [Etapa.DOCUMENTOS, Etapa.PAGO, Etapa.EMISION, Etapa.EMITIDA],
};

/** Ruta de la emisión, la más larga. */
export const ORDEN_ETAPAS: Etapa[] = RUTA_DEL_TRAMITE[TipoTramite.EMISION];

/** Etapas en las que el trámite ya terminó. */
export const ETAPAS_FINALES: Etapa[] = [Etapa.EMITIDA, Etapa.RECHAZADA];

export function siguienteEtapa(actual: Etapa, tipo: TipoTramite = TipoTramite.EMISION): Etapa | null {
  const ruta = RUTA_DEL_TRAMITE[tipo];
  const i = ruta.indexOf(actual);
  return i >= 0 && i < ruta.length - 1 ? ruta[i + 1] : null;
}
