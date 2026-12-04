import { EventEmitter2 } from '@nestjs/event-emitter';
import { ConflictoError, RecursoNoEncontradoError, ReglaNegocioError } from '../../../compartido/dominio/errores';
import { Rol, UsuarioActual } from '../../../compartido/dominio/rol';
import { EVENTOS } from '../../../compartido/eventos/eventos';
import { CambiarRolUseCase } from '../aplicacion/cambiar-rol.use-case';
import { generarClaveTemporal, GestionarPersonalUseCase } from '../aplicacion/gestionar-personal.use-case';
import { RepositorioUsuarios } from '../dominio/contratos';
import { Usuario } from '../dominio/usuario';

const cifrador = { cifrar: async (c: string) => `cifrada:${c}`, comparar: async (c: string, h: string) => h === `cifrada:${c}` };
const admin: UsuarioActual = { id: 1, usuario: 'admin', rol: Rol.ADMINISTRADOR, postulanteId: null };

function entorno() {
  let filas = [
    new Usuario(1, 'admin', 'ADMIN', 'cifrada:demo123', Rol.ADMINISTRADOR),
    new Usuario(2, 'gestor', 'ROSA MENDOZA', 'cifrada:demo123', Rol.GESTOR),
    new Usuario(3, '45892014', 'JUAN', 'cifrada:demo123', Rol.POSTULANTE, 10),
  ];
  const repo: RepositorioUsuarios = {
    buscarPorUsuario: async (u) => filas.find((f) => f.usuario === u) ?? null,
    buscarPorId: async (id) => filas.find((f) => f.id === id) ?? null,
    listar: async () => filas,
    crear: async (d) => {
      const nuevo = new Usuario(filas.length + 1, d.usuario, d.nombre, d.claveCifrada, d.rol, null, true, d.debeCambiarClave ?? false);
      filas.push(nuevo);
      return nuevo;
    },
    guardarRol: async (u) => void (filas = filas.map((f) => (f.id === u.id ? u : f))),
    guardarClave: async (id, clave, temporal = false) =>
      void (filas = filas.map((f) => (f.id === id ? new Usuario(f.id, f.usuario, f.nombre, clave, f.rol, f.postulanteId, f.activo, temporal) : f))),
    guardarEstado: async (id, activo) =>
      void (filas = filas.map((f) => (f.id === id ? new Usuario(f.id, f.usuario, f.nombre, f.claveCifrada, f.rol, f.postulanteId, activo, f.debeCambiarClave) : f))),
    contarAdministradoresActivos: async () => filas.filter((f) => f.rol === Rol.ADMINISTRADOR && f.activo).length,
  };
  const eventos = new EventEmitter2();
  const auditoria: Record<string, unknown>[] = [];
  eventos.on(EVENTOS.OPERACION_AUDITABLE, (o: Record<string, unknown>) => auditoria.push(o));
  return { repo, auditoria, uso: new GestionarPersonalUseCase(repo, cifrador, eventos), rol: new CambiarRolUseCase(repo, eventos), fila: (id: number) => filas.find((f) => f.id === id)! };
}

