/** Eventos internos del monolito (patrón Observer con @nestjs/event-emitter). */
export const EVENTOS = {
  OPERACION_AUDITABLE: 'auditoria.operacion',
  ETAPA_CAMBIADA: 'expediente.etapa-cambiada',
  CITA_RESERVADA: 'cita.reservada',
  LICENCIA_REGISTRADA: 'licencia.registrada',
  CONSULTA_RESPONDIDA: 'asistente.consulta-respondida',
} as const;

export interface OperacionAuditable {
  usuarioId: number;
  accion: string;
  entidad: string;
  entidadId: number;
  valorAnterior: unknown;
  valorNuevo: unknown;
  motivo?: string;
}

export interface EtapaCambiada {
  expedienteId: number;
  numero: string;
  postulanteId: number;
  etapaAnterior: string;
  etapaNueva: string;
  /** Solo cuando el trámite se rechaza (RF26). */
  motivo?: string;
}

export interface CitaReservada {
  expedienteId: number;
  postulanteId: number;
  tipo: string;
  fecha: string;
}

export interface LicenciaRegistrada {
  expedienteId: number;
  numeroExpediente: string;
  postulanteId: number;
  numeroLicencia: string;
}

export interface ConsultaRespondida {
  consultaId: number;
  postulanteId: number;
  pregunta: string;
}
