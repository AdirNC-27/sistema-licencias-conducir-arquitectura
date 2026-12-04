import { Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { randomInt } from 'node:crypto';
import { ReglaNegocioError } from '../../../compartido/dominio/errores';
import { Rol } from '../../../compartido/dominio/rol';
import {
  ClaveCambiada,
  CodigoRecuperacion as EventoCodigo,
  EVENTOS,
  OperacionAuditable,
} from '../../../compartido/eventos/eventos';
import {
  CIFRADOR_CLAVES,
  CifradorClaves,
  REPOSITORIO_USUARIOS,
  RepositorioUsuarios,
} from '../../identidad/dominio/contratos';
import { MINUTOS_VIGENCIA } from '../dominio/codigo-recuperacion';
import { REPOSITORIO_CODIGOS, RepositorioCodigos } from '../dominio/contratos';
import { validarClaveNueva } from './mi-cuenta.use-case';

/** Misma respuesta exista o no la cuenta: así no se revela qué DNI están registrados. */
export const MENSAJE_SOLICITUD =
  'Si el DNI tiene una cuenta, enviamos un código de 6 dígitos a su correo. Vence en 15 minutos.';
const CODIGO_INVALIDO = 'El código no es válido o ya venció. Pide uno nuevo.';

/**
 * RF28 · Recuperar la contraseña por correo (solo postulantes: el personal la pide al administrador).
 * El código es de 6 dígitos, se guarda cifrado, vence en 15 minutos, admite 5 intentos y sirve una vez.
 */
@Injectable()
export class RecuperarClaveUseCase {
  constructor(
    @Inject(REPOSITORIO_USUARIOS)
    private readonly usuarios: RepositorioUsuarios,
    @Inject(REPOSITORIO_CODIGOS) private readonly codigos: RepositorioCodigos,
    @Inject(CIFRADOR_CLAVES) private readonly cifrador: CifradorClaves,
    private readonly eventos: EventEmitter2,
  ) {}

  /** Se reemplaza en las pruebas para simular el paso del tiempo. */
  reloj: () => Date = () => new Date();

  async solicitar(dni: string) {
    const usuario = await this.usuarios.buscarPorUsuario((dni ?? '').trim());
    if (
      !usuario ||
      !usuario.activo ||
      usuario.rol !== Rol.POSTULANTE ||
      !usuario.postulanteId
    )
      return { mensaje: MENSAJE_SOLICITUD };
    const ahora = this.reloj();
    const ultimo = await this.codigos.ultimo(usuario.id);
    if (ultimo?.vigente(ahora) && ultimo.recienEnviado(ahora))
      return { mensaje: MENSAJE_SOLICITUD };
    const codigo = String(randomInt(0, 1_000_000)).padStart(6, '0');
    await this.codigos.crear(
      usuario.id,
      await this.cifrador.cifrar(codigo),
      new Date(ahora.getTime() + MINUTOS_VIGENCIA * 60_000),
    );
    const evento: EventoCodigo = {
      postulanteId: usuario.postulanteId,
      codigo,
      minutos: MINUTOS_VIGENCIA,
    };
    this.eventos.emit(EVENTOS.CODIGO_RECUPERACION, evento);
    return { mensaje: MENSAJE_SOLICITUD };
  }

  async confirmar(dni: string, codigo: string, claveNueva: string) {
    validarClaveNueva(claveNueva);
    const usuario = await this.usuarios.buscarPorUsuario((dni ?? '').trim());
    if (!usuario || usuario.rol !== Rol.POSTULANTE || !usuario.postulanteId)
      throw new ReglaNegocioError(CODIGO_INVALIDO);
    const ultimo = await this.codigos.ultimo(usuario.id);
    if (!ultimo || !ultimo.vigente(this.reloj()))
      throw new ReglaNegocioError(CODIGO_INVALIDO);
    if (
      !(await this.cifrador.comparar(
        (codigo ?? '').trim(),
        ultimo.codigoCifrado,
      ))
    ) {
      await this.codigos.sumarIntento(ultimo.id);
      throw new ReglaNegocioError(CODIGO_INVALIDO);
    }
    await this.codigos.marcarUsado(ultimo.id);
    await this.usuarios.guardarClave(
      usuario.id,
      await this.cifrador.cifrar(claveNueva),
    );
    const operacion: OperacionAuditable = {
      usuarioId: usuario.id,
      accion: 'CAMBIAR_CLAVE',
      entidad: 'usuario',
      entidadId: usuario.id,
      valorAnterior: null,
      valorNuevo: { metodo: 'RECUPERACION_POR_CORREO' },
    };
    this.eventos.emit(EVENTOS.OPERACION_AUDITABLE, operacion);
    const aviso: ClaveCambiada = {
      postulanteId: usuario.postulanteId,
      porRecuperacion: true,
    };
    this.eventos.emit(EVENTOS.CLAVE_CAMBIADA, aviso);
    return { mensaje: 'Contraseña actualizada. Ya puedes iniciar sesión.' };
  }
}
