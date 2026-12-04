import { useState, type ReactNode } from 'react';
import { api } from '../../api/cliente';
import { NOMBRE_DOCUMENTO, nombreTramite, soles, tasaDe, TRAMITES } from '../../api/textos';
import type { Categoria, Documento, Expediente, Requisito, TipoTramite } from '../../api/tipos';
import { mensajeError, useDatos } from '../../componentes/useDatos';
import { Aviso, Barra, Cargando, Chip, ChipEstado, Encabezado, Icono } from '../../componentes/ui';
import { SinTramite } from './SinTramite';
import { useMiExpediente } from './useMiExpediente';
import { CambiarCategoria } from './CambiarCategoria';
import { DescargarSolicitud, GuiaRequisito } from './GuiaRequisito';

interface RespuestaRequisitos { tasa: number | null; plazoDiasHabiles: number; requisitos: Requisito[] }

/** Lo indispensable de cada documento, en una línea. */
const DOCUMENTO: Record<string, { icono: string; descripcion: string; tarea: string }> = {
  DECLARACION_JURADA: { icono: 'description', descripcion: 'Completa y firma la solicitud del trámite.', tarea: 'Firma tu solicitud' },
  CERTIFICADO_MEDICO: { icono: 'hospital', descripcion: 'Emitido por una clínica autorizada por el MTC. Vigencia de 6 meses.', tarea: 'Obtén tu certificado médico' },
  FOTOGRAFIA: { icono: 'camera', descripcion: 'Dos fotografías tamaño carné a color.', tarea: 'Prepara tus fotografías' },
  CONSTANCIA_COFIPRO: { icono: 'school', descripcion: 'Curso de conductores en una escuela autorizada por el MTC (solo mototaxi).', tarea: 'Aprueba el curso COFIPRO' },
};
/** Orden recomendado: lo que tarda más va primero. */
const ORDEN = ['CERTIFICADO_MEDICO', 'CONSTANCIA_COFIPRO', 'FOTOGRAFIA', 'DECLARACION_JURADA'];
const adjuntado = (d?: Documento) => d?.estado === 'PENDIENTE' || d?.estado === 'APROBADO';

function TarjetaDocumento({ requisito, documento, expediente, editable, alSubir }: {
  requisito: Requisito; documento?: Documento; expediente: Expediente; editable: boolean; alSubir: () => void;
}) {
  const [archivo, setArchivo] = useState<File | null>(null);
  const [fechaEmision, setFechaEmision] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const tipo = requisito.documento!;
  const info = DOCUMENTO[tipo];
  const nombre = NOMBRE_DOCUMENTO[tipo] ?? tipo;
  const puedeSubir = editable && !adjuntado(documento);
  const conFecha = tipo === 'CERTIFICADO_MEDICO';

  const subir = async () => {
    if (!archivo) return;
    setEnviando(true);
    setError(null);
    const datos = new FormData();
    datos.append('tipo', tipo);
    if (fechaEmision) datos.append('fechaEmision', fechaEmision);
    datos.append('archivo', archivo);
    try {
      await api.post(`/expedientes/${expediente.id}/documentos`, datos);
      setArchivo(null);
      alSubir();
    } catch (e) {
      setError(mensajeError(e));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <li className="tarjeta">
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-marca-claro text-xl text-marca"><Icono nombre={info?.icono ?? 'description'} /></span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
            <h3 className="font-semibold text-slate-900">{nombre}</h3>
            {documento ? <ChipEstado estado={documento.estado} /> : <Chip>Sin adjuntar</Chip>}
          </div>
          <p className="mt-0.5 text-sm text-slate-600" title={requisito.descripcion}>{info?.descripcion ?? requisito.descripcion}</p>
        </div>
      </div>
      {documento?.estado === 'OBSERVADO' && documento.observacion && (
        <div className="mt-3"><Aviso tipo="alerta">Observación del gestor: {documento.observacion}. Vuelve a adjuntarlo.</Aviso></div>
      )}
      {documento?.estado !== 'APROBADO' && (
        <div className="mt-3 space-y-3 sm:pl-[3.25rem]">
          {tipo === 'DECLARACION_JURADA' && <DescargarSolicitud expediente={expediente} />}
          <GuiaRequisito tipo={tipo} expediente={expediente} />
        </div>
      )}
      {puedeSubir && (
        <div className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-[1fr_auto] sm:items-end">
          <div className={`grid gap-3 ${conFecha ? 'sm:grid-cols-[1fr_11rem]' : ''}`}>
            <div className="min-w-0">
              {conFecha && <span className="etiqueta hidden sm:block" aria-hidden="true">Archivo</span>}
              <label className="flex min-h-[2.5rem] cursor-pointer items-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50/60 px-3 text-sm transition hover:border-marca hover:bg-marca-claro/40 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-marca">
                <input type="file" accept=".pdf,.jpg,.jpeg,.png" className="sr-only" aria-label={`Archivo: ${nombre}`} onChange={(e) => setArchivo(e.target.files?.[0] ?? null)} />
                <Icono nombre="upload" className="text-base text-slate-500" />
                <span className={`truncate ${archivo ? 'font-medium text-slate-800' : 'text-slate-500'}`}>{archivo?.name ?? 'Seleccionar archivo'}</span>
              </label>
            </div>
            {conFecha && (
              <label>
                <span className="etiqueta">Fecha de emisión</span>
                <input type="date" className="campo" value={fechaEmision} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setFechaEmision(e.target.value)} />
              </label>
            )}
          </div>
          <button className="btn-primario" disabled={!archivo || enviando || (conFecha && !fechaEmision)} onClick={subir}>
            {enviando ? 'Subiendo…' : 'Adjuntar'}
          </button>
        </div>
      )}
      {error && <div className="mt-3"><Aviso tipo="error">{error}</Aviso></div>}
    </li>
  );
}

