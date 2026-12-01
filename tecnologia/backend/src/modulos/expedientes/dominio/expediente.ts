import { Categoria, PLAZO_POR_TRAMITE, TipoTramite } from '../../../compartido/dominio/categoria';
import { AccesoDenegadoError, ConflictoError, ReglaNegocioError } from '../../../compartido/dominio/errores';
import { esPersonal, Rol, UsuarioActual } from '../../../compartido/dominio/rol';
import { Etapa, ETAPAS_FINALES, RUTA_DEL_TRAMITE, siguienteEtapa } from './etapa';

/** RF26: motivo del duplicado según el TUPA. */
export enum MotivoDuplicado {
  PERDIDA = 'PERDIDA',
  ROBO = 'ROBO',
  DETERIORO = 'DETERIORO',
}

export interface DatosSolicitud {
  tipoTramite: TipoTramite;
  categoria: Categoria;
  licenciaAnterior?: string | null;
  motivoDuplicado?: MotivoDuplicado | null;
}

/**
 * RF25 y RF26: la revalidación y el duplicado parten de una licencia que ya existe, así que piden
 * su número; el duplicado pide además el motivo. Devuelve los datos normalizados.
 */
export function validarSolicitud(datos: DatosSolicitud): Required<DatosSolicitud> {
  if (datos.tipoTramite === TipoTramite.EMISION) {
    return { ...datos, licenciaAnterior: null, motivoDuplicado: null };
  }
  const licencia = datos.licenciaAnterior?.trim().toUpperCase() ?? '';
  if (!/^[A-Z0-9-]{6,15}$/.test(licencia)) {
    throw new ReglaNegocioError('Indique el número de su licencia actual: de 6 a 15 letras, números o guiones');
  }
  if (datos.tipoTramite === TipoTramite.DUPLICADO) {
    if (!datos.motivoDuplicado) throw new ReglaNegocioError('Indique el motivo del duplicado: pérdida, robo o deterioro');
    return { ...datos, licenciaAnterior: licencia, motivoDuplicado: datos.motivoDuplicado };
  }
  return { ...datos, licenciaAnterior: licencia, motivoDuplicado: null };
}

export class Expediente {
  constructor(
    readonly id: number,
    readonly numero: string,
    readonly postulanteId: number,
    readonly tipoTramite: TipoTramite,
    private categoriaActual: Categoria,
    private etapaActual: Etapa,
    readonly creadoEn: Date,
    readonly licenciaAnterior: string | null = null,
    readonly motivoDuplicado: MotivoDuplicado | null = null,
  ) {}

  get etapa(): Etapa {
    return this.etapaActual;
  }

  get categoria(): Categoria {
    return this.categoriaActual;
  }

  /** Etapas que recorre este trámite. */
  get ruta(): Etapa[] {
    return RUTA_DEL_TRAMITE[this.tipoTramite];
  }

  /** Plazo del TUPA en días hábiles. */
  get diasPlazo(): number {
    return PLAZO_POR_TRAMITE[this.tipoTramite];
  }

  get terminado(): boolean {
    return ETAPAS_FINALES.includes(this.etapaActual);
  }

  /**
   * El postulante corrige la categoría que eligió por error. Solo él y solo mientras el trámite
   * está en DOCUMENTOS: todavía no hay pago (la tasa depende de la categoría) ni exámenes.
   * Devuelve la categoría anterior para la auditoría.
   */
  cambiarCategoria(nueva: Categoria, usuario: UsuarioActual): Categoria {
    if (usuario.rol !== Rol.POSTULANTE || usuario.postulanteId !== this.postulanteId) {
      throw new AccesoDenegadoError('Solo el postulante dueño del trámite puede cambiar su categoría');
    }
    if (this.etapaActual !== Etapa.DOCUMENTOS) {
      throw new ConflictoError(`La categoría solo se puede cambiar en la etapa de documentos; el expediente ${this.numero} está en ${this.etapaActual}`);
    }
    if (nueva === this.categoriaActual) throw new ReglaNegocioError(`El expediente ya es de la categoría ${nueva}`);
    const anterior = this.categoriaActual;
    this.categoriaActual = nueva;
    return anterior;
  }

  /**
   * RF20: solo avanza si está en la etapa esperada; nunca se salta una etapa de su ruta.
   * Devuelve la etapa anterior para registrarla en auditoría.
   */
  avanzarDesde(esperada: Etapa): Etapa {
    if (this.etapaActual !== esperada) {
      throw new ConflictoError(`El expediente ${this.numero} está en ${this.etapaActual}, no en ${esperada}`);
    }
    const siguiente = siguienteEtapa(this.etapaActual, this.tipoTramite);
    if (!siguiente) throw new ConflictoError(`El expediente ${this.numero} ya terminó el trámite`);
    this.etapaActual = siguiente;
    return esperada;
  }

  /** RF26: el supervisor rechaza el trámite en la etapa de emisión. Devuelve la etapa anterior. */
  rechazar(): Etapa {
    if (this.etapaActual !== Etapa.EMISION) {
      throw new ConflictoError(`Solo se puede rechazar en la etapa de emisión; el expediente ${this.numero} está en ${this.etapaActual}`);
    }
    const anterior = this.etapaActual;
    this.etapaActual = Etapa.RECHAZADA;
    return anterior;
  }

  exigirEtapa(...permitidas: Etapa[]): void {
    if (!permitidas.includes(this.etapaActual)) {
      throw new ConflictoError(`Operación no permitida: el expediente ${this.numero} está en ${this.etapaActual}`);
    }
  }

  /** EQ-02: el postulante solo ve su expediente; el personal ve todos. */
  verificarAcceso(usuario: UsuarioActual): void {
    if (esPersonal(usuario)) return;
    if (usuario.rol === Rol.POSTULANTE && usuario.postulanteId === this.postulanteId) return;
    throw new AccesoDenegadoError('No tiene acceso a este expediente');
  }
}
