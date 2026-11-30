import { SaludController } from '../salud.module';

/** EQ-04: /api/health revisa la base de datos; lo usan Docker (HEALTHCHECK) y el monitoreo. */
describe('Salud · /api/health (EQ-04)', () => {
  it('consulta el estado de PostgreSQL con un límite de 1.5 s', async () => {
    const bd = {
      pingCheck: jest.fn(async () => ({ postgresql: { status: 'up' } })),
    };
    const salud = {
      check: jest.fn(async (indicadores: (() => Promise<unknown>)[]) =>
        Promise.all(indicadores.map((i) => i())),
      ),
    };
    await new SaludController(salud as never, bd as never).revisar();
    expect(salud.check).toHaveBeenCalledTimes(1);
    expect(bd.pingCheck).toHaveBeenCalledWith('postgresql', { timeout: 1500 });
  });
});
