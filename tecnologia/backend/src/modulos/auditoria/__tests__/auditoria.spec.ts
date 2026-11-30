import { OperacionAuditable } from '../../../compartido/eventos/eventos';
import { OPERACIONES_AUDITABLES } from '../dominio/registro-auditoria';
import { BitacoraAuditoriaTypeOrm } from '../infraestructura/bitacora-auditoria.typeorm';
import { AuditoriaController } from '../presentacion/auditoria.controller';

/** RF17 · EQ-07 · ADR-006: bitácora de solo inserción, alimentada por eventos (patrón Observer). */
describe('Auditoría · bitácora (RF17, EQ-07)', () => {
  const operacion: OperacionAuditable = {
    usuarioId: 4,
    accion: 'VALIDAR_RESULTADO',
    entidad: 'evaluacion',
    entidadId: 12,
    valorAnterior: { validado: false },
    valorNuevo: { validado: true },
  };

  it('define las 17 operaciones auditables, sin repetir', () => {
    expect(OPERACIONES_AUDITABLES).toHaveLength(17);
    expect(new Set(OPERACIONES_AUDITABLES).size).toBe(17);
  });

  it('solo inserta: guarda usuario, acción, entidad, valor anterior y nuevo', async () => {
    const orm = { insert: jest.fn(async () => undefined) };
    await new BitacoraAuditoriaTypeOrm(orm as never).registrar({
      ...operacion,
      motivo: 'Corrección de nota',
    });
    expect(orm.insert).toHaveBeenCalledWith({
      usuarioId: 4,
      accion: 'VALIDAR_RESULTADO',
      entidad: 'evaluacion',
      entidadId: 12,
      valorAnterior: { validado: false },
      valorNuevo: { validado: true },
      motivo: 'Corrección de nota',
    });
    expect(Object.keys(orm)).toEqual(['insert']);
  });

  it('guarda null cuando no hay valor anterior, nuevo ni motivo', async () => {
    const orm = { insert: jest.fn(async () => undefined) };
    await new BitacoraAuditoriaTypeOrm(orm as never).registrar({
      ...operacion,
      valorAnterior: undefined,
      valorNuevo: undefined,
    });
    expect(orm.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        valorAnterior: null,
        valorNuevo: null,
        motivo: null,
      }),
    );
  });

  it('registra la operación cuando otro módulo publica el evento', async () => {
    const orm = { insert: jest.fn(async () => undefined) };
    await new BitacoraAuditoriaTypeOrm(orm as never).alOcurrirOperacion(
      operacion,
    );
    expect(orm.insert).toHaveBeenCalledTimes(1);
  });

  it('la consulta devuelve los últimos 200 registros, con filtro opcional por entidad', async () => {
    const orm = { find: jest.fn(async () => []) };
    const controlador = new AuditoriaController(orm as never);
    await controlador.listar({});
    expect(orm.find).toHaveBeenLastCalledWith({
      where: {},
      order: { id: 'DESC' },
      take: 200,
    });
    await controlador.listar({ entidad: 'evaluacion', entidadId: 12 });
    expect(orm.find).toHaveBeenLastCalledWith({
      where: { entidad: 'evaluacion', entidadId: 12 },
      order: { id: 'DESC' },
      take: 200,
    });
  });
});
