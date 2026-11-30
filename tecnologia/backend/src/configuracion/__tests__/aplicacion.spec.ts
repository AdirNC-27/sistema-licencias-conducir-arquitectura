import { ValidationPipe } from '@nestjs/common';
import { configurarAplicacion } from '../aplicacion';

/** EQ-01: prefijo, encabezados de seguridad (hallazgos de OWASP ZAP), CORS y validación estricta. */
describe('Configuración de la aplicación (EQ-01)', () => {
  const crearApp = () => {
    const express = { disable: jest.fn() };
    const app = {
      setGlobalPrefix: jest.fn(),
      getHttpAdapter: () => ({ getInstance: () => express }),
      use: jest.fn(),
      enableCors: jest.fn(),
      useGlobalPipes: jest.fn(),
    };
    return { app, express };
  };
  const origenes = process.env.CORS_ORIGENES;
  afterEach(() => {
    if (origenes === undefined) delete process.env.CORS_ORIGENES;
    else process.env.CORS_ORIGENES = origenes;
  });

  it('usa /api, oculta X-Powered-By y agrega X-Content-Type-Options: nosniff', () => {
    const { app, express } = crearApp();
    configurarAplicacion(app as never);
    expect(app.setGlobalPrefix).toHaveBeenCalledWith('api');
    expect(express.disable).toHaveBeenCalledWith('x-powered-by');
    const intermedio = app.use.mock.calls[0][0] as (p: unknown, r: { setHeader: jest.Mock }, s: () => void) => void;
    const respuesta = { setHeader: jest.fn() };
    const siguiente = jest.fn();
    intermedio({}, respuesta, siguiente);
    expect(respuesta.setHeader).toHaveBeenCalledWith('X-Content-Type-Options', 'nosniff');
    expect(siguiente).toHaveBeenCalled();
  });

  it('valida los cuerpos rechazando campos que no están en el DTO', () => {
    const { app } = crearApp();
    configurarAplicacion(app as never);
    const tubo = app.useGlobalPipes.mock.calls[0][0] as ValidationPipe;
    expect(tubo).toBeInstanceOf(ValidationPipe);
    expect((tubo as unknown as { validatorOptions: object }).validatorOptions).toEqual(expect.objectContaining({ whitelist: true, forbidNonWhitelisted: true }));
  });

  it('CORS: solo los orígenes configurados; sin configuración, cualquiera (entorno local)', () => {
    process.env.CORS_ORIGENES = 'https://licencias.munihuamanga.pe, https://otro.pe';
    const conOrigenes = crearApp();
    configurarAplicacion(conOrigenes.app as never);
    expect(conOrigenes.app.enableCors).toHaveBeenCalledWith({ origin: ['https://licencias.munihuamanga.pe', 'https://otro.pe'] });
    delete process.env.CORS_ORIGENES;
    const local = crearApp();
    configurarAplicacion(local.app as never);
    expect(local.app.enableCors).toHaveBeenCalledWith({ origin: true });
  });
});
