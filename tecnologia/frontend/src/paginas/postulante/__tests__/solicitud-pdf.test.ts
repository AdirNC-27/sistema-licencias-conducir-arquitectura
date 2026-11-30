import { PDFDocument } from 'pdf-lib';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Expediente, PostulanteResumen } from '../../../api/tipos';
import { descargarSolicitud } from '../solicitudPdf';

/** Solicitud con declaración jurada prellenada (guía de requisitos): se descarga como PDF A4. */
describe('Solicitud y declaración jurada en PDF', () => {
  const expediente = { id: 5, numero: 'EXP-2026-00005', categoria: 'II-C' } as Expediente;
  const postulante: PostulanteResumen = { id: 3, dni: '45892014', nombre: 'JUAN CARLOS QUISPE MENDOZA', correo: 'juan@correo.pe', celular: '987654321' };
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('genera un PDF de una página con el número del expediente y lo descarga con un nombre claro', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('sin escudo')));
    let archivo: Blob | null = null;
    URL.createObjectURL = vi.fn((b: Blob) => {
      archivo = b;
      return 'blob:solicitud';
    });
    URL.revokeObjectURL = vi.fn();
    let descargado = '';
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      descargado = this.download;
    });

    await descargarSolicitud(expediente, postulante);

    expect(descargado).toBe('solicitud-declaracion-jurada-EXP-2026-00005.pdf');
    expect(archivo!.type).toBe('application/pdf');
    const bytes = await new Promise<ArrayBuffer>((resolver) => {
      const lector = new FileReader();
      lector.onload = () => resolver(lector.result as ArrayBuffer);
      lector.readAsArrayBuffer(archivo!);
    });
    const pdf = await PDFDocument.load(bytes);
    expect(pdf.getPageCount()).toBe(1);
    expect(pdf.getTitle()).toBe('Solicitud y declaración jurada · EXP-2026-00005');
    expect(pdf.getAuthor()).toBe('JUAN CARLOS QUISPE MENDOZA');
  });
});
