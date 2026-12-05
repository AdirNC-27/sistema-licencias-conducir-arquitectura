import { Link } from 'react-router-dom';
import { api } from '../../api/cliente';
import type { Expediente, Revision } from '../../api/tipos';
import { TablaExpedientes } from '../../componentes/TablaExpedientes';
import { useDatos } from '../../componentes/useDatos';
import { Cargando, Chip, Encabezado, Icono, Vacio } from '../../componentes/ui';

type Estado = { orden: number; color: string; texto: string; detalle?: string };

/** Qué le falta a cada expediente para que el supervisor pueda autorizar la emisión. */
function estadoDe(r?: Revision): Estado {
  if (!r) return { orden: 9, color: 'gris', texto: 'Cargando…' };
  if (r.listoParaEmitir) return { orden: 0, color: 'verde', texto: 'Listo para autorizar' };
  if (r.observaciones.some((o) => o.estado === 'ABIERTA')) return { orden: 3, color: 'ambar', texto: 'Devuelto al gestor', detalle: 'Espera que atienda tu observación' };
  const noConforme = r.pendientes.find((p) => p.startsWith('No conforme'));
  if (noConforme) return { orden: 1, color: 'rojo', texto: 'Verificación no conforme', detalle: 'Puedes rechazar el trámite' };
  return { orden: 2, color: 'ambar', texto: 'Falta verificar', detalle: 'El gestor aún no revisa el SNC o el récord' };
}

/** RF11 y RF12: expedientes con ambos exámenes validados; el supervisor revisa cada uno antes de emitir. */
export function Emision() {
  const { datos, cargando } = useDatos(() => api.get<{ datos: Expediente[] }>('/expedientes?etapa=EMISION&tamano=50'));
  const ids = (datos?.datos ?? []).map((e) => e.id).join(',');
  const revisiones = useDatos(() => Promise.all(ids ? ids.split(',').map((id) => api.get<Revision>(`/expedientes/${id}/revision`)) : []), [ids]);
  const estado = (id: number) => estadoDe(revisiones.datos?.find((r) => r.expedienteId === id));
  const lista = [...(datos?.datos ?? [])].sort((a, b) => estado(a.id).orden - estado(b.id).orden);
  const listos = lista.filter((e) => estado(e.id).orden === 0).length;

  return (
    <div className="space-y-5">
      <Encabezado icono="verified" titulo="Autorizar emisión" subtitulo="Expedientes con ambos exámenes aprobados. Autoriza los que están listos; los demás esperan al gestor." />
      {cargando ? <Cargando /> : !lista.length ? <div className="tarjeta"><Vacio titulo="No hay expedientes por emitir" icono="badge" /></div> : (
        <>
          {revisiones.datos && (
            <p className="text-sm text-slate-600">
              <span className="font-semibold text-slate-900">{listos} de {lista.length}</span> {listos === 1 ? 'expediente está listo' : 'expedientes están listos'} para autorizar.
            </p>
          )}
          <TablaExpedientes
            expedientes={lista}
            accion={(e) => {
              const s = estado(e.id);
              return (
                <div className="flex flex-col items-start gap-2 md:flex-row md:items-center md:justify-end">
                  <div className="md:text-right">
                    <Chip color={s.color}>{s.texto}</Chip>
                    {s.detalle && <p className="mt-0.5 text-xs text-slate-500">{s.detalle}</p>}
                  </div>
                  <Link to={`/supervisor/expedientes/${e.id}`} className={s.orden === 0 ? 'btn-acento' : 'btn-secundario'} aria-label={`Revisar ${e.numero}`}>
                    <Icono nombre={s.orden === 0 ? 'verified' : 'visibility'} className="text-base" />Revisar
                  </Link>
                </div>
              );
            }}
          />
        </>
      )}
    </div>
  );
}
