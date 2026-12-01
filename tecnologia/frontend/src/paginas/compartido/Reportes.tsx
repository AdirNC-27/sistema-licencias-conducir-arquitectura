import { useState } from 'react';
import { api } from '../../api/cliente';
import { nombreEtapa, nombreTramite, soles } from '../../api/textos';
import type { Etapa, Reporte, TipoTramite } from '../../api/tipos';
import { mensajeError, useDatos } from '../../componentes/useDatos';
import { Aviso, Barra, Cargando, Encabezado, Icono, Indicador } from '../../componentes/ui';

/** Fecha local AAAA-MM-DD (toISOString daría el día UTC, que en la noche de Huamanga ya es mañana). */
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const hace = (dias: number) => iso(new Date(Date.now() - dias * 86_400_000));

const ESTADO_PAGO: Record<string, string> = { PENDIENTE: 'Por verificar', VERIFICADO: 'Verificados', OBSERVADO: 'Observados', RECHAZADO: 'Rechazados' };
const EXAMEN: Record<string, string> = { CONOCIMIENTOS: 'Conocimientos', MANEJO: 'Manejo' };

/** Lista de conteos con su barra proporcional al mayor. */
function Distribucion({ titulo, datos, nombre }: { titulo: string; datos: Record<string, number>; nombre: (clave: string) => string }) {
  const filas = Object.entries(datos);
  const mayor = Math.max(1, ...filas.map(([, n]) => n));
  return (
    <section className="tarjeta" aria-label={titulo}>
      <h2 className="mb-3 font-bold text-marca-oscuro">{titulo}</h2>
      {!filas.length ? <p className="text-sm text-slate-500">Sin solicitudes en el periodo.</p> : (
        <ul className="space-y-3 text-sm">
          {filas.map(([clave, n]) => (
            <li key={clave}>
              <div className="mb-1 flex justify-between"><span>{nombre(clave)}</span><span className="font-bold">{n}</span></div>
              <Barra porcentaje={(n / mayor) * 100} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** RF18 · HU27: el supervisor y el administrador revisan los indicadores del periodo y los descargan. */
export function Reportes() {
  const [periodo, setPeriodo] = useState({ desde: hace(29), hasta: iso(new Date()) });
  const [consulta, setConsulta] = useState(periodo);
  const [errorCsv, setErrorCsv] = useState<string | null>(null);
  const parametros = `desde=${consulta.desde}&hasta=${consulta.hasta}`;
  const { datos: r, cargando, error } = useDatos(() => api.get<Reporte>(`/reportes/resumen?${parametros}`), [parametros]);

  const descargar = async () => {
    setErrorCsv(null);
    try {
      const archivo = await api.archivo(`/reportes/resumen.csv?${parametros}`);
      const url = URL.createObjectURL(archivo);
      const enlace = Object.assign(document.createElement('a'), { href: url, download: `reporte-licencias-${consulta.desde}-a-${consulta.hasta}.csv` });
      enlace.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setErrorCsv(mensajeError(e));
    }
  };

  return (
    <div className="space-y-6">
      <Encabezado icono="reportes" titulo="Reportes" subtitulo="Solicitudes, pagos, citas y exámenes del periodo. Solo cifras, sin datos personales." />
      <form className="tarjeta flex flex-wrap items-end gap-4" onSubmit={(e) => { e.preventDefault(); setConsulta(periodo); }}>
        <label className="text-sm font-semibold text-slate-700">Desde<input type="date" className="campo mt-1" value={periodo.desde} onChange={(e) => setPeriodo({ ...periodo, desde: e.target.value })} required /></label>
        <label className="text-sm font-semibold text-slate-700">Hasta<input type="date" className="campo mt-1" value={periodo.hasta} onChange={(e) => setPeriodo({ ...periodo, hasta: e.target.value })} required /></label>
        <button className="btn-primario">Consultar</button>
        <button type="button" className="btn-suave" onClick={descargar} disabled={!r}><Icono nombre="download" className="text-lg" />Descargar CSV</button>
      </form>
      {(error || errorCsv) && <Aviso tipo="error">{error ?? errorCsv}</Aviso>}
      {cargando ? <Cargando /> : r && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Indicador valor={r.solicitudes.total} etiqueta="Solicitudes" icono="folder_open" />
            <Indicador valor={r.solicitudes.emitidas} etiqueta="Licencias emitidas" icono="badge" color="verde" />
            <Indicador valor={r.solicitudes.rechazadas} etiqueta="Rechazadas" icono="cancel" color="rojo" />
            <Indicador valor={r.solicitudes.enCursoConPlazoVencido} etiqueta={`Con plazo vencido (de ${r.solicitudes.enCurso} en curso)`} icono="hourglass" color="ambar" />
          </div>
          <div className="grid gap-6 lg:grid-cols-3">
            <Distribucion titulo="Por trámite" datos={r.solicitudes.porTipo} nombre={(c) => nombreTramite(c as TipoTramite)} />
            <Distribucion titulo="Por categoría" datos={r.solicitudes.porCategoria} nombre={(c) => (c === 'II-C' ? 'II-C · Mototaxi' : 'II-B · Moto')} />
            <Distribucion titulo="Por etapa" datos={r.solicitudes.porEtapa} nombre={(c) => nombreEtapa(c as Etapa)} />
          </div>
          <div className="grid gap-6 lg:grid-cols-3">
            <section className="tarjeta" aria-label="Pagos">
              <h2 className="font-bold text-marca-oscuro">Pagos</h2>
              <p className="mb-3 mt-1 text-sm text-slate-600">Recaudado (verificados): <b className="text-lg text-emerald-700">{soles(r.pagos.recaudado)}</b></p>
              {!r.pagos.porEstado.length ? <p className="text-sm text-slate-500">Sin pagos en el periodo.</p> : (
                <ul className="divide-y divide-slate-100 text-sm">
                  {r.pagos.porEstado.map((p) => (
                    <li key={p.estado} className="flex justify-between py-2"><span>{ESTADO_PAGO[p.estado] ?? p.estado} ({p.cantidad})</span><span className="font-semibold">{soles(p.monto)}</span></li>
                  ))}
                </ul>
              )}
            </section>
            <section className="tarjeta" aria-label="Citas">
              <h2 className="mb-3 font-bold text-marca-oscuro">Citas y cupos</h2>
              {!r.citas.length ? <p className="text-sm text-slate-500">Sin citas en el periodo.</p> : (
                <ul className="space-y-3 text-sm">
                  {r.citas.map((c) => (
                    <li key={c.tipo}>
                      <div className="mb-1 flex justify-between"><span>{EXAMEN[c.tipo] ?? c.tipo} · {c.reservadas} reservadas</span><span className="font-bold">{c.ocupacion}%</span></div>
                      <Barra porcentaje={c.ocupacion} color="bg-sky-500" />
                      <p className="mt-1 text-xs text-slate-600">{c.capacidad ? `${c.ocupados} de ${c.capacidad} cupos del periodo ocupados` : 'Sin cupos con fecha en el periodo'}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section className="tarjeta" aria-label="Exámenes">
              <h2 className="mb-3 font-bold text-marca-oscuro">Exámenes</h2>
              {!r.evaluaciones.length ? <p className="text-sm text-slate-500">Sin exámenes en el periodo.</p> : (
                <ul className="divide-y divide-slate-100 text-sm">
                  {r.evaluaciones.map((e) => (
                    <li key={e.tipo} className="py-2">
                      <p className="font-semibold">{EXAMEN[e.tipo] ?? e.tipo}</p>
                      <p className="text-slate-600">Aprobados: {e.aprobados} · Intentos agotados: {e.agotados} · En curso: {e.enCurso}</p>
                      <p className="text-slate-600">Aprobación al primer intento: <b>{e.aprobacionPrimerIntento}%</b> · Intentos desaprobados: {e.intentosDesaprobados}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
