import { CodigoRecuperacion } from './codigo-recuperacion';

export interface RepositorioCodigos {
  /** Guarda un código nuevo y deja sin efecto los anteriores del mismo usuario. */
  crear(
    usuarioId: number,
    codigoCifrado: string,
    expiraEn: Date,
  ): Promise<void>;
  ultimo(usuarioId: number): Promise<CodigoRecuperacion | null>;
  sumarIntento(id: number): Promise<void>;
  marcarUsado(id: number): Promise<void>;
}

export const REPOSITORIO_CODIGOS = Symbol('RepositorioCodigos');
