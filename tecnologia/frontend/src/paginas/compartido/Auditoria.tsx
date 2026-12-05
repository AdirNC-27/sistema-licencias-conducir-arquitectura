import { useState } from 'react';
import { api } from '../../api/cliente';
import { fechaHora, nombreEtapa, VERIFICACION } from '../../api/textos';
import type { Etapa, TipoVerificacion } from '../../api/tipos';
import { useDatos } from '../../componentes/useDatos';
import { Cargando, Chip, Encabezado, Vacio } from '../../componentes/ui';
import { useSesion } from '../../sesion/sesion';

interface Registro { id: number; usuarioId: number; accion: string; entidad: string; entidadId: number; valorAnterior: unknown; valorNuevo: unknown; motivo: string | null; fecha: string }
const ENTIDADES = ['', 'documento', 'pago', 'evaluacion', 'expediente', 'usuario'];
const NOMBRE_ENTIDAD: Record<string, string> = { documento: 'Documento', pago: 'Pago', evaluacion: 'Evaluación', expediente: 'Expediente', usuario: 'Cuenta', consulta_asistente: 'Consulta a Lucía', contenido: 'Contenido' };

/** Acción en palabras, con el color de su tipo. */
const ACCION: Record<string, [string, string]> = {
  APROBAR_DOCUMENTO: ['Aprobó un documento', 'verde'], OBSERVAR_DOCUMENTO: ['Observó un documento', 'ambar'],
  VERIFICAR_PAGO: ['Verificó un pago', 'verde'], CAMBIAR_ETAPA: ['El expediente avanzó', 'azul'],
  REGISTRAR_RESULTADO: ['Registró una nota', 'azul'], CORREGIR_RESULTADO: ['Corrigió una nota', 'ambar'], VALIDAR_RESULTADO: ['Validó una nota', 'verde'],
  INTENTO_MODIFICAR_BLOQUEADO: ['Intentó cambiar una nota validada', 'rojo'],
  VERIFICAR_PORTAL_OFICIAL: ['Verificó en un portal oficial', 'azul'], OBSERVAR_EXPEDIENTE: ['Devolvió el expediente', 'ambar'], ATENDER_OBSERVACION: ['Atendió una observación', 'verde'],
  AUTORIZAR_EMISION: ['Autorizó la emisión', 'verde'], RECHAZAR_TRAMITE: ['Rechazó el trámite', 'rojo'], REGISTRAR_LICENCIA_SNC: ['Registró la licencia', 'verde'],
  CAMBIAR_CATEGORIA: ['Cambió la categoría', 'ambar'], RESPONDER_CONSULTA: ['Respondió una consulta', 'azul'], GESTIONAR_CONTENIDO: ['Editó el contenido de Lucía', 'azul'],
  CREAR_CUENTA: ['Creó una cuenta', 'azul'], CAMBIAR_ROL: ['Cambió un rol', 'ambar'], RESTABLECER_CLAVE: ['Restableció una clave', 'ambar'],
  ACTIVAR_CUENTA: ['Reactivó una cuenta', 'verde'], DESACTIVAR_CUENTA: ['Desactivó una cuenta', 'rojo'], CAMBIAR_CLAVE: ['Cambió su contraseña', 'gris'], ACTUALIZAR_CONTACTO: ['Actualizó su contacto', 'gris'],
};
const capital = (t: string) => t.charAt(0) + t.slice(1).toLowerCase().replace(/_/g, ' ');

