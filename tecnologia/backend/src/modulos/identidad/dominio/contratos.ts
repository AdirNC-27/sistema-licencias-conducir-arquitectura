import { Usuario } from './usuario';
import { Rol } from '../../../compartido/dominio/rol';

export interface RepositorioUsuarios {
  buscarPorUsuario(usuario: string): Promise<Usuario | null>;
  buscarPorId(id: number): Promise<Usuario | null>;
  listar(): Promise<Usuario[]>;
  crear(datos: { usuario: string; nombre: string; claveCifrada: string; rol: Rol; postulanteId?: number | null; debeCambiarClave?: boolean }): Promise<Usuario>;
  guardarRol(usuario: Usuario): Promise<void>;
  /** Guarda la clave cifrada; `temporal` obliga a cambiarla en el siguiente ingreso (RF16). */
  guardarClave(id: number, claveCifrada: string, temporal?: boolean): Promise<void>;
  guardarEstado(id: number, activo: boolean): Promise<void>;
  contarAdministradoresActivos(): Promise<number>;
}

export interface CifradorClaves {
  cifrar(clave: string): Promise<string>;
  comparar(clave: string, cifrada: string): Promise<boolean>;
}

export interface EmisorTokens {
  emitir(usuario: Usuario): string;
}

export const REPOSITORIO_USUARIOS = Symbol('RepositorioUsuarios');
export const CIFRADOR_CLAVES = Symbol('CifradorClaves');
export const EMISOR_TOKENS = Symbol('EmisorTokens');
