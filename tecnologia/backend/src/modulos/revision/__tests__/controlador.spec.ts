import { Rol, UsuarioActual } from '../../../compartido/dominio/rol';
import { RevisionController } from '../presentacion/revision.controller';

/** RF11 · RF12 · RF24 · RF27: verificaciones, observaciones, autorización y licencia. */
describe('Revisión · controlador (RF11, RF12, RF24, RF27)', () => {
  const gestor: UsuarioActual = {
    id: 2,
    usuario: 'gestor',
    rol: Rol.GESTOR,
    postulanteId: null,
  };
  const supervisor: UsuarioActual = {
    id: 4,
    usuario: 'supervisor',
    rol: Rol.SUPERVISOR,
    postulanteId: null,
  };
  const crear = () => {
    const verificar = { ejecutar: jest.fn(async () => ({})) };
    const observar = { ejecutar: jest.fn(async () => ({})) };
    const atender = { ejecutar: jest.fn(async () => ({})) };
    const autorizar = {
      ejecutar: jest.fn(async () => ({
        id: 5,
        numero: 'LIC-2026-000005',
        etapa: 'EMITIDA',
        postulanteId: 3,
      })),
    };
    const licenciar = { ejecutar: jest.fn(async () => ({})) };
    const consultar = {
      revision: jest.fn(async () => ({})),
      observacionesAbiertas: jest.fn(async () => []),
      licencia: jest.fn(async () => ({})),
    };
    const controlador = new RevisionController(
      verificar as never,
      observar as never,
      atender as never,
      autorizar as never,
      licenciar as never,
      consultar as never,
      { ejecutar: jest.fn() } as never,
    );
    return {
      verificar,
      observar,
      atender,
      autorizar,
      licenciar,
      consultar,
      controlador,
    };
  };

  it('registra la verificación en el portal oficial con detalle opcional', async () => {
    const { verificar, controlador } = crear();
    await controlador.registrarVerificacion(
      5,
      { tipo: 'SNC', resultado: 'CONFORME' } as never,
      gestor,
    );
    expect(verificar.ejecutar).toHaveBeenLastCalledWith(
      5,
      'SNC',
      'CONFORME',
      null,
      gestor,
    );
    await controlador.registrarVerificacion(
      5,
      {
        tipo: 'SANCIONES',
        resultado: 'CON_SANCION',
        detalle: 'Papeleta pendiente',
      } as never,
      gestor,
    );
    expect(verificar.ejecutar).toHaveBeenLastCalledWith(
      5,
      'SANCIONES',
      'CON_SANCION',
      'Papeleta pendiente',
      gestor,
    );
  });

  it('observa el expediente y el gestor atiende la observación', async () => {
    const { observar, atender, controlador } = crear();
    await controlador.registrarObservacion(
      5,
      { motivo: 'Falta la verificación del SNC' },
      supervisor,
    );
    expect(observar.ejecutar).toHaveBeenCalledWith(
      5,
      'Falta la verificación del SNC',
      supervisor,
    );
    await controlador.atenderObservacion(
      9,
      { respuesta: 'Verificación registrada' },
      gestor,
    );
    expect(atender.ejecutar).toHaveBeenCalledWith(
      9,
      'Verificación registrada',
      gestor,
    );
  });

  it('al autorizar la emisión responde solo id, número y etapa', async () => {
    const respuesta = await crear().controlador.emitir(5, supervisor);
    expect(respuesta).toEqual({
      expedienteId: 5,
      numero: 'LIC-2026-000005',
      etapa: 'EMITIDA',
    });
  });

  it('registra la licencia y consulta revisión, observaciones abiertas y licencia', async () => {
    const { licenciar, consultar, controlador } = crear();
    await controlador.registrarLicencia(5, { numero: 'Q45892014' }, gestor);
    expect(licenciar.ejecutar).toHaveBeenCalledWith(5, 'Q45892014', gestor);
    await controlador.revision(5);
    expect(consultar.revision).toHaveBeenCalledWith(5);
    await controlador.abiertas();
    expect(consultar.observacionesAbiertas).toHaveBeenCalled();
    await controlador.licencia(5, gestor);
    expect(consultar.licencia).toHaveBeenCalledWith(5, gestor);
  });
});
