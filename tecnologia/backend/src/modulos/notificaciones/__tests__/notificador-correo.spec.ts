import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import { NotificadorCorreo } from '../infraestructura/notificador-correo';

jest.mock('nodemailer', () => ({ createTransport: jest.fn() }));

/** RF13 · ADR-007: aviso por correo con SMTP (Gmail) detrás del puerto ServicioNotificaciones. */
describe('NotificadorCorreo · adaptador SMTP (RF13)', () => {
  const mensaje = {
    correo: 'ana@correo.pe',
    asunto: 'Tu trámite avanzó',
    texto: 'Pasó a la etapa de pago.',
  };
  const crearTransporte = nodemailer.createTransport as jest.Mock;

  beforeEach(() => {
    crearTransporte.mockReset();
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  it('con SMTP configurado envía el correo con el remitente indicado', async () => {
    const sendMail = jest.fn(async () => ({}));
    crearTransporte.mockReturnValue({ sendMail });
    const notificador = new NotificadorCorreo(
      new ConfigService({
        SMTP_HOST: 'smtp.gmail.com',
        SMTP_PUERTO: '465',
        SMTP_USUARIO: 'avisos',
        SMTP_CLAVE: 'clave',
        SMTP_REMITENTE: 'Licencias MPH <avisos@munihuamanga.pe>',
      }),
    );

    await expect(notificador.enviar(mensaje)).resolves.toBe(true);
    expect(crearTransporte).toHaveBeenCalledWith({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: { user: 'avisos', pass: 'clave' },
    });
    expect(sendMail).toHaveBeenCalledWith({
      from: 'Licencias MPH <avisos@munihuamanga.pe>',
      to: 'ana@correo.pe',
      subject: 'Tu trámite avanzó',
      text: 'Pasó a la etapa de pago.',
    });
  });

  it('usa el puerto 587 sin TLS directo si no se indica otro', () => {
    crearTransporte.mockReturnValue({ sendMail: jest.fn() });
    new NotificadorCorreo(new ConfigService({ SMTP_HOST: 'smtp.gmail.com' }));
    expect(crearTransporte).toHaveBeenCalledWith(
      expect.objectContaining({ port: 587, secure: false }),
    );
  });

  it('sin SMTP no crea el transporte y devuelve false (el aviso interno se guarda igual)', async () => {
    await expect(
      new NotificadorCorreo(new ConfigService({})).enviar(mensaje),
    ).resolves.toBe(false);
    expect(crearTransporte).not.toHaveBeenCalled();
  });

  it('si el servidor de correo falla, devuelve false sin lanzar error', async () => {
    crearTransporte.mockReturnValue({
      sendMail: jest.fn(async () => Promise.reject(new Error('Invalid login'))),
    });
    const notificador = new NotificadorCorreo(
      new ConfigService({ SMTP_HOST: 'smtp.gmail.com' }),
    );
    await expect(notificador.enviar(mensaje)).resolves.toBe(false);
  });
});
