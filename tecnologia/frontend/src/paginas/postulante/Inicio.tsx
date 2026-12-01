import { Link } from 'react-router-dom';
import { ETAPAS, fecha, nombreEtapa, nombreTramite } from '../../api/textos';
import type { Etapa, Expediente } from '../../api/tipos';
import { Pendientes } from '../../componentes/Pendientes';
import { Aviso, Barra, Cargando, Chip, Icono } from '../../componentes/ui';
import { useSesion } from '../../sesion/sesion';
import { useMiExpediente } from './useMiExpediente';
import { CrearTramite } from './CrearTramite';
import { CambiarCategoria } from './CambiarCategoria';

type Accion = { texto: string; ruta: string; detalle: string };

const ACCION: Record<Etapa, Accion> = {
  DOCUMENTOS: { texto: 'Subir mis documentos', ruta: '/postulante/documentos', detalle: 'Adjunta los requisitos del TUPA; el gestor los revisará.' },
  PAGO: { texto: 'Registrar mi pago', ruta: '/postulante/pago', detalle: 'Paga en el SAT Huamanga (módulo 11 del MAC) y registra tu recibo.' },
  CITA: { texto: 'Elegir mi cita', ruta: '/postulante/cita', detalle: 'Elige el día de tu examen de conocimientos (lunes a miércoles).' },
  EXAMEN_CONOCIMIENTOS: { texto: 'Ver mi cita y resultados', ruta: '/postulante/resultados', detalle: 'Rinde tu examen. Tienes 3 intentos sin pagar de nuevo.' },
  EXAMEN_MANEJO: { texto: 'Elegir cita de manejo', ruta: '/postulante/cita', detalle: 'Aprobaste conocimientos. Elige tu examen de manejo (martes a viernes).' },
  EMISION: { texto: 'Ver mis resultados', ruta: '/postulante/resultados', detalle: 'Aprobaste los dos exámenes. La Subgerencia autorizará tu licencia.' },
  EMITIDA: { texto: 'Ver mi trámite', ruta: '/postulante/resultados', detalle: 'Tu licencia fue emitida. Acércate a recogerla.' },
  RECHAZADA: { texto: 'Ver el motivo', ruta: '/postulante/avisos', detalle: 'La Subgerencia rechazó tu trámite. El motivo está en tus avisos; puedes acercarte al MAC o iniciar un trámite nuevo.' },
};

/** La acción depende también del tipo: el duplicado no tiene exámenes y la revalidación solo el de conocimientos. */
function accionDe(e: Expediente): Accion {
  if (e.etapa === 'EMISION' && e.tipoTramite === 'DUPLICADO') return { ...ACCION.EMISION, texto: 'Ver mi trámite', detalle: 'Tu pago fue verificado. La Subgerencia revisa el estado de tu licencia y autorizará el duplicado.' };
  if (e.etapa === 'EMISION' && e.tipoTramite === 'REVALIDACION') return { ...ACCION.EMISION, detalle: 'Aprobaste el examen de conocimientos. La Subgerencia autorizará la revalidación.' };
  if (e.etapa === 'EXAMEN_CONOCIMIENTOS' && e.tipoTramite === 'REVALIDACION') return { ...ACCION.EXAMEN_CONOCIMIENTOS, detalle: 'Rinde tu examen de conocimientos. En la revalidación no se rinde el de manejo.' };
  return ACCION[e.etapa];
}

const TERMINADAS: Etapa[] = ['EMITIDA', 'RECHAZADA'];

