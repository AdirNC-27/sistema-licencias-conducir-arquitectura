export type Rol = 'POSTULANTE' | 'GESTOR' | 'EVALUADOR' | 'SUPERVISOR' | 'ADMINISTRADOR';
export type Categoria = 'II-B' | 'II-C';
export type Etapa = 'DOCUMENTOS' | 'PAGO' | 'CITA' | 'EXAMEN_CONOCIMIENTOS' | 'EXAMEN_MANEJO' | 'EMISION' | 'EMITIDA' | 'RECHAZADA';
export type TipoTramite = 'EMISION' | 'REVALIDACION' | 'DUPLICADO';
export type MotivoDuplicado = 'PERDIDA' | 'ROBO' | 'DETERIORO';

export interface UsuarioSesion {
  id: number;
  usuario: string;
  nombre: string;
  rol: Rol;
  postulanteId: number | null;
  /** RF16: la cuenta usa una clave temporal y debe cambiarla antes de seguir. */
  debeCambiarClave?: boolean;
}

export interface Plazo {
  diasPlazo: number;
  diasTranscurridos: number;
  diasRestantes: number;
  vencido: boolean;
  porcentaje: number;
}

export interface Expediente {
  id: number;
  numero: string;
  postulanteId: number;
  tipoTramite: TipoTramite;
  categoria: Categoria;
  etapa: Etapa;
  creadoEn: string;
  plazo: Plazo;
  /** Etapas que recorre este tipo de trámite (la revalidación no tiene manejo; el duplicado, ningún examen). */
  ruta: Etapa[];
  licenciaAnterior: string | null;
  motivoDuplicado: MotivoDuplicado | null;
}

export interface Requisito {
  orden: number;
  descripcion: string;
  documento: string | null;
}

export interface Documento {
  id: number;
  expedienteId: number;
  tipo: string;
  estado: 'PENDIENTE' | 'APROBADO' | 'OBSERVADO';
  observacion: string | null;
}

export interface Pago {
  id: number;
  numeroOperacion: string;
  monto: number;
  fechaPago: string;
  estado: 'PENDIENTE' | 'VERIFICADO' | 'OBSERVADO' | 'RECHAZADO';
  observacion: string | null;
}

export interface Cupo {
  id: number;
  fecha: string;
  hora: string;
  tipo: 'CONOCIMIENTOS' | 'MANEJO';
  capacidad: number;
  disponibles: number;
}

export interface Cita {
  id: number;
  tipo: 'CONOCIMIENTOS' | 'MANEJO';
  fecha: string;
  hora: string;
}

export interface Evaluacion {
  id: number;
  expedienteId: number;
  tipo: 'CONOCIMIENTOS' | 'MANEJO';
  estado: 'PENDIENTE' | 'REGISTRADO' | 'VALIDADO' | 'AGOTADO';
  intentos: number;
  intentosRestantes: number;
  resultadoActual: { puntaje: number; aprobado: boolean; observaciones: string | null } | null;
  historial: { numero: number; puntaje: number; aprobado: boolean; observaciones: string | null }[];
  bloqueada: boolean;
}

export interface PostulanteResumen {
  id: number;
  dni: string;
  nombre: string;
  correo: string;
  celular: string;
}

export type TipoVerificacion = 'SNC_CERTIFICADO_MEDICO' | 'SNC_COFIPRO' | 'SANCIONES' | 'ESTADO_LICENCIA';

export interface Verificacion {
  id: number;
  tipo: TipoVerificacion;
  resultado: 'CONFORME' | 'NO_CONFORME';
  detalle: string | null;
  registradoEn: string;
}

export interface ObservacionExpediente {
  id: number;
  expedienteId: number;
  motivo: string;
  estado: 'ABIERTA' | 'ATENDIDA';
  creadoEn: string;
  respuesta: string | null;
  atendidaEn: string | null;
  numeroExpediente?: string;
}

export interface Licencia {
  expedienteId: number;
  numero: string;
  registradaEn: string;
}

export interface Revision {
  expedienteId: number;
  etapa: Etapa;
  tipoTramite: TipoTramite;
  verificacionesObligatorias: TipoVerificacion[];
  verificaciones: Verificacion[];
  observaciones: ObservacionExpediente[];
  licencia: Licencia | null;
  pendientes: string[];
  listoParaEmitir: boolean;
}

export type OrigenRespuesta = 'IA' | 'CONTENIDO' | 'ESTADO' | 'DERIVADA' | 'CONVERSACION';

export interface ConsultaAsistente {
  id: number;
  pregunta: string;
  respuesta: string;
  origen: OrigenRespuesta;
  derivada: boolean;
  creadoEn: string;
  respuestaGestor: string | null;
  respondidaEn: string | null;
  postulanteId?: number;
  postulanteNombre?: string | null;
  postulanteDni?: string | null;
}

export type TemaContenido = 'REQUISITOS' | 'DOCUMENTOS' | 'PAGOS' | 'CITAS' | 'EVALUACIONES' | 'TRAMITE';

export type Audiencia = 'POSTULANTE' | 'PERSONAL';

export interface ContenidoAsistente {
  id: number;
  tema: TemaContenido;
  audiencia: Audiencia;
  pregunta: string;
  respuesta: string;
  palabrasClave: string;
  activo: boolean;
}

/** Lo que cada usuario tiene por hacer, calculado con los datos del sistema. */
export interface Pendiente {
  codigo: string;
  texto: string;
  cantidad: number;
  urgente: boolean;
  ruta: string;
}

export interface ConsultaPersonal {
  pregunta: string;
  respuesta: string;
  origen: OrigenRespuesta;
  fuentes: number[];
  creadoEn: string;
}

/** RF18: indicadores agregados del periodo, sin datos personales. */
export interface Reporte {
  periodo: { desde: string; hasta: string };
  solicitudes: {
    total: number;
    emitidas: number;
    rechazadas: number;
    enCurso: number;
    enCursoConPlazoVencido: number;
    porTipo: Record<string, number>;
    porCategoria: Record<string, number>;
    porEtapa: Record<string, number>;
  };
  pagos: { porEstado: { estado: string; cantidad: number; monto: number }[]; recaudado: number };
  citas: { tipo: string; reservadas: number; capacidad: number; ocupados: number; ocupacion: number }[];
  evaluaciones: { tipo: string; aprobados: number; agotados: number; enCurso: number; intentosDesaprobados: number; aprobadosAlPrimerIntento: number; conIntentos: number; aprobacionPrimerIntento: number }[];
}

/** RF28 · Mi cuenta: los datos de identidad vienen de RENIEC y no se editan. */
export interface MiCuenta {
  usuario: string;
  nombre: string;
  rol: Rol;
  debeCambiarClave?: boolean;
  postulante: { dni: string; nombres: string; apellidos: string; correo: string; celular: string } | null;
}
