import { Categoria, TipoTramite } from '../../../compartido/dominio/categoria';
import { RequisitosController } from '../presentacion/requisitos.controller';

/** RF22 · SDD-03: requisitos del TUPA con la tasa y el plazo, sin iniciar sesión. */
describe('Requisitos · controlador (RF22)', () => {
  const requisitos = [
    {
      id: 1,
      tipoTramite: TipoTramite.EMISION,
      categoria: null,
      orden: 1,
      descripcion: 'Certificado médico',
      codigoDocumento: 'CERTIFICADO_MEDICO',
    },
    {
      id: 2,
      tipoTramite: TipoTramite.EMISION,
      categoria: Categoria.II_C,
      orden: 2,
      descripcion: 'Constancia COFIPRO',
      codigoDocumento: 'CONSTANCIA_COFIPRO',
    },
  ];
  const crear = () => {
    const repositorio = { listar: jest.fn(async () => requisitos) };
    return { repositorio, controlador: new RequisitosController(repositorio) };
  };

  it('devuelve los requisitos en orden con la tasa del TUPA y el plazo de 10 días hábiles', async () => {
    const { repositorio, controlador } = crear();
    const respuesta = await controlador.listar({
      tramite: TipoTramite.EMISION,
      categoria: Categoria.II_C,
    });
    expect(repositorio.listar).toHaveBeenCalledWith(
      TipoTramite.EMISION,
      Categoria.II_C,
    );
    expect(respuesta).toEqual({
      tramite: TipoTramite.EMISION,
      categoria: Categoria.II_C,
      tasa: 69.4,
      plazoDiasHabiles: 10,
      consultaOficial: 'https://licencias.mtc.gob.pe/#/index',
      requisitos: [
        {
          orden: 1,
          descripcion: 'Certificado médico',
          documento: 'CERTIFICADO_MEDICO',
        },
        {
          orden: 2,
          descripcion: 'Constancia COFIPRO',
          documento: 'CONSTANCIA_COFIPRO',
        },
      ],
    });
  });

  it('la moto (II-B) cuesta S/ 69.90', async () => {
    const respuesta = await crear().controlador.listar({
      tramite: TipoTramite.EMISION,
      categoria: Categoria.II_B,
    });
    expect(respuesta.tasa).toBe(69.9);
  });

  it('revalidación: S/ 59.70 y 10 días; duplicado: S/ 38.10 y 5 días (RF25, RF26)', async () => {
    const revalidacion = await crear().controlador.listar({ tramite: TipoTramite.REVALIDACION, categoria: Categoria.II_B });
    expect([revalidacion.tasa, revalidacion.plazoDiasHabiles]).toEqual([59.7, 10]);
    const duplicado = await crear().controlador.listar({ tramite: TipoTramite.DUPLICADO, categoria: Categoria.II_C });
    expect([duplicado.tasa, duplicado.plazoDiasHabiles]).toEqual([38.1, 5]);
  });
});
