import { Categoria, TipoTramite } from '../../../compartido/dominio/categoria';
import { Rol, UsuarioActual } from '../../../compartido/dominio/rol';
import { MotivoDuplicado } from '../dominio/expediente';
import { ExpedientesController } from '../presentacion/expedientes.controller';

/** RF02 · RF10 · RF20 · SDD-04: crear, consultar y cambiar la categoría del expediente. */
describe('Expedientes · controlador (RF02, RF10, RF20)', () => {
  const postulante: UsuarioActual = {
    id: 9,
    usuario: '45892014',
    rol: Rol.POSTULANTE,
    postulanteId: 3,
  };
  const crear = () => {
    const crearUc = { ejecutar: jest.fn(async () => ({})) };
    const consultar = {
      mios: jest.fn(async () => []),
      bandeja: jest.fn(async () => ({})),
      ejecutar: jest.fn(async () => ({})),
    };
    const cambiar = { ejecutar: jest.fn(async () => ({})) };
    return {
      crearUc,
      consultar,
      cambiar,
      controlador: new ExpedientesController(
        crearUc as never,
        consultar as never,
        cambiar as never,
      ),
    };
  };

  it('crea el trámite con el tipo, la categoría y, si corresponde, la licencia actual y el motivo (RF02, RF25, RF26)', async () => {
    const { crearUc, controlador } = crear();
    await controlador.registrar({ tipoTramite: TipoTramite.EMISION, categoria: Categoria.II_B }, postulante);
    expect(crearUc.ejecutar).toHaveBeenLastCalledWith(postulante, { tipoTramite: TipoTramite.EMISION, categoria: Categoria.II_B, licenciaAnterior: null, motivoDuplicado: null });
    await controlador.registrar({ tipoTramite: TipoTramite.DUPLICADO, categoria: Categoria.II_C, licenciaAnterior: 'Q45892014', motivoDuplicado: MotivoDuplicado.ROBO }, postulante);
    expect(crearUc.ejecutar).toHaveBeenLastCalledWith(postulante, { tipoTramite: TipoTramite.DUPLICADO, categoria: Categoria.II_C, licenciaAnterior: 'Q45892014', motivoDuplicado: MotivoDuplicado.ROBO });
  });

  it('consulta mis trámites, la bandeja con filtros y el detalle', async () => {
    const { consultar, controlador } = crear();
    await controlador.mios(postulante);
    expect(consultar.mios).toHaveBeenCalledWith(postulante);
    await controlador.bandeja({
      etapa: 'DOCUMENTOS',
      categoria: Categoria.II_C,
      pagina: 2,
      tamano: 20,
    } as never);
    expect(consultar.bandeja).toHaveBeenCalledWith({
      etapa: 'DOCUMENTOS',
      categoria: Categoria.II_C,
      pagina: 2,
      tamano: 20,
    });
    await controlador.detalle(5, postulante);
    expect(consultar.ejecutar).toHaveBeenCalledWith(5, postulante);
  });

  it('cambia la categoría quitando los espacios del motivo (CA7)', async () => {
    const { cambiar, controlador } = crear();
    await controlador.cambiar(
      5,
      {
        categoria: Categoria.II_C,
        motivo: '  Me equivoqué al elegir moto  ',
      },
      postulante,
    );
    expect(cambiar.ejecutar).toHaveBeenCalledWith(
      5,
      postulante,
      Categoria.II_C,
      'Me equivoqué al elegir moto',
    );
  });
});
