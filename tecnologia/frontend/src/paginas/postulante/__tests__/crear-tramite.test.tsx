import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, ErrorApi } from '../../../api/cliente';
import type { Expediente } from '../../../api/tipos';
import { CrearTramite } from '../CrearTramite';

const emitido: Expediente = {
  id: 1,
  numero: 'EXP-2026-00001',
  postulanteId: 3,
  tipoTramite: 'EMISION',
  categoria: 'II-C',
  etapa: 'EMITIDA',
  creadoEn: '2026-11-02T10:00:00Z',
  plazo: { diasPlazo: 10, diasTranscurridos: 9, diasRestantes: 1, vencido: false, porcentaje: 90 },
  ruta: ['DOCUMENTOS', 'PAGO', 'CITA', 'EXAMEN_CONOCIMIENTOS', 'EXAMEN_MANEJO', 'EMISION', 'EMITIDA'],
  licenciaAnterior: null,
  motivoDuplicado: null,
};

/** SDD-14 · RF02, RF25, RF26: elegir el trámite, la categoría y, si corresponde, la licencia y el motivo. */
describe('Iniciar un trámite', () => {
  afterEach(() => vi.restoreAllMocks());

  it('la emisión no pide licencia y muestra la tasa de cada categoría', async () => {
    const post = vi.spyOn(api, 'post').mockResolvedValue({});
    const alCrear = vi.fn();
    render(<CrearTramite alCrear={alCrear} anterior={null} />);
    expect(screen.getByRole('radio', { name: /Emisión/ })).toHaveAttribute('aria-checked', 'true');
    expect(screen.queryByLabelText('Número de tu licencia actual')).not.toBeInTheDocument();
    expect(screen.getByText('S/ 69.90')).toBeInTheDocument();
    expect(screen.getByText('S/ 69.40')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Iniciar emisión/ }));
    expect(post).toHaveBeenCalledWith('/expedientes', { tipoTramite: 'EMISION', categoria: 'II-B' });
    expect(alCrear).toHaveBeenCalled();
  });

  it('con la licencia emitida propone la revalidación a S/ 59.70 con el número en mayúsculas (RF25)', async () => {
    const post = vi.spyOn(api, 'post').mockResolvedValue({});
    render(<CrearTramite alCrear={vi.fn()} anterior={emitido} />);
    expect(screen.getByText('Inicia un trámite nuevo')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Revalidación/ })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getAllByText('S/ 59.70')).toHaveLength(2);
    await userEvent.type(screen.getByLabelText('Número de tu licencia actual'), ' q45892014 ');
    await userEvent.click(screen.getByRole('button', { name: /Iniciar revalidación/ }));
    expect(post).toHaveBeenCalledWith('/expedientes', { tipoTramite: 'REVALIDACION', categoria: 'II-C', licenciaAnterior: 'Q45892014' });
  });

  it('el duplicado pide el motivo y muestra el error de la API (RF26)', async () => {
    const post = vi.spyOn(api, 'post').mockRejectedValueOnce(new ErrorApi(422, 'Indique el motivo del duplicado: pérdida, robo o deterioro')).mockResolvedValue({});
    render(<CrearTramite alCrear={vi.fn()} anterior={null} />);
    await userEvent.click(screen.getByRole('radio', { name: /Duplicado/ }));
    expect(screen.getAllByText('S/ 38.10')).toHaveLength(2);
    await userEvent.type(screen.getByLabelText('Número de tu licencia actual'), 'Q70112233');
    await userEvent.click(screen.getByRole('button', { name: /Iniciar duplicado/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Indique el motivo del duplicado');
    await userEvent.click(screen.getByLabelText('Robo'));
    await userEvent.click(screen.getByRole('button', { name: /Iniciar duplicado/ }));
    expect(post).toHaveBeenLastCalledWith('/expedientes', { tipoTramite: 'DUPLICADO', categoria: 'II-B', licenciaAnterior: 'Q70112233', motivoDuplicado: 'ROBO' });
  });

  it('después de un rechazo propone el mismo tipo de trámite', () => {
    render(<CrearTramite alCrear={vi.fn()} anterior={{ ...emitido, etapa: 'RECHAZADA', tipoTramite: 'DUPLICADO', licenciaAnterior: 'Q1234567' }} />);
    expect(screen.getByRole('radio', { name: /Duplicado/ })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByLabelText('Número de tu licencia actual')).toHaveValue('Q1234567');
  });
});