/** Resume el cambio en una línea: «Pendiente → Aprobado», «Etapa: Pago → Cita», «Nota 19/20, aprobado». */
function describir(r: Registro): string {
  const a = (r.valorAnterior ?? {}) as Record<string, unknown>;
  const n = (r.valorNuevo ?? {}) as Record<string, unknown>;
  if (typeof n !== 'object') return String(n);
  if ('etapa' in n) return `${a.etapa ? `${nombreEtapa(a.etapa as Etapa)} → ` : ''}${nombreEtapa(n.etapa as Etapa)}`;
  if (r.accion === 'OBSERVAR_EXPEDIENTE') return 'Observación abierta para el gestor';
  if (r.accion === 'VALIDAR_RESULTADO') return 'Nota bloqueada: ya no se puede cambiar';
  if ('estado' in n) return `${a.estado ? `${capital(String(a.estado))} → ` : ''}${capital(String(n.estado))}${n.observacion ? ` · ${String(n.observacion)}` : ''}`;
  if (typeof n.resultado === 'string') return `${VERIFICACION[n.tipo as TipoVerificacion]?.nombre ?? capital(String(n.tipo ?? ''))}: ${n.resultado === 'CONFORME' ? 'conforme' : 'no conforme'}`;
  const res = (typeof n.resultado === 'object' && n.resultado ? n.resultado : n) as Record<string, unknown>;
  if ('puntaje' in res) return `Nota ${String(res.puntaje)}/20, ${res.aprobado ? 'aprobado' : 'desaprobado'}${n.intento ? ` · intento ${String(n.intento)}` : ''}`;
  if ('numero' in n) return `Licencia n.° ${String(n.numero)}`;
  if ('respuesta' in n) return `«${String(n.respuesta).slice(0, 90)}${String(n.respuesta).length > 90 ? '…' : ''}»`;
  if ('rol' in n) return `${a.rol ? `${capital(String(a.rol))} → ` : ''}${capital(String(n.rol))}`;
  const claves = Object.entries(n).filter(([, v]) => v != null && typeof v !== 'object');
  return claves.length ? claves.map(([k, v]) => `${k}: ${String(v)}`).join(' · ') : '—';
}

/** RF17: bitácora de solo lectura, escrita para que se entienda sin conocer la base de datos. */
export function Auditoria() {
  const [entidad, setEntidad] = useState('');
  const { datos, cargando } = useDatos(() => api.get<Registro[]>(`/auditoria${entidad ? `?entidad=${entidad}` : ''}`), [entidad]);
  const { usuario } = useSesion();
  // El administrador ve los nombres (puede listar cuentas); los demás ven «Tú» o el número de cuenta.
  const cuentas = useDatos(() => (usuario?.rol === 'ADMINISTRADOR' ? api.get<{ id: number; nombre: string }[]>('/usuarios') : Promise.resolve([])), [usuario?.rol]);
  const quien = (id: number) => (id === usuario?.id ? 'Tú' : cuentas.datos?.find((c) => c.id === id)?.nombre ?? `Cuenta n.° ${id}`);

  return (
    <div className="space-y-5">
      <Encabezado icono="history" titulo="Auditoría" subtitulo="Quién hizo qué y cuándo, con el cambio que hizo. Nadie puede editar ni borrar estos registros." accion={
        <select aria-label="Filtrar por tipo" className="campo w-auto" value={entidad} onChange={(e) => setEntidad(e.target.value)}>
          {ENTIDADES.map((x) => <option key={x} value={x}>{x ? `${NOMBRE_ENTIDAD[x]}s` : 'Todos los registros'}</option>)}
        </select>
      } />
      {cargando ? <Cargando /> : !datos?.length ? <div className="tarjeta"><Vacio titulo="Sin registros" icono="history" /></div> : (
        <div className="overflow-x-auto rounded-xl border border-slate-200/80 bg-white">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500">
              <tr><th className="px-4 py-3">Fecha</th><th className="px-4 py-3">Quién</th><th className="px-4 py-3">Qué hizo</th><th className="px-4 py-3">Sobre</th><th className="px-4 py-3">Cambio</th><th className="px-4 py-3">Motivo</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {datos.map((r) => {
                const [accion, color] = ACCION[r.accion] ?? [capital(r.accion), 'gris'];
                return (
                  <tr key={r.id} className="align-top">
                    <td className="whitespace-nowrap px-4 py-3 text-slate-500">{fechaHora(r.fecha)}</td>
                    <td className="px-4 py-3 text-slate-700">{quien(r.usuarioId)}</td>
                    <td className="px-4 py-3"><Chip color={color}>{accion}</Chip></td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600">{NOMBRE_ENTIDAD[r.entidad] ?? capital(r.entidad)} n.° {r.entidadId}</td>
                    <td className="px-4 py-3 text-slate-800">{describir(r)}</td>
                    <td className="px-4 py-3 text-slate-500">{r.motivo ?? '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
