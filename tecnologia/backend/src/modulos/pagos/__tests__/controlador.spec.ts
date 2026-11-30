import { Rol, UsuarioActual } from '../../../compartido/dominio/rol';
import { EstadoPago } from '../dominio/pago';
import { PagosController } from '../presentacion/pagos.controller';

/** RF05 · RF06: el postulante registra el pago del SAT y el gestor lo verifica. */
describe('Pagos · controlador (RF05, RF06)', () => {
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
  const crear = () => {
    const registrar = { ejecutar: jest.fn(async () => ({})) };
    const verificar = { ejecutar: jest.fn(async () => ({})) };
    const consultar = { ejecutar: jest.fn(async () => []) };
    return {
      registrar,
      verificar,
      consultar,
      controlador: new PagosController(
        registrar as never,
        verificar as never,
        consultar as never,
      ),
    };
  };

  it('registra el pago convirtiendo la fecha', async () => {
    const { registrar, controlador } = crear();
    await controlador.crear(
      5,
      {
        numeroOperacion: '0012345678',
        monto: 69.9,
        fechaPago: '2026-11-20',
      },
      postulante,
    );
    expect(registrar.ejecutar).toHaveBeenCalledWith(
      5,
      '0012345678',
      69.9,
      new Date('2026-11-20'),
      postulante,
    );
  });

  it('lista los pagos del expediente con el usuario que consulta', async () => {
    const { consultar, controlador } = crear();
    await controlador.listar(5, postulante);
    expect(consultar.ejecutar).toHaveBeenCalledWith(5, postulante);
  });

  it('verifica el pago con observación opcional', async () => {
    const { verificar, controlador } = crear();
    await controlador.verificarPago(
      8,
      { estado: EstadoPago.VERIFICADO } as never,
      gestor,
    );
    expect(verificar.ejecutar).toHaveBeenLastCalledWith(
      8,
      EstadoPago.VERIFICADO,
      null,
      gestor,
    );
    await controlador.verificarPago(
      8,
      {
        estado: EstadoPago.OBSERVADO,
        observacion: 'El monto no coincide',
      } as never,
      gestor,
    );
    expect(verificar.ejecutar).toHaveBeenLastCalledWith(
      8,
      EstadoPago.OBSERVADO,
      'El monto no coincide',
      gestor,
    );
  });
});
