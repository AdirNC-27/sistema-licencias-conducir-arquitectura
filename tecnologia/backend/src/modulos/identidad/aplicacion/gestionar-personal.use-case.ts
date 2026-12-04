import { Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { randomInt } from 'node:crypto';
import { ConflictoError, RecursoNoEncontradoError, ReglaNegocioError } from '../../../compartido/dominio/errores';
import { Rol, UsuarioActual } from '../../../compartido/dominio/rol';
import { EVENTOS, OperacionAuditable } from '../../../compartido/eventos/eventos';
import { CIFRADOR_CLAVES, CifradorClaves, REPOSITORIO_USUARIOS, RepositorioUsuarios } from '../dominio/contratos';
import { Usuario } from '../dominio/usuario';

/** Sin letras ni números que se confundan al dictarlos (0/O, 1/l/I). */
const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
/** El usuario empieza con letra: nunca se confunde con un DNI de 8 dígitos. */
const USUARIO_VALIDO = /^[a-z][a-z0-9._]{2,29}$/;
const ROLES_DEL_PERSONAL = [Rol.GESTOR, Rol.EVALUADOR, Rol.SUPERVISOR, Rol.ADMINISTRADOR];

export function generarClaveTemporal(): string {
  const parte = () => Array.from({ length: 4 }, () => ALFABETO[randomInt(ALFABETO.length)]).join('');
  return `${parte()}-${parte()}-${parte()}`;
}

/**
 * RF16 · El administrador crea las cuentas del personal, restablece su clave y las activa o desactiva.
 * Cada acción pide la contraseña del administrador, entrega una clave temporal que se muestra una sola vez
 * y queda en la auditoría sin ninguna clave. Nunca se borra una cuenta: se desactiva.
 */
@Injectable()
export class GestionarPersonalUseCase {
  constructor(
    @Inject(REPOSITORIO_USUARIOS) private readonly usuarios: RepositorioUsuarios,
    @Inject(CIFRADOR_CLAVES) private readonly cifrador: CifradorClaves,
    private readonly eventos: EventEmitter2,
  ) {}

  async crear(admin: UsuarioActual, claveAdmin: string, datos: { usuario: string; nombre: string; rol: Rol }) {
    await this.confirmarAdministrador(admin, claveAdmin);
    const usuario = (datos.usuario ?? '').trim().toLowerCase();
    const nombre = (datos.nombre ?? '').trim().replace(/\s+/g, ' ').toUpperCase();
    if (!USUARIO_VALIDO.test(usuario)) throw new ReglaNegocioError('El usuario debe empezar con una letra y tener de 3 a 30 letras, números, punto o guion bajo');
    if (nombre.length < 5) throw new ReglaNegocioError('Escribe el nombre completo de la persona');
    if (!ROLES_DEL_PERSONAL.includes(datos.rol)) throw new ReglaNegocioError('Las cuentas de postulante se crean con el DNI en el registro');
    if (await this.usuarios.buscarPorUsuario(usuario)) throw new ConflictoError('Ese usuario ya existe');
    const claveTemporal = generarClaveTemporal();
    const creado = await this.usuarios.crear({ usuario, nombre, rol: datos.rol, claveCifrada: await this.cifrador.cifrar(claveTemporal), debeCambiarClave: true });
    this.auditar(admin.id, 'CREAR_CUENTA', creado.id, null, { usuario, nombre, rol: datos.rol });
    return { id: creado.id, usuario, nombre, rol: datos.rol, claveTemporal };
  }

  async restablecerClave(admin: UsuarioActual, claveAdmin: string, id: number) {
    await this.confirmarAdministrador(admin, claveAdmin);
    const cuenta = await this.buscarPersonal(id);
    if (cuenta.id === admin.id) throw new ReglaNegocioError('Cambia tu propia contraseña desde «Mi cuenta»');
    const claveTemporal = generarClaveTemporal();
    await this.usuarios.guardarClave(cuenta.id, await this.cifrador.cifrar(claveTemporal), true);
    this.auditar(admin.id, 'RESTABLECER_CLAVE', cuenta.id, null, { usuario: cuenta.usuario, metodo: 'CLAVE_TEMPORAL' });
    return { claveTemporal };
  }

  async cambiarEstado(admin: UsuarioActual, claveAdmin: string, id: number, activo: boolean) {
    await this.confirmarAdministrador(admin, claveAdmin);
    const cuenta = await this.usuarios.buscarPorId(id);
    if (!cuenta) throw new RecursoNoEncontradoError(`No existe el usuario ${id}`);
    if (!activo && cuenta.id === admin.id) throw new ReglaNegocioError('No puedes desactivar tu propia cuenta');
    if (!activo && cuenta.rol === Rol.ADMINISTRADOR && cuenta.activo && (await this.usuarios.contarAdministradoresActivos()) <= 1) {
      throw new ReglaNegocioError('Debe quedar al menos un administrador activo');
    }
    if (cuenta.activo !== activo) {
      await this.usuarios.guardarEstado(cuenta.id, activo);
      this.auditar(admin.id, activo ? 'ACTIVAR_CUENTA' : 'DESACTIVAR_CUENTA', cuenta.id, { activo: cuenta.activo }, { activo });
    }
    return { id: cuenta.id, usuario: cuenta.usuario, activo };
  }

  /** Confirma que quien opera es el administrador con su contraseña actual (acción sensible). */
  private async confirmarAdministrador(admin: UsuarioActual, clave: string): Promise<Usuario> {
    const cuenta = await this.usuarios.buscarPorId(admin.id);
    if (!cuenta || !cuenta.activo || cuenta.rol !== Rol.ADMINISTRADOR || !(await this.cifrador.comparar(clave ?? '', cuenta.claveCifrada))) {
      throw new ReglaNegocioError('Tu contraseña de administrador no es correcta');
    }
    return cuenta;
  }

  private async buscarPersonal(id: number): Promise<Usuario> {
    const cuenta = await this.usuarios.buscarPorId(id);
    if (!cuenta) throw new RecursoNoEncontradoError(`No existe el usuario ${id}`);
    if (cuenta.rol === Rol.POSTULANTE) throw new ReglaNegocioError('El postulante recupera su contraseña con el código que llega a su correo');
    return cuenta;
  }

  private auditar(usuarioId: number, accion: string, entidadId: number, valorAnterior: unknown, valorNuevo: unknown) {
    const operacion: OperacionAuditable = { usuarioId, accion, entidad: 'usuario', entidadId, valorAnterior, valorNuevo };
    this.eventos.emit(EVENTOS.OPERACION_AUDITABLE, operacion);
  }
}
