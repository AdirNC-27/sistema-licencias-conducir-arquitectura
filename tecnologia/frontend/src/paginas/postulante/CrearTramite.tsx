import { useState } from 'react';
import { api } from '../../api/cliente';
import { MOTIVOS_DUPLICADO, nombreTramite, soles, tasaDe, TRAMITES } from '../../api/textos';
import type { Categoria, Expediente, MotivoDuplicado, TipoTramite } from '../../api/tipos';
import { mensajeError } from '../../componentes/useDatos';
import { Aviso, Icono } from '../../componentes/ui';
import { CATEGORIAS } from './categorias';

const ICONO_TRAMITE: Record<TipoTramite, string> = { EMISION: 'badge', REVALIDACION: 'history', DUPLICADO: 'assignment_add' };

/**
 * RF02 · RF25 · RF26: el postulante elige emisión, revalidación o duplicado. Para los dos últimos indica su
 * licencia actual y, en el duplicado, el motivo. Con un trámite terminado se ofrece uno nuevo.
 */
export function CrearTramite({ alCrear, anterior }: { alCrear: () => void; anterior: Expediente | null }) {
  const [tramite, setTramite] = useState<TipoTramite>(anterior?.etapa === 'EMITIDA' ? 'REVALIDACION' : (anterior?.tipoTramite ?? 'EMISION'));
  const [categoria, setCategoria] = useState<Categoria>(anterior?.categoria ?? 'II-B');
  const [licencia, setLicencia] = useState(anterior?.licenciaAnterior ?? '');
  const [motivo, setMotivo] = useState<MotivoDuplicado | ''>('');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const conLicencia = tramite !== 'EMISION';
  const crear = async () => {
    setEnviando(true);
    setError(null);
    try {
      await api.post('/expedientes', {
        tipoTramite: tramite,
        categoria,
        ...(conLicencia && { licenciaAnterior: licencia.trim().toUpperCase() }),
        ...(tramite === 'DUPLICADO' && motivo && { motivoDuplicado: motivo }),
      });
      alCrear();
    } catch (e) {
      setError(mensajeError(e));
    } finally {
      setEnviando(false);
    }
  };
  return (
    <div className="tarjeta bg-white/90 backdrop-blur-sm">
      <div className="flex items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-marca text-white shadow-md"><Icono nombre="badge" className="text-xl" /></span>
        <div>
          <h2 className="text-xl font-extrabold text-marca-oscuro">{anterior ? 'Inicia un trámite nuevo' : 'Inicia tu trámite'}</h2>
          <p className="subtitulo">Elige el trámite y la categoría de tu licencia.</p>
        </div>
      </div>
      <div className="mt-6 grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Tipo de trámite">
        {TRAMITES.map((t) => {
          const elegido = tramite === t.clave;
          return (
            <button key={t.clave} type="button" role="radio" aria-checked={elegido} onClick={() => setTramite(t.clave)}
              className={`flex items-start gap-3 rounded-2xl p-4 text-left ring-2 transition hover:shadow-md sm:block ${elegido ? 'bg-gradient-to-br from-marca to-marca-oscuro text-white shadow-lg shadow-blue-900/25 ring-marca' : 'bg-white ring-slate-200 hover:ring-blue-200'}`}>
              <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl sm:mb-3 ${elegido ? 'bg-white/15 text-white' : 'bg-marca-claro text-marca'}`} aria-hidden="true">
                <Icono nombre={ICONO_TRAMITE[t.clave]} className="text-xl" />
              </span>
              <span className="min-w-0">
                <span className={`block font-extrabold ${elegido ? 'text-white' : 'text-marca-oscuro'}`}>{t.nombre}</span>
                <span className={`mt-1 block text-sm ${elegido ? 'text-blue-100' : 'text-slate-600'}`}>{t.detalle}</span>
                <span className={`mt-2 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${elegido ? 'bg-white/15 text-white' : 'bg-slate-100 text-slate-700'}`}>
                  <Icono nombre="clock" className="text-sm" />{t.plazo} días hábiles
                </span>
              </span>
            </button>
          );
        })}
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-2" role="radiogroup" aria-label="Categoría de la licencia">
        {CATEGORIAS.map(({ c, imagen, alt, t, d }) => {
          const elegida = categoria === c;
          return (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={elegida}
              onClick={() => setCategoria(c)}
              className={`group flex items-center gap-3 rounded-2xl p-3 text-left sm:gap-4 sm:p-4 ring-2 transition hover:-translate-y-0.5 hover:shadow-lg ${elegida ? 'bg-marca-claro/70 shadow-md ring-marca' : 'bg-white ring-slate-200 hover:ring-blue-200'}`}
            >
              <img src={imagen} alt={alt} className="h-20 w-24 shrink-0 object-contain drop-shadow-md transition group-hover:scale-105 sm:h-28 sm:w-40" />
              <span className="hidden h-20 w-px shrink-0 bg-slate-200 sm:block" aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block whitespace-nowrap text-base font-extrabold text-marca-oscuro sm:text-lg">{t} · {c}</span>
                <span className="block text-sm text-slate-600">{d}</span>
                <span className="mt-2 inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-marca-claro px-3 py-1 text-sm font-bold text-marca-oscuro"><Icono nombre="payments" className="text-base" />{soles(tasaDe(tramite, c))}</span>
              </span>
              <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full border-2 ${elegida ? 'border-marca bg-marca text-white' : 'border-slate-300 bg-white'}`} aria-hidden="true">
                {elegida && <Icono nombre="check" className="text-lg" />}
              </span>
            </button>
          );
        })}
      </div>
      {conLicencia && (
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-semibold text-slate-700">
            Número de tu licencia actual
            <input className="campo mt-1 uppercase" value={licencia} onChange={(e) => setLicencia(e.target.value)} maxLength={15} placeholder="Ej.: Q45892014" autoComplete="off" />
          </label>
          {tramite === 'DUPLICADO' && (
            <fieldset>
              <legend className="text-sm font-semibold text-slate-700">Motivo del duplicado</legend>
              <div className="mt-1 flex flex-wrap gap-2">
                {MOTIVOS_DUPLICADO.map((m) => (
                  <label key={m.clave} className={`cursor-pointer rounded-full px-4 py-2 text-sm font-semibold ring-1 ${motivo === m.clave ? 'bg-marca text-white ring-marca' : 'bg-white text-slate-700 ring-slate-300'}`}>
                    <input type="radio" name="motivo" className="sr-only" checked={motivo === m.clave} onChange={() => setMotivo(m.clave)} />
                    {m.nombre}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
        </div>
      )}
      {error && <div className="mt-4"><Aviso tipo="error">{error}</Aviso></div>}
      <button className="btn-acento mt-6 px-7 py-3 text-base shadow-lg shadow-orange-600/25" onClick={crear} disabled={enviando}>
        {enviando ? 'Creando…' : `Iniciar ${nombreTramite(tramite).toLowerCase()}`}<Icono nombre="arrow_forward" className="text-lg" />
      </button>
    </div>
  );
}
