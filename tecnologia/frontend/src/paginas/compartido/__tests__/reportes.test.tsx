import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, ErrorApi } from '../../../api/cliente';
import type { Reporte } from '../../../api/tipos';
import { Reportes } from '../Reportes';

const reporte: Reporte = {
  periodo: { desde: '2026-11-01', hasta: '2026-11-30' },
  solicitudes: { total: 3, emitidas: 1, rechazadas: 1, enCurso: 1, enCursoConPlazoVencido: 0, porTipo: { EMISION: 1, REVALIDACION: 1, DUPLICADO: 1 }, porCategoria: { 'II-C': 2, 'II-B': 1 }, porEtapa: { CITA: 1, EMITIDA: 1, RECHAZADA: 1 } },
  pagos: { porEstado: [{ estado: 'VERIFICADO', cantidad: 3, monto: 167.2 }], recaudado: 167.2 },
  citas: [{ tipo: 'CONOCIMIENTOS', reservadas: 1, capacidad: 20, ocupados: 1, ocupacion: 5 }],
  evaluaciones: [{ tipo: 'CONOCIMIENTOS', aprobados: 1, agotados: 0, enCurso: 0, intentosDesaprobados: 1, aprobadosAlPrimerIntento: 0, conIntentos: 1, aprobacionPrimerIntento: 0 }],
};

/** SDD-15 · RF18: el supervisor y el administrador consultan y descargan el reporte del periodo. */
describe('Reportes del periodo', () => {
  afterEach(() => vi.restoreAllMocks());

  it('muestra los indicadores con nombres en español y consulta otro periodo', async () => {
    const get = vi.spyOn(api, 'get').mockResolvedValue(reporte);
    render(<Reportes />);
    expect(await screen.findByText('S/ 167.20', { selector: 'b' })).toBeInTheDocument();
    expect(get.mock.calls[0][0]).toMatch(/^\/reportes\/resumen\?desde=\d{4}-\d{2}-\d{2}&hasta=\d{4}-\d{2}-\d{2}$/);
    const porTramite = screen.getByRole('region', { name: 'Por trámite' });
    expect(within(porTramite).getByText('Revalidación')).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Por etapa' })).getByText('Trámite rechazado')).toBeInTheDocument();
    expect(screen.getByText('II-C · Mototaxi')).toBeInTheDocument();
    expect(screen.getByText('Verificados (3)')).toBeInTheDocument();
    expect(screen.getByText('5%')).toBeInTheDocument();
    expect(screen.getByText('1 de 20 cupos del periodo ocupados')).toBeInTheDocument();
    const desde = screen.getByLabelText('Desde');
    await userEvent.clear(desde);
    await userEvent.type(desde, '2026-10-01');
    await userEvent.click(screen.getByRole('button', { name: 'Consultar' }));
    expect(get).toHaveBeenLastCalledWith(expect.stringContaining('desde=2026-10-01&'));
  });

  it('sin datos lo indica en cada sección', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({ ...reporte, solicitudes: { ...reporte.solicitudes, porTipo: {}, porCategoria: {}, porEtapa: {} }, pagos: { porEstado: [], recaudado: 0 }, citas: [{ tipo: 'MANEJO', reservadas: 0, capacidad: 0, ocupados: 0, ocupacion: 0 }], evaluaciones: [] });
    render(<Reportes />);
    expect(await screen.findAllByText('Sin solicitudes en el periodo.')).toHaveLength(3);
    expect(screen.getByText('Sin pagos en el periodo.')).toBeInTheDocument();
    expect(screen.getByText('Sin cupos con fecha en el periodo')).toBeInTheDocument();
    expect(screen.getByText('Sin exámenes en el periodo.')).toBeInTheDocument();
  });

  it('descarga el CSV del mismo periodo y muestra el error si falla', async () => {
    vi.spyOn(api, 'get').mockResolvedValue(reporte);
    const archivo = vi.spyOn(api, 'archivo').mockResolvedValueOnce(new Blob(['a;b'])).mockRejectedValueOnce(new ErrorApi(403, 'Su rol no tiene permiso'));
    URL.createObjectURL = vi.fn(() => 'blob:reporte');
    URL.revokeObjectURL = vi.fn();
    const clic = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    render(<Reportes />);
    const boton = await screen.findByRole('button', { name: /Descargar CSV/ });
    await userEvent.click(boton);
    expect(archivo.mock.calls[0][0]).toMatch(/^\/reportes\/resumen\.csv\?desde=/);
    expect(clic).toHaveBeenCalled();
    await userEvent.click(boton);
    expect(await screen.findByRole('alert')).toHaveTextContent('Su rol no tiene permiso');
  });
});
