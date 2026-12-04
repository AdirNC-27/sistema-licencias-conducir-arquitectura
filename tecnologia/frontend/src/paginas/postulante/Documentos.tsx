import { useState } from 'react';
import { api } from '../../api/cliente';
import { NOMBRE_DOCUMENTO, nombreTramite, soles, tasaDe, TRAMITES } from '../../api/textos';
import type { Categoria, Documento, Expediente, Requisito, TipoTramite } from '../../api/tipos';
import { mensajeError, useDatos } from '../../componentes/useDatos';
import { Aviso, Barra, Cargando, Chip, ChipEstado, Encabezado, Icono } from '../../componentes/ui';
import { SinTramite } from './SinTramite';
import { useMiExpediente } from './useMiExpediente';
import { CambiarCategoria } from './CambiarCategoria';
import { DescargarSolicitud, GuiaRequisito, PorDondeEmpiezo } from './GuiaRequisito';

interface RespuestaRequisitos { tasa: number | null; plazoDiasHabiles: number; requisitos: Requisito[] }

/** Lo indispensable de cada documento, en una línea. */
const DESCRIPCION_BREVE: Record<string, string> = {
  DECLARACION_JURADA: 'Descárgala con tus datos, fírmala y adjúntala.',
  CERTIFICADO_MEDICO: 'Examen psicosomático en una clínica autorizada por el MTC. Vale 6 meses.',
  FOTOGRAFIA: '2 fotos tamaño carné, a color, con terno y fondo blanco.',
  CONSTANCIA_COFIPRO: 'Curso de conductores en una escuela autorizada (solo mototaxi).',
};

function TarjetaDocumento({ requisito, documento, expediente, editable, alSubir }: {
  requisito: Requisito; documento?: Documento; expediente: Expediente; editable: boolean; alSubir: () => void;
}) {
  const [archivo, setArchivo] = useState<File | null>(null);
  const [fechaEmision, setFechaEmision] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const tipo = requisito.documento!;
  const puedeSubir = editable && documento?.estado !== 'APROBADO' && documento?.estado !== 'PENDIENTE';
  const idArchivo = `archivo-${tipo}`;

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
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-semibold text-slate-900">{NOMBRE_DOCUMENTO[tipo] ?? tipo}</h3>
          <p className="mt-0.5 text-sm text-slate-600" title={requisito.descripcion}>{DESCRIPCION_BREVE[tipo] ?? requisito.descripcion}</p>
        </div>
        {documento ? <ChipEstado estado={documento.estado} /> : <Chip>Sin adjuntar</Chip>}
      </div>
      {documento?.estado === 'OBSERVADO' && documento.observacion && (
        <div className="mt-3"><Aviso tipo="alerta">Observación del gestor: {documento.observacion}. Vuelve a adjuntarlo.</Aviso></div>
      )}
      {tipo === 'DECLARACION_JURADA' && documento?.estado !== 'APROBADO' && <DescargarSolicitud expediente={expediente} />}
      {puedeSubir && (
        <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-end">
          <div className="min-w-0 sm:flex-1">
            <div className="flex items-center gap-3">
              <label className="btn-secundario shrink-0 cursor-pointer has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-marca">
                <input id={idArchivo} type="file" aria-label={`Archivo: ${NOMBRE_DOCUMENTO[tipo] ?? tipo}`} accept=".pdf,.jpg,.jpeg,.png" className="sr-only" onChange={(e) => setArchivo(e.target.files?.[0] ?? null)} />
                <Icono nombre="upload" className="text-base" />Elegir
              </label>
              <span className={`truncate text-sm ${archivo ? 'text-slate-800' : 'text-slate-500'}`}>{archivo?.name ?? 'PDF, JPG o PNG · máx. 2 MB'}</span>
            </div>
          </div>
          {tipo === 'CERTIFICADO_MEDICO' && (
            <label className="sm:w-44">
              <span className="etiqueta">Fecha de emisión</span>
              <input type="date" className="campo" value={fechaEmision} onChange={(e) => setFechaEmision(e.target.value)} />
            </label>
          )}
          <button className="btn-primario" disabled={!archivo || enviando || (tipo === 'CERTIFICADO_MEDICO' && !fechaEmision)} onClick={subir}>
            {enviando ? 'Subiendo…' : 'Adjuntar'}
          </button>
        </div>
      )}
      {error && <div className="mt-3"><Aviso tipo="error">{error}</Aviso></div>}
      {documento?.estado !== 'APROBADO' && <GuiaRequisito tipo={tipo} expediente={expediente} />}
    </li>
  );
}

