import { act, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, ErrorApi } from '../../api/cliente';
import type { Expediente, Pendiente } from '../../api/tipos';
import { Pendientes } from '../Pendientes';
import { ChipEtapa, TablaExpedientes } from '../TablaExpedientes';
import { mensajeError, useDatos } from '../useDatos';

const expediente = (id: number, extra: Partial<Expediente> = {}): Expediente => ({
  id,
  numero: `EXP-2026-0000${id}`,
  postulanteId: 10 + id,
  tipoTramite: 'EMISION',
  categoria: 'II-B',
  etapa: 'DOCUMENTOS',
  creadoEn: '2026-11-20T10:00:00Z',
  plazo: { diasPlazo: 10, diasTranscurridos: 3, diasRestantes: 7, vencido: false, porcentaje: 30 },
  ruta: ['DOCUMENTOS', 'PAGO', 'CITA', 'EXAMEN_CONOCIMIENTOS', 'EXAMEN_MANEJO', 'EMISION', 'EMITIDA'],
  licenciaAnterior: null,
  motivoDuplicado: null,
  ...extra,
});

describe('useDatos · carga de datos con error y recarga', () => {
  afterEach(() => vi.restoreAllMocks());

  it('carga, informa el error de la API y recarga sin mostrar "Cargando"', async () => {
    const cargar = vi.fn().mockRejectedValueOnce(new ErrorApi(403, 'Su rol no tiene permiso')).mockResolvedValueOnce([1, 2]);
    const { result } = renderHook(() => useDatos(cargar));
    expect(result.current.cargando).toBe(true);
    await waitFor(() => expect(result.current.error).toBe('Su rol no tiene permiso'));
    await act(() => result.current.recargar());
    expect(result.current.datos).toEqual([1, 2]);
    expect(result.current.error).toBeNull();
    expect(result.current.cargando).toBe(false);
  });

  it('una respuesta antigua que llega tarde no reemplaza a la más reciente', async () => {
    let resolverPrimera: (v: string) => void = () => undefined;
    const cargar = vi.fn().mockImplementationOnce(() => new Promise<string>((r) => (resolverPrimera = r))).mockResolvedValueOnce('nueva');
    const { result } = renderHook(() => useDatos(cargar));
    await act(() => result.current.recargar());
    await act(async () => resolverPrimera('antigua'));
    expect(result.current.datos).toBe('nueva');
  });

  it('sin conexión muestra un mensaje claro', () => {
    expect(mensajeError(new TypeError('Failed to fetch'))).toBe('No se pudo conectar con el servidor');
  });
});

describe('Pendientes del rol (asistente)', () => {
  const pendientes: Pendiente[] = [
    { codigo: 'DOCUMENTOS', texto: '3 expedientes con documentos por revisar: EXP-1, EXP-2', cantidad: 3, urgente: false, ruta: '/gestor' },
    { codigo: 'PLAZO_VENCIDO', texto: '1 expediente con el plazo vencido', cantidad: 1, urgente: true, ruta: '/gestor' },
  ];
  afterEach(() => vi.restoreAllMocks());

  it('al personal le muestra un indicador por pendiente, con el número y la marca de urgente', async () => {
    vi.spyOn(api, 'get').mockResolvedValue(pendientes);
    render(<MemoryRouter><Pendientes /></MemoryRouter>);
    const tarjetas = await screen.findAllByRole('link');
    expect(tarjetas).toHaveLength(2);
    expect(within(tarjetas[0]).getByText('3')).toBeInTheDocument();
    expect(within(tarjetas[0]).getByText('EXP-1, EXP-2')).toBeInTheDocument();
    expect(within(tarjetas[1]).getByText('Urgente')).toBeInTheDocument();
  });

  it('al postulante se los muestra como lista; sin pendientes, el mensaje de todo al día', async () => {
    const get = vi.spyOn(api, 'get').mockResolvedValueOnce(pendientes).mockResolvedValueOnce([]);
    const { unmount } = render(<MemoryRouter><Pendientes lista titulo="Lo que te toca" /></MemoryRouter>);
    expect(await screen.findByRole('region', { name: 'Lo que te toca' })).toBeInTheDocument();
    unmount();
    render(<MemoryRouter><Pendientes vacio="Estás al día" /></MemoryRouter>);
    expect(await screen.findByText('Estás al día')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('/asistente/pendientes');
  });
});

describe('Tabla de expedientes del personal', () => {
  afterEach(() => vi.restoreAllMocks());

  it('pide los nombres en una sola consulta y muestra etapa y plazo', async () => {
    const get = vi.spyOn(api, 'get').mockResolvedValue([
      { id: 11, dni: '45892014', nombre: 'JUAN QUISPE', correo: '', celular: '' },
      { id: 12, dni: '70123456', nombre: 'ANA HUAMÁN', correo: '', celular: '' },
    ]);
    const vencido = expediente(2, { etapa: 'PAGO', categoria: 'II-C', plazo: { diasPlazo: 10, diasTranscurridos: 12, diasRestantes: 0, vencido: true, porcentaje: 120 } });
    render(<TablaExpedientes expedientes={[expediente(1), vencido]} accion={(e) => <button>Abrir {e.numero}</button>} />);
    expect(get).toHaveBeenCalledTimes(1);
    expect(get).toHaveBeenCalledWith('/postulantes?ids=11,12');
    expect((await screen.findAllByText('juan quispe')).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Día 3 de 10').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Plazo vencido').length).toBeGreaterThan(0);
    expect(screen.getAllByRole('button', { name: 'Abrir EXP-2026-00002' }).length).toBeGreaterThan(0);
  });

  it('el nombre corto de la etapa quita «Examen de»', () => {
    render(<><ChipEtapa etapa="EXAMEN_MANEJO" corto /><ChipEtapa etapa="EXAMEN_MANEJO" /></>);
    expect(screen.getByText('Manejo')).toBeInTheDocument();
    expect(screen.getByText('Examen de manejo')).toBeInTheDocument();
  });
});
