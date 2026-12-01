import { Categoria, TipoTramite } from '../../../compartido/dominio/categoria';
import { ReglaNegocioError } from '../../../compartido/dominio/errores';

/**
 * Verificaciones que el gestor hace en portales oficiales (RF24, RF27). El SNC y el récord del
 * conductor no ofrecen una API pública: el gestor consulta el portal y deja constancia aquí.
 * Una integración futura por la PIDE solo agregaría un adaptador que registre el mismo resultado.
 */
export enum TipoVerificacion {
  SNC_CERTIFICADO_MEDICO = 'SNC_CERTIFICADO_MEDICO',
  SNC_COFIPRO = 'SNC_COFIPRO',
  SANCIONES = 'SANCIONES',
  /** RF26: la licencia no está retenida ni suspendida (récord del conductor). */
  ESTADO_LICENCIA = 'ESTADO_LICENCIA',
}

export enum ResultadoVerificacion {
  CONFORME = 'CONFORME',
  NO_CONFORME = 'NO_CONFORME',
}

export interface Verificacion {
  id: number;
  expedienteId: number;
  tipo: TipoVerificacion;
  resultado: ResultadoVerificacion;
  detalle: string | null;
  gestorId: number;
  registradoEn: Date;
}

export const NOMBRE_VERIFICACION: Record<TipoVerificacion, string> = {
  [TipoVerificacion.SNC_CERTIFICADO_MEDICO]: 'Certificado médico registrado en el SNC',
  [TipoVerificacion.SNC_COFIPRO]: 'Constancia COFIPRO registrada en el SNC',
  [TipoVerificacion.SANCIONES]: 'Sin multas ni sanciones pendientes',
  [TipoVerificacion.ESTADO_LICENCIA]: 'Licencia no retenida ni suspendida',
};

/**
 * Verificaciones obligatorias antes de autorizar (TUPA MPH):
 * - Emisión: certificado médico en el SNC; la II-C agrega la COFIPRO y la consulta de sanciones.
 * - Revalidación (RF25): certificado médico en el SNC y sin multas pendientes.
 * - Duplicado (RF26): licencia no retenida ni suspendida y sin multas pendientes.
 */
export function verificacionesObligatorias(categoria: Categoria, tramite: TipoTramite = TipoTramite.EMISION): TipoVerificacion[] {
  if (tramite === TipoTramite.REVALIDACION) return [TipoVerificacion.SNC_CERTIFICADO_MEDICO, TipoVerificacion.SANCIONES];
  if (tramite === TipoTramite.DUPLICADO) return [TipoVerificacion.ESTADO_LICENCIA, TipoVerificacion.SANCIONES];
  const base = [TipoVerificacion.SNC_CERTIFICADO_MEDICO];
  return categoria === Categoria.II_C ? [...base, TipoVerificacion.SNC_COFIPRO, TipoVerificacion.SANCIONES] : base;
}

export function validarVerificacion(
  categoria: Categoria,
  tipo: TipoVerificacion,
  resultado: ResultadoVerificacion,
  detalle: string | null,
  tramite: TipoTramite = TipoTramite.EMISION,
): void {
  if (!verificacionesObligatorias(categoria, tramite).includes(tipo)) {
    const a = tramite === TipoTramite.EMISION ? `a la categoría ${categoria}` : tramite === TipoTramite.REVALIDACION ? 'a la revalidación' : 'al duplicado';
    throw new ReglaNegocioError(`${NOMBRE_VERIFICACION[tipo]} no corresponde ${a}`);
  }
  if (resultado === ResultadoVerificacion.NO_CONFORME && !detalle?.trim()) {
    throw new ReglaNegocioError('Indique qué encontró en el portal oficial');
  }
}

/** La constancia vigente de cada tipo es la última registrada (las anteriores quedan como historial). */
export function vigentes(verificaciones: Verificacion[]): Map<TipoVerificacion, Verificacion> {
  const ultimas = new Map<TipoVerificacion, Verificacion>();
  for (const v of [...verificaciones].sort((a, b) => a.id - b.id)) ultimas.set(v.tipo, v);
  return ultimas;
}
