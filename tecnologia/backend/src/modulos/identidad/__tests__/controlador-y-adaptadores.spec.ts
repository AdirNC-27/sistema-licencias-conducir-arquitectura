import { JwtService } from '@nestjs/jwt';
import { Rol, UsuarioActual } from '../../../compartido/dominio/rol';
import {
  CifradorBcrypt,
  EmisorTokensJwt,
} from '../infraestructura/adaptadores';
import { IdentidadController } from '../presentacion/identidad.controller';

/** RF01 · RF16 · ADR-004: el controlador solo traduce HTTP; los adaptadores cifran claves y firman tokens. */
const admin: UsuarioActual = {
  id: 1,
  usuario: 'admin',
  rol: Rol.ADMINISTRADOR,
  postulanteId: null,
};

describe('Identidad · controlador (RF01, RF16)', () => {
  const crear = () => {
    const iniciarSesion = { ejecutar: jest.fn(async () => ({ token: 't' })) };
    const cambiarRol = {
      ejecutar: jest.fn(async () => ({ id: 5, rol: Rol.SUPERVISOR })),
    };
    const usuarios = {
      listar: jest.fn(async () => [
        {
          id: 2,
          usuario: 'gestor',
          nombre: 'Carlos Mendoza',
          rol: Rol.GESTOR,
          activo: true,
          claveCifrada: 'hash',
          postulanteId: null,
        },
      ]),
    };
    return {
      iniciarSesion,
      cambiarRol,
      usuarios,
      controlador: new IdentidadController(
        iniciarSesion as never,
        cambiarRol as never,
        {} as never,
        usuarios as never,
      ),
    };
  };

  it('login delega en el caso de uso con usuario y clave', async () => {
    const { iniciarSesion, controlador } = crear();
    await expect(
      controlador.login({ usuario: 'gestor', clave: 'demo123' }),
    ).resolves.toEqual({ token: 't' });
    expect(iniciarSesion.ejecutar).toHaveBeenCalledWith('gestor', 'demo123');
  });

  it('auth/yo devuelve el usuario del token', () => {
    expect(crear().controlador.yo(admin)).toBe(admin);
  });

  it('la lista de cuentas nunca expone la clave cifrada', async () => {
    const cuentas = await crear().controlador.listar();
    expect(cuentas).toEqual([
      {
        id: 2,
        usuario: 'gestor',
        nombre: 'Carlos Mendoza',
        rol: Rol.GESTOR,
        activo: true,
      },
    ]);
    expect(JSON.stringify(cuentas)).not.toContain('hash');
  });

  it('cambiar rol delega con el administrador que lo hace (queda auditado)', async () => {
    const { cambiarRol, controlador } = crear();
    await controlador.cambiar(5, { rol: Rol.SUPERVISOR }, admin);
    expect(cambiarRol.ejecutar).toHaveBeenCalledWith(5, Rol.SUPERVISOR, admin);
  });
});

describe('Identidad · adaptadores de infraestructura', () => {
  it('bcrypt cifra la clave y luego la reconoce; una clave distinta no coincide', async () => {
    const cifrador = new CifradorBcrypt();
    const cifrada = await cifrador.cifrar('demo123');
    expect(cifrada).not.toBe('demo123');
    await expect(cifrador.comparar('demo123', cifrada)).resolves.toBe(true);
    await expect(cifrador.comparar('otra-clave', cifrada)).resolves.toBe(false);
  });

  it('el token JWT lleva id, usuario, rol, postulante y nombre', () => {
    const jwt = new JwtService({ secret: 'secreto-de-pruebas' });
    const token = new EmisorTokensJwt(jwt).emitir({
      id: 7,
      usuario: '45892014',
      rol: Rol.POSTULANTE,
      postulanteId: 3,
      nombre: 'Juan',
    } as never);
    expect(jwt.verify(token)).toEqual(
      expect.objectContaining({
        sub: 7,
        usuario: '45892014',
        rol: Rol.POSTULANTE,
        postulanteId: 3,
        nombre: 'Juan',
      }),
    );
  });

  it('el token marca la clave temporal solo cuando la cuenta la tiene (RF16)', () => {
    const jwt = new JwtService({ secret: 'secreto-de-pruebas' });
    const emisor = new EmisorTokensJwt(jwt);
    const conTemporal = jwt.verify<{ cambiarClave?: boolean }>(emisor.emitir({ id: 8, usuario: 'mquispe', rol: Rol.GESTOR, postulanteId: null, debeCambiarClave: true } as never));
    const sinTemporal = jwt.verify<{ cambiarClave?: boolean }>(emisor.emitir({ id: 2, usuario: 'gestor', rol: Rol.GESTOR, postulanteId: null, debeCambiarClave: false } as never));
    expect(conTemporal.cambiarClave).toBe(true);
    expect(sinTemporal.cambiarClave).toBeUndefined();
  });

  it('las operaciones de cuentas del personal delegan con el administrador y su contraseña (RF16)', async () => {
    const personal = { crear: jest.fn(async () => ({})), restablecerClave: jest.fn(async () => ({})), cambiarEstado: jest.fn(async () => ({})) };
    const controlador = new IdentidadController({} as never, {} as never, personal as never, {} as never);
    await controlador.crearCuenta({ usuario: 'mquispe', nombre: 'María Quispe', rol: Rol.GESTOR, claveAdmin: 'demo123' }, admin);
    expect(personal.crear).toHaveBeenCalledWith(admin, 'demo123', { usuario: 'mquispe', nombre: 'María Quispe', rol: Rol.GESTOR });
    await controlador.restablecer(5, { claveAdmin: 'demo123' }, admin);
    expect(personal.restablecerClave).toHaveBeenCalledWith(admin, 'demo123', 5);
    await controlador.estado(5, { activo: false, claveAdmin: 'demo123' }, admin);
    expect(personal.cambiarEstado).toHaveBeenCalledWith(admin, 'demo123', 5, false);
  });
});
