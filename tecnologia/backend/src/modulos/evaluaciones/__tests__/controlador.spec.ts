import { Rol, UsuarioActual } from '../../../compartido/dominio/rol';
import { TipoEvaluacion } from '../dominio/modelo/tipos';
import { EvaluacionesController } from '../presentacion/evaluaciones.controller';

/** RF08 · RF09 · RF19 · EQ-09: el evaluador registra y corrige; el supervisor valida. */
describe('Evaluaciones · controlador (RF08, RF09, RF19)', () => {
  const evaluador: UsuarioActual = {
    id: 3,
    usuario: 'evaluador',
    rol: Rol.EVALUADOR,
    postulanteId: null,
  };
  const supervisor: UsuarioActual = {
    id: 4,
    usuario: 'supervisor',
    rol: Rol.SUPERVISOR,
    postulanteId: null,
  };
  const crear = () => {
    const registrar = { ejecutar: jest.fn(async () => ({})) };
    const corregir = { ejecutar: jest.fn(async () => ({})) };
    const validar = { ejecutar: jest.fn(async () => ({})) };
    const consultar = {
      pendientesDeValidar: jest.fn(async () => []),
      ejecutar: jest.fn(async () => []),
    };
    return {
      registrar,
      corregir,
      validar,
      consultar,
      controlador: new EvaluacionesController(
        registrar as never,
        corregir as never,
        validar as never,
        consultar as never,
      ),
    };
  };

  it('registra el resultado del tipo de examen indicado', async () => {
    const { registrar, controlador } = crear();
    const dto = { puntaje: 36 } as never;
    await controlador.registrarResultado(
      5,
      TipoEvaluacion.CONOCIMIENTOS,
      dto,
      evaluador,
    );
    expect(registrar.ejecutar).toHaveBeenCalledWith(
      5,
      TipoEvaluacion.CONOCIMIENTOS,
      dto,
      evaluador,
    );
  });

  it('corrige con el motivo de la corrección', async () => {
    const { corregir, controlador } = crear();
    const dto = {
      puntaje: 38,
      motivo: 'Error de digitación en la nota',
    } as never;
    await controlador.corregirResultado(11, dto, evaluador);
    expect(corregir.ejecutar).toHaveBeenCalledWith(
      11,
      dto,
      'Error de digitación en la nota',
      evaluador,
    );
  });

  it('valida, lista lo pendiente de validar y las evaluaciones de un expediente', async () => {
    const { validar, consultar, controlador } = crear();
    await controlador.validarResultado(11, supervisor);
    expect(validar.ejecutar).toHaveBeenCalledWith(11, supervisor);
    await controlador.porValidar();
    expect(consultar.pendientesDeValidar).toHaveBeenCalled();
    await controlador.listar(5, supervisor);
    expect(consultar.ejecutar).toHaveBeenCalledWith(5, supervisor);
  });
});
