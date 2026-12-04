import { useState, type FormEvent, type ReactNode } from 'react';
import { api } from '../../api/cliente';
import type { MiCuenta as Cuenta } from '../../api/tipos';
import { mensajeError, useDatos } from '../../componentes/useDatos';
import { Aviso, CampoClave, Cargando, Encabezado, Icono } from '../../componentes/ui';
import { NOMBRE_ROL } from '../../api/textos';
import { useSesion } from '../../sesion/sesion';

function Dato({ etiqueta, valor }: { etiqueta: string; valor: ReactNode }) {
  return (
    <div className="rounded-xl bg-slate-50 px-4 py-3 ring-1 ring-slate-200/70">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{etiqueta}</p>
      <p className="mt-0.5 break-words font-semibold text-marca-oscuro">{valor}</p>
    </div>
  );
}

/** Ejecuta una acción del formulario y muestra su resultado (ok o error). */
function useEnvio() {
  const [estado, setEstado] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null);
  const [enviando, setEnviando] = useState(false);
  const enviar = async (accion: () => Promise<string>) => {
    setEnviando(true);
    setEstado(null);
    try {
      setEstado({ tipo: 'ok', texto: await accion() });
    } catch (e) {
      setEstado({ tipo: 'error', texto: mensajeError(e) });
    } finally {
      setEnviando(false);
    }
  };
  return { estado, enviando, enviar, setEstado };
}

function Contacto({ inicial }: { inicial: { correo: string; celular: string } }) {
  const [f, setF] = useState(inicial);
  const { estado, enviando, enviar } = useEnvio();
  const guardar = (e: FormEvent) => {
    e.preventDefault();
    void enviar(async () => {
      const r = await api.patch<{ correo: string; celular: string }>('/cuenta/contacto', f);
      setF(r);
      return 'Datos de contacto actualizados.';
    });
  };
  return (
    <form onSubmit={guardar} className="tarjeta space-y-4" aria-label="Contacto">
      <div>
        <h2 className="font-bold text-marca-oscuro">Contacto</h2>
        <p className="text-sm text-slate-600">Aquí te llegan los avisos de tu trámite y el código para recuperar tu contraseña.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="etiqueta">Correo<input type="email" className="campo mt-1" autoComplete="email" value={f.correo} onChange={(e) => setF({ ...f, correo: e.target.value })} required /></label>
        <label className="etiqueta">Celular<input className="campo mt-1" inputMode="numeric" autoComplete="tel-national" maxLength={9} pattern="9\d{8}" title="9 dígitos, empieza con 9" value={f.celular} onChange={(e) => setF({ ...f, celular: e.target.value.replace(/\D/g, '') })} required /></label>
      </div>
      {estado && <Aviso tipo={estado.tipo}>{estado.texto}</Aviso>}
      <button className="btn-primario" disabled={enviando}><Icono nombre="check" className="text-lg" />{enviando ? 'Guardando…' : 'Guardar contacto'}</button>
    </form>
  );
}

function Clave({ temporal }: { temporal: boolean }) {
  const { renovar } = useSesion();
  const [f, setF] = useState({ actual: '', nueva: '', repetida: '' });
  const { estado, enviando, enviar, setEstado } = useEnvio();
  const guardar = (e: FormEvent) => {
    e.preventDefault();
    if (f.nueva !== f.repetida) {
      setEstado({ tipo: 'error', texto: 'La nueva contraseña y su repetición no coinciden.' });
      return;
    }
    void enviar(async () => {
      const r = await api.patch<{ token?: string }>('/cuenta/clave', { claveActual: f.actual, claveNueva: f.nueva });
      if (r?.token) renovar(r.token);
      setF({ actual: '', nueva: '', repetida: '' });
      return 'Contraseña actualizada. Úsala la próxima vez que inicies sesión.';
    });
  };
  return (
    <form onSubmit={guardar} className="tarjeta space-y-4" aria-label="Contraseña">
      <div>
        <h2 className="font-bold text-marca-oscuro">Cambiar contraseña</h2>
        <p className="text-sm text-slate-600">Mínimo 8 caracteres. Queda registrado en la auditoría, sin guardar la contraseña.</p>
      </div>
      <div>
        <label className="etiqueta" htmlFor="actual">{temporal ? 'Contraseña temporal' : 'Contraseña actual'}</label>
        <CampoClave id="actual" valor={f.actual} alCambiar={(v) => setF({ ...f, actual: v })} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="etiqueta" htmlFor="nueva">Nueva contraseña</label>
          <CampoClave id="nueva" valor={f.nueva} alCambiar={(v) => setF({ ...f, nueva: v })} autoComplete="new-password" minLength={8} />
        </div>
        <div>
          <label className="etiqueta" htmlFor="repetida">Repite la nueva</label>
          <CampoClave id="repetida" valor={f.repetida} alCambiar={(v) => setF({ ...f, repetida: v })} autoComplete="new-password" minLength={8} />
        </div>
      </div>
      {estado && <Aviso tipo={estado.tipo}>{estado.texto}</Aviso>}
      <button className="btn-primario" disabled={enviando}><Icono nombre="key" className="text-lg" />{enviando ? 'Guardando…' : 'Cambiar contraseña'}</button>
    </form>
  );
}

/** RF28 · Mi cuenta: nombres, apellidos y DNI vienen de RENIEC y no se editan. */
export function MiCuenta() {
  const { datos: c, cargando, error } = useDatos(() => api.get<Cuenta>('/cuenta'), []);
  const temporal = useSesion().usuario?.debeCambiarClave === true;
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Encabezado icono="manage_accounts" titulo="Mi cuenta" subtitulo="Tus datos personales, tu contacto y tu contraseña." />
      {temporal && <Aviso tipo="alerta">Tu cuenta usa una <b>contraseña temporal</b> que te dio el administrador. Crea tu propia contraseña para usar el sistema.</Aviso>}
      {error && <Aviso tipo="error">{error}</Aviso>}
      {cargando ? <Cargando /> : c && (
        <>
          <section className="tarjeta space-y-4" aria-label="Datos personales">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-bold text-marca-oscuro">Datos personales</h2>
                <p className="text-sm text-slate-600">{c.postulante ? 'Vienen de RENIEC al validar tu DNI. Para corregirlos, acércate al MAC.' : 'Los registra el administrador de la MPH.'}</p>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600"><Icono nombre="lock" className="text-sm" />No editable</span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {c.postulante ? (
                <>
                  <Dato etiqueta="Nombres" valor={c.postulante.nombres} />
                  <Dato etiqueta="Apellidos" valor={c.postulante.apellidos} />
                  <Dato etiqueta="DNI" valor={c.postulante.dni} />
                </>
              ) : (
                <>
                  <Dato etiqueta="Nombre" valor={c.nombre} />
                  <Dato etiqueta="Usuario" valor={c.usuario} />
                </>
              )}
              <Dato etiqueta="Rol" valor={NOMBRE_ROL[c.rol]} />
            </div>
          </section>
          {c.postulante && <Contacto inicial={{ correo: c.postulante.correo, celular: c.postulante.celular }} />}
          <Clave temporal={temporal} />
        </>
      )}
    </div>
  );
}