/** Progreso: documentos adjuntados (pendientes de revisión o aprobados) sobre el total. */
function Progreso({ hechos, total }: { hechos: number; total: number }) {
  return (
    <div className="tarjeta">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-6">
        <div className="shrink-0">
          <h2 className="font-semibold text-slate-900">Documentos del trámite</h2>
          <p className="text-sm text-slate-600"><span className="font-semibold text-slate-900">{hechos} de {total}</span> documentos adjuntados</p>
        </div>
        <div className="flex-1" role="progressbar" aria-label="Documentos adjuntados" aria-valuemin={0} aria-valuemax={total} aria-valuenow={hechos}>
          <Barra porcentaje={total ? (hechos / total) * 100 : 0} color={hechos === total ? 'bg-emerald-500' : 'bg-marca'} />
        </div>
      </div>
      <p className="mt-3 border-t border-slate-100 pt-3 text-xs text-slate-500">Formatos admitidos: PDF, JPG o PNG · Máximo 2 MB por archivo.</p>
    </div>
  );
}

function Acordeon({ titulo, icono, children }: { titulo: string; icono: string; children: ReactNode }) {
  return (
    <details className="tarjeta group p-0">
      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-xl px-4 py-3.5 text-sm font-semibold text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca [&::-webkit-details-marker]:hidden">
        <Icono nombre={icono} className="text-base text-slate-500" />{titulo}
        <Icono nombre="expand" className="ml-auto text-base text-slate-500 transition group-open:rotate-180" />
      </summary>
      <div className="border-t border-slate-100 px-4 pb-4 pt-3 text-sm text-slate-600">{children}</div>
    </details>
  );
}

