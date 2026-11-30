import { Rol, UsuarioActual } from '../../../compartido/dominio/rol';
import { Audiencia, TemaContenido } from '../dominio/contenido';
import { AsistenteController } from '../presentacion/asistente.controller';

/** RF14 · RF15 · HU25: Lucía responde; el gestor atiende lo derivado; el administrador gestiona el contenido. */
describe('Asistente · controlador (RF14, RF15)', () => {
  const postulante: UsuarioActual = {
    id: 9,
    usuario: '45892014',
    rol: Rol.POSTULANTE,
    postulanteId: 3,
  };
  const gestor: UsuarioActual = {
    id: 2,
    usuario: 'gestor',
    rol: Rol.GESTOR,
    postulanteId: null,
  };
  const admin: UsuarioActual = {
    id: 1,
    usuario: 'admin',
    rol: Rol.ADMINISTRADOR,
    postulanteId: null,
  };
  const crear = () => {
    const asistente = {
      preguntar: jest.fn(async () => ({})),
      historial: jest.fn(async () => []),
    };
    const atencion = {
      derivadas: jest.fn(async () => []),
      responder: jest.fn(async () => ({})),
    };
    const contenidos = {
      listar: jest.fn(async () => []),
      crear: jest.fn(async () => ({})),
      actualizar: jest.fn(async () => ({})),
    };
    const pendientes = { ejecutar: jest.fn(async () => []) };
    const personal = { preguntar: jest.fn(async () => ({})) };
    const controlador = new AsistenteController(
      asistente as never,
      atencion as never,
      contenidos as never,
      pendientes as never,
      personal as never,
    );
    return {
      asistente,
      atencion,
      contenidos,
      pendientes,
      personal,
      controlador,
    };
  };

  it('pendientes, pregunta del personal y pregunta del postulante van al caso de uso que corresponde', async () => {
    const { pendientes, personal, asistente, controlador } = crear();
    await controlador.misPendientes(gestor);
    expect(pendientes.ejecutar).toHaveBeenCalledWith(gestor);
    await controlador.preguntarPersonal(
      { pregunta: '¿Qué tengo pendiente?' },
      gestor,
    );
    expect(personal.preguntar).toHaveBeenCalledWith(
      gestor,
      '¿Qué tengo pendiente?',
    );
    await controlador.preguntar(
      { pregunta: '¿Cómo va mi trámite?' },
      postulante,
    );
    expect(asistente.preguntar).toHaveBeenCalledWith(
      postulante,
      '¿Cómo va mi trámite?',
    );
    await controlador.mias(postulante);
    expect(asistente.historial).toHaveBeenCalledWith(postulante);
  });

  it('las derivadas son las pendientes salvo que se pida ver las respondidas', async () => {
    const { atencion, controlador } = crear();
    await controlador.derivadas({} as never);
    expect(atencion.derivadas).toHaveBeenLastCalledWith(true);
    await controlador.derivadas({ estado: 'RESPONDIDA' } as never);
    expect(atencion.derivadas).toHaveBeenLastCalledWith(false);
    await controlador.responder(
      4,
      { respuesta: 'Su cita es el martes a las 9:00.' },
      gestor,
    );
    expect(atencion.responder).toHaveBeenCalledWith(
      4,
      'Su cita es el martes a las 9:00.',
      gestor,
    );
  });

  it('crea y actualiza contenido con valores por defecto (postulante, sin palabras clave, activo)', async () => {
    const { contenidos, controlador } = crear();
    const dto = {
      tema: TemaContenido.PAGOS,
      pregunta: '¿Dónde pago?',
      respuesta: 'En el SAT, módulo 11 del MAC.',
    } as never;
    const esperado = {
      tema: TemaContenido.PAGOS,
      audiencia: Audiencia.POSTULANTE,
      pregunta: '¿Dónde pago?',
      respuesta: 'En el SAT, módulo 11 del MAC.',
      palabrasClave: '',
      activo: true,
    };
    await controlador.listarContenidos();
    expect(contenidos.listar).toHaveBeenCalled();
    await controlador.crearContenido(dto, admin);
    expect(contenidos.crear).toHaveBeenCalledWith(esperado, admin);
    await controlador.actualizarContenido(
      6,
      {
        ...(dto as object),
        audiencia: Audiencia.PERSONAL,
        palabrasClave: 'pago,sat',
        activo: false,
      } as never,
      admin,
    );
    expect(contenidos.actualizar).toHaveBeenCalledWith(
      6,
      {
        ...esperado,
        audiencia: Audiencia.PERSONAL,
        palabrasClave: 'pago,sat',
        activo: false,
      },
      admin,
    );
  });
});
