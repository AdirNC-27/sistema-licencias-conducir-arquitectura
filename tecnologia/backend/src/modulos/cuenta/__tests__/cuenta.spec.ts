import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  AccesoDenegadoError,
  RecursoNoEncontradoError,
  ReglaNegocioError,
} from '../../../compartido/dominio/errores';
import { Rol, UsuarioActual } from '../../../compartido/dominio/rol';
import { EVENTOS } from '../../../compartido/eventos/eventos';
import { Usuario } from '../../identidad/dominio/usuario';
import { Postulante } from '../../postulantes/dominio/postulante';
import { MiCuentaUseCase } from '../aplicacion/mi-cuenta.use-case';
import {
  MENSAJE_SOLICITUD,
  RecuperarClaveUseCase,
} from '../aplicacion/recuperar-clave.use-case';
import {
  CodigoRecuperacion,
  INTENTOS_MAXIMOS,
} from '../dominio/codigo-recuperacion';
import { RepositorioCodigos } from '../dominio/contratos';

const cifrador = {
  cifrar: async (c: string) => `cifrada:${c}`,
  comparar: async (c: string, h: string) => h === `cifrada:${c}`,
};

function entorno() {
  const usuarios = [
    new Usuario(
      1,
      '45892014',
      'JUAN QUISPE',
      'cifrada:demo123',
      Rol.POSTULANTE,
      10,
    ),
    new Usuario(2, 'gestor', 'ROSA MENDOZA', 'cifrada:demo123', Rol.GESTOR),
    new Usuario(
      3,
      '70123456',
      'ANA',
      'cifrada:demo123',
      Rol.POSTULANTE,
      11,
      false,
    ),
  ];
  const claves = new Map<number, string>();
  const repoUsuarios = {
    buscarPorUsuario: async (u: string) =>
      usuarios.find((x) => x.usuario === u) ?? null,
    buscarPorId: async (id: number) =>
      usuarios.find((x) => x.id === id) ?? null,
    listar: async () => usuarios,
    crear: async () => usuarios[0],
    guardarRol: async () => undefined,
    guardarClave: jest.fn(
      async (id: number, c: string) => void claves.set(id, c),
    ),
    guardarEstado: async () => undefined,
    contarAdministradoresActivos: async () => 1,
  };
  const postulantes = [
    new Postulante(10, '45892014', 'JUAN', 'QUISPE', 'j@c.pe', '987654321'),
  ];
  const repoPostulantes = {
    existeDni: async () => true,
    crear: async () => postulantes[0],
    buscarPorId: async (id: number) =>
      postulantes.find((p) => p.id === id) ?? null,
    buscarVarios: async () => postulantes,
    actualizarContacto: jest.fn(async () => undefined),
  };
  let filas: CodigoRecuperacion[] = [];
  const codigos: RepositorioCodigos & { filas: () => CodigoRecuperacion[] } = {
    crear: async (usuarioId, codigoCifrado, expiraEn) => {
      filas = filas.map((f) =>
        f.usuarioId === usuarioId
          ? new CodigoRecuperacion(
              f.id,
              f.usuarioId,
              f.codigoCifrado,
              f.expiraEn,
              f.intentos,
              true,
              f.creadoEn,
            )
          : f,
      );
      filas.push(
        new CodigoRecuperacion(
          filas.length + 1,
          usuarioId,
          codigoCifrado,
          expiraEn,
          0,
          false,
          ahora,
        ),
      );
    },
    ultimo: async (usuarioId) =>
      [...filas].reverse().find((f) => f.usuarioId === usuarioId) ?? null,
    sumarIntento: async (id) =>
      void (filas = filas.map((f) =>
        f.id === id
          ? new CodigoRecuperacion(
              f.id,
              f.usuarioId,
              f.codigoCifrado,
              f.expiraEn,
              f.intentos + 1,
              f.usado,
              f.creadoEn,
            )
          : f,
      )),
    marcarUsado: async (id) =>
      void (filas = filas.map((f) =>
        f.id === id
          ? new CodigoRecuperacion(
              f.id,
              f.usuarioId,
              f.codigoCifrado,
              f.expiraEn,
              f.intentos,
              true,
              f.creadoEn,
            )
          : f,
      )),
    filas: () => filas,
  };
  let ahora = new Date('2026-12-05T10:00:00Z');
  const eventos = new EventEmitter2();
  const emitidos: { nombre: string; datos: Record<string, unknown> }[] = [];
  eventos.onAny((nombre, datos) =>
    emitidos.push({ nombre: String(nombre), datos }),
  );
  const cuenta = new MiCuentaUseCase(
    repoUsuarios,
    repoPostulantes,
    cifrador,
    { emitir: (u: Usuario) => `token-${u.usuario}-${String(u.debeCambiarClave)}` },
    eventos,
  );
  const recuperacion = new RecuperarClaveUseCase(
    repoUsuarios,
    codigos,
    cifrador,
    eventos,
  );
  recuperacion.reloj = () => ahora;
  const avanzar = (minutos: number) =>
    (ahora = new Date(ahora.getTime() + minutos * 60_000));
  const codigoEnviado = () =>
    [...emitidos]
      .reverse()
      .find((e) => e.nombre === EVENTOS.CODIGO_RECUPERACION)?.datos
      .codigo as string;
  return {
    cuenta,
    recuperacion,
    repoUsuarios,
    repoPostulantes,
    claves,
    codigos,
    emitidos,
    avanzar,
    codigoEnviado,
  };
}

