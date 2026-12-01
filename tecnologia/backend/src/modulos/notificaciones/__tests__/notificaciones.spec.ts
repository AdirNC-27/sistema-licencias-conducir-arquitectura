import { NotificarListener } from '../aplicacion/notificar.listener';
import { Postulante } from '../../postulantes/dominio/postulante';

describe('Notificaciones · Observer (RF13)', () => {
  const crear = (enviado: boolean, existe = true) => {
    const servicio = { enviar: jest.fn(async () => enviado) };
    const postulantes = { buscarPorId: jest.fn(async () => (existe ? new Postulante(10, '45892014', 'JUAN', 'QUISPE', 'j@c.pe', '987654321') : null)) };
    const avisos = { guardar: jest.fn(async () => undefined) };
    return { servicio, avisos, listener: new NotificarListener(servicio, postulantes as never, avisos as never) };
  };

  it('envía el recordatorio de la cita por correo y guarda el aviso', async () => {
    const { servicio, avisos, listener } = crear(true);
    await listener.alReservarCita({ expedienteId: 1, postulanteId: 10, tipo: 'CONOCIMIENTOS', fecha: '2026-11-23 08:30' });
    expect(servicio.enviar).toHaveBeenCalledWith(expect.objectContaining({ correo: 'j@c.pe', asunto: 'Recordatorio: examen de conocimientos' }));
    expect(avisos.guardar).toHaveBeenCalledWith(expect.objectContaining({ enviadoPorCorreo: true }));
  });

  it('avisa el cambio de etapa aunque el correo falle o no exista el postulante', async () => {
    const { avisos, listener } = crear(false, false);
    await listener.alCambiarEtapa({ expedienteId: 1, numero: 'EXP-2026-00001', postulanteId: 10, etapaAnterior: 'PAGO', etapaNueva: 'CITA' });
    expect(avisos.guardar).toHaveBeenCalledWith(expect.objectContaining({ enviadoPorCorreo: false, texto: expect.stringContaining('elegir cita') }));
  });

  it('avisa el número de la licencia registrada para su carga en el SNC (RF24)', async () => {
    const { servicio, listener } = crear(true);
    await listener.alRegistrarLicencia({ expedienteId: 1, numeroExpediente: 'EXP-2026-00001', postulanteId: 10, numeroLicencia: 'Q45892014' });
    expect(servicio.enviar).toHaveBeenCalledWith(expect.objectContaining({ asunto: 'Tu licencia Q45892014 fue registrada', texto: expect.stringContaining('SNC') }));
  });

  it('avisa que el gestor respondió y acorta las preguntas largas (RF15)', async () => {
    const { avisos, listener } = crear(true);
    await listener.alResponderConsulta({ consultaId: 3, postulanteId: 10, pregunta: '¿Dónde pago?' } as never);
    expect(avisos.guardar).toHaveBeenLastCalledWith(expect.objectContaining({ asunto: 'El gestor respondió tu consulta', texto: expect.stringContaining('«¿Dónde pago?»') }));
    await listener.alResponderConsulta({ consultaId: 4, postulanteId: 10, pregunta: 'a'.repeat(120) } as never);
    expect(avisos.guardar).toHaveBeenLastCalledWith(expect.objectContaining({ texto: expect.stringContaining(`«${'a'.repeat(77)}...»`) }));
  });

  it('avisa el rechazo del trámite con su motivo (RF26)', async () => {
    const { servicio, listener } = crear(true);
    await listener.alCambiarEtapa({ expedienteId: 1, numero: 'EXP-2026-00001', postulanteId: 10, etapaAnterior: 'EMISION', etapaNueva: 'RECHAZADA', motivo: 'La licencia está retenida' });
    expect(servicio.enviar).toHaveBeenCalledWith(expect.objectContaining({ asunto: 'Tu trámite EXP-2026-00001 fue rechazado', texto: expect.stringContaining('Motivo: La licencia está retenida.') }));
  });
});

