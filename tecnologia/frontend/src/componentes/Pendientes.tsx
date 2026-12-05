import type React from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/cliente';
import type { Pendiente } from '../api/tipos';
import { useDatos } from './useDatos';
import { Icono, Mosaico, type ColorMosaico } from './ui';

type Color = ColorMosaico;

/** Ícono y color de cada pendiente según su código (los textos y cantidades los calcula la API). */
const ESTILO: Record<string, [string, Color]> = {
  OBSERVACIONES: ['undo', 'ambar'], DOCUMENTOS: ['description', 'celeste'], PAGOS: ['payments', 'verde'],
  VERIFICACIONES: ['shield', 'violeta'], LICENCIAS: ['badge', 'naranja'], CONSULTAS: ['chats', 'violeta'],
  PLAZO_VENCIDO: ['hourglass', 'rojo'], PLAZO_POR_VENCER: ['clock', 'ambar'],
  SIN_RESULTADO: ['edit_note', 'ambar'], CITAS_HOY: ['event_available', 'celeste'], CITAS_PROXIMAS: ['calendar_month', 'verde'],
  EN_VALIDACION: ['hourglass', 'violeta'], POR_VALIDAR: ['fact_check', 'celeste'], LISTOS: ['verified', 'verde'],
  NO_CONFORME: ['cancel', 'rojo'], OBSERVADOS: ['undo', 'ambar'], CONSULTAS_ATRASADAS: ['clock', 'rojo'], CONTENIDO: ['menu_book', 'violeta'],
};
const estilo = (codigo: string): [string, Color] => ESTILO[codigo] ?? (codigo.includes('CUPOS') ? ['event_busy', 'rojo'] : ['pendientes', 'celeste']);

/** «3 expedientes con documentos por revisar: EXP-1…» → número, etiqueta y detalle. */
function partes(p: Pendiente) {
  const [principal, ...resto] = p.texto.split(': ');
  const conNumero = principal.match(/^(\d+)\s+(.*)$/);
  return { numero: conNumero ? conNumero[1] : null, etiqueta: conNumero ? conNumero[2] : principal, detalle: resto.join(': ') };
}

/**
 * Pendientes del rol o recordatorios del postulante, al entrar a su pantalla principal.
 * Al personal se le muestran como indicadores (número grande); al postulante, como lista.
 */
export function Pendientes({ titulo = 'Tus pendientes', vacio, lista = false }: { titulo?: string; vacio?: string; lista?: boolean }) {
  const { datos } = useDatos(() => api.get<Pendiente[]>('/asistente/pendientes'));
  if (!datos) return null;
  /** Si el pendiente apunta a la pantalla actual, se baja a la lista de trabajo en lugar de no hacer nada. */
  const alElegir = (ruta: string) => (ev: React.MouseEvent) => {
    const { pathname, search } = window.location;
    if (ruta !== pathname + search && ruta !== pathname) return;
    ev.preventDefault();
    const destino = document.querySelector<HTMLElement>('[data-trabajo]');
    if (!destino) return;
    destino.scrollIntoView({ behavior: 'smooth', block: 'start' });
    destino.focus({ preventScroll: true });
    destino.classList.remove('resaltar');
    void destino.offsetWidth; // reinicia la animación si se pulsa dos veces
    destino.classList.add('resaltar');
  };
  if (datos.length === 0) {
    return vacio ? <p className="flex items-center gap-2 text-sm text-emerald-700"><Icono nombre="check_circle" className="text-lg" />{vacio}</p> : null;
  }
  if (lista) {
    return (
      <section className="tarjeta" aria-label={titulo}>
        <h2 className="mb-2 text-sm font-semibold text-slate-900">{titulo}</h2>
        <ul className="space-y-2">
          {datos.map((p) => (
            <li key={p.codigo}>
              <Link to={p.ruta} onClick={alElegir(p.ruta)} className={`flex h-full items-start gap-2.5 rounded-lg px-3 py-2.5 text-sm transition hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca ${p.urgente ? 'bg-amber-50 text-amber-900 ring-1 ring-inset ring-amber-200' : 'bg-slate-50 text-slate-700'}`}>
                <Icono nombre={p.urgente ? 'alerta' : 'chevron_right'} className={`mt-0.5 shrink-0 text-base ${p.urgente ? 'text-amber-600' : 'text-marca'}`} />
                <span>{p.texto}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    );
  }
  return (
    <section aria-label={titulo}>
      <h2 className="mb-2 text-sm font-semibold text-slate-700">{titulo}</h2>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-3">
        {datos.map((p) => {
          const { numero, etiqueta, detalle } = partes(p);
          const [icono, color] = estilo(p.codigo);
          return (
            <li key={p.codigo}>
              <Link to={p.ruta} onClick={alElegir(p.ruta)} title={p.texto}
                className={`group relative flex h-full items-center gap-3 rounded-xl border bg-white p-3.5 transition hover:border-marca/40 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca ${p.urgente ? 'border-amber-300' : 'border-slate-200/80'}`}>
                <Mosaico icono={icono} color={color} className="h-10 w-10 text-lg" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-2">
                    {numero && <span className="text-xl font-semibold leading-none text-slate-900">{numero}</span>}
                    {p.urgente && <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-800"><Icono nombre="alerta" />Urgente</span>}
                  </div>
                  <p className="mt-1 line-clamp-3 text-[13px] leading-snug text-slate-600 first-letter:uppercase">{etiqueta}</p>
                  {detalle && <p className="mt-0.5 truncate text-xs text-slate-400">{detalle}</p>}
                </div>
                <Icono nombre="chevron_right" className="text-lg text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-marca" />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