const postulante: UsuarioActual = {
  id: 1,
  usuario: '45892014',
  rol: Rol.POSTULANTE,
  postulanteId: 10,
};
const gestor: UsuarioActual = {
  id: 2,
  usuario: 'gestor',
  rol: Rol.GESTOR,
  postulanteId: null,
};

describe('Mi cuenta (RF28)', () => {
  it('muestra los datos de RENIEC y el contacto del postulante; al personal, solo su cuenta', async () => {
    const { cuenta } = entorno();
    expect(await cuenta.consultar(postulante)).toEqual({
      usuario: '45892014',
      nombre: 'JUAN QUISPE',
      rol: Rol.POSTULANTE,
      debeCambiarClave: false,
      postulante: {
        dni: '45892014',
        nombres: 'JUAN',
        apellidos: 'QUISPE',
        correo: 'j@c.pe',
        celular: '987654321',
      },
    });
    expect((await cuenta.consultar(gestor)).postulante).toBeNull();
    await expect(
      cuenta.consultar({ ...gestor, id: 99 }),
    ).rejects.toBeInstanceOf(RecursoNoEncontradoError);
  });

  it('actualiza el correo y el celular, y lo deja en la auditoría', async () => {
    const { cuenta, repoPostulantes, emitidos } = entorno();
    expect(
      await cuenta.actualizarContacto(
        postulante,
        ' Nuevo@Correo.PE ',
        '912345678',
      ),
    ).toEqual({ correo: 'nuevo@correo.pe', celular: '912345678' });
    expect(repoPostulantes.actualizarContacto).toHaveBeenCalledWith(
      10,
      'nuevo@correo.pe',
      '912345678',
    );
    expect(emitidos).toContainEqual({
      nombre: EVENTOS.OPERACION_AUDITABLE,
      datos: expect.objectContaining({
        accion: 'ACTUALIZAR_CONTACTO',
        valorAnterior: { correo: 'j@c.pe', celular: '987654321' },
      }),
    });
  });

  it('rechaza un celular inválido, al personal y a un postulante inexistente', async () => {
    const { cuenta } = entorno();
    await expect(
      cuenta.actualizarContacto(postulante, 'a@b.pe', '812345678'),
    ).rejects.toBeInstanceOf(ReglaNegocioError);
    await expect(
      cuenta.actualizarContacto(gestor, 'a@b.pe', '912345678'),
    ).rejects.toBeInstanceOf(AccesoDenegadoError);
    await expect(
      cuenta.actualizarContacto(
        { ...postulante, postulanteId: 99 },
        'a@b.pe',
        '912345678',
      ),
    ).rejects.toBeInstanceOf(RecursoNoEncontradoError);
  });

  it('cambia la contraseña solo con la actual correcta; la clave nunca va a la auditoría', async () => {
    const { cuenta, claves, emitidos } = entorno();
    await expect(
      cuenta.cambiarClave(postulante, 'otra', 'NuevaClave2026'),
    ).rejects.toThrow('La contraseña actual no es correcta');
    await expect(
      cuenta.cambiarClave(postulante, 'demo123', 'corta'),
    ).rejects.toThrow('al menos 8');
    await expect(
      cuenta.cambiarClave(gestor, 'demo123', 'demo123'),
    ).rejects.toThrow('al menos 8');
    expect(
      await cuenta.cambiarClave(postulante, 'demo123', 'NuevaClave2026'),
    ).toEqual({ mensaje: 'Contraseña actualizada', token: 'token-45892014-false' });
    expect(claves.get(1)).toBe('cifrada:NuevaClave2026');
    expect(JSON.stringify(emitidos)).not.toContain('NuevaClave2026');
    expect(emitidos).toContainEqual({
      nombre: EVENTOS.CLAVE_CAMBIADA,
      datos: { postulanteId: 10, porRecuperacion: false },
    });
    await cuenta.cambiarClave(gestor, 'demo123', 'GestorSeguro1');
    expect(
      emitidos.filter((e) => e.nombre === EVENTOS.CLAVE_CAMBIADA),
    ).toHaveLength(1);
    await expect(
      cuenta.cambiarClave({ ...gestor, id: 99 }, 'demo123', 'GestorSeguro1'),
    ).rejects.toBeInstanceOf(RecursoNoEncontradoError);
  });

  it('no permite repetir la misma contraseña', async () => {
    const { cuenta } = entorno();
    await expect(
      cuenta.cambiarClave(postulante, 'demo1234', 'demo1234'),
    ).rejects.toBeInstanceOf(ReglaNegocioError);
  });
});

