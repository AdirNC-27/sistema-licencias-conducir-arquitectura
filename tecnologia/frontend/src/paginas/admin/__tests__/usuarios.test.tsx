import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api, ErrorApi } from '../../../api/cliente';
import { ProveedorSesion } from '../../../sesion/sesion';
import { Usuarios } from '../Usuarios';

/** RF16: el administrador crea cuentas del personal con clave temporal, restablece claves y desactiva cuentas. */
describe('Usuarios y roles · cuentas del personal', () => {
  const cuentas = [
    { id: 1, usuario: 'admin', nombre: 'ADMIN MPH', rol: 'ADMINISTRADOR', activo: true, debeCambiarClave: false },
    { id: 2, usuario: 'gestor', nombre: 'ROSA MENDOZA', rol: 'GESTOR', activo: true, debeCambiarClave: false },
    { id: 3, usuario: '45892014', nombre: 'JUAN QUISPE', rol: 'POSTULANTE', activo: true, debeCambiarClave: false },
  ];
  beforeEach(() => {
    sessionStorage.setItem('licencias.token', 'jwt');
    sessionStorage.setItem('licencias.usuario', JSON.stringify({ id: 1, usuario: 'admin', nombre: 'ADMIN MPH', rol: 'ADMINISTRADOR', postulanteId: null }));
    vi.spyOn(api, 'get').mockImplementation((ruta: string) => Promise.resolve((ruta === '/usuarios' ? cuentas : []) as never));
  });
  afterEach(() => {
    vi.restoreAllMocks();
    sessionStorage.clear();
  });
  const pantalla = () => render(<ProveedorSesion><Usuarios /></ProveedorSesion>);

  it('crea una cuenta y muestra la clave temporal una sola vez', async () => {
    const post = vi.spyOn(api, 'post').mockRejectedValueOnce(new ErrorApi(422, 'Tu contraseña de administrador no es correcta')).mockResolvedValueOnce({ usuario: 'mquispe', claveTemporal: 'Ab3d-Ef4g-Hj5k' });
    pantalla();
    await userEvent.click(await screen.findByRole('button', { name: /Nueva cuenta del personal/ }));
    const panel = screen.getByRole('region', { name: 'Nueva cuenta del personal' });
    await userEvent.type(within(panel).getByLabelText('Nombre completo'), 'María Quispe Rojas');
    await userEvent.type(within(panel).getByLabelText('Usuario'), 'mquispe');
    await userEvent.selectOptions(within(panel).getByLabelText('Rol'), 'EVALUADOR');
    await userEvent.type(within(panel).getByLabelText(/contraseña de administrador/), 'mala');
    await userEvent.click(within(panel).getByRole('button', { name: 'Crear cuenta' }));
    expect(await within(panel).findByRole('alert')).toHaveTextContent('no es correcta');
    await userEvent.click(within(panel).getByRole('button', { name: 'Crear cuenta' }));
    expect(await within(panel).findByTestId('clave-temporal')).toHaveTextContent('Ab3d-Ef4g-Hj5k');
    expect(post).toHaveBeenLastCalledWith('/usuarios', { usuario: 'mquispe', nombre: 'María Quispe Rojas', rol: 'EVALUADOR', claveAdmin: 'mala' });
    await userEvent.click(within(panel).getByRole('button', { name: 'Listo' }));
    expect(await screen.findByText('Cuenta mquispe creada.')).toBeInTheDocument();
    expect(screen.queryByTestId('clave-temporal')).toBeNull();
  });

  it('desactiva al personal pidiendo la contraseña; no ofrece acciones sobre sí mismo ni sobre postulantes', async () => {
    const patch = vi.spyOn(api, 'patch').mockResolvedValue({ id: 2, usuario: 'gestor', activo: false });
    pantalla();
    await userEvent.click(await screen.findByRole('button', { name: 'Desactivar gestor' }));
    expect(screen.queryByRole('button', { name: 'Desactivar admin' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Desactivar 45892014' })).toBeNull();
    const panel = screen.getByRole('region', { name: 'Desactivar la cuenta de gestor' });
    await userEvent.type(within(panel).getByLabelText(/contraseña de administrador/), 'demo123');
    await userEvent.click(within(panel).getByRole('button', { name: 'Desactivar cuenta' }));
    expect(patch).toHaveBeenCalledWith('/usuarios/2/estado', { activo: false, claveAdmin: 'demo123' });
    expect(await screen.findByText(/quedó desactivada/)).toBeInTheDocument();
  });

  it('restablece la clave de un miembro del personal', async () => {
    vi.spyOn(api, 'post').mockResolvedValue({ claveTemporal: 'Zx2c-Vb3n-Mq4w' });
    pantalla();
    await userEvent.click(await screen.findByRole('button', { name: 'Restablecer clave de gestor' }));
    const panel = screen.getByRole('region', { name: 'Restablecer la clave de gestor' });
    await userEvent.type(within(panel).getByLabelText(/contraseña de administrador/), 'demo123');
    await userEvent.click(within(panel).getByRole('button', { name: 'Generar clave temporal' }));
    expect(await within(panel).findByTestId('clave-temporal')).toHaveTextContent('Zx2c-Vb3n-Mq4w');
    await userEvent.click(within(panel).getByRole('button', { name: 'Cerrar' }));
    expect(screen.queryByRole('region', { name: 'Restablecer la clave de gestor' })).toBeNull();
  });
});
