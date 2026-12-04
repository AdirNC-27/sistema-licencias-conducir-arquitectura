import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { configurarAplicacion } from '../src/configuracion/aplicacion';
import { ASISTENTE_IA } from '../src/modulos/asistente/dominio/contratos';

/** RF16 · El administrador crea cuentas del personal con clave temporal, las restablece y las desactiva (PostgreSQL real). */
describe('Cuentas del personal (e2e)', () => {
  const USUARIO = 'e2e.gestora';
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  let ds: DataSource;
  let admin = '';
  const auth = (t: string) => ({ Authorization: `Bearer ${t}` });
  const login = (usuario: string, clave: string) => http.post('/api/auth/login').send({ usuario, clave });
  const limpiar = () => ds.query(`DELETE FROM usuarios WHERE usuario = $1`, [USUARIO]);

  beforeAll(async () => {
    process.env.DB_NOMBRE = process.env.DB_NOMBRE_PRUEBAS ?? 'licencias_test';
    process.env.JWT_SECRETO = process.env.JWT_SECRETO ?? 'secreto-de-pruebas';
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(ASISTENTE_IA)
      .useValue({ disponible: false, redactar: () => Promise.resolve(null) })
      .compile();
    app = configurarAplicacion(modulo.createNestApplication());
    await app.init();
    ds = app.get(DataSource);
    http = request(app.getHttpServer());
    await limpiar();
    admin = (await login('admin', 'demo123').expect(200)).body.token as string;
  });

  afterAll(async () => {
    await limpiar();
    await app.close();
  });

  it('crea la cuenta con clave temporal: solo deja ver la cuenta y cambiarla', async () => {
    const datos = { usuario: USUARIO, nombre: 'Gestora de Pruebas', rol: 'GESTOR' };
    await http.post('/api/usuarios').set(auth(admin)).send({ ...datos, claveAdmin: 'mala' }).expect(422);
    await http.post('/api/usuarios').set(auth(admin)).send({ ...datos, usuario: '70112233', claveAdmin: 'demo123' }).expect(400);
    const creada = await http.post('/api/usuarios').set(auth(admin)).send({ ...datos, claveAdmin: 'demo123' }).expect(201);
    expect(creada.body).toMatchObject({ usuario: USUARIO, nombre: 'GESTORA DE PRUEBAS', rol: 'GESTOR', claveTemporal: expect.any(String) });
    await http.post('/api/usuarios').set(auth(admin)).send({ ...datos, claveAdmin: 'demo123' }).expect(409);

    const sesion = await login(USUARIO, creada.body.claveTemporal).expect(200);
    expect(sesion.body.usuario.debeCambiarClave).toBe(true);
    const temporal = sesion.body.token as string;
    await http.get('/api/expedientes').set(auth(temporal)).expect(403);
    await http.get('/api/cuenta').set(auth(temporal)).expect(200);
    const cambio = await http.patch('/api/cuenta/clave').set(auth(temporal)).send({ claveActual: creada.body.claveTemporal, claveNueva: 'Gestora2026' }).expect(200);
    await http.get('/api/expedientes').set(auth(cambio.body.token as string)).expect(200);
    expect((await login(USUARIO, 'Gestora2026').expect(200)).body.usuario.debeCambiarClave).toBe(false);
  });

  it('restablece la clave y desactiva o reactiva la cuenta sin borrarla', async () => {
    const [{ id }] = await ds.query(`SELECT id FROM usuarios WHERE usuario = $1`, [USUARIO]);
    const restablecida = await http.post(`/api/usuarios/${id}/clave-temporal`).set(auth(admin)).send({ claveAdmin: 'demo123' }).expect(200);
    await login(USUARIO, 'Gestora2026').expect(401);
    expect((await login(USUARIO, restablecida.body.claveTemporal).expect(200)).body.usuario.debeCambiarClave).toBe(true);

    await http.patch(`/api/usuarios/${id}/estado`).set(auth(admin)).send({ activo: false, claveAdmin: 'demo123' }).expect(200, { id, usuario: USUARIO, activo: false });
    await login(USUARIO, restablecida.body.claveTemporal).expect(401);
    await http.patch(`/api/usuarios/${id}/estado`).set(auth(admin)).send({ activo: true, claveAdmin: 'demo123' }).expect(200);
    await login(USUARIO, restablecida.body.claveTemporal).expect(200);

    const [{ id: idAdmin }] = await ds.query(`SELECT id FROM usuarios WHERE usuario = 'admin'`);
    await http.patch(`/api/usuarios/${idAdmin}/estado`).set(auth(admin)).send({ activo: false, claveAdmin: 'demo123' }).expect(422);
    const acciones = (await ds.query(`SELECT accion, valor_nuevo FROM auditoria WHERE entidad = 'usuario' AND entidad_id = $1`, [id])) as { accion: string; valor_nuevo: unknown }[];
    expect(acciones.map((a) => a.accion)).toEqual(expect.arrayContaining(['CREAR_CUENTA', 'RESTABLECER_CLAVE', 'DESACTIVAR_CUENTA', 'ACTIVAR_CUENTA']));
    expect(JSON.stringify(acciones)).not.toContain(restablecida.body.claveTemporal);
  });
});