describe('Recuperar la contraseña por correo (RF28)', () => {
  it('responde lo mismo exista o no la cuenta, y solo envía código a postulantes activos', async () => {
    const { recuperacion, emitidos } = entorno();
    for (const dni of ['45892014', '99999999', 'gestor', '70123456']) {
      expect(await recuperacion.solicitar(dni)).toEqual({
        mensaje: MENSAJE_SOLICITUD,
      });
    }
    const enviados = emitidos.filter(
      (e) => e.nombre === EVENTOS.CODIGO_RECUPERACION,
    );
    expect(enviados).toHaveLength(1);
    expect(enviados[0].datos).toEqual({
      postulanteId: 10,
      codigo: expect.stringMatching(/^\d{6}$/),
      minutos: 15,
    });
  });

  it('guarda el código cifrado y no reenvía antes de un minuto', async () => {
    const { recuperacion, codigos, emitidos, avanzar, codigoEnviado } =
      entorno();
    await recuperacion.solicitar('45892014');
    expect(codigos.filas()[0].codigoCifrado).toBe(`cifrada:${codigoEnviado()}`);
    await recuperacion.solicitar('45892014');
    expect(
      emitidos.filter((e) => e.nombre === EVENTOS.CODIGO_RECUPERACION),
    ).toHaveLength(1);
    avanzar(2);
    await recuperacion.solicitar('45892014');
    expect(
      emitidos.filter((e) => e.nombre === EVENTOS.CODIGO_RECUPERACION),
    ).toHaveLength(2);
    expect(codigos.filas()[0].usado).toBe(true);
  });

  it('con el código correcto cambia la contraseña una sola vez y avisa al titular', async () => {
    const { recuperacion, claves, emitidos, codigoEnviado } = entorno();
    await recuperacion.solicitar('45892014');
    const codigo = codigoEnviado();
    expect(
      await recuperacion.confirmar('45892014', codigo, 'Recuperada2026'),
    ).toEqual({ mensaje: expect.stringContaining('Ya puedes iniciar sesión') });
    expect(claves.get(1)).toBe('cifrada:Recuperada2026');
    expect(emitidos).toContainEqual({
      nombre: EVENTOS.CLAVE_CAMBIADA,
      datos: { postulanteId: 10, porRecuperacion: true },
    });
    expect(emitidos).toContainEqual({
      nombre: EVENTOS.OPERACION_AUDITABLE,
      datos: expect.objectContaining({
        valorNuevo: { metodo: 'RECUPERACION_POR_CORREO' },
      }),
    });
    await expect(
      recuperacion.confirmar('45892014', codigo, 'OtraClave2026'),
    ).rejects.toThrow('no es válido o ya venció');
  });

  it('rechaza el código vencido, el ajeno y bloquea tras 5 intentos fallidos', async () => {
    const vencido = entorno();
    await vencido.recuperacion.solicitar('45892014');
    vencido.avanzar(16);
    await expect(
      vencido.recuperacion.confirmar(
        '45892014',
        vencido.codigoEnviado(),
        'Recuperada2026',
      ),
    ).rejects.toBeInstanceOf(ReglaNegocioError);

    const { recuperacion, codigoEnviado } = entorno();
    await expect(
      recuperacion.confirmar('45892014', '123456', 'Recuperada2026'),
    ).rejects.toBeInstanceOf(ReglaNegocioError);
    await expect(
      recuperacion.confirmar('gestor', '123456', 'Recuperada2026'),
    ).rejects.toBeInstanceOf(ReglaNegocioError);
    await expect(
      recuperacion.confirmar('45892014', '123456', 'corta'),
    ).rejects.toThrow('al menos 8');
    await recuperacion.solicitar('45892014');
    const correcto = codigoEnviado();
    const errado = correcto === '000000' ? '000001' : '000000';
    for (let i = 0; i < INTENTOS_MAXIMOS; i++)
      await expect(
        recuperacion.confirmar('45892014', errado, 'Recuperada2026'),
      ).rejects.toBeInstanceOf(ReglaNegocioError);
    await expect(
      recuperacion.confirmar('45892014', correcto, 'Recuperada2026'),
    ).rejects.toBeInstanceOf(ReglaNegocioError);
  });
});
