import { INestApplication } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { configurarAplicacion } from '../src/configuracion/aplicacion';
import { EVENTOS } from '../src/compartido/eventos/eventos';
import { ASISTENTE_IA } from '../src/modulos/asistente/dominio/contratos';
import { SERVICIO_NOTIFICACIONES } from '../src/modulos/notificaciones/dominio/servicio-notificaciones';
import { VERIFICADOR_IDENTIDAD } from '../src/modulos/postulantes/dominio/contratos';

/** RF28 · Mi cuenta y recuperación de la contraseña, con PostgreSQL real (base licencias_test). */
describe('Mi cuenta y recuperación de la contraseña (e2e)', () => {
  const DNI = '70112244';
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  let ds: DataSource;
  const correos: { correo: string; asunto: string }[] = [];
  const codigos: string[] = [];
  const limpiar = async () => {
    await ds.query(
      `DELETE FROM notificaciones WHERE postulante_id IN (SELECT id FROM postulantes WHERE dni = $1)`,
      [DNI],
    );
    await ds.query(`DELETE FROM usuarios WHERE usuario = $1`, [DNI]);
    await ds.query(`DELETE FROM postulantes WHERE dni = $1`, [DNI]);
  };
  const esperarCorreo = async (asunto: string) => {
    for (
      let i = 0;
      i < 40 && !correos.some((c) => c.asunto.includes(asunto));
      i++
    )
      await new Promise((r) => setTimeout(r, 25));
    return correos.some((c) => c.asunto.includes(asunto));
  };
  const login = (clave: string) =>
    http.post('/api/auth/login').send({ usuario: DNI, clave });

  beforeAll(async () => {
    process.env.DB_NOMBRE = process.env.DB_NOMBRE_PRUEBAS ?? 'licencias_test';
    process.env.JWT_SECRETO = process.env.JWT_SECRETO ?? 'secreto-de-pruebas';
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(VERIFICADOR_IDENTIDAD)
      .useValue({
        consultar: async (dni: string) => ({
          dni,
          nombres: 'ROSA ELENA',
          apellidoPaterno: 'PRADO',
          apellidoMaterno: 'GOMEZ',
        }),
      })
      .overrideProvider(ASISTENTE_IA)
      .useValue({ disponible: false, redactar: async () => null })
      .overrideProvider(SERVICIO_NOTIFICACIONES)
      .useValue({
        enviar: async (m: { correo: string; asunto: string }) => (
          correos.push(m),
          true
        ),
      })
      .compile();
    app = configurarAplicacion(modulo.createNestApplication());
    await app.init();
    ds = app.get(DataSource);
    app
      .get(EventEmitter2)
      .on(EVENTOS.CODIGO_RECUPERACION, (e: { codigo: string }) =>
        codigos.push(e.codigo),
      );
    http = request(app.getHttpServer());
    await limpiar();
    await http
      .post('/api/postulantes')
      .send({
        dni: DNI,
        correo: 'rosa@correo.pe',
        celular: '987111222',
        clave: 'inicial123',
      })
      .expect(201);
  });

  afterAll(async () => {
    await limpiar();
    await app.close();
  });

  it('muestra los datos de RENIEC y permite cambiar solo el correo y el celular', async () => {
    const token = (await login('inicial123').expect(200)).body.token as string;
    const auth = { Authorization: `Bearer ${token}` };
    const cuenta = await http.get('/api/cuenta').set(auth).expect(200);
    expect(cuenta.body).toMatchObject({
      usuario: DNI,
      rol: 'POSTULANTE',
      postulante: {
        dni: DNI,
        nombres: 'ROSA ELENA',
        apellidos: 'PRADO GOMEZ',
        correo: 'rosa@correo.pe',
        celular: '987111222',
      },
    });
    await http
      .patch('/api/cuenta/contacto')
      .set(auth)
      .send({
        correo: 'rosa.nueva@correo.pe',
        celular: '912000111',
        nombres: 'OTRO',
      })
      .expect(400);
    await http
      .patch('/api/cuenta/contacto')
      .set(auth)
      .send({ correo: 'rosa.nueva@correo.pe', celular: '812000111' })
      .expect(400);
    await http
      .patch('/api/cuenta/contacto')
      .set(auth)
      .send({ correo: 'Rosa.Nueva@Correo.pe', celular: '912000111' })
      .expect(200, { correo: 'rosa.nueva@correo.pe', celular: '912000111' });
    expect(
      (await http.get('/api/cuenta').set(auth)).body.postulante,
    ).toMatchObject({ nombres: 'ROSA ELENA', correo: 'rosa.nueva@correo.pe' });
    const [auditoria] = await ds.query(
      `SELECT accion FROM auditoria WHERE accion = 'ACTUALIZAR_CONTACTO' ORDER BY id DESC LIMIT 1`,
    );
    expect(auditoria).toEqual({ accion: 'ACTUALIZAR_CONTACTO' });
  });

  it('cambia la contraseña con la actual y la nueva sirve para entrar', async () => {
    const auth = {
      Authorization: `Bearer ${(await login('inicial123')).body.token}`,
    };
    await http
      .patch('/api/cuenta/clave')
      .set(auth)
      .send({ claveActual: 'equivocada', claveNueva: 'Segunda2026' })
      .expect(422);
    await http
      .patch('/api/cuenta/clave')
      .set(auth)
      .send({ claveActual: 'inicial123', claveNueva: 'corta' })
      .expect(400);
    await http
      .patch('/api/cuenta/clave')
      .set(auth)
      .send({ claveActual: 'inicial123', claveNueva: 'Segunda2026' })
      .expect(200);
    await login('inicial123').expect(401);
    await login('Segunda2026').expect(200);
    expect(await esperarCorreo('Tu contraseña fue cambiada')).toBe(true);
  });

  it('recupera la contraseña con el código del correo, una sola vez', async () => {
    const generica = await http
      .post('/api/auth/recuperacion')
      .send({ dni: '99999998' })
      .expect(200);
    const real = await http
      .post('/api/auth/recuperacion')
      .send({ dni: DNI })
      .expect(200);
    expect(real.body).toEqual(generica.body);
    expect(codigos).toHaveLength(1);
    await esperarCorreo(codigos[0]);
    expect(correos.at(-1)).toMatchObject({
      correo: 'rosa.nueva@correo.pe',
      asunto: expect.stringContaining(codigos[0]),
    });
    const [guardado] = await ds.query(
      `SELECT codigo_cifrado FROM codigos_recuperacion c JOIN usuarios u ON u.id = c.usuario_id WHERE u.usuario = $1 ORDER BY c.id DESC LIMIT 1`,
      [DNI],
    );
    expect(guardado.codigo_cifrado).not.toContain(codigos[0]);
    const errado = codigos[0] === '000000' ? '000001' : '000000';
    await http
      .post('/api/auth/recuperacion/confirmar')
      .send({ dni: DNI, codigo: errado, claveNueva: 'Tercera2026' })
      .expect(422);
    await http
      .post('/api/auth/recuperacion/confirmar')
      .send({ dni: DNI, codigo: codigos[0], claveNueva: 'Tercera2026' })
      .expect(200);
    await http
      .post('/api/auth/recuperacion/confirmar')
      .send({ dni: DNI, codigo: codigos[0], claveNueva: 'Cuarta2026' })
      .expect(422);
    await login('Segunda2026').expect(401);
    await login('Tercera2026').expect(200);
  });
});
