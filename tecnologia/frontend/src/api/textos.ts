import type { Categoria, Etapa, MotivoDuplicado, TipoTramite, TipoVerificacion, Verificacion } from './tipos';

export const ETAPAS: { clave: Etapa; nombre: string; corto: string }[] = [
  { clave: 'DOCUMENTOS', nombre: 'Documentos', corto: 'Docs' },
  { clave: 'PAGO', nombre: 'Pago', corto: 'Pago' },
  { clave: 'CITA', nombre: 'Elegir cita', corto: 'Cita' },
  { clave: 'EXAMEN_CONOCIMIENTOS', nombre: 'Examen de conocimientos', corto: 'Conoc.' },
  { clave: 'EXAMEN_MANEJO', nombre: 'Examen de manejo', corto: 'Manejo' },
  { clave: 'EMISION', nombre: 'Emisión', corto: 'Emisión' },
  { clave: 'EMITIDA', nombre: 'Licencia emitida', corto: 'Emitida' },
  { clave: 'RECHAZADA', nombre: 'Trámite rechazado', corto: 'Rechazado' },
];

export const nombreEtapa = (e: Etapa) => ETAPAS.find((x) => x.clave === e)?.nombre ?? e;

/** Trámites del TUPA de la MPH Huamanga: emisión (PA6190033B), revalidación (PA6190A761) y duplicado (SE61904611). */
export const TRAMITES: { clave: TipoTramite; nombre: string; detalle: string; plazo: number }[] = [
  { clave: 'EMISION', nombre: 'Emisión', detalle: 'Tu primera licencia: documentos, pago y dos exámenes.', plazo: 10 },
  { clave: 'REVALIDACION', nombre: 'Revalidación', detalle: 'Tu licencia venció o está por vencer: certificado médico y examen de conocimientos.', plazo: 10 },
  { clave: 'DUPLICADO', nombre: 'Duplicado', detalle: 'Perdiste tu licencia, te la robaron o se deterioró. Sin exámenes.', plazo: 5 },
];
export const nombreTramite = (t: TipoTramite) => TRAMITES.find((x) => x.clave === t)?.nombre ?? t;

export const MOTIVOS_DUPLICADO: { clave: MotivoDuplicado; nombre: string }[] = [
  { clave: 'PERDIDA', nombre: 'Pérdida' },
  { clave: 'ROBO', nombre: 'Robo' },
  { clave: 'DETERIORO', nombre: 'Deterioro' },
];

/** Tasa del TUPA según el trámite y la categoría. */
export const tasaDe = (tramite: TipoTramite, categoria: Categoria) => (tramite === 'REVALIDACION' ? 59.7 : tramite === 'DUPLICADO' ? 38.1 : categoria === 'II-C' ? 69.4 : 69.9);

export const NOMBRE_DOCUMENTO: Record<string, string> = {
  DECLARACION_JURADA: 'Solicitud y declaración jurada',
  CERTIFICADO_MEDICO: 'Certificado médico',
  FOTOGRAFIA: 'Fotografías tamaño carné',
  CONSTANCIA_COFIPRO: 'Constancia COFIPRO',
};

export const NOMBRE_ROL: Record<string, string> = {
  POSTULANTE: 'Postulante',
  GESTOR: 'Gestor de trámites',
  EVALUADOR: 'Evaluador',
  SUPERVISOR: 'Supervisor',
  ADMINISTRADOR: 'Administrador',
};

export const fecha = (iso: string) => new Date(iso.length === 10 ? `${iso}T12:00:00` : iso).toLocaleDateString('es-PE', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
export const fechaHora = (iso: string) => new Date(iso).toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' });
export const soles = (n: number) => `S/ ${n.toFixed(2)}`;

/** Portal oficial donde el gestor consulta cada verificación (sin API pública: consulta manual). */
export const VERIFICACION: Record<TipoVerificacion, { nombre: string; portal: string; url: string }> = {
  SNC_CERTIFICADO_MEDICO: { nombre: 'Certificado médico en el SNC', portal: 'Licencias MTC (SNC)', url: 'https://licencias.mtc.gob.pe/' },
  SNC_COFIPRO: { nombre: 'Constancia COFIPRO en el SNC', portal: 'Licencias MTC (SNC)', url: 'https://licencias.mtc.gob.pe/' },
  SANCIONES: { nombre: 'Sin multas ni sanciones', portal: 'Récord del conductor (MTC)', url: 'https://recordconductor.mtc.gob.pe/' },
  ESTADO_LICENCIA: { nombre: 'Licencia no retenida ni suspendida', portal: 'Récord del conductor (MTC)', url: 'https://recordconductor.mtc.gob.pe/' },
};

/** La constancia vigente de cada tipo es la última registrada. */
export const vigente = (verificaciones: Verificacion[], tipo: TipoVerificacion) => [...verificaciones].reverse().find((v) => v.tipo === tipo);
