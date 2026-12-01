export enum Categoria {
  II_B = 'II-B',
  II_C = 'II-C',
}

export enum TipoTramite {
  EMISION = 'EMISION',
  REVALIDACION = 'REVALIDACION',
  DUPLICADO = 'DUPLICADO',
}

/** Tasa única del TUPA MPH para la emisión (PA6190033B, incluye los dos exámenes). */
export const TASA_EMISION: Record<Categoria, number> = {
  [Categoria.II_B]: 69.9,
  [Categoria.II_C]: 69.4,
};

/** TUPA MPH: revalidación II-B y II-C (PA6190A761) y duplicado (SE61904611). */
export const TASA_REVALIDACION = 59.7;
export const TASA_DUPLICADO = 38.1;

export function tasaDelTramite(tipo: TipoTramite, categoria: Categoria): number {
  if (tipo === TipoTramite.REVALIDACION) return TASA_REVALIDACION;
  if (tipo === TipoTramite.DUPLICADO) return TASA_DUPLICADO;
  return TASA_EMISION[categoria];
}

/** Plazo del TUPA en días hábiles: 10 para emisión y revalidación, 5 para el duplicado. */
export const PLAZO_POR_TRAMITE: Record<TipoTramite, number> = {
  [TipoTramite.EMISION]: 10,
  [TipoTramite.REVALIDACION]: 10,
  [TipoTramite.DUPLICADO]: 5,
};
