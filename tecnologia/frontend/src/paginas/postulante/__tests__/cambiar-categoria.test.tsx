import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, ErrorApi } from '../../../api/cliente';
import type { Expediente } from '../../../api/tipos';
import { CambiarCategoria } from '../CambiarCategoria';

/** SDD-04 CA7: cambiar de categoría solo en la etapa de documentos, con un motivo de 10 caracteres o más. */
describe('Cambiar la categoría del trámite', () => {
  const expediente: Expediente = {
    id: 5,
    numero: 'EXP-2026-00005',
    postulanteId: 3,
    tipoTramite: 'EMISION',
    categoria: 'II-C',
    etapa: 'DOCUMENTOS',
    creadoEn: '2026-11-20T10:00:00Z',
    plazo: { diasPlazo: 10, diasTranscurridos: 1, diasRestantes: 9, vencido: false, porcentaje: 10 },
    ruta: ['DOCUMENTOS', 'PAGO', 'CITA', 'EXAMEN_CONOCIMIENTOS', 'EXAMEN_MANEJO', 'EMISION', 'EMITIDA'],
    licenciaAnterior: null,
    motivoDuplicado: null,
  };
  afterEach(() => vi.restoreAllMocks());

  it('después de la etapa de documentos no se ofrece', () => {
    const { container } = render(<CambiarCategoria expediente={{ ...expediente, etapa: 'PAGO' }} alCambiar={vi.fn()} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('exige un motivo de al menos 10 caracteres y envía el cambio con el motivo sin espacios', async () => {
    const patch = vi.spyOn(api, 'patch').mockResolvedValue({});
    const alCambiar = vi.fn();
    render(<CambiarCategoria expediente={expediente} alCambiar={alCambiar} />);
    await userEvent.click(screen.getByRole('button', { name: /Cambiar a moto \(II-B\)/ }));
    expect(screen.getByText(/ya no necesitas la constancia COFIPRO/)).toBeInTheDocument();
    const confirmar = screen.getByRole('button', { name: 'Cambiar a II-B' });
    await userEvent.type(screen.getByRole('textbox'), 'corto');
    expect(confirmar).toBeDisabled();
    await userEvent.type(screen.getByRole('textbox'), ' pero ahora sí es suficiente  ');
    await userEvent.click(confirmar);
    expect(patch).toHaveBeenCalledWith('/expedientes/5/categoria', { categoria: 'II-B', motivo: 'corto pero ahora sí es suficiente' });
    expect(alCambiar).toHaveBeenCalled();
  });

  it('muestra el error de la API y no cierra el diálogo', async () => {
    vi.spyOn(api, 'patch').mockRejectedValue(new ErrorApi(409, 'El trámite ya pasó la etapa de documentos'));
    render(<CambiarCategoria expediente={{ ...expediente, categoria: 'II-B' }} alCambiar={vi.fn()} compacto />);
    await userEvent.click(screen.getByRole('button', { name: /Cambiar a mototaxi \(II-C\)/ }));
    expect(screen.getByText(/se pide además la constancia COFIPRO/)).toBeInTheDocument();
    await userEvent.type(screen.getByRole('textbox'), 'Me equivoqué al elegir');
    await userEvent.click(screen.getByRole('button', { name: 'Cambiar a II-C' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('El trámite ya pasó la etapa de documentos');
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
  });
});
