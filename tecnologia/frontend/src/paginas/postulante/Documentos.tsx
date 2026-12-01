import { useState } from 'react';
import { api } from '../../api/cliente';
import { NOMBRE_DOCUMENTO, nombreTramite, soles, tasaDe, TRAMITES } from '../../api/textos';
import type { Categoria, Documento, Expediente, Requisito, TipoTramite } from '../../api/tipos';
import { mensajeError, useDatos } from '../../componentes/useDatos';
import { Aviso, Cargando, ChipEstado, Encabezado, Icono } from '../../componentes/ui';
import { SinTramite } from './SinTramite';
import { useMiExpediente } from './useMiExpediente';
import { CambiarCategoria } from './CambiarCategoria';
import { GuiaRequisito, PorDondeEmpiezo } from './GuiaRequisito';

interface RespuestaRequisitos { tasa: number | null; plazoDiasHabiles: number; requisitos: Requisito[] }

function FilaDocumento({ requisito, documento, expediente, editable, alSubir, paso }: {
  requisito: Requisito; documento?: Documento; expediente: Expediente; editable: boolean; alSubir: () => void; paso: number;
}) {
  const expedienteId = expediente.id;
  const [archivo, setArchivo] = useState<File | null>(null);
  const [fechaEmision, setFechaEmision] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const tipo = requisito.documento!;
  const puedeSubir = editable && documento?.estado !== 'APROBADO' && documento?.estado !== 'PENDIENTE';

  const subir = async () => {
    if (!archivo) return;
    setEnviando(true);
    setError(null);
    const datos = new FormData();
    datos.append('tipo', tipo);
    if (fechaEmision) datos.append('fechaEmision', fechaEmision);
    datos.append('archivo', archivo);
    try {
      await api.post(`/expedientes/${expedienteId}/documentos`, datos);
      setArchivo(null);
      alSubir();
    } catch (e) {
      setError(mensajeError(e));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <li className="py-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex gap-3">
          <span className="relative grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-marca-claro text-marca">
            <Icono nombre="description" />
            <span className="absolute -right-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full bg-marca text-[11px] font-bold text-white">{paso}</span>
          </span>
          <div>
            <p className="font-semibold text-slate-800">{NOMBRE_DOCUMENTO[tipo] ?? tipo}</p>
            <p className="text-sm text-slate-500">{requisito.descripcion}</p>
          </div>
        </div>
        {documento ? <ChipEstado estado={documento.estado} /> : <span className="text-xs font-semibold text-slate-500">Sin adjuntar</span>}
      </div>
      {documento?.estado !== 'APROBADO' && <GuiaRequisito tipo={tipo} expediente={expediente} />}
      {documento?.estado === 'OBSERVADO' && documento.observacion && (
        <div className="mt-3"><Aviso tipo="alerta">Observación del gestor: {documento.observacion}. Vuelve a adjuntarlo.</Aviso></div>
      )}
      {puedeSubir && (
        <div className="mt-3 flex flex-col gap-3 rounded-xl bg-fondo p-3 sm:flex-row sm:flex-wrap sm:items-end">
          <div className="min-w-0 flex-1 basis-64">
            <span className="etiqueta">Archivo (PDF, JPG o PNG, máx. 2 MB)</span>
            <label className="flex cursor-pointer items-center gap-3">
              <input type="file" accept=".pdf,.jpg,.jpeg,.png" className="peer sr-only" onChange={(e) => setArchivo(e.target.files?.[0] ?? null)} />
              <span className="btn-primario shrink-0 peer-focus-visible:ring-4 peer-focus-visible:ring-blue-200"><Icono nombre="upload" className="text-lg" />Seleccionar archivo</span>
              <span className={`truncate text-sm ${archivo ? 'font-medium text-slate-800' : 'text-slate-500'}`}>{archivo?.name ?? 'Sin archivos seleccionados'}</span>
            </label>
          </div>
          {tipo === 'CERTIFICADO_MEDICO' && (
            <label>
              <span className="etiqueta">Fecha de emisión</span>
              <input type="date" className="campo" value={fechaEmision} onChange={(e) => setFechaEmision(e.target.value)} />
            </label>
          )}
          <button className="btn-primario" disabled={!archivo || enviando || (tipo === 'CERTIFICADO_MEDICO' && !fechaEmision)} onClick={subir}>
            <Icono nombre="upload" className="text-lg" /> {enviando ? 'Subiendo…' : 'Adjuntar'}
          </button>
        </div>
      )}
      {error && <div className="mt-3"><Aviso tipo="error">{error}</Aviso></div>}
    </li>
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

  const recargarTodo = () => recargar();
  if (cargando || requisitos.cargando) return <Cargando />;
  if (!expediente) return <SinTramite />;
  const editable = expediente.etapa === 'DOCUMENTOS';
  const lista = requisitos.datos?.requisitos ?? [];
  const conDocumento = lista.filter((r) => r.documento);
  const sinDocumento = lista.filter((r) => !r.documento);

  return (
    <div className="space-y-6">
      <Encabezado icono="description" titulo="Requisitos y documentos" subtitulo={`${nombreTramite(expediente.tipoTramite)} · licencia ${expediente.categoria} · según el TUPA de la MPH Huamanga`}
        accion={<CambiarCategoria expediente={expediente} alCambiar={recargarTodo} compacto />} />
      {!editable && <Aviso tipo="ok">Tus documentos ya fueron revisados. Continúa con la siguiente etapa desde el inicio.</Aviso>}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="tarjeta lg:col-span-2">
          <h2 className="font-bold text-marca-oscuro">Documentos para adjuntar</h2>
          {documentos.error && <Aviso tipo="error">{documentos.error}</Aviso>}
          <ul className="divide-y divide-slate-100">
            {conDocumento.map((r, i) => (
              <FilaDocumento key={r.orden} paso={i + 1} requisito={r} expediente={expediente} editable={editable}
                documento={documentos.datos?.filter((d) => d.tipo === r.documento).pop()} alSubir={documentos.recargar} />
            ))}
          </ul>
        </div>
        <div className="space-y-4">
          {editable && <PorDondeEmpiezo categoria={expediente.categoria} tramite={expediente.tipoTramite} />}
          <div className="tarjeta">
            <h2 className="mb-3 font-bold text-marca-oscuro">Otros requisitos</h2>
            <ul className="space-y-2 text-sm text-slate-600">
              {sinDocumento.map((r) => (
                <li key={r.orden} className="flex gap-2"><Icono nombre="check_circle" className="text-lg text-emerald-500" />{r.descripcion}</li>
              ))}
            </ul>
          </div>
          <Aviso tipo="info">El gestor verifica tus antecedentes en los portales oficiales (SNC, SAT y Sanciones del MTC).</Aviso>
        </div>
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
    <section className="tarjeta" aria-labelledby="t-legal">
      <h2 id="t-legal" className="mb-4 flex items-center gap-2 font-bold text-marca-oscuro"><Icono nombre="account_balance" className="text-lg" />Información legal del trámite</h2>
      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {datos.map(([icono, titulo, texto]) => (
          <div key={titulo} className="flex gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-marca-claro text-marca"><Icono nombre={icono} className="text-lg" /></span>
            <div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{titulo}</dt><dd className="text-sm text-slate-700">{texto}</dd></div>
          </div>
        ))}
      </dl>
      <div className="mt-5 grid gap-3 border-t border-slate-100 pt-4 text-sm text-slate-600 md:grid-cols-2">
        <p><b className="text-slate-700">Base legal:</b> D.S. 007-2016-MTC, D.S. 015-2016-MTC, D.S. 026-2016-MTC, Ley 27189, Ley 27444 y Ordenanza 022-2012-MPH/A.</p>
        <p><b className="text-slate-700">Si no estás de acuerdo con la decisión:</b> puedes presentar reconsideración (Gerencia de Transportes) o apelación (Alcaldía) dentro de los 15 días hábiles.</p>
      </div>
    </section>
  );
}
