import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api, configurarExpiracion, ErrorApi, token } from '../cliente';

/** Cliente HTTP del portal: token JWT, formato único de errores (ErrorRespuesta) y sesión vencida. */
describe('Cliente de la API', () => {
  const llamada = vi.fn();
  const json = (cuerpo: unknown, estado = 200) =>
    new Response(JSON.stringify(cuerpo), { status: estado, headers: { 'Content-Type': 'application/json' } });

  beforeEach(() => {
    llamada.mockReset();
    vi.stubGlobal('fetch', llamada);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('guarda, lee y borra el token de la sesión', () => {
    expect(token.leer()).toBeNull();
    token.guardar('abc');
    expect(token.leer()).toBe('abc');
    token.guardar(null);
    expect(token.leer()).toBeNull();
  });

  it('envía el token y el cuerpo JSON, y devuelve el JSON de la respuesta', async () => {
    token.guardar('abc');
    llamada.mockResolvedValue(json({ id: 1 }, 201));
    await expect(api.post('/expedientes', { categoria: 'II-B' })).resolves.toEqual({ id: 1 });
    const [url, opciones] = llamada.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://localhost:3000/api/expedientes');
    expect(opciones.method).toBe('POST');
    expect(opciones.headers).toEqual({ Authorization: 'Bearer abc', 'Content-Type': 'application/json' });
    expect(opciones.body).toBe('{"categoria":"II-B"}');
  });

  it('sin sesión no envía Authorization; un archivo (FormData) va sin Content-Type', async () => {
    llamada.mockResolvedValue(json({}));
    const datos = new FormData();
    datos.append('tipo', 'FOTOGRAFIA');
    await api.post('/expedientes/1/documentos', datos);
    const [, opciones] = llamada.mock.calls[0] as [string, RequestInit];
    expect(opciones.headers).toEqual({});
    expect(opciones.body).toBe(datos);
  });

  it('get, patch y put usan su método', async () => {
    llamada.mockImplementation(async () => json({}));
    await api.get('/a');
    await api.patch('/b', {});
    await api.put('/c', {});
    expect(llamada.mock.calls.map((c) => (c[1] as RequestInit).method)).toEqual(['GET', 'PATCH', 'PUT']);
  });

  it('una descarga que no es JSON se devuelve como archivo (Blob)', async () => {
    llamada.mockResolvedValue(new Response('%PDF', { status: 200, headers: { 'Content-Type': 'application/pdf' } }));
    const archivo = await api.archivo('/documentos/1/archivo');
    expect(archivo.type).toBe('application/pdf');
    expect(archivo.size).toBe(4); // '%PDF'
  });

  it('traduce el error de la API con su mensaje y los detalles de validación', async () => {
    llamada.mockResolvedValueOnce(json({ estado: 400, mensaje: 'Datos inválidos', detalles: ['El DNI debe tener 8 dígitos'] }, 400));
    await expect(api.post('/postulantes', {})).rejects.toEqual(new ErrorApi(400, 'Datos inválidos: El DNI debe tener 8 dígitos'));
    llamada.mockResolvedValueOnce(json({ estado: 409, mensaje: 'El DNI ya tiene una cuenta' }, 409));
    await expect(api.post('/postulantes', {})).rejects.toMatchObject({ estado: 409, message: 'El DNI ya tiene una cuenta' });
    llamada.mockResolvedValueOnce(new Response('caída', { status: 502 }));
    await expect(api.get('/x')).rejects.toMatchObject({ estado: 502, message: 'Error 502' });
  });

  it('si el token venció (401) cierra la sesión', async () => {
    const salir = vi.fn();
    configurarExpiracion(salir);
    token.guardar('vencido');
    llamada.mockResolvedValue(json({ mensaje: 'Sesión vencida' }, 401));
    await expect(api.get('/expedientes/mios')).rejects.toBeInstanceOf(ErrorApi);
    expect(salir).toHaveBeenCalledTimes(1);
  });
});