/** Progreso: documentos adjuntados (pendientes de revisión o aprobados) sobre el total. */
function Progreso({ hechos, total }: { hechos: number; total: number }) {
  return (
    <div className="tarjeta flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
      <p className="shrink-0 text-sm text-slate-700"><b className="font-semibold text-slate-900">{hechos} de {total}</b> documentos adjuntados</p>
      <div className="flex-1" role="progressbar" aria-label="Documentos adjuntados" aria-valuemin={0} aria-valuemax={total} aria-valuenow={hechos}>
        <Barra porcentaje={total ? (hechos / total) * 100 : 0} color={hechos === total ? 'bg-emerald-500' : 'bg-marca'} />
      </div>
    </div>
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
  const adjuntados = conDocumento.filter((r) => ['PENDIENTE', 'APROBADO'].includes(ultimo(r.documento!)?.estado ?? '')).length;

  return (
    <div className="space-y-5">
      <Encabezado icono="description" titulo="Requisitos y documentos" subtitulo={`${nombreTramite(expediente.tipoTramite)} · licencia ${expediente.categoria}`}
        accion={<CambiarCategoria expediente={expediente} alCambiar={recargar} compacto />} />
      {!editable && <Aviso tipo="ok">Tus documentos ya fueron revisados. Continúa desde el inicio.</Aviso>}
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Progreso hechos={adjuntados} total={conDocumento.length} />
          {documentos.error && <Aviso tipo="error">{documentos.error}</Aviso>}
          <ul className="space-y-4" aria-label="Documentos para adjuntar">
            {conDocumento.map((r) => (
              <TarjetaDocumento key={r.orden} requisito={r} expediente={expediente} editable={editable} documento={ultimo(r.documento!)} alSubir={documentos.recargar} />
            ))}
          </ul>
        </div>
        <aside className="space-y-4">
          {editable && <PorDondeEmpiezo categoria={expediente.categoria} tramite={expediente.tipoTramite} />}
          {sinDocumento.length > 0 && (
            <div className="tarjeta">
              <h2 className="text-sm font-semibold text-slate-900">Después de los documentos</h2>
              <ul className="mt-2 space-y-1.5 text-sm text-slate-600">
                {sinDocumento.map((r) => (
                  <li key={r.orden} className="flex gap-2"><Icono nombre="check_circle" className="mt-0.5 text-slate-400" />{r.descripcion}</li>
                ))}
              </ul>
              <p className="mt-3 border-t border-slate-100 pt-3 text-xs text-slate-500">El gestor verifica tus antecedentes en el SNC, el SAT y Sanciones del MTC.</p>
            </div>
          )}
        </aside>
      </div>
      <InformacionLegal categoria={expediente.categoria} tramite={expediente.tipoTramite} />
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
    <details className="tarjeta group p-0">
      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-lg px-5 py-4 text-sm font-semibold text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca [&::-webkit-details-marker]:hidden">
        <Icono nombre="account_balance" className="text-base text-slate-500" />Información legal del trámite
        <span className="ml-1 hidden font-normal text-slate-500 sm:inline">· procedimiento, plazo, base legal y recursos</span>
        <Icono nombre="expand" className="ml-auto text-base text-slate-500 transition group-open:rotate-180" />
      </summary>
      <div className="border-t border-slate-100 px-5 pb-5 pt-4">
      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {datos.map(([icono, titulo, texto]) => (
          <div key={titulo} className="flex gap-3">
            <Icono nombre={icono} className="mt-0.5 text-base text-slate-400" />
            <div><dt className="text-xs font-medium text-slate-500">{titulo}</dt><dd className="text-sm text-slate-700">{texto}</dd></div>
          </div>
        ))}
      </dl>
      <div className="mt-4 grid gap-3 border-t border-slate-100 pt-4 text-sm text-slate-600 md:grid-cols-2">
        <p><span className="font-medium text-slate-700">Base legal:</span> D.S. 007-2016-MTC, D.S. 015-2016-MTC, D.S. 026-2016-MTC, Ley 27189, Ley 27444 y Ordenanza 022-2012-MPH/A.</p>
        <p><span className="font-medium text-slate-700">Si no estás de acuerdo con la decisión:</span> puedes presentar reconsideración (Gerencia de Transportes) o apelación (Alcaldía) dentro de los 15 días hábiles.</p>
      </div>
      </div>
    </details>
  );
}
