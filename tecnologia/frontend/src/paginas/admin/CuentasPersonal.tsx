import { useState, type FormEvent } from 'react';
import { api } from '../../api/cliente';
import { NOMBRE_ROL } from '../../api/textos';
import type { Rol } from '../../api/tipos';
import { mensajeError } from '../../componentes/useDatos';
import { Aviso, CampoClave, Icono } from '../../componentes/ui';

export interface CuentaPersonal { id: number; usuario: string; nombre: string; rol: Rol; activo: boolean; debeCambiarClave?: boolean }
export type AccionCuenta = { tipo: 'crear' } | { tipo: 'restablecer'; cuenta: CuentaPersonal } | { tipo: 'estado'; cuenta: CuentaPersonal };
const ROLES: Rol[] = ['GESTOR', 'EVALUADOR', 'SUPERVISOR', 'ADMINISTRADOR'];

/** Muestra la clave temporal una sola vez, con botón para copiarla. */
function ClaveTemporal({ usuario, clave, alCerrar }: { usuario: string; clave: string; alCerrar: () => void }) {
  const [copiada, setCopiada] = useState(false);
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(clave);
      setCopiada(true);
    } catch {
      setCopiada(false);
    }
  };
  return (
    <div className="space-y-3" role="status">
      <Aviso tipo="ok">Entrega estos datos a la persona. <b>La clave no se volverá a mostrar</b> y deberá cambiarla al ingresar.</Aviso>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl bg-slate-50 px-4 py-3 ring-1 ring-slate-200"><p className="text-xs font-semibold uppercase text-slate-500">Usuario</p><p className="font-mono text-lg font-bold text-marca-oscuro">{usuario}</p></div>
        <div className="rounded-xl bg-amber-50 px-4 py-3 ring-1 ring-amber-200"><p className="text-xs font-semibold uppercase text-amber-800">Clave temporal</p><p className="font-mono text-lg font-bold tracking-wider text-amber-900" data-testid="clave-temporal">{clave}</p></div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-suave" onClick={copiar}><Icono nombre="description" className="text-lg" />{copiada ? 'Copiada' : 'Copiar clave'}</button>
        <button type="button" className="btn-primario" onClick={alCerrar}>Listo</button>
      </div>
    </div>
  );
}

/**
 * RF16 · Acciones sensibles sobre las cuentas del personal. Todas piden la contraseña del administrador
 * y quedan en la auditoría (sin ninguna clave).
 */
export function PanelCuenta({ accion, alCerrar, alTerminar }: { accion: AccionCuenta; alCerrar: () => void; alTerminar: (mensaje: string) => void }) {
  const [f, setF] = useState({ usuario: '', nombre: '', rol: 'GESTOR' as Rol });
  const [claveAdmin, setClaveAdmin] = useState('');
  const [resultado, setResultado] = useState<{ usuario: string; clave: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const cuenta = accion.tipo === 'crear' ? null : accion.cuenta;

  const titulo = accion.tipo === 'crear' ? 'Nueva cuenta del personal' : accion.tipo === 'restablecer' ? `Restablecer la clave de ${cuenta?.usuario}` : `${cuenta?.activo ? 'Desactivar' : 'Reactivar'} la cuenta de ${cuenta?.usuario}`;
  const boton = accion.tipo === 'crear' ? 'Crear cuenta' : accion.tipo === 'restablecer' ? 'Generar clave temporal' : cuenta?.activo ? 'Desactivar cuenta' : 'Reactivar cuenta';

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    setEnviando(true);
    setError(null);
    try {
      if (accion.tipo === 'crear') {
        const r = await api.post<{ usuario: string; claveTemporal: string }>('/usuarios', { ...f, claveAdmin });
        setResultado({ usuario: r.usuario, clave: r.claveTemporal });
      } else if (accion.tipo === 'restablecer') {
        const r = await api.post<{ claveTemporal: string }>(`/usuarios/${accion.cuenta.id}/clave-temporal`, { claveAdmin });
        setResultado({ usuario: accion.cuenta.usuario, clave: r.claveTemporal });
      } else {
        await api.patch(`/usuarios/${accion.cuenta.id}/estado`, { activo: !accion.cuenta.activo, claveAdmin });
        alTerminar(`La cuenta ${accion.cuenta.usuario} quedó ${accion.cuenta.activo ? 'desactivada: ya no puede iniciar sesión' : 'activa de nuevo'}.`);
      }
    } catch (err) {
      setError(mensajeError(err));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <section className="tarjeta space-y-4 ring-2 ring-marca/30" aria-label={titulo}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-bold text-marca-oscuro">{titulo}</h2>
          <p className="text-sm text-slate-600">
            {accion.tipo === 'crear' && 'El sistema genera una clave temporal que la persona cambia en su primer ingreso.'}
            {accion.tipo === 'restablecer' && 'La clave actual deja de servir y la persona deberá crear una nueva al ingresar.'}
            {accion.tipo === 'estado' && (cuenta?.activo ? 'La cuenta no se borra: su historial y su auditoría se conservan.' : 'La persona podrá volver a iniciar sesión con su clave.')}
          </p>
        </div>
        <button type="button" onClick={alCerrar} aria-label="Cerrar" className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"><Icono nombre="close" /></button>
      </div>
      {resultado ? (
        <ClaveTemporal usuario={resultado.usuario} clave={resultado.clave} alCerrar={() => alTerminar(accion.tipo === 'crear' ? `Cuenta ${resultado.usuario} creada.` : `Clave de ${resultado.usuario} restablecida.`)} />
      ) : (
        <form onSubmit={enviar} className="space-y-4">
          {accion.tipo === 'crear' && (
            <div className="grid gap-4 sm:grid-cols-3">
              <label className="etiqueta">Nombre completo<input className="campo mt-1" value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} minLength={5} required /></label>
              <label className="etiqueta">Usuario<input className="campo mt-1 lowercase" autoCapitalize="none" autoComplete="off" placeholder="Ej.: mquispe" pattern="[a-zA-Z][a-zA-Z0-9._]{2,29}" title="Empieza con letra; de 3 a 30 letras, números, punto o guion bajo" value={f.usuario} onChange={(e) => setF({ ...f, usuario: e.target.value.trim() })} required /></label>
              <label className="etiqueta">Rol<select className="campo mt-1" value={f.rol} onChange={(e) => setF({ ...f, rol: e.target.value as Rol })}>{ROLES.map((r) => <option key={r} value={r}>{NOMBRE_ROL[r]}</option>)}</select></label>
            </div>
          )}
          <div className="max-w-sm">
            <label className="etiqueta" htmlFor="clave-admin">Confirma con tu contraseña de administrador</label>
            <CampoClave id="clave-admin" valor={claveAdmin} alCambiar={setClaveAdmin} />
          </div>
          {error && <Aviso tipo="error">{error}</Aviso>}
          <div className="flex flex-wrap gap-2">
            <button className={accion.tipo === 'estado' && cuenta?.activo ? 'btn-acento' : 'btn-primario'} disabled={enviando}>{enviando ? 'Procesando…' : boton}</button>
            <button type="button" className="btn-suave" onClick={alCerrar}>Cancelar</button>
          </div>
        </form>
      )}
    </section>
  );
}
