import { Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  AccesoDenegadoError,
  RecursoNoEncontradoError,
  ReglaNegocioError,
} from '../../../compartido/dominio/errores';
import { Rol, UsuarioActual } from '../../../compartido/dominio/rol';
import {
  ClaveCambiada,
  EVENTOS,
  OperacionAuditable,
} from '../../../compartido/eventos/eventos';
import {
  CIFRADOR_CLAVES,
  CifradorClaves,
  EMISOR_TOKENS,
  EmisorTokens,
  REPOSITORIO_USUARIOS,
  RepositorioUsuarios,
} from '../../identidad/dominio/contratos';
import { Usuario } from '../../identidad/dominio/usuario';
import {
  REPOSITORIO_POSTULANTES,
  RepositorioPostulantes,
} from '../../postulantes/dominio/contratos';

export const CLAVE_MINIMA = 8;

export function validarClaveNueva(nueva: string, actual?: string): void {
  if ((nueva ?? '').length < CLAVE_MINIMA)
    throw new ReglaNegocioError(
      `La nueva contraseña debe tener al menos ${CLAVE_MINIMA} caracteres`,
    );
  if (actual !== undefined && nueva === actual)
    throw new ReglaNegocioError(
      'La nueva contraseña debe ser distinta de la actual',
    );
}

/** RF28 · «Mi cuenta»: ver los datos propios, actualizar el contacto y cambiar la contraseña. */
@Injectable()
export class MiCuentaUseCase {
  constructor(
    @Inject(REPOSITORIO_USUARIOS)
    private readonly usuarios: RepositorioUsuarios,
    @Inject(REPOSITORIO_POSTULANTES)
    private readonly postulantes: RepositorioPostulantes,
    @Inject(CIFRADOR_CLAVES) private readonly cifrador: CifradorClaves,
    @Inject(EMISOR_TOKENS) private readonly tokens: EmisorTokens,
    private readonly eventos: EventEmitter2,
  ) {}

  /** Nombres, apellidos y DNI vienen de RENIEC (API Perú) y no se editan; solo se muestran. */
  async consultar(actual: UsuarioActual) {
    const usuario = await this.usuarios.buscarPorId(actual.id);
    if (!usuario) throw new RecursoNoEncontradoError('No existe la cuenta');
    const postulante = usuario.postulanteId
      ? await this.postulantes.buscarPorId(usuario.postulanteId)
      : null;
    return {
      usuario: usuario.usuario,
      nombre: usuario.nombre,
      rol: usuario.rol,
      debeCambiarClave: usuario.debeCambiarClave,
      postulante: postulante
        ? {
            dni: postulante.dni,
            nombres: postulante.nombres,
            apellidos: postulante.apellidos,
            correo: postulante.correo,
            celular: postulante.celular,
          }
        : null,
    };
  }

  async actualizarContacto(
    actual: UsuarioActual,
    correo: string,
    celular: string,
  ) {
    if (actual.rol !== Rol.POSTULANTE || !actual.postulanteId)
      throw new AccesoDenegadoError(
        'Solo el postulante registra un correo y un celular',
      );
    const anterior = await this.postulantes.buscarPorId(actual.postulanteId);
    if (!anterior)
      throw new RecursoNoEncontradoError('No existe el postulante');
    const nuevoCorreo = correo.trim().toLowerCase();
    const nuevoCelular = celular.trim();
    if (!/^9\d{8}$/.test(nuevoCelular))
      throw new ReglaNegocioError(
        'El celular debe tener 9 dígitos y empezar con 9',
      );
    await this.postulantes.actualizarContacto(
      anterior.id,
      nuevoCorreo,
      nuevoCelular,
    );
    this.auditar(
      actual.id,
      'ACTUALIZAR_CONTACTO',
      'postulante',
      anterior.id,
      { correo: anterior.correo, celular: anterior.celular },
      { correo: nuevoCorreo, celular: nuevoCelular },
    );
    return { correo: nuevoCorreo, celular: nuevoCelular };
  }

  async cambiarClave(
    actual: UsuarioActual,
    claveActual: string,
    claveNueva: string,
  ) {
    const usuario = await this.usuarios.buscarPorId(actual.id);
    if (!usuario) throw new RecursoNoEncontradoError('No existe la cuenta');
    if (!(await this.cifrador.comparar(claveActual, usuario.claveCifrada)))
      throw new ReglaNegocioError('La contraseña actual no es correcta');
    validarClaveNueva(claveNueva, claveActual);
    await this.usuarios.guardarClave(
      usuario.id,
      await this.cifrador.cifrar(claveNueva),
    );
    // La clave nunca va a la auditoría: solo se registra que cambió.
    this.auditar(usuario.id, 'CAMBIAR_CLAVE', 'usuario', usuario.id, null, {
      metodo: 'MI_CUENTA',
    });
    if (usuario.postulanteId) {
      const aviso: ClaveCambiada = {
        postulanteId: usuario.postulanteId,
        porRecuperacion: false,
      };
      this.eventos.emit(EVENTOS.CLAVE_CAMBIADA, aviso);
    }
    // Sesión renovada: si venía con clave temporal, el token nuevo ya no la tiene (RF16)
    const renovado = new Usuario(usuario.id, usuario.usuario, usuario.nombre, '', usuario.rol, usuario.postulanteId, usuario.activo, false);
    return { mensaje: 'Contraseña actualizada', token: this.tokens.emitir(renovado) };
  }

  private auditar(
    usuarioId: number,
    accion: string,
    entidad: string,
    entidadId: number,
    valorAnterior: unknown,
    valorNuevo: unknown,
  ) {
    const operacion: OperacionAuditable = {
      usuarioId,
      accion,
      entidad,
      entidadId,
      valorAnterior,
      valorNuevo,
    };
    this.eventos.emit(EVENTOS.OPERACION_AUDITABLE, operacion);
  }
}
