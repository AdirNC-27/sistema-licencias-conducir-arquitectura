import { useState } from 'react';
import { Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { NOMBRE_ROL } from '../api/textos';
import type { Rol } from '../api/tipos';
import { INICIO_POR_ROL, useSesion } from '../sesion/sesion';
import fondoContenido from '../assets/fondo-contenido.webp';
import fondoMenu from '../assets/fondo-menu.webp';
import { ChatLucia } from './lucia/ChatLucia';
import { Icono } from './ui';

interface Opcion {
  ruta: string;
  texto: string;
  icono: string;
  movil?: boolean; // aparece en la barra inferior del celular
}

/** Cada rol ve solo su menú (DA01). */
export const MENU: Record<Rol, Opcion[]> = {
  POSTULANTE: [
    { ruta: '/postulante', texto: 'Inicio', icono: 'home', movil: true },
    { ruta: '/postulante/documentos', texto: 'Requisitos y documentos', icono: 'description', movil: true },
    { ruta: '/postulante/pago', texto: 'Pago', icono: 'payments' },
    { ruta: '/postulante/cita', texto: 'Elegir cita', icono: 'event', movil: true },
    { ruta: '/postulante/resultados', texto: 'Mis resultados', icono: 'fact_check' },
    { ruta: '/postulante/avisos', texto: 'Avisos', icono: 'notifications', movil: true },
  ],
  GESTOR: [
    { ruta: '/gestor', texto: 'Bandeja de expedientes', icono: 'inbox' },
    { ruta: '/gestor/consultas', texto: 'Consultas del asistente', icono: 'forum' },
  ],
  EVALUADOR: [{ ruta: '/evaluador', texto: 'Exámenes por calificar', icono: 'quiz' }],
  SUPERVISOR: [
    { ruta: '/supervisor', texto: 'Resultados por validar', icono: 'verified' },
    { ruta: '/supervisor/emision', texto: 'Autorizar emisión', icono: 'badge' },
    { ruta: '/supervisor/reportes', texto: 'Reportes', icono: 'reportes' },
    { ruta: '/supervisor/auditoria', texto: 'Auditoría', icono: 'history' },
  ],
  ADMINISTRADOR: [
    { ruta: '/admin', texto: 'Usuarios y roles', icono: 'group' },
    { ruta: '/admin/cupos', texto: 'Días y cupos', icono: 'calendar_month' },
    { ruta: '/admin/contenidos', texto: 'Contenido del asistente', icono: 'menu_book' },
    { ruta: '/admin/reportes', texto: 'Reportes', icono: 'reportes' },
    { ruta: '/admin/auditoria', texto: 'Auditoría', icono: 'history' },
  ],
};

export function Layout() {
  const { usuario, salir } = useSesion();
  const navegar = useNavigate();
  const [abierto, setAbierto] = useState(false);
  const { pathname } = useLocation();
  if (!usuario) return null;
  // RF16: con clave temporal solo se puede entrar a «Mi cuenta» para cambiarla
  const rutaCuenta = `${INICIO_POR_ROL[usuario.rol]}/cuenta`;
  if (usuario.debeCambiarClave && pathname !== rutaCuenta) return <Navigate to={rutaCuenta} replace />;
  const opciones = usuario.debeCambiarClave ? [] : MENU[usuario.rol];
  const esPostulante = usuario.rol === 'POSTULANTE';
  const cerrar = () => {
    salir();
    navegar('/login');
  };
  const enlace = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${isActive ? 'bg-blue-600 text-white shadow-lg shadow-blue-950/40 ring-1 ring-white/20' : 'text-blue-50 hover:bg-white/10'}`;

  return (
    <div className="relative min-h-screen lg:pl-64">
      {/* Fondo del contenido: la Catedral de Huamanga, suave para no competir con el texto */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 bg-fondo bg-[length:100%_auto] bg-top bg-no-repeat [mask-image:linear-gradient(to_bottom,black_40%,transparent_72%)] lg:left-64" style={{ backgroundImage: `url(${fondoContenido})` }} />
      {/* Menú lateral: siempre visible en laptop; en celular se abre con ☰ (personal) */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-[#0a2a8c] bg-cover bg-bottom p-4 text-white transition-transform lg:translate-x-0 ${abierto ? 'translate-x-0' : '-translate-x-full'}`}
        style={{ backgroundImage: `url(${fondoMenu})` }}
      >
        <div className="mb-8 flex items-center gap-3 px-1">
          <img src="/escudo-huamanga.png" alt="Escudo de Huamanga" className="h-12 w-auto drop-shadow" />
          <div className="leading-tight">
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-200">MPH Huamanga</p>
            <p className="font-bold">Licencias Clase B</p>
          </div>
        </div>
        <nav className="flex flex-1 flex-col gap-1">
          {opciones.map((o) => (
            <NavLink key={o.ruta} to={o.ruta} end className={enlace} onClick={() => setAbierto(false)}>
              <Icono nombre={o.icono} className="text-xl" />
              {o.texto}
            </NavLink>
          ))}
        </nav>
        <div className="rounded-2xl bg-white/10 p-3 text-sm ring-1 ring-white/15 backdrop-blur-sm">
          <NavLink to={`${INICIO_POR_ROL[usuario.rol]}/cuenta`} onClick={() => setAbierto(false)} title={`${usuario.nombre} · Mi cuenta`} className="-m-1.5 flex items-center gap-2.5 rounded-xl p-1.5 transition hover:bg-white/10">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/20"><Icono nombre="person" className="text-lg" /></span>
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 break-words font-semibold leading-tight">{usuario.nombre}</p>
              <p className="text-xs text-blue-200">{NOMBRE_ROL[usuario.rol]} · Mi cuenta</p>
            </div>
            <Icono nombre="chevron_right" className="shrink-0 text-blue-200" />
          </NavLink>
          <button onClick={cerrar} className="mt-3 flex items-center gap-2 text-xs font-semibold text-orange-200 hover:text-white">
            <Icono nombre="logout" className="text-base" /> Cerrar sesión
          </button>
        </div>
      </aside>
      {abierto && <div className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={() => setAbierto(false)} />}

      <header className="sticky top-0 z-20 flex items-center gap-3 bg-[#0a2a8c] bg-cover bg-center px-4 py-3 text-white shadow-md shadow-blue-950/30 lg:hidden" style={{ backgroundImage: `url(${fondoMenu})` }}>
        {!esPostulante && (
          <button aria-label="Abrir menú" onClick={() => setAbierto(true)} className="grid h-10 w-10 place-items-center rounded-xl bg-acento text-white">
            <Icono nombre="menu" />
          </button>
        )}
        <img src="/escudo-huamanga.png" alt="" className="h-9 w-auto drop-shadow" />
        <NavLink to={`${INICIO_POR_ROL[usuario.rol]}/cuenta`} aria-label={`${usuario.nombre} · Mi cuenta`} className="min-w-0 flex-1 leading-tight">
          <p className="text-xs font-semibold uppercase tracking-wide text-blue-200">MPH Huamanga · Clase B</p>
          <p className="flex items-center gap-1 text-sm font-bold"><span className="truncate">{usuario.nombre}</span><Icono nombre="chevron_right" className="shrink-0 text-base text-blue-200" /></p>
        </NavLink>
        <button onClick={cerrar} aria-label="Cerrar sesión" className="grid h-10 w-10 place-items-center rounded-xl bg-white/15 text-white ring-1 ring-white/20">
          <Icono nombre="logout" />
        </button>
      </header>

      <main className={`relative mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:py-10 ${esPostulante ? 'pb-36 lg:pb-10' : ''}`}>
        <Outlet />
      </main>

      {/* Barra inferior tipo app para el postulante en celular */}
      {esPostulante && (
        <nav className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_rgba(15,23,42,0.06)] backdrop-blur lg:hidden">
          {opciones.filter((o) => o.movil).map((o) => (
            <NavLink key={o.ruta} to={o.ruta} end className={({ isActive }) => `group flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold ${isActive ? 'active text-marca' : 'text-slate-500'}`}>
              <span className="grid h-8 w-14 place-items-center rounded-full transition group-[.active]:bg-marca-claro">
                <Icono nombre={o.icono} className="text-2xl" />
              </span>
              {o.texto.split(' ')[0]}
            </NavLink>
          ))}
        </nav>
      )}

      {!usuario.debeCambiarClave && <ChatLucia />}
    </div>
  );
}