describe('Cuentas del personal (RF16)', () => {
  it('genera claves temporales legibles y distintas', () => {
    const a = generarClaveTemporal();
    expect(a).toMatch(/^[A-HJ-NP-Za-km-z2-9]{4}-[A-HJ-NP-Za-km-z2-9]{4}-[A-HJ-NP-Za-km-z2-9]{4}$/);
    expect(generarClaveTemporal()).not.toBe(a);
  });

  it('crea la cuenta con clave temporal, normaliza los datos y audita sin la clave', async () => {
    const { uso, fila, auditoria } = entorno();
    const r = await uso.crear(admin, 'demo123', { usuario: ' MQuispe ', nombre: ' maría  quispe rojas ', rol: Rol.EVALUADOR });
    expect(r).toEqual({ id: 4, usuario: 'mquispe', nombre: 'MARÍA QUISPE ROJAS', rol: Rol.EVALUADOR, claveTemporal: expect.any(String) });
    expect(fila(4).claveCifrada).toBe(`cifrada:${r.claveTemporal}`);
    expect(fila(4).debeCambiarClave).toBe(true);
    expect(auditoria).toEqual([expect.objectContaining({ accion: 'CREAR_CUENTA', usuarioId: 1, entidadId: 4 })]);
    expect(JSON.stringify(auditoria)).not.toContain(r.claveTemporal);
  });

  it('pide la contraseña del administrador y valida usuario, nombre, rol y duplicados', async () => {
    const { uso } = entorno();
    const datos = { usuario: 'mquispe', nombre: 'MARÍA QUISPE', rol: Rol.GESTOR };
    await expect(uso.crear(admin, 'mala', datos)).rejects.toThrow('contraseña de administrador');
    await expect(uso.crear({ ...admin, id: 2 }, 'demo123', datos)).rejects.toThrow('contraseña de administrador');
    await expect(uso.crear(admin, 'demo123', { ...datos, usuario: '45892015' })).rejects.toBeInstanceOf(ReglaNegocioError);
    await expect(uso.crear(admin, 'demo123', { ...datos, nombre: 'Ana' })).rejects.toBeInstanceOf(ReglaNegocioError);
    await expect(uso.crear(admin, 'demo123', { ...datos, rol: Rol.POSTULANTE })).rejects.toBeInstanceOf(ReglaNegocioError);
    await expect(uso.crear(admin, 'demo123', { ...datos, usuario: 'gestor' })).rejects.toBeInstanceOf(ConflictoError);
  });

  it('restablece la clave del personal con una temporal, pero no la propia ni la de un postulante', async () => {
    const { uso, fila, auditoria } = entorno();
    const { claveTemporal } = await uso.restablecerClave(admin, 'demo123', 2);
    expect(fila(2).claveCifrada).toBe(`cifrada:${claveTemporal}`);
    expect(fila(2).debeCambiarClave).toBe(true);
    expect(auditoria.at(-1)).toMatchObject({ accion: 'RESTABLECER_CLAVE', valorNuevo: { usuario: 'gestor', metodo: 'CLAVE_TEMPORAL' } });
    await expect(uso.restablecerClave(admin, 'demo123', 1)).rejects.toThrow('Mi cuenta');
    await expect(uso.restablecerClave(admin, 'demo123', 3)).rejects.toThrow('correo');
    await expect(uso.restablecerClave(admin, 'demo123', 99)).rejects.toBeInstanceOf(RecursoNoEncontradoError);
  });

  it('desactiva y reactiva cuentas sin borrarlas; protege la propia y al último administrador', async () => {
    const { uso, fila, auditoria } = entorno();
    expect(await uso.cambiarEstado(admin, 'demo123', 2, false)).toEqual({ id: 2, usuario: 'gestor', activo: false });
    expect(fila(2).activo).toBe(false);
    await uso.cambiarEstado(admin, 'demo123', 2, false);
    expect(auditoria.filter((a) => a.accion === 'DESACTIVAR_CUENTA')).toHaveLength(1);
    await uso.cambiarEstado(admin, 'demo123', 2, true);
    expect(fila(2).activo).toBe(true);
    await expect(uso.cambiarEstado(admin, 'demo123', 1, false)).rejects.toThrow('tu propia cuenta');
    const otro = await uso.crear(admin, 'demo123', { usuario: 'admin2', nombre: 'SEGUNDO ADMIN', rol: Rol.ADMINISTRADOR });
    await uso.cambiarEstado(admin, 'demo123', otro.id, false);
    await expect(uso.cambiarEstado({ ...admin, id: otro.id }, 'demo123', 1, false)).rejects.toThrow('contraseña de administrador');
    await expect(uso.cambiarEstado(admin, 'demo123', 99, false)).rejects.toBeInstanceOf(RecursoNoEncontradoError);
  });

  it('no deja quitar el rol al último administrador activo', async () => {
    const { rol } = entorno();
    await expect(rol.ejecutar(1, Rol.GESTOR, admin)).rejects.toThrow('al menos un administrador');
    expect(await rol.ejecutar(2, Rol.SUPERVISOR, admin)).toEqual({ id: 2, usuario: 'gestor', rol: Rol.SUPERVISOR });
  });
});
