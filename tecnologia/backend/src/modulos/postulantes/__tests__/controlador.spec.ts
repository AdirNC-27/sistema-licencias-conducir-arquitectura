import { Rol, UsuarioActual } from '../../../compartido/dominio/rol';
import { PostulantesController } from '../presentacion/postulantes.controller';

/** RF03 · RF04: registro con DNI y consulta de postulantes. */
describe('Postulantes · controlador (RF03, RF04)', () => {
  const crear = () => {
    const registrar = { ejecutar: jest.fn(async () => ({ id: 1 })) };
    const consultar = {
      varios: jest.fn(async () => []),
      uno: jest.fn(async () => ({ id: 1 })),
    };
    return {
      registrar,
      consultar,
      controlador: new PostulantesController(
        registrar as never,
        consultar as never,
      ),
    };
  };

  it('registra con los datos del formulario', async () => {
    const { registrar, controlador } = crear();
    const dto = {
      dni: '45892014',
      correo: 'juan@correo.pe',
      celular: '987654321',
      clave: 'demo123',
    };
    await controlador.crear(dto);
    expect(registrar.ejecutar).toHaveBeenCalledWith(dto);
  });

  it('convierte la lista de ids y descarta los que no son números positivos', async () => {
    const { consultar, controlador } = crear();
    await controlador.varios('3,abc,0,-2,7,');
    expect(consultar.varios).toHaveBeenCalledWith([3, 7]);
    await controlador.varios();
    expect(consultar.varios).toHaveBeenLastCalledWith([]);
  });

  it('consulta un postulante con el usuario que pregunta (control de privacidad en el caso de uso)', async () => {
    const { consultar, controlador } = crear();
    const usuario: UsuarioActual = {
      id: 9,
      usuario: '45892014',
      rol: Rol.POSTULANTE,
      postulanteId: 3,
    };
    await controlador.uno(3, usuario);
    expect(consultar.uno).toHaveBeenCalledWith(3, usuario);
  });
});
