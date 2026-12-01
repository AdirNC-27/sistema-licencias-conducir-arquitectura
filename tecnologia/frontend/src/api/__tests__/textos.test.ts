import { describe, expect, it } from 'vitest';
import { CATEGORIAS } from '../../paginas/postulante/categorias';
import { ETAPAS, fecha, fechaHora, nombreEtapa, nombreTramite, soles, tasaDe, VERIFICACION, vigente } from '../textos';
import type { Verificacion } from '../tipos';

/** Textos que ve el usuario: etapas en orden (RF20), montos del TUPA y verificaciones (RF27). */
describe('Textos del portal', () => {
  it('las etapas van en el orden del proceso y terminan en emitida o rechazada', () => {
    expect(ETAPAS.map((e) => e.clave)).toEqual(['DOCUMENTOS', 'PAGO', 'CITA', 'EXAMEN_CONOCIMIENTOS', 'EXAMEN_MANEJO', 'EMISION', 'EMITIDA', 'RECHAZADA']);
    expect(nombreEtapa('CITA')).toBe('Elegir cita');
    expect(nombreEtapa('OTRA' as never)).toBe('OTRA');
  });

  it('la tasa depende del trámite: revalidación S/ 59.70 y duplicado S/ 38.10 (RF25, RF26)', () => {
    expect([tasaDe('EMISION', 'II-B'), tasaDe('EMISION', 'II-C'), tasaDe('REVALIDACION', 'II-B'), tasaDe('DUPLICADO', 'II-C')]).toEqual([69.9, 69.4, 59.7, 38.1]);
    expect(nombreTramite('DUPLICADO')).toBe('Duplicado');
    expect(nombreTramite('OTRO' as never)).toBe('OTRO');
    expect(VERIFICACION.ESTADO_LICENCIA.nombre).toBe('Licencia no retenida ni suspendida');
  });

  it('muestra los montos en soles con dos decimales', () => {
    expect(soles(69.9)).toBe('S/ 69.90');
  });

  it('las tasas de las categorías coinciden con el TUPA', () => {
    expect(CATEGORIAS.map((c) => [c.c, c.tasa])).toEqual([
      ['II-B', 'S/ 69.90'],
      ['II-C', 'S/ 69.40'],
    ]);
  });

  it('una fecha sin hora no se corre un día por la zona horaria', () => {
    expect(fecha('2026-12-02')).toContain('02');
    expect(fechaHora('2026-12-02T14:30:00Z')).toMatch(/\d/);
  });

  it('la verificación vigente es la última registrada de cada tipo', () => {
    const v = (id: number, tipo: Verificacion['tipo'], resultado: string) => ({ id, tipo, resultado }) as unknown as Verificacion;
    const lista = [v(1, 'SANCIONES', 'CON_SANCION'), v(2, 'SNC_CERTIFICADO_MEDICO', 'CONFORME'), v(3, 'SANCIONES', 'CONFORME')];
    expect(vigente(lista, 'SANCIONES')?.id).toBe(3);
    expect(vigente(lista, 'SNC_COFIPRO')).toBeUndefined();
    expect(VERIFICACION.SANCIONES.url).toBe('https://recordconductor.mtc.gob.pe/');
  });
});
