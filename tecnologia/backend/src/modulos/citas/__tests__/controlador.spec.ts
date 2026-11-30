import { Rol, UsuarioActual } from '../../../compartido/dominio/rol';
import { TipoExamen } from '../dominio/cupo';
import { CitasController } from '../presentacion/citas.controller';

/** RF07 · RF21: horarios con cupos y reserva de cita. */
describe('Citas · controlador (RF07, RF21)', () => {
  const postulante: UsuarioActual = {
    id: 9,
    usuario: '45892014',
    rol: Rol.POSTULANTE,
    postulanteId: 3,
  };
  const crear = () => {
    const configurar = {
      ejecutar: jest.fn(async () => ({})),
      listar: jest.fn(async () => []),
    };
    const reservar = { ejecutar: jest.fn(async () => ({})) };
    const consultar = { ejecutar: jest.fn(async () => []) };
    return {
      configurar,
      reservar,
      consultar,
      controlador: new CitasController(
        configurar as never,
        reservar as never,
        consultar as never,
      ),
    };
  };

  it('habilita un horario usando solo el día de la fecha (en UTC)', async () => {
    const { configurar, controlador } = crear();
    await controlador.crearCupo({
      fecha: '2026-12-02T15:30:00-05:00',
      hora: '09:00',
      tipo: TipoExamen.CONOCIMIENTOS,
      capacidad: 15,
    });
    expect(configurar.ejecutar).toHaveBeenCalledWith(
      new Date('2026-12-02T00:00:00Z'),
      '09:00',
      TipoExamen.CONOCIMIENTOS,
      15,
    );
  });

  it('lista los horarios desde la fecha indicada o desde hoy', async () => {
    const { configurar, controlador } = crear();
    await controlador.cupos({
      tipo: TipoExamen.MANEJO,
      desde: '2026-12-01',
    });
    expect(configurar.listar).toHaveBeenLastCalledWith(
      TipoExamen.MANEJO,
      new Date('2026-12-01'),
    );
    const antes = Date.now();
    await controlador.cupos({ tipo: TipoExamen.MANEJO });
    const desde = (
      configurar.listar.mock.calls[1] as unknown as [TipoExamen, Date]
    )[1];
    expect(desde.getTime()).toBeGreaterThanOrEqual(antes);
  });

  it('reserva y consulta las citas con el usuario que lo pide', async () => {
    const { reservar, consultar, controlador } = crear();
    await controlador.reservarCita(5, { cupoId: 12 }, postulante);
    expect(reservar.ejecutar).toHaveBeenCalledWith(5, 12, postulante);
    await controlador.citas(5, postulante);
    expect(consultar.ejecutar).toHaveBeenCalledWith(5, postulante);
  });
});