export function Inicio() {
  const { usuario } = useSesion();
  const { expediente, cargando, error, recargar } = useMiExpediente();
  if (cargando) return <Cargando />;
  const nombre = usuario?.nombre.split(' ')[0] ?? '';
  const terminado = !!expediente && TERMINADAS.includes(expediente.etapa);
  const ruta = expediente ? ETAPAS.filter((e) => expediente.ruta.includes(e.clave)) : [];
  const rechazado = expediente?.etapa === 'RECHAZADA';
  const indice = expediente ? ruta.findIndex((e) => e.clave === (rechazado ? 'EMISION' : expediente.etapa)) : -1;
  const accion = expediente ? accionDe(expediente) : null;

  return (
    <div className="space-y-6">
      <div>
        <p className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-sm font-semibold text-emerald-800 ring-1 ring-emerald-200"><Icono nombre="verified" className="text-base" />Postulante habilitado</p>
        <h1 className="titulo mt-2 text-3xl capitalize sm:text-4xl">¡Hola, {nombre.toLowerCase()}! <span aria-hidden="true">👋</span></h1>
        <p className="subtitulo">Aquí ves en qué etapa está tu trámite y qué te falta.</p>
      </div>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {expediente && <Pendientes titulo="Lo que te toca ahora" lista />}
      {!expediente && !error && <CrearTramite alCrear={recargar} anterior={null} />}
      {expediente && accion && (
        <div className="grid gap-6 lg:grid-cols-5">
          <div className="space-y-6 lg:col-span-3">
            <div className="tarjeta">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Expediente digital</p>
                  <p className="text-2xl font-extrabold text-marca">{expediente.numero}</p>
                </div>
                <div className="text-right">
                  <Chip color={expediente.etapa === 'EMITIDA' ? 'verde' : rechazado ? 'rojo' : 'azul'}>{nombreEtapa(expediente.etapa)}</Chip>
                  <p className="mt-1 text-xs font-semibold text-slate-500">{nombreTramite(expediente.tipoTramite)}</p>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-slate-500">Categoría</p>
                  <p className="font-semibold">{expediente.categoria === 'II-C' ? 'II-C · Mototaxi' : 'II-B · Moto'}</p>
                  <div className="mt-1"><CambiarCategoria expediente={expediente} alCambiar={recargar} /></div>
                </div>
                <div><p className="text-slate-500">Iniciado</p><p className="font-semibold">{fecha(expediente.creadoEn)}</p></div>
              </div>
              <div className="mt-5 rounded-xl bg-fondo p-4">
                <div className="mb-2 flex justify-between text-sm">
                  <span className="font-semibold text-slate-700">Plazo legal ({expediente.plazo.diasPlazo} días hábiles)</span>
                  <span className={`font-bold ${expediente.plazo.vencido ? 'text-red-600' : 'text-marca'}`}>Día {expediente.plazo.diasTranscurridos} de {expediente.plazo.diasPlazo}</span>
                </div>
                <Barra porcentaje={expediente.plazo.porcentaje} color={expediente.plazo.vencido ? 'bg-red-500' : 'bg-gradient-to-r from-marca to-blue-400'} />
                <p className="mt-2 text-xs text-slate-600">{expediente.plazo.vencido ? 'Plazo superado' : `Quedan ${expediente.plazo.diasRestantes} días hábiles`}</p>
              </div>
            </div>
            <div className={`tarjeta border-l-4 ${rechazado ? 'border-red-500' : 'border-acento'}`}>
              <Chip color={rechazado ? 'rojo' : 'naranja'}>{terminado ? 'Trámite terminado' : 'Tu próxima acción'}</Chip>
              <h2 className="mt-3 text-xl font-bold text-marca-oscuro">{accion.texto}</h2>
              <p className="mt-1 text-sm text-slate-600">{accion.detalle}</p>
              <Link to={accion.ruta} className="btn-acento mt-4">{accion.texto} <Icono nombre="arrow_forward" className="text-lg" /></Link>
            </div>
          </div>
          <div className="tarjeta lg:col-span-2">
            <h2 className="mb-4 font-bold text-marca-oscuro">Ruta del trámite</h2>
            <ol className="space-y-1">
              {ruta.map((e, i) => {
                const hecha = i < indice || expediente.etapa === 'EMITIDA';
                const actual = i === indice && expediente.etapa !== 'EMITIDA';
                if (rechazado && actual) {
                  return (
                    <li key={e.clave} className="flex items-center gap-3 rounded-xl bg-red-50 px-3 py-2.5 ring-1 ring-red-200">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-red-500 text-white"><Icono nombre="close" className="text-lg" /></span>
                      <span className="text-sm font-bold text-red-800">{e.nombre}</span>
                      <span className="ml-auto text-xs font-semibold text-red-700">Rechazado</span>
                    </li>
                  );
                }
                return (
                  <li key={e.clave} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 ${actual ? 'bg-acento-claro ring-1 ring-orange-200' : ''}`}>
                    <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-bold ${hecha ? 'bg-emerald-500 text-white' : actual ? 'bg-acento text-white' : 'bg-slate-100 text-slate-500'}`}>
                      {hecha ? <Icono nombre="check" className="text-lg" /> : i + 1}
                    </span>
                    <span className={`text-sm ${actual ? 'font-bold text-orange-800' : hecha ? 'font-medium text-slate-700' : 'text-slate-500'}`}>{e.nombre}</span>
                    {actual && <span className="ml-auto text-xs font-semibold text-orange-700">Etapa actual</span>}
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      )}
      {expediente && terminado && <CrearTramite alCrear={recargar} anterior={expediente} />}
    </div>
  );
}
