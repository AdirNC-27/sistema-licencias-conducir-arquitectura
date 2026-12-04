import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ROUTE_ARGS_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { Rol, UsuarioActual } from '../dominio/rol';
import { CLAVE_PUBLICO, CLAVE_ROLES, Publico, Roles, Usuario, CLAVE_CON_CLAVE_TEMPORAL } from '../seguridad/decoradores';
import { GuardaJwt, GuardaRoles } from '../seguridad/guardas';
import { JwtStrategy } from '../seguridad/jwt.strategy';

/** EQ-01 · ADR-004: token JWT obligatorio salvo en @Publico(), y rol permitido por @Roles(). */
const gestor: UsuarioActual = {
  id: 2,
  usuario: 'gestor',
  rol: Rol.GESTOR,
  postulanteId: null,
  nombre: 'Carlos Mendoza',
};

function contexto(usuario?: UsuarioActual): ExecutionContext {
  return {
    getHandler: () => function manejador() {},
    getClass: () => class Controlador {},
    switchToHttp: () => ({ getRequest: () => ({ user: usuario }) }),
  } as unknown as ExecutionContext;
}

function reflector(valores: Record<string, unknown>): Reflector {
  return {
    getAllAndOverride: jest.fn((clave: string) => valores[clave]),
  } as unknown as Reflector;
}

describe('Seguridad · GuardaJwt (EQ-01)', () => {
  afterEach(() => jest.restoreAllMocks());

  it('deja pasar sin token los endpoints marcados con @Publico()', () => {
    const padre = jest.spyOn(AuthGuard('jwt').prototype, 'canActivate');
    const guarda = new GuardaJwt(reflector({ [CLAVE_PUBLICO]: true }));
    expect(guarda.canActivate(contexto())).toBe(true);
    expect(padre).not.toHaveBeenCalled();
  });

  it('en los demás endpoints exige el token con la estrategia JWT de Passport', () => {
    const padre = jest
      .spyOn(AuthGuard('jwt').prototype, 'canActivate')
      .mockReturnValue(false);
    const guarda = new GuardaJwt(reflector({}));
    expect(guarda.canActivate(contexto())).toBe(false);
    expect(padre).toHaveBeenCalledTimes(1);
  });
});

describe('Seguridad · GuardaRoles (EQ-01)', () => {
  it('sin @Roles() cualquier usuario con sesión puede continuar (la privacidad la controla el caso de uso)', () => {
    expect(new GuardaRoles(reflector({})).canActivate(contexto(gestor))).toBe(
      true,
    );
    expect(
      new GuardaRoles(reflector({ [CLAVE_ROLES]: [] })).canActivate(
        contexto(gestor),
      ),
    ).toBe(true);
  });

  it('permite el rol incluido en @Roles()', () => {
    expect(
      new GuardaRoles(
        reflector({ [CLAVE_ROLES]: [Rol.GESTOR, Rol.SUPERVISOR] }),
      ).canActivate(contexto(gestor)),
    ).toBe(true);
  });

  it('responde 403 si el rol no está permitido o no hay usuario en la petición', () => {
    const guarda = new GuardaRoles(
      reflector({ [CLAVE_ROLES]: [Rol.ADMINISTRADOR] }),
    );
    expect(() => guarda.canActivate(contexto(gestor))).toThrow(
      ForbiddenException,
    );
    expect(() => guarda.canActivate(contexto(undefined))).toThrow(
      'Su rol no tiene permiso para esta operación',
    );
  });
});

describe('Seguridad · JwtStrategy', () => {
  it('exige el secreto en la configuración', () => {
    // ConfigService también lee las variables de entorno: en la CI JWT_SECRETO existe, así que se quita durante la prueba
    const secreto = process.env.JWT_SECRETO;
    delete process.env.JWT_SECRETO;
    try {
      expect(() => new JwtStrategy(new ConfigService({}))).toThrow();
    } finally {
      if (secreto !== undefined) process.env.JWT_SECRETO = secreto;
    }
  });

  it('convierte la carga del token en el usuario actual', () => {
    const estrategia = new JwtStrategy(
      new ConfigService({ JWT_SECRETO: 'secreto-de-pruebas' }),
    );
    expect(
      estrategia.validate({
        sub: 7,
        usuario: '45892014',
        rol: Rol.POSTULANTE,
        postulanteId: 3,
        nombre: 'Juan',
      }),
    ).toEqual({
      id: 7,
      usuario: '45892014',
      rol: Rol.POSTULANTE,
      postulanteId: 3,
      nombre: 'Juan',
      debeCambiarClave: false,
    });
  });
});

describe('Seguridad · decoradores', () => {
  it('@Roles() y @Publico() guardan sus metadatos en el manejador', () => {
    class Controlador {
      @Roles(Rol.GESTOR, Rol.SUPERVISOR) revisar() {}
      @Publico() abierto() {}
    }
    expect(
      Reflect.getMetadata(CLAVE_ROLES, Controlador.prototype.revisar),
    ).toEqual([Rol.GESTOR, Rol.SUPERVISOR]);
    expect(
      Reflect.getMetadata(CLAVE_PUBLICO, Controlador.prototype.abierto),
    ).toBe(true);
  });

  it('@Usuario() entrega el usuario que dejó la guarda en la petición', () => {
    class Controlador {
      yo(@Usuario() usuario: UsuarioActual) {
        return usuario;
      }
    }
    const argumentos = Reflect.getMetadata(
      ROUTE_ARGS_METADATA,
      Controlador,
      'yo',
    ) as Record<
      string,
      { factory: (d: unknown, c: ExecutionContext) => unknown }
    >;
    const { factory } = Object.values(argumentos)[0];
    expect(factory(undefined, contexto(gestor))).toBe(gestor);
  });
});

describe('Seguridad · clave temporal (RF16)', () => {
  const temporal: UsuarioActual = { ...gestor, debeCambiarClave: true };

  it('con clave temporal solo permite las operaciones marcadas para cambiarla', () => {
    expect(() => new GuardaRoles(reflector({})).canActivate(contexto(temporal))).toThrow('Debes cambiar tu contraseña temporal');
    expect(new GuardaRoles(reflector({ [CLAVE_CON_CLAVE_TEMPORAL]: true })).canActivate(contexto(temporal))).toBe(true);
  });

  it('el token con cambiarClave se convierte en debeCambiarClave', () => {
    const estrategia = new JwtStrategy(new ConfigService({ JWT_SECRETO: 'secreto-de-pruebas' }));
    expect(estrategia.validate({ sub: 9, usuario: 'mquispe', rol: Rol.GESTOR, postulanteId: null, cambiarClave: true })).toMatchObject({ id: 9, debeCambiarClave: true });
  });
});
