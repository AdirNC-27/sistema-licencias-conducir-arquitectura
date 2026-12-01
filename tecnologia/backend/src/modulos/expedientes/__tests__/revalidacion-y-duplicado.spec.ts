import { Categoria, PLAZO_POR_TRAMITE, tasaDelTramite, TipoTramite } from '../../../compartido/dominio/categoria';
import { ConflictoError, ReglaNegocioError } from '../../../compartido/dominio/errores';
import { EVENTOS } from '../../../compartido/eventos/eventos';
import { eventosFalsos, expediente } from '../../../test-utils/fakes';
import { ExpedientesFacade } from '../aplicacion/expedientes.facade';
import { aVista } from '../aplicacion/casos-de-uso';
import { RepositorioExpedientes } from '../dominio/contratos';
import { Etapa, ETAPAS_FINALES, RUTA_DEL_TRAMITE, siguienteEtapa } from '../dominio/etapa';
import { MotivoDuplicado, validarSolicitud } from '../dominio/expediente';

/** SDD-14 · RF25 y RF26: cada trámite tiene su ruta, su tasa y su plazo según el TUPA MPH. */
describe('Revalidación y duplicado · reglas del dominio (RF25, RF26)', () => {
  it('la revalidación no tiene examen de manejo y el duplicado no tiene exámenes', () => {
    expect(RUTA_DEL_TRAMITE[TipoTramite.EMISION]).toHaveLength(7);
    expect(RUTA_DEL_TRAMITE[TipoTramite.REVALIDACION]).toEqual([Etapa.DOCUMENTOS, Etapa.PAGO, Etapa.CITA, Etapa.EXAMEN_CONOCIMIENTOS, Etapa.EMISION, Etapa.EMITIDA]);
    expect(RUTA_DEL_TRAMITE[TipoTramite.DUPLICADO]).toEqual([Etapa.DOCUMENTOS, Etapa.PAGO, Etapa.EMISION, Etapa.EMITIDA]);
    expect(siguienteEtapa(Etapa.EXAMEN_CONOCIMIENTOS, TipoTramite.REVALIDACION)).toBe(Etapa.EMISION);
    expect(siguienteEtapa(Etapa.PAGO, TipoTramite.DUPLICADO)).toBe(Etapa.EMISION);
    expect(siguienteEtapa(Etapa.RECHAZADA, TipoTramite.DUPLICADO)).toBeNull();
  });

  it('el expediente avanza por su propia ruta: la revalidación salta el manejo; el duplicado, los exámenes', () => {
    const revalidacion = expediente(Etapa.EXAMEN_CONOCIMIENTOS, Categoria.II_B, 10, TipoTramite.REVALIDACION);
    revalidacion.avanzarDesde(Etapa.EXAMEN_CONOCIMIENTOS);
    expect(revalidacion.etapa).toBe(Etapa.EMISION);
    const duplicado = expediente(Etapa.PAGO, Categoria.II_C, 10, TipoTramite.DUPLICADO);
    duplicado.avanzarDesde(Etapa.PAGO);
    expect(duplicado.etapa).toBe(Etapa.EMISION);
    expect(duplicado.ruta).toHaveLength(4);
  });

  it('tasas y plazos del TUPA: revalidación S/ 59.70 en 10 días; duplicado S/ 38.10 en 5 días', () => {
    expect(tasaDelTramite(TipoTramite.REVALIDACION, Categoria.II_C)).toBe(59.7);
    expect(tasaDelTramite(TipoTramite.DUPLICADO, Categoria.II_B)).toBe(38.1);
    expect(tasaDelTramite(TipoTramite.EMISION, Categoria.II_B)).toBe(69.9);
    expect(PLAZO_POR_TRAMITE).toEqual({ EMISION: 10, REVALIDACION: 10, DUPLICADO: 5 });
    const vista = aVista(expediente(Etapa.DOCUMENTOS, Categoria.II_B, 10, TipoTramite.DUPLICADO), new Date('2026-11-23T12:00:00Z'));
    expect(vista.plazo).toEqual({ diasPlazo: 5, diasTranscurridos: 5, diasRestantes: 0, vencido: false, porcentaje: 100 });
    expect(vista.licenciaAnterior).toBe('Q45892014');
    expect(vista.motivoDuplicado).toBe(MotivoDuplicado.PERDIDA);
  });

  it('la revalidación pide el número de la licencia actual; el duplicado, además, el motivo', () => {
    const base = { categoria: Categoria.II_B };
    expect(() => validarSolicitud({ ...base, tipoTramite: TipoTramite.REVALIDACION })).toThrow(ReglaNegocioError);
    expect(() => validarSolicitud({ ...base, tipoTramite: TipoTramite.REVALIDACION, licenciaAnterior: 'Q-1' })).toThrow('6 a 15');
    expect(validarSolicitud({ ...base, tipoTramite: TipoTramite.REVALIDACION, licenciaAnterior: ' q45892014 ', motivoDuplicado: MotivoDuplicado.ROBO })).toEqual({
      ...base,
      tipoTramite: TipoTramite.REVALIDACION,
      licenciaAnterior: 'Q45892014',
      motivoDuplicado: null,
    });
    expect(() => validarSolicitud({ ...base, tipoTramite: TipoTramite.DUPLICADO, licenciaAnterior: 'Q45892014' })).toThrow('motivo del duplicado');
    expect(validarSolicitud({ ...base, tipoTramite: TipoTramite.DUPLICADO, licenciaAnterior: 'Q45892014', motivoDuplicado: MotivoDuplicado.DETERIORO }).motivoDuplicado).toBe(MotivoDuplicado.DETERIORO);
    expect(validarSolicitud({ ...base, tipoTramite: TipoTramite.EMISION, licenciaAnterior: 'Q45892014' }).licenciaAnterior).toBeNull();
  });

  it('solo se rechaza en la etapa de emisión, y un trámite rechazado ya terminó', () => {
    expect(() => expediente(Etapa.PAGO).rechazar()).toThrow(ConflictoError);
    const e = expediente(Etapa.EMISION, Categoria.II_B, 10, TipoTramite.DUPLICADO);
    expect(e.rechazar()).toBe(Etapa.EMISION);
    expect(e.etapa).toBe(Etapa.RECHAZADA);
    expect(e.terminado).toBe(true);
    expect(ETAPAS_FINALES).toEqual([Etapa.EMITIDA, Etapa.RECHAZADA]);
    expect(() => e.avanzarDesde(Etapa.RECHAZADA)).toThrow(ConflictoError);
  });

  it('la fachada rechaza, guarda, audita con el motivo y avisa al postulante', async () => {
    const e = expediente(Etapa.EMISION, Categoria.II_B, 10, TipoTramite.DUPLICADO);
    const repo = { buscarPorId: jest.fn(async () => e), guardarEtapa: jest.fn(async () => undefined) } as unknown as RepositorioExpedientes;
    const eventos = eventosFalsos();
    await new ExpedientesFacade(repo, eventos).rechazar(1, 4, 'Licencia retenida por papeleta');
    expect(repo.guardarEtapa).toHaveBeenCalledWith(e);
    expect(eventos.emit).toHaveBeenCalledWith(EVENTOS.OPERACION_AUDITABLE, expect.objectContaining({ accion: 'RECHAZAR_TRAMITE', usuarioId: 4, valorNuevo: { etapa: Etapa.RECHAZADA }, motivo: 'Licencia retenida por papeleta' }));
    expect(eventos.emit).toHaveBeenCalledWith(EVENTOS.ETAPA_CAMBIADA, expect.objectContaining({ etapaNueva: Etapa.RECHAZADA, motivo: 'Licencia retenida por papeleta' }));
  });
});
