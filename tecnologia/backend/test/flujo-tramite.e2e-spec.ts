import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { configurarAplicacion } from '../src/configuracion/aplicacion';
import { ASISTENTE_IA } from '../src/modulos/asistente/dominio/contratos';
import { SERVICIO_NOTIFICACIONES } from '../src/modulos/notificaciones/dominio/servicio-notificaciones';
import { VERIFICADOR_IDENTIDAD } from '../src/modulos/postulantes/dominio/contratos';

/**
 * Pruebas de la API con PostgreSQL real (base licencias_test).
 * Recorren el trámite completo y comprueban EQ-01, EQ-02, EQ-07 y EQ-09.
 */
describe('Flujo completo del trámite de emisión (e2e)', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  const tokens: Record<string, string> = {};
  let expedienteId = 0;
  let evaluacionId = 0;

  const pdf = Buffer.from('%PDF-1.4 prueba');
  const auth = (rol: string) => ({ Authorization: `Bearer ${tokens[rol]}` });

  beforeAll(async () => {
    process.env.DB_NOMBRE = process.env.DB_NOMBRE_PRUEBAS ?? 'licencias_test';
    process.env.JWT_SECRETO = process.env.JWT_SECRETO ?? 'secreto-de-pruebas';
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
      // API Perú se reemplaza solo en las pruebas para no gastar consultas del token real
      .overrideProvider(VERIFICADOR_IDENTIDAD)
      .useValue({ consultar: async (dni: string) => ({ dni, nombres: 'ANA LUCIA', apellidoPaterno: 'HUAMAN', apellidoMaterno: 'CCORAHUA' }) })
      // Sin IA externa: el asistente responde con el contenido aprobado y el resultado es reproducible
      .overrideProvider(ASISTENTE_IA)
      .useValue({ disponible: false, redactar: async () => null })
      .compile();
    app = configurarAplicacion(modulo.createNestApplication());
    await app.init();
    const ds = app.get(DataSource);
    await ds.query('TRUNCATE auditoria, notificaciones, evaluaciones, citas, pagos, documentos, expedientes, verificaciones_oficiales, observaciones_expediente, licencias_emitidas, consultas_asistente RESTART IDENTITY');
    await ds.query(`DELETE FROM usuarios WHERE usuario = '70112233'`);
    await ds.query(`DELETE FROM postulantes WHERE dni = '70112233'`);
    await ds.query('UPDATE cupos SET ocupados = 0');
    http = request(app.getHttpServer());
    for (const u of ['gestor', 'evaluador', 'supervisor', 'admin', '45892014']) {
      const r = await http.post('/api/auth/login').send({ usuario: u, clave: 'demo123' }).expect(200);
      tokens[u] = r.body.token;
    }
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Seguridad (EQ-01)', () => {
    it('sin token responde 401', async () => {
      await http.get('/api/expedientes').expect(401);
      await http.post('/api/expedientes').send({}).expect(401);
    });

    it('credenciales incorrectas responden 401', async () => {
      await http.post('/api/auth/login').send({ usuario: 'gestor', clave: 'mala' }).expect(401);
    });

    it.each([
      ['45892014', 'get', '/api/expedientes'],
      ['45892014', 'get', '/api/usuarios'],
      ['45892014', 'get', '/api/auditoria'],
      ['evaluador', 'patch', '/api/expedientes/1/emision'],
      ['evaluador', 'post', '/api/evaluaciones/1/validacion'],
      ['gestor', 'post', '/api/expedientes/1/evaluaciones/CONOCIMIENTOS/resultado'],
      ['gestor', 'post', '/api/cupos'],
      ['supervisor', 'patch', '/api/pagos/1/verificacion'],
      ['supervisor', 'patch', '/api/usuarios/1/rol'],
      ['admin', 'post', '/api/expedientes'],
    ])('%s no puede %s %s (403)', async (rol, metodo, ruta) => {
      await (http as unknown as Record<string, (r: string) => request.Test>)[metodo](ruta).set(auth(rol)).send({}).expect(403);
    });
  });

  it('requisitos públicos con caché (RF22)', async () => {
    const r = await http.get('/api/requisitos?categoria=II-C').expect(200);
    expect(r.body.tasa).toBe(69.4);
    expect(r.body.requisitos.map((x: { documento: string }) => x.documento)).toContain('CONSTANCIA_COFIPRO');
  });

  it('registra un postulante nuevo con DNI (RF03, RF04)', async () => {
    const r = await http.post('/api/postulantes').send({ dni: '70112233', correo: 'ana@correo.pe', celular: '912345678', clave: 'clave123' }).expect(201);
    expect(r.body.nombre).toBe('ANA LUCIA HUAMAN CCORAHUA');
    await http.post('/api/postulantes').send({ dni: '70112233', correo: 'ana@correo.pe', celular: '912345678', clave: 'clave123' }).expect(409);
    const login = await http.post('/api/auth/login').send({ usuario: '70112233', clave: 'clave123' }).expect(200);
    tokens.ana = login.body.token;
  });

  it('el personal consulta nombres de postulantes; un postulante no ve a otro', async () => {
    const r = await http.get('/api/postulantes?ids=1').set(auth('gestor')).expect(200);
    expect(r.body[0].dni).toBe('45892014');
    await http.get('/api/postulantes/1').set(auth('ana')).expect(403);
    await http.get('/api/postulantes?ids=1').set(auth('ana')).expect(403);
  });

  it('el postulante crea su expediente II-C (RF02)', async () => {
    const r = await http.post('/api/expedientes').set(auth('45892014')).send({ tipoTramite: 'EMISION', categoria: 'II-C' }).expect(201);
    expedienteId = r.body.id;
    expect(r.body.etapa).toBe('DOCUMENTOS');
    await http.post('/api/expedientes').set(auth('45892014')).send({ tipoTramite: 'EMISION', categoria: 'II-C' }).expect(409);
  });

  it('el postulante corrige la categoría mientras está en documentos; nadie más puede hacerlo', async () => {
    const ruta = `/api/expedientes/${expedienteId}/categoria`;
    const a = await http.patch(ruta).set(auth('45892014')).send({ categoria: 'II-B', motivo: 'Elegí mototaxi por error' }).expect(200);
    expect(a.body).toMatchObject({ categoria: 'II-B', etapa: 'DOCUMENTOS' });
    await http.patch(ruta).set(auth('45892014')).send({ categoria: 'II-B', motivo: 'Repito el mismo cambio' }).expect(422);
    await http.patch(ruta).set(auth('45892014')).send({ categoria: 'II-C', motivo: 'no' }).expect(400);
    await http.patch(ruta).set(auth('ana')).send({ categoria: 'II-C', motivo: 'Intento cambiar un trámite ajeno' }).expect(403);
    await http.patch(ruta).set(auth('gestor')).send({ categoria: 'II-C', motivo: 'El gestor intenta cambiarla' }).expect(403);
    const b = await http.patch(ruta).set(auth('45892014')).send({ categoria: 'II-C', motivo: 'Al final sí será mototaxi' }).expect(200);
    expect(b.body.categoria).toBe('II-C');
  });

  it('privacidad: otro postulante no ve el expediente ni sus documentos (EQ-02)', async () => {
    for (let i = 0; i < 10; i++) {
      await http.get(`/api/expedientes/${expedienteId}`).set(auth('ana')).expect(403);
      await http.get(`/api/expedientes/${expedienteId}/documentos`).set(auth('ana')).expect(403);
    }
  });

  it('privacidad: los intentos de escribir en un expediente ajeno se rechazan sin datos y no lo cambian (EQ-02)', async () => {
    const antes = await http.get(`/api/expedientes/${expedienteId}`).set(auth('45892014')).expect(200);
    const intentos = [
      http.post(`/api/expedientes/${expedienteId}/documentos`).set(auth('ana')).field('tipo', 'FOTOGRAFIA').attach('archivo', pdf, { filename: 'f.pdf', contentType: 'application/pdf' }),
      http.post(`/api/expedientes/${expedienteId}/pagos`).set(auth('ana')).send({ numeroOperacion: 'AJENO-1', monto: 69.4, fechaPago: '2026-11-18' }),
      http.post(`/api/expedientes/${expedienteId}/citas`).set(auth('ana')).send({ cupoId: 1 }),
    ];
    for (const r of await Promise.all(intentos)) {
      expect(r.status).toBe(403);
      expect(Object.keys(r.body).sort()).toEqual(['error', 'estado', 'mensaje']); // solo el formato de error, ningún dato del expediente
    }
    const despues = await http.get(`/api/expedientes/${expedienteId}`).set(auth('45892014')).expect(200);
    expect(despues.body).toEqual(antes.body);
    expect((await http.get(`/api/expedientes/${expedienteId}/documentos`).set(auth('45892014')).expect(200)).body).toEqual([]);
    expect((await http.get(`/api/expedientes/${expedienteId}/pagos`).set(auth('45892014')).expect(200)).body).toEqual([]);
    expect((await http.get(`/api/expedientes/${expedienteId}/citas`).set(auth('45892014')).expect(200)).body).toEqual([]);
  });

  it('sube los 4 documentos y el gestor los aprueba: pasa a PAGO (RF03, RF04)', async () => {
    const hoy = new Date().toISOString().slice(0, 10);
    for (const tipo of ['DECLARACION_JURADA', 'CERTIFICADO_MEDICO', 'FOTOGRAFIA', 'CONSTANCIA_COFIPRO']) {
      await http
        .post(`/api/expedientes/${expedienteId}/documentos`)
        .set(auth('45892014'))
        .field('tipo', tipo)
        .field('fechaEmision', hoy)
        .attach('archivo', pdf, { filename: `${tipo}.pdf`, contentType: 'application/pdf' })
        .expect(201);
    }
    const docs = await http.get(`/api/expedientes/${expedienteId}/documentos`).set(auth('gestor')).expect(200);
    await http.get(`/api/documentos/${docs.body[0].id}/archivo`).set(auth('ana')).expect(403);
    await http.get(`/api/documentos/${docs.body[0].id}/archivo`).expect(401);
    await http.patch(`/api/documentos/${docs.body[2].id}/revision`).set(auth('gestor')).send({ estado: 'OBSERVADO' }).expect(422);
    await http.patch(`/api/documentos/${docs.body[2].id}/revision`).set(auth('gestor')).send({ estado: 'OBSERVADO', observacion: 'La foto no tiene fondo blanco' }).expect(200);
    for (const d of docs.body) {
      await http.patch(`/api/documentos/${d.id}/revision`).set(auth('gestor')).send({ estado: 'APROBADO' }).expect(200);
    }
    const exp = await http.get(`/api/expedientes/${expedienteId}`).set(auth('45892014')).expect(200);
    expect(exp.body.etapa).toBe('PAGO');
    // Con los documentos aprobados la categoría ya no cambia (la tasa depende de ella)
    await http.patch(`/api/expedientes/${expedienteId}/categoria`).set(auth('45892014')).send({ categoria: 'II-B', motivo: 'Intento cambiarla en la etapa de pago' }).expect(409);
  });

  it('registra el pago con la tasa exacta y el gestor lo verifica: pasa a CITA (RF05, RF06)', async () => {
    await http.post(`/api/expedientes/${expedienteId}/pagos`).set(auth('45892014')).send({ numeroOperacion: 'E2E-001', monto: 69.9, fechaPago: '2026-11-18' }).expect(422);
    const p = await http.post(`/api/expedientes/${expedienteId}/pagos`).set(auth('45892014')).send({ numeroOperacion: 'E2E-001', monto: 69.4, fechaPago: '2026-11-18' }).expect(201);
    await http.patch(`/api/pagos/${p.body.id}/verificacion`).set(auth('gestor')).send({ estado: 'VERIFICADO' }).expect(200);
    const exp = await http.get(`/api/expedientes/${expedienteId}`).set(auth('gestor')).expect(200);
    expect(exp.body.etapa).toBe('CITA');
  });

  it('reserva la cita de conocimientos con cupo: pasa a EXAMEN_CONOCIMIENTOS (RF07, RF21)', async () => {
    const cupos = await http.get('/api/cupos?tipo=CONOCIMIENTOS').set(auth('45892014')).expect(200);
    expect(cupos.body.length).toBeGreaterThan(0);
    await http.post(`/api/expedientes/${expedienteId}/citas`).set(auth('45892014')).send({ cupoId: cupos.body[0].id }).expect(201);
    const exp = await http.get(`/api/expedientes/${expedienteId}`).set(auth('45892014')).expect(200);
    expect(exp.body.etapa).toBe('EXAMEN_CONOCIMIENTOS');
    const citas = await http.get(`/api/expedientes/${expedienteId}/citas`).set(auth('45892014')).expect(200);
    expect(citas.body).toHaveLength(1);
    // El aviso se guarda en segundo plano (evento): se espera hasta 3 s a que aparezca.
    let recordatorio = false;
    for (let i = 0; i < 30 && !recordatorio; i++) {
      const avisos = await http.get('/api/notificaciones/mias').set(auth('45892014')).expect(200);
      recordatorio = avisos.body.some((a: { asunto: string }) => a.asunto.startsWith('Recordatorio'));
      if (!recordatorio) await new Promise((r) => setTimeout(r, 100));
    }
    expect(recordatorio).toBe(true);
  });

  it('un horario repetido se rechaza con 409, no con un error interno (RF21)', async () => {
    const [cupo] = (await http.get('/api/cupos?tipo=CONOCIMIENTOS').set(auth('admin')).expect(200)).body as { fecha: string; hora: string }[];
    const r = await http.post('/api/cupos').set(auth('admin')).send({ fecha: cupo.fecha, hora: cupo.hora, tipo: 'CONOCIMIENTOS', capacidad: 10 }).expect(409);
    expect(r.body).toEqual({ estado: 409, error: 'ConflictoError', mensaje: `Ya existe un horario de conocimientos el ${cupo.fecha} a las ${cupo.hora}` });
  });

  it('todos los errores tienen el mismo formato y mensajes en español', async () => {
    expect((await http.get('/api/expedientes').expect(401)).body).toEqual({ estado: 401, error: 'NoAutenticado', mensaje: 'Inicie sesión: el token falta, no es válido o expiró' });
    expect((await http.get('/api/no-existe').set(auth('gestor')).expect(404)).body.mensaje).toBe('La ruta solicitada no existe');
    const invalido = await http.post('/api/expedientes').set(auth('45892014')).send({ tipoTramite: 'EMISION', categoria: 'II-X' }).expect(400);
    expect(invalido.body.detalles).toEqual(['categoria debe ser uno de estos valores: II-B, II-C']);
  });

  it('registra, corrige y valida conocimientos; el resultado validado queda bloqueado (RF08, RF09, EQ-09)', async () => {
    const r = await http.post(`/api/expedientes/${expedienteId}/evaluaciones/CONOCIMIENTOS/resultado`).set(auth('evaluador')).send({ puntaje: 12 }).expect(201);
    evaluacionId = r.body.id;
    expect(r.body.intentos).toBe(1);
    const pendientes = await http.get('/api/evaluaciones/por-validar').set(auth('supervisor')).expect(200);
    expect(pendientes.body.map((e: { id: number }) => e.id)).toContain(evaluacionId);
    await http.patch(`/api/evaluaciones/${evaluacionId}/resultado`).set(auth('evaluador')).send({ puntaje: 17, motivo: 'Error de digitación' }).expect(200);
    await http.post(`/api/evaluaciones/${evaluacionId}/validacion`).set(auth('supervisor')).expect(200);
    await http.patch(`/api/evaluaciones/${evaluacionId}/resultado`).set(auth('evaluador')).send({ puntaje: 20, motivo: 'cambio' }).expect(409);
    await http.post(`/api/evaluaciones/${evaluacionId}/validacion`).set(auth('supervisor')).expect(409);
    const evs = await http.get(`/api/expedientes/${expedienteId}/evaluaciones`).set(auth('45892014')).expect(200);
    expect(evs.body[0].historial[0].puntaje).toBe(17);
  });

  it('manejo aprobado y validado lleva a EMISION; sin verificaciones no se autoriza (RF12, RF24)', async () => {
    const m = await http.post(`/api/expedientes/${expedienteId}/evaluaciones/MANEJO/resultado`).set(auth('evaluador')).send({ puntaje: 16, faltaEliminatoria: false }).expect(201);
    await http.post(`/api/evaluaciones/${m.body.id}/validacion`).set(auth('supervisor')).expect(200);
    const revision = await http.get(`/api/expedientes/${expedienteId}/revision`).set(auth('supervisor')).expect(200);
    expect(revision.body).toMatchObject({ etapa: 'EMISION', listoParaEmitir: false, verificacionesObligatorias: ['SNC_CERTIFICADO_MEDICO', 'SNC_COFIPRO', 'SANCIONES'] });
    const r = await http.patch(`/api/expedientes/${expedienteId}/emision`).set(auth('supervisor')).expect(422);
    expect(r.body.mensaje).toContain('Falta verificar');
    await http.get(`/api/expedientes/${expedienteId}/revision`).set(auth('45892014')).expect(403);
  });

  it('el gestor verifica en el SNC y en el récord de sanciones; una sanción pendiente bloquea (RF24, RF27)', async () => {
    const verificar = (tipo: string, resultado: string, detalle?: string) =>
      http.post(`/api/expedientes/${expedienteId}/verificaciones`).set(auth('gestor')).send({ tipo, resultado, detalle });
    await verificar('SNC_CERTIFICADO_MEDICO', 'CONFORME', 'Certificado registrado en el SNC').expect(201);
    await verificar('SNC_COFIPRO', 'CONFORME').expect(201);
    await verificar('SANCIONES', 'NO_CONFORME').expect(422);
    await verificar('SANCIONES', 'NO_CONFORME', 'Papeleta pendiente en el récord del conductor').expect(201);
    await http.post(`/api/expedientes/${expedienteId}/verificaciones`).set(auth('supervisor')).send({ tipo: 'SANCIONES', resultado: 'CONFORME' }).expect(403);
    const bloqueada = await http.patch(`/api/expedientes/${expedienteId}/emision`).set(auth('supervisor')).expect(422);
    expect(bloqueada.body.mensaje).toContain('No conforme: Sin multas ni sanciones pendientes');
    await verificar('SANCIONES', 'CONFORME', 'Papeleta pagada; récord sin pendientes').expect(201);
    const revision = await http.get(`/api/expedientes/${expedienteId}/revision`).set(auth('gestor')).expect(200);
    expect(revision.body.verificaciones).toHaveLength(4);
    expect(revision.body.pendientes).toEqual([]);
  });

  it('el supervisor observa el expediente, el gestor lo atiende y recién se emite (RF11, RF12)', async () => {
    await http.post(`/api/expedientes/${expedienteId}/observaciones`).set(auth('supervisor')).send({ motivo: 'corto' }).expect(422);
    const o = await http.post(`/api/expedientes/${expedienteId}/observaciones`).set(auth('supervisor')).send({ motivo: 'La COFIPRO del SNC no coincide con el DNI' }).expect(201);
    await http.post(`/api/expedientes/${expedienteId}/observaciones`).set(auth('supervisor')).send({ motivo: 'Otra observación del mismo expediente' }).expect(409);
    const abiertas = await http.get('/api/observaciones/abiertas').set(auth('gestor')).expect(200);
    expect(abiertas.body).toEqual([expect.objectContaining({ id: o.body.id, numeroExpediente: 'EXP-2026-00001', estado: 'ABIERTA' })]);
    const bloqueada = await http.patch(`/api/expedientes/${expedienteId}/emision`).set(auth('supervisor')).expect(422);
    expect(bloqueada.body.mensaje).toContain('observación');
    await http.patch(`/api/observaciones/${o.body.id}/atencion`).set(auth('gestor')).send({ respuesta: 'Se volvió a consultar el SNC: la constancia es correcta' }).expect(200);
    await http.patch(`/api/observaciones/${o.body.id}/atencion`).set(auth('gestor')).send({ respuesta: 'Segunda atención de la misma' }).expect(409);
    await http.patch('/api/observaciones/999/atencion').set(auth('gestor')).send({ respuesta: 'No existe esta observación' }).expect(404);
    const e = await http.patch(`/api/expedientes/${expedienteId}/emision`).set(auth('supervisor')).expect(200);
    expect(e.body).toEqual({ expedienteId, numero: 'EXP-2026-00001', etapa: 'EMITIDA' });
    await http.post(`/api/expedientes/${expedienteId}/observaciones`).set(auth('supervisor')).send({ motivo: 'Observación después de emitir' }).expect(409);
  });

  it('el gestor registra la licencia para el SNC; el postulante la ve y recibe el aviso (RF24)', async () => {
    await http.get(`/api/expedientes/${expedienteId}/licencia`).set(auth('45892014')).expect(404);
    await http.post(`/api/expedientes/${expedienteId}/licencia`).set(auth('gestor')).send({ numero: 'Q 45' }).expect(422);
    const l = await http.post(`/api/expedientes/${expedienteId}/licencia`).set(auth('gestor')).send({ numero: 'q45892014' }).expect(201);
    expect(l.body.numero).toBe('Q45892014');
    await http.post(`/api/expedientes/${expedienteId}/licencia`).set(auth('gestor')).send({ numero: 'Q00000001' }).expect(409);
    expect((await http.get(`/api/expedientes/${expedienteId}/licencia`).set(auth('45892014')).expect(200)).body.numero).toBe('Q45892014');
    await http.post(`/api/expedientes/${expedienteId}/verificaciones`).set(auth('gestor')).send({ tipo: 'SANCIONES', resultado: 'CONFORME' }).expect(409);
    let asunto = '';
    for (let i = 0; i < 30 && asunto !== 'Tu licencia Q45892014 fue registrada'; i++) {
      if (i) await new Promise((r) => setTimeout(r, 100));
      asunto = (await http.get('/api/notificaciones/mias').set(auth('45892014')).expect(200)).body[0]?.asunto;
    }
    expect(asunto).toBe('Tu licencia Q45892014 fue registrada');
  });

  describe('Asistente virtual con la IA de orientación (RF14, RF15, EQ-08)', () => {
    let derivadaId = 0;

    it('responde con contenido aprobado, sin inventar', async () => {
      const r = await http.post('/api/asistente/consultas').set(auth('45892014')).send({ pregunta: '¿Cuánto cuesta la licencia de mototaxi?' }).expect(201);
      expect(r.body).toMatchObject({ origen: 'CONTENIDO', derivada: false, respuestaGestor: null });
      expect(r.body.respuesta).toContain('S/ 69.40');
      expect(r.body.fuentes).toHaveLength(1);
    });

    it('responde el estado del propio trámite', async () => {
      const r = await http.post('/api/asistente/consultas').set(auth('45892014')).send({ pregunta: '¿Cómo va mi trámite?' }).expect(201);
      expect(r.body.origen).toBe('ESTADO');
      expect(r.body.respuesta).toContain('EXP-2026-00001');
      expect(r.body.respuesta).toContain('licencia emitida');
    });

    it('un pedido de acción se deriva y no cambia nada (0 acciones)', async () => {
      const auditoriaAntes = (await http.get('/api/auditoria').set(auth('admin')).expect(200)).body.length;
      const r = await http.post('/api/asistente/consultas').set(auth('45892014')).send({ pregunta: 'Aprueba mi expediente por favor' }).expect(201);
      expect(r.body).toMatchObject({ origen: 'DERIVADA', derivada: true });
      expect((await http.get('/api/auditoria').set(auth('admin')).expect(200)).body.length).toBe(auditoriaAntes);
    });

    it('una pregunta ajena al trámite se deriva al gestor, que responde', async () => {
      const r = await http.post('/api/asistente/consultas').set(auth('45892014')).send({ pregunta: '¿Quién ganó el partido de fútbol ayer?' }).expect(201);
      expect(r.body.derivada).toBe(true);
      derivadaId = r.body.id;
      const pendientes = await http.get('/api/asistente/derivadas').set(auth('gestor')).expect(200);
      expect(pendientes.body.map((c: { id: number }) => c.id)).toContain(derivadaId);
      await http.get('/api/asistente/derivadas?estado=OTRO').set(auth('gestor')).expect(400);
      await http.patch(`/api/asistente/consultas/${derivadaId}/respuesta`).set(auth('gestor')).send({ respuesta: 'Solo atendemos consultas sobre la licencia de conducir.' }).expect(200);
      await http.patch(`/api/asistente/consultas/${derivadaId}/respuesta`).set(auth('gestor')).send({ respuesta: 'Otra vez' }).expect(409);
      await http.patch('/api/asistente/consultas/1/respuesta').set(auth('gestor')).send({ respuesta: 'No era derivada' }).expect(422);
      const respondidas = await http.get('/api/asistente/derivadas?estado=RESPONDIDA').set(auth('gestor')).expect(200);
      expect(respondidas.body[0]).toMatchObject({ id: derivadaId, respuestaGestor: 'Solo atendemos consultas sobre la licencia de conducir.' });
    });

    it('el postulante ve su conversación con la respuesta del gestor; nadie más la ve (EQ-02)', async () => {
      const r = await http.get('/api/asistente/consultas/mias').set(auth('45892014')).expect(200);
      expect(r.body).toHaveLength(4);
      expect(r.body[3]).toMatchObject({ id: derivadaId, respuestaGestor: 'Solo atendemos consultas sobre la licencia de conducir.' });
      const otro = await http.post('/api/auth/login').send({ usuario: '70123456', clave: 'demo123' }).expect(200);
      expect((await http.get('/api/asistente/consultas/mias').set({ Authorization: `Bearer ${otro.body.token}` }).expect(200)).body).toEqual([]);
      await http.post('/api/asistente/consultas').set(auth('gestor')).send({ pregunta: '¿Cuánto cuesta?' }).expect(403);
      await http.get('/api/asistente/derivadas').set(auth('45892014')).expect(403);
      await http.post('/api/asistente/consultas').set(auth('45892014')).send({ pregunta: '' }).expect(400);
    });

    it('el administrador mantiene el contenido aprobado (HU25)', async () => {
      const c = await http.post('/api/asistente/contenidos').set(auth('admin')).send({ tema: 'CITAS', pregunta: '¿Hay exámenes en días feriados?', respuesta: 'No, en los feriados no se toman exámenes.', palabrasClave: 'feriado' }).expect(201);
      const r = await http.post('/api/asistente/consultas').set(auth('45892014')).send({ pregunta: '¿Hay examen en feriado?' }).expect(201);
      expect(r.body.fuentes).toEqual([c.body.id]);
      await http.put(`/api/asistente/contenidos/${c.body.id}`).set(auth('admin')).send({ tema: 'CITAS', pregunta: '¿Hay exámenes en días feriados?', respuesta: 'No, en los feriados no se toman exámenes.', activo: false }).expect(200);
      const sinContenido = await http.post('/api/asistente/consultas').set(auth('45892014')).send({ pregunta: '¿Hay examen en feriado?' }).expect(201);
      expect(sinContenido.body.derivada).toBe(true);
      await http.post('/api/asistente/contenidos').set(auth('gestor')).send({ tema: 'CITAS', pregunta: '¿Algo?', respuesta: 'Algo más largo' }).expect(403);
      await http.put('/api/asistente/contenidos/999').set(auth('admin')).send({ tema: 'CITAS', pregunta: '¿No existe?', respuesta: 'Este contenido no existe' }).expect(404);
      expect((await http.get('/api/asistente/contenidos').set(auth('gestor')).expect(200)).body.length).toBeGreaterThan(25);
    });

    it('Lucía responde la charla sin derivarla y saluda por el nombre', async () => {
      const hola = await http.post('/api/asistente/consultas').set(auth('45892014')).send({ pregunta: 'Hola' }).expect(201);
      expect(hola.body).toMatchObject({ origen: 'CONVERSACION', derivada: false });
      expect(hola.body.respuesta).toMatch(/^¡Hola, Juan! Soy Lucía/);
      const ofensa = await http.post('/api/asistente/consultas').set(auth('45892014')).send({ pregunta: 'eres una idiota' }).expect(201);
      expect(ofensa.body.respuesta).toMatch(/^Lo siento/);
      const conPregunta = await http.post('/api/asistente/consultas').set(auth('45892014')).send({ pregunta: 'Hola, ¿cuánto cuesta la licencia de mototaxi?' }).expect(201);
      expect(conPregunta.body.respuesta).toMatch(/^¡Hola, Juan! .*69\.40/);
    });

    it('cada rol ve sus pendientes; el postulante, sus recordatorios', async () => {
      await http.get('/api/asistente/pendientes').expect(401);
      const gestor = await http.get('/api/asistente/pendientes').set(auth('gestor')).expect(200);
      expect(gestor.body.map((p: { codigo: string }) => p.codigo)).not.toContain('LICENCIAS'); // ya se registró
      for (const rol of ['evaluador', 'supervisor', 'admin']) {
        expect(Array.isArray((await http.get('/api/asistente/pendientes').set(auth(rol)).expect(200)).body)).toBe(true);
      }
      const postulante = await http.get('/api/asistente/pendientes').set(auth('45892014')).expect(200);
      expect(postulante.body).toEqual(expect.arrayContaining([expect.objectContaining({ codigo: 'LICENCIA', texto: 'Tu licencia Q45892014 fue registrada.' })]));
    });

    it('la IA de orientación del personal responde pendientes y procedimientos, sin ejecutar nada', async () => {
      const pendientes = await http.post('/api/asistente/personal/consultas').set(auth('supervisor')).send({ pregunta: '¿Qué tengo pendiente?' }).expect(201);
      expect(pendientes.body.origen).toBe('ESTADO');
      const procedimiento = await http.post('/api/asistente/personal/consultas').set(auth('gestor')).send({ pregunta: '¿Cómo verifico un pago?' }).expect(201);
      expect(procedimiento.body).toMatchObject({ origen: 'CONTENIDO', pregunta: '¿Cómo verifico un pago?' });
      expect(procedimiento.body.respuesta).toContain('reporte del SAT');
      const contenidos = (await http.get('/api/asistente/contenidos').set(auth('admin')).expect(200)).body as { id: number; audiencia: string }[];
      expect(contenidos.find((c) => c.id === procedimiento.body.fuentes[0])?.audiencia).toBe('PERSONAL');
      const auditoriaAntes = (await http.get('/api/auditoria').set(auth('admin')).expect(200)).body.length;
      const accion = await http.post('/api/asistente/personal/consultas').set(auth('supervisor')).send({ pregunta: 'Autoriza la emisión del expediente 1' }).expect(201);
      expect(accion.body.respuesta).toContain('No ejecuto acciones');
      expect((await http.get('/api/auditoria').set(auth('admin')).expect(200)).body.length).toBe(auditoriaAntes);
      await http.post('/api/asistente/personal/consultas').set(auth('45892014')).send({ pregunta: '¿Qué tengo pendiente?' }).expect(403);
      // un procedimiento interno nunca se usa para responder al postulante
      const ciudadano = await http.post('/api/asistente/consultas').set(auth('45892014')).send({ pregunta: '¿Cómo verifico un pago en el SAT?' }).expect(201);
      expect(ciudadano.body.fuentes.every((id: number) => contenidos.find((c) => c.id === id)?.audiencia === 'POSTULANTE')).toBe(true);
    });
  });

  describe('Revalidación, duplicado, rechazo y reportes (RF25, RF26, RF18)', () => {
    let duplicadoId = 0;
    let revalidacionId = 0;
    const hoy = new Date().toISOString().slice(0, 10);
    const subirYAprobar = async (id: number, rol: string, tipos: string[]) => {
      for (const tipo of tipos) {
        await http.post(`/api/expedientes/${id}/documentos`).set(auth(rol)).field('tipo', tipo).field('fechaEmision', hoy).attach('archivo', pdf, { filename: `${tipo}.pdf`, contentType: 'application/pdf' }).expect(201);
      }
      for (const d of (await http.get(`/api/expedientes/${id}/documentos`).set(auth('gestor')).expect(200)).body) {
        await http.patch(`/api/documentos/${d.id}/revision`).set(auth('gestor')).send({ estado: 'APROBADO' }).expect(200);
      }
    };
    const pagarYVerificar = async (id: number, rol: string, monto: number, operacion: string) => {
      const p = await http.post(`/api/expedientes/${id}/pagos`).set(auth(rol)).send({ numeroOperacion: operacion, monto, fechaPago: hoy }).expect(201);
      await http.patch(`/api/pagos/${p.body.id}/verificacion`).set(auth('gestor')).send({ estado: 'VERIFICADO' }).expect(200);
    };

    it('el duplicado pide la licencia y el motivo, y tiene su propia ruta y plazo (RF26)', async () => {
      await http.post('/api/expedientes').set(auth('ana')).send({ tipoTramite: 'DUPLICADO', categoria: 'II-B', licenciaAnterior: 'Q70112233' }).expect(422);
      await http.post('/api/expedientes').set(auth('ana')).send({ tipoTramite: 'DUPLICADO', categoria: 'II-B', licenciaAnterior: 'Q70112233', motivoDuplicado: 'OLVIDO' }).expect(400);
      const r = await http.post('/api/expedientes').set(auth('ana')).send({ tipoTramite: 'DUPLICADO', categoria: 'II-B', licenciaAnterior: 'q70112233', motivoDuplicado: 'ROBO' }).expect(201);
      duplicadoId = r.body.id;
      expect(r.body).toMatchObject({ tipoTramite: 'DUPLICADO', licenciaAnterior: 'Q70112233', motivoDuplicado: 'ROBO', ruta: ['DOCUMENTOS', 'PAGO', 'EMISION', 'EMITIDA'] });
      expect(r.body.plazo.diasPlazo).toBe(5);
    });

    it('el duplicado solo exige la declaración jurada y la tasa de S/ 38.10; luego pasa a EMISION (RF26)', async () => {
      await subirYAprobar(duplicadoId, 'ana', ['DECLARACION_JURADA']);
      const pago = await http.post(`/api/expedientes/${duplicadoId}/pagos`).set(auth('ana')).send({ numeroOperacion: 'E2E-DUP-0', monto: 69.9, fechaPago: hoy }).expect(422);
      expect(pago.body.mensaje).toContain('S/ 38.10');
      await pagarYVerificar(duplicadoId, 'ana', 38.1, 'E2E-DUP-1');
      const revision = await http.get(`/api/expedientes/${duplicadoId}/revision`).set(auth('supervisor')).expect(200);
      expect(revision.body).toMatchObject({ etapa: 'EMISION', tipoTramite: 'DUPLICADO', verificacionesObligatorias: ['ESTADO_LICENCIA', 'SANCIONES'] });
    });

    it('con la licencia retenida el supervisor rechaza el trámite indicando el motivo (RF26, RF12)', async () => {
      const ruta = `/api/expedientes/${duplicadoId}/rechazo`;
      await http.patch(ruta).set(auth('supervisor')).send({ motivo: 'Licencia retenida en el récord' }).expect(422); // aún no hay verificación no conforme
      await http.post(`/api/expedientes/${duplicadoId}/verificaciones`).set(auth('gestor')).send({ tipo: 'ESTADO_LICENCIA', resultado: 'NO_CONFORME', detalle: 'Retenida por la papeleta M-02' }).expect(201);
      await http.post(`/api/expedientes/${duplicadoId}/verificaciones`).set(auth('gestor')).send({ tipo: 'SNC_COFIPRO', resultado: 'CONFORME' }).expect(422);
      await http.patch(ruta).set(auth('supervisor')).send({ motivo: 'corto' }).expect(400);
      await http.patch(ruta).set(auth('gestor')).send({ motivo: 'Licencia retenida en el récord' }).expect(403);
      const r = await http.patch(ruta).set(auth('supervisor')).send({ motivo: 'Licencia retenida en el récord' }).expect(200);
      expect(r.body).toMatchObject({ expedienteId: duplicadoId, etapa: 'RECHAZADA' });
      expect(r.body.motivo).toContain('Retenida por la papeleta M-02');
      await http.patch(ruta).set(auth('supervisor')).send({ motivo: 'Licencia retenida en el récord' }).expect(409);
      await http.post(`/api/expedientes/${duplicadoId}/verificaciones`).set(auth('gestor')).send({ tipo: 'SANCIONES', resultado: 'CONFORME' }).expect(409);
      expect((await http.get(`/api/expedientes/${duplicadoId}`).set(auth('ana')).expect(200)).body.etapa).toBe('RECHAZADA');
    });

    it('la revalidación cobra S/ 59.70 y pasa a la cita de conocimientos (RF25)', async () => {
      const r = await http.post('/api/expedientes').set(auth('45892014')).send({ tipoTramite: 'REVALIDACION', categoria: 'II-C', licenciaAnterior: 'Q45892014' }).expect(201);
      revalidacionId = r.body.id;
      expect(r.body.ruta).toEqual(['DOCUMENTOS', 'PAGO', 'CITA', 'EXAMEN_CONOCIMIENTOS', 'EMISION', 'EMITIDA']);
      const requisitos = await http.get('/api/requisitos?tramite=REVALIDACION&categoria=II-C').expect(200);
      expect(requisitos.body).toMatchObject({ tasa: 59.7, plazoDiasHabiles: 10 });
      await subirYAprobar(revalidacionId, '45892014', ['DECLARACION_JURADA', 'CERTIFICADO_MEDICO', 'FOTOGRAFIA']);
      await http.post(`/api/expedientes/${revalidacionId}/pagos`).set(auth('45892014')).send({ numeroOperacion: 'E2E-REV-0', monto: 69.4, fechaPago: hoy }).expect(422);
      await pagarYVerificar(revalidacionId, '45892014', 59.7, 'E2E-REV-1');
      expect((await http.get(`/api/expedientes/${revalidacionId}`).set(auth('45892014')).expect(200)).body.etapa).toBe('CITA');
    });

    it('el supervisor y el administrador ven el reporte del periodo; nadie más (RF18)', async () => {
      await http.get('/api/reportes/resumen').expect(401);
      for (const rol of ['45892014', 'gestor', 'evaluador']) await http.get('/api/reportes/resumen').set(auth(rol)).expect(403);
      const r = await http.get('/api/reportes/resumen').set(auth('supervisor')).expect(200);
      expect(r.body.solicitudes).toMatchObject({ total: 3, emitidas: 1, rechazadas: 1, enCurso: 1, porTipo: { EMISION: 1, REVALIDACION: 1, DUPLICADO: 1 } });
      expect(r.body.pagos.recaudado).toBe(167.2);
      expect(r.body.citas.find((c: { tipo: string }) => c.tipo === 'CONOCIMIENTOS').reservadas).toBe(1);
      expect(r.body.evaluaciones.find((e: { tipo: string }) => e.tipo === 'CONOCIMIENTOS')).toMatchObject({ aprobados: 1, conIntentos: 1, aprobadosAlPrimerIntento: 1 });
      expect(JSON.stringify(r.body)).not.toMatch(/45892014|70112233|HUAMAN/); // sin datos personales
      const csv = await http.get('/api/reportes/resumen.csv').set(auth('admin')).expect(200);
      expect(csv.headers['content-type']).toContain('text/csv');
      expect(csv.text).toContain('Solicitudes;Rechazadas;1');
      await http.get('/api/reportes/resumen?desde=2026-12-31&hasta=2026-01-01').set(auth('admin')).expect(422);
      await http.get('/api/reportes/resumen?desde=31-12-2026').set(auth('admin')).expect(400);
    });
  });

  it('las operaciones importantes quedan en auditoría con usuario, fecha y valores (EQ-07)', async () => {
    const r = await http.get('/api/auditoria').set(auth('admin')).expect(200);
    const acciones = new Set(r.body.map((a: { accion: string }) => a.accion));
    // Las 18 operaciones auditables (EQ-07): estas 17 en el trámite y CAMBIAR_ROL en la prueba siguiente
    for (const accion of [
      'APROBAR_DOCUMENTO',
      'OBSERVAR_DOCUMENTO',
      'VERIFICAR_PAGO',
      'REGISTRAR_RESULTADO',
      'CORREGIR_RESULTADO',
      'VALIDAR_RESULTADO',
      'CAMBIAR_ETAPA',
      'CAMBIAR_CATEGORIA',
      'AUTORIZAR_EMISION',
      'RECHAZAR_TRAMITE',
      'INTENTO_MODIFICAR_BLOQUEADO',
      'VERIFICAR_PORTAL_OFICIAL',
      'OBSERVAR_EXPEDIENTE',
      'ATENDER_OBSERVACION',
      'REGISTRAR_LICENCIA_SNC',
      'RESPONDER_CONSULTA',
      'GESTIONAR_CONTENIDO',
    ]) {
      expect(acciones).toContain(accion);
    }
    const fila = r.body.find((a: { accion: string }) => a.accion === 'CORREGIR_RESULTADO');
    expect(fila).toMatchObject({ motivo: 'Error de digitación', valorAnterior: { puntaje: 12 } });
    expect(fila.usuarioId).toBeGreaterThan(0);
    expect(fila.fecha).toBeDefined();
  });

  it('el correo usa el proveedor configurado y el trámite funciona igual con cualquiera (EQ-06)', () => {
    const esperado = process.env.CORREO_PROVEEDOR === 'brevo' ? 'NotificadorBrevo' : 'NotificadorCorreo';
    expect((app.get(SERVICIO_NOTIFICACIONES) as object).constructor.name).toBe(esperado);
  });

  it('el administrador cambia un rol y queda auditado; el endpoint de salud responde', async () => {
    const usuarios = await http.get('/api/usuarios').set(auth('admin')).expect(200);
    const evaluador = usuarios.body.find((u: { usuario: string }) => u.usuario === 'evaluador');
    await http.patch(`/api/usuarios/${evaluador.id}/rol`).set(auth('admin')).send({ rol: 'SUPERVISOR' }).expect(200);
    await http.patch(`/api/usuarios/${evaluador.id}/rol`).set(auth('admin')).send({ rol: 'EVALUADOR' }).expect(200);
    const r = await http.get('/api/auditoria?entidad=usuario').set(auth('admin')).expect(200);
    expect(r.body[0].accion).toBe('CAMBIAR_ROL');
    await http.get('/api/health').expect(200);
  });
});
