import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../api/cliente';
import fondoMenu from '../../assets/fondo-menu.webp';
import { mensajeError } from '../../componentes/useDatos';
import { Aviso, CampoClave, Icono } from '../../componentes/ui';

/** RF28: recuperar la contraseña con un código de 6 dígitos enviado al correo del postulante. */
export function Recuperar() {
  const navegar = useNavigate();
  const [paso, setPaso] = useState<'dni' | 'codigo'>('dni');
  const [dni, setDni] = useState('');
  const [codigo, setCodigo] = useState('');
  const [clave, setClave] = useState('');
  const [repetida, setRepetida] = useState('');
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const ejecutar = async (accion: () => Promise<void>) => {
    setEnviando(true);
    setError(null);
    try {
      await accion();
    } catch (e) {
      setError(mensajeError(e));
    } finally {
      setEnviando(false);
    }
  };

  const pedirCodigo = (e: FormEvent) => {
    e.preventDefault();
    void ejecutar(async () => {
      const r = await api.post<{ mensaje: string }>('/auth/recuperacion', { dni });
      setMensaje(r.mensaje);
      setPaso('codigo');
    });
  };

  const confirmar = (e: FormEvent) => {
    e.preventDefault();
    if (clave !== repetida) {
      setError('Las contraseñas no coinciden. Escríbelas de nuevo.');
      return;
    }
    void ejecutar(async () => {
      await api.post('/auth/recuperacion/confirmar', { dni, codigo, claveNueva: clave });
      navegar('/login', { replace: true, state: { aviso: 'Tu contraseña se cambió. Ya puedes iniciar sesión.' } });
    });
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0a2a8c] bg-cover bg-bottom p-4" style={{ backgroundImage: `url(${fondoMenu})` }}>
      <div className="tarjeta w-full max-w-md space-y-4 p-7">
        <div className="flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-xl bg-marca-claro text-marca"><Icono nombre="key" /></div>
          <div>
            <h1 className="text-xl font-extrabold text-marca-oscuro">Recuperar contraseña</h1>
            <p className="text-sm text-slate-600">{paso === 'dni' ? 'Te enviaremos un código a tu correo.' : 'Revisa tu correo, también la carpeta de spam.'}</p>
          </div>
        </div>
        {paso === 'dni' ? (
          <form onSubmit={pedirCodigo} className="space-y-4">
            <div>
              <label className="etiqueta" htmlFor="dni">DNI</label>
              <input id="dni" className="campo" inputMode="numeric" maxLength={8} pattern="\d{8}" autoComplete="username" value={dni} onChange={(e) => setDni(e.target.value)} required />
            </div>
            {error && <Aviso tipo="error">{error}</Aviso>}
            <button className="btn-acento w-full py-3" disabled={enviando}>{enviando ? 'Enviando…' : 'Enviar código'}</button>
          </form>
        ) : (
          <form onSubmit={confirmar} className="space-y-4">
            {mensaje && <Aviso tipo="info">{mensaje}</Aviso>}
            <div>
              <label className="etiqueta" htmlFor="codigo">Código de 6 dígitos</label>
              <input id="codigo" className="campo text-center text-xl tracking-[0.5em]" inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="\d{6}" value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ''))} required />
            </div>
            <div>
              <label className="etiqueta" htmlFor="nueva">Nueva contraseña (mínimo 8 caracteres)</label>
              <CampoClave id="nueva" valor={clave} alCambiar={setClave} autoComplete="new-password" minLength={8} />
            </div>
            <div>
              <label className="etiqueta" htmlFor="repetida">Repite la nueva contraseña</label>
              <CampoClave id="repetida" valor={repetida} alCambiar={setRepetida} autoComplete="new-password" minLength={8} />
            </div>
            {error && <Aviso tipo="error">{error}</Aviso>}
            <button className="btn-acento w-full py-3" disabled={enviando}>{enviando ? 'Guardando…' : 'Cambiar contraseña'}</button>
            <button type="button" className="w-full text-sm font-semibold text-marca hover:underline" onClick={() => { setPaso('dni'); setError(null); }}>No me llegó el código: enviar otro</button>
          </form>
        )}
        <p className="text-center text-sm text-slate-600"><Link to="/login" className="font-semibold text-marca hover:underline">Volver a iniciar sesión</Link></p>
        <p className="text-center text-xs text-slate-500">¿Eres personal de la MPH? Pide al administrador que restablezca tu contraseña.</p>
      </div>
    </div>
  );
}
