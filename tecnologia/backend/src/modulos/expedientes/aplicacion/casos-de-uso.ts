import { Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { EVENTOS, OperacionAuditable } from '../../../compartido/eventos/eventos';
import { Categoria, TipoTramite } from '../../../compartido/dominio/categoria';
import { AccesoDenegadoError, ConflictoError } from '../../../compartido/dominio/errores';
import { Rol, UsuarioActual } from '../../../compartido/dominio/rol';
import { FiltroExpedientes, REPOSITORIO_EXPEDIENTES, RepositorioExpedientes } from '../dominio/contratos';
import { DatosSolicitud, Expediente, MotivoDuplicado, validarSolicitud } from '../dominio/expediente';
import { calcularPlazo, EstadoPlazo } from '../dominio/plazo';
import { Etapa } from '../dominio/etapa';

export interface ExpedienteVista {
  id: number;
  numero: string;
  postulanteId: number;
  tipoTramite: TipoTramite;
  categoria: Categoria;
  etapa: Etapa;
  /** Etapas que recorre este trámite (la emisión tiene 7; la revalidación, 6; el duplicado, 4). */
  ruta: Etapa[];
  licenciaAnterior: string | null;
  motivoDuplicado: MotivoDuplicado | null;
  creadoEn: Date;
  plazo: EstadoPlazo;
}

export function aVista(e: Expediente, hoy = new Date()): ExpedienteVista {
  return {
    id: e.id,
    numero: e.numero,
    postulanteId: e.postulanteId,
    tipoTramite: e.tipoTramite,
    categoria: e.categoria,
    etapa: e.etapa,
    ruta: e.ruta,
    licenciaAnterior: e.licenciaAnterior,
    motivoDuplicado: e.motivoDuplicado,
    creadoEn: e.creadoEn,
    plazo: calcularPlazo(e.creadoEn, hoy, e.diasPlazo),
  };
}

/** RF02, RF25 y RF26: el postulante registra su solicitud (emisión, revalidación o duplicado) y obtiene un número de trámite. */
@Injectable()
export class CrearExpedienteUseCase {
  constructor(@Inject(REPOSITORIO_EXPEDIENTES) private readonly repositorio: RepositorioExpedientes) {}

  async ejecutar(usuario: UsuarioActual, solicitud: DatosSolicitud): Promise<ExpedienteVista> {
    if (usuario.rol !== Rol.POSTULANTE || !usuario.postulanteId) {
      throw new AccesoDenegadoError('Solo un postulante registrado puede iniciar un trámite');
    }
    const datos = validarSolicitud(solicitud);
    if (await this.repositorio.tieneTramiteActivo(usuario.postulanteId)) {
      throw new ConflictoError('Ya tiene un trámite en curso');
    }
    return aVista(await this.repositorio.crear({ postulanteId: usuario.postulanteId, ...datos }));
  }
}

/** RF10 y EQ-02: estado y plazo del expediente, solo para su dueño o el personal. */
@Injectable()
export class ConsultarExpedienteUseCase {
  constructor(@Inject(REPOSITORIO_EXPEDIENTES) private readonly repositorio: RepositorioExpedientes) {}

  async ejecutar(id: number, usuario: UsuarioActual): Promise<ExpedienteVista> {
    const expediente = await this.repositorio.buscarPorId(id);
    expediente.verificarAcceso(usuario);
    return aVista(expediente);
  }

  async mios(usuario: UsuarioActual): Promise<ExpedienteVista[]> {
    if (!usuario.postulanteId) return [];
    return (await this.repositorio.listarDePostulante(usuario.postulanteId)).map((e) => aVista(e));
  }

  async bandeja(filtro: FiltroExpedientes) {
    const { total, datos } = await this.repositorio.listar(filtro);
    return { total, pagina: filtro.pagina, tamano: filtro.tamano, datos: datos.map((e) => aVista(e)) };
  }
}

/** El postulante corrige la categoría (II-B o II-C) mientras su trámite está en DOCUMENTOS. Queda auditado con su motivo. */
@Injectable()
export class CambiarCategoriaUseCase {
  constructor(
    @Inject(REPOSITORIO_EXPEDIENTES) private readonly repositorio: RepositorioExpedientes,
    private readonly eventos: EventEmitter2,
  ) {}

  async ejecutar(id: number, usuario: UsuarioActual, nueva: Categoria, motivo: string): Promise<ExpedienteVista> {
    const expediente = await this.repositorio.buscarPorId(id);
    expediente.verificarAcceso(usuario);
    const anterior = expediente.cambiarCategoria(nueva, usuario);
    await this.repositorio.guardarCategoria(expediente);
    const auditoria: OperacionAuditable = {
      usuarioId: usuario.id,
      accion: 'CAMBIAR_CATEGORIA',
      entidad: 'expediente',
      entidadId: expediente.id,
      valorAnterior: { categoria: anterior },
      valorNuevo: { categoria: nueva },
      motivo,
    };
    this.eventos.emit(EVENTOS.OPERACION_AUDITABLE, auditoria);
    return aVista(expediente);
  }
}