/** RF22 y RF03: requisitos del TUPA de la categoría y carga de documentos. */
export function Documentos() {
  const { expediente, cargando, recargar } = useMiExpediente();
  const requisitos = useDatos(
    () => (expediente ? api.get<RespuestaRequisitos>(`/requisitos?tramite=${expediente.tipoTramite}&categoria=${expediente.categoria}`) : Promise.resolve(null)),
    [expediente?.id, expediente?.categoria, expediente?.tipoTramite],
  );
  const documentos = useDatos(() => (expediente ? api.get<Documento[]>(`/expedientes/${expediente.id}/documentos`) : Promise.resolve([])), [expediente?.id]);

  if (cargando || requisitos.cargando) return <Cargando />;
  if (!expediente) return <SinTramite />;
  const editable = expediente.etapa === 'DOCUMENTOS';
  const lista = requisitos.datos?.requisitos ?? [];
  const conDocumento = lista.filter((r) => r.documento);
  const sinDocumento = lista.filter((r) => !r.documento);
  const ultimo = (tipo: string) => documentos.datos?.filter((d) => d.tipo === tipo).pop();
  const adjuntados = conDocumento.filter((r) => adjuntado(ultimo(r.documento!))).length;
  const tareas = [...conDocumento].sort((a, b) => ORDEN.indexOf(a.documento!) - ORDEN.indexOf(b.documento!));

  return (
    <div className="space-y-5">
      <Encabezado icono="description" titulo="Requisitos y documentos" subtitulo={`${nombreTramite(expediente.tipoTramite)} · Licencia ${expediente.categoria}`}
        accion={<CambiarCategoria expediente={expediente} alCambiar={recargar} compacto />} />
      {!editable && <Aviso tipo="ok">Tus documentos ya fueron revisados. Continúa desde el inicio.</Aviso>}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,7fr)_minmax(0,3fr)]">
        <div className="space-y-4">
          <Progreso hechos={adjuntados} total={conDocumento.length} />
          {documentos.error && <Aviso tipo="error">{documentos.error}</Aviso>}
          <ul className="space-y-4" aria-label="Documentos para adjuntar">
            {conDocumento.map((r) => (
              <TarjetaDocumento key={r.orden} requisito={r} expediente={expediente} editable={editable} documento={ultimo(r.documento!)} alSubir={documentos.recargar} />
            ))}
          </ul>
        </div>
        <aside className="space-y-4">
          <div className="tarjeta">
            <h2 className="text-sm font-semibold text-slate-900">Antes de continuar</h2>
            <ul className="mt-3 space-y-2.5">
              {tareas.map((r) => {
                const hecho = adjuntado(ultimo(r.documento!));
                return (
                  <li key={r.orden} className="flex items-center gap-2.5 text-sm">
                    {hecho
                      ? <Icono nombre="check_circle" className="text-lg text-emerald-600" />
                      : <span aria-hidden="true" className="h-[1.125rem] w-[1.125rem] shrink-0 rounded-full border-2 border-slate-300" />}
                    <span className={hecho ? 'text-slate-500' : 'text-slate-700'}>{DOCUMENTO[r.documento!]?.tarea ?? NOMBRE_DOCUMENTO[r.documento!]}</span>
                    <span className="sr-only">{hecho ? '(hecho)' : '(pendiente)'}</span>
                  </li>
                );
              })}
            </ul>
          </div>
          <Acordeon titulo="Otros requisitos del trámite" icono="fact_check">
            <ul className="space-y-1.5">
              {sinDocumento.map((r) => <li key={r.orden} className="flex gap-2"><span aria-hidden="true" className="mt-2 h-1 w-1 shrink-0 rounded-full bg-slate-400" />{r.descripcion}</li>)}
              <li className="flex gap-2"><span aria-hidden="true" className="mt-2 h-1 w-1 shrink-0 rounded-full bg-slate-400" />El gestor verifica tus antecedentes en los portales oficiales (SNC, SAT y Sanciones del MTC).</li>
            </ul>
          </Acordeon>
          <Acordeon titulo="Información legal del trámite" icono="account_balance">
            <InformacionLegal categoria={expediente.categoria} tramite={expediente.tipoTramite} />
          </Acordeon>
        </aside>
      </div>
    </div>
  );
}

const PROCEDIMIENTO: Record<TipoTramite, string> = {
  EMISION: 'Licencia de conducir clase B · código TUPA PA6190033B',
  REVALIDACION: 'Revalidación de la licencia clase B · código TUPA PA6190A761',
  DUPLICADO: 'Duplicado de la licencia clase B · servicio SE61904611',
};

/** Datos del procedimiento según el TUPA vigente de la MPH Huamanga. */
function InformacionLegal({ categoria, tramite }: { categoria: Categoria; tramite: TipoTramite }) {
  const plazo = TRAMITES.find((t) => t.clave === tramite)?.plazo ?? 10;
  const datos: [string, string, string][] = [
    ['scroll', 'Procedimiento', PROCEDIMIENTO[tramite]],
    ['payments', 'Derecho de trámite', `${soles(tasaDe(tramite, categoria))} · Caja del SAT Huamanga, BBVA o Interbank`],
    ['clock', 'Plazo de atención', `${plazo} días hábiles · evaluación previa con silencio administrativo positivo`],
    ['badge', 'Vigencia', categoria === 'II-C' ? 'Según el reglamento nacional de licencias (D.S. 007-2016-MTC)' : '5 años'],
    ['account_balance', 'Aprueba', 'Gerencia de Transporte · Subgerencia de Tránsito y Seguridad Vial'],
    ['location_on', 'Atención presencial', 'MAC Ayacucho o Unidad de Atención al Ciudadano · (066) 31-5339'],
  ];
  return (
    <>
      <dl className="space-y-3">
        {datos.map(([icono, titulo, texto]) => (
          <div key={titulo} className="flex gap-2.5">
            <Icono nombre={icono} className="mt-0.5 text-base text-slate-400" />
            <div><dt className="text-xs font-medium text-slate-500">{titulo}</dt><dd className="text-slate-700">{texto}</dd></div>
          </div>
        ))}
      </dl>
      <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
        <p><span className="font-medium text-slate-700">Base legal:</span> D.S. 007-2016-MTC, D.S. 015-2016-MTC, D.S. 026-2016-MTC, Ley 27189, Ley 27444 y Ordenanza 022-2012-MPH/A.</p>
        <p><span className="font-medium text-slate-700">Si no estás de acuerdo con la decisión:</span> puedes presentar reconsideración (Gerencia de Transportes) o apelación (Alcaldía) dentro de los 15 días hábiles.</p>
      </div>
    </>
  );
}
