import { Rol, UsuarioActual } from '../../../compartido/dominio/rol';
import { NotificacionesController } from '../presentacion/notificaciones.controller';

/** RF13 · EQ-02: cada postulante solo ve sus propios avisos. */
describe('Notificaciones · controlador (RF13)', () => {
  it('lista los últimos 50 avisos del postulante, del más reciente al más antiguo', async () => {
    const orm = { find: jest.fn(async () => []) };
    const postulante: UsuarioActual = {
      id: 9,
      usuario: '45892014',
      rol: Rol.POSTULANTE,
      postulanteId: 3,
    };
    await new NotificacionesController(orm as never).mias(postulante);
    expect(orm.find).toHaveBeenCalledWith({
      where: { postulanteId: 3 },
      order: { id: 'DESC' },
      take: 50,
    });
  });

  it('una cuenta sin postulante asociado no recibe avisos de nadie', async () => {
    const orm = { find: jest.fn(async () => []) };
    await new NotificacionesController(orm as never).mias({
      id: 2,
      usuario: 'gestor',
      rol: Rol.GESTOR,
      postulanteId: null,
    });
    expect(orm.find).toHaveBeenCalledWith(
      expect.objectContaining({ where: { postulanteId: -1 } }),
    );
  });
});
