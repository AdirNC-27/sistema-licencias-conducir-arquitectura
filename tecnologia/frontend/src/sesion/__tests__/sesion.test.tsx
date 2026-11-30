import { act, render, renderHook, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, token } from '../../api/cliente';
import { INICIO_POR_ROL, ProveedorSesion, useSesion } from '../sesion';

/** ADR-004: el rol lo define la cuenta y decide la pantalla de inicio. */
describe('Sesión del portal', () => {
  const envoltura = ({ children }: { children: ReactNode }) => <ProveedorSesion>{children}</ProveedorSesion>;
  const gestor = { id: 2, usuario: 'gestor', nombre: 'Carlos Mendoza', rol: 'GESTOR' as const, postulanteId: null };
  afterEach(() => vi.restoreAllMocks());

  it('cada rol tiene su pantalla de inicio', () => {
    expect(INICIO_POR_ROL).toEqual({ POSTULANTE: '/postulante', GESTOR: '/gestor', EVALUADOR: '/evaluador', SUPERVISOR: '/supervisor', ADMINISTRADOR: '/admin' });
  });

  it('al iniciar sesión guarda el token y el usuario; al salir los borra', async () => {
    const post = vi.spyOn(api, 'post').mockResolvedValue({ token: 'jwt', usuario: gestor });
    const { result } = renderHook(() => useSesion(), { wrapper: envoltura });
    expect(result.current.usuario).toBeNull();

    await act(() => result.current.iniciar('gestor', 'demo123'));
    expect(post).toHaveBeenCalledWith('/auth/login', { usuario: 'gestor', clave: 'demo123' });
    expect(result.current.usuario).toEqual(gestor);
    expect(token.leer()).toBe('jwt');

    act(() => result.current.salir());
    expect(result.current.usuario).toBeNull();
    expect(token.leer()).toBeNull();
    expect(sessionStorage.getItem('licencias.usuario')).toBeNull();
  });

  it('al recargar la página recupera la sesión guardada', () => {
    token.guardar('jwt');
    sessionStorage.setItem('licencias.usuario', JSON.stringify(gestor));
    const { result } = renderHook(() => useSesion(), { wrapper: envoltura });
    expect(result.current.usuario?.nombre).toBe('Carlos Mendoza');
  });

  it('sin token no recupera ningún usuario', () => {
    sessionStorage.setItem('licencias.usuario', JSON.stringify(gestor));
    const { result } = renderHook(() => useSesion(), { wrapper: envoltura });
    expect(result.current.usuario).toBeNull();
  });

  it('usar la sesión fuera del proveedor es un error de programación', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const Componente = () => <p>{useSesion().usuario?.nombre}</p>;
    expect(() => render(<Componente />)).toThrow('useSesion fuera de ProveedorSesion');
    expect(screen.queryByText('Carlos Mendoza')).toBeNull();
  });
});
