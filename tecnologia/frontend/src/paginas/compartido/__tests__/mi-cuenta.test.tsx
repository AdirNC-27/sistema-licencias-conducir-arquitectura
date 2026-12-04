import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, ErrorApi } from '../../../api/cliente';
import { ProveedorSesion } from '../../../sesion/sesion';
import { MiCuenta } from '../MiCuenta';

/** RF28: los datos de RENIEC se ven pero no se editan; el contacto y la contraseña sí. */
describe('Mi cuenta', () => {
  const postulante = { usuario: '45892014', nombre: 'JUAN QUISPE', rol: 'POSTULANTE', postulante: { dni: '45892014', nombres: 'JUAN CARLOS', apellidos: 'QUISPE HUAMÁN', correo: 'j@c.pe', celular: '987654321' } };
  afterEach(() => vi.restoreAllMocks());

  it('muestra los datos personales sin campos editables y guarda el contacto', async () => {
    vi.spyOn(api, 'get').mockResolvedValue(postulante);
    const patch = vi.spyOn(api, 'patch').mockResolvedValue({ correo: 'nuevo@c.pe', celular: '912345678' });
    render(<ProveedorSesion><MiCuenta /></ProveedorSesion>);
    const datos = await screen.findByRole('region', { name: 'Datos personales' });
    expect(within(datos).getByText('QUISPE HUAMÁN')).toBeInTheDocument();
    expect(within(datos).queryByRole('textbox')).toBeNull();
    const contacto = screen.getByRole('form', { name: 'Contacto' });
    await userEvent.clear(within(contacto).getByLabelText('Correo'));
    await userEvent.type(within(contacto).getByLabelText('Correo'), 'nuevo@c.pe');
    await userEvent.click(within(contacto).getByRole('button', { name: /Guardar contacto/ }));
    expect(patch).toHaveBeenCalledWith('/cuenta/contacto', { correo: 'nuevo@c.pe', celular: '987654321' });
    expect(await within(contacto).findByText('Datos de contacto actualizados.')).toBeInTheDocument();
  });

  it('al personal no le muestra contacto y avisa si la contraseña actual es incorrecta', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({ usuario: 'gestor', nombre: 'ROSA MENDOZA', rol: 'GESTOR', postulante: null });
    vi.spyOn(api, 'patch').mockRejectedValue(new ErrorApi(422, 'La contraseña actual no es correcta'));
    render(<ProveedorSesion><MiCuenta /></ProveedorSesion>);
    const clave = await screen.findByRole('form', { name: 'Contraseña' });
    expect(screen.queryByRole('form', { name: 'Contacto' })).toBeNull();
    await userEvent.type(within(clave).getByLabelText('Contraseña actual'), 'mala');
    await userEvent.type(within(clave).getByLabelText('Nueva contraseña'), 'NuevaClave2026');
    await userEvent.type(within(clave).getByLabelText('Repite la nueva'), 'OtraClave2026');
    await userEvent.click(within(clave).getByRole('button', { name: /Cambiar contraseña/ }));
    expect(await within(clave).findByRole('alert')).toHaveTextContent('no coinciden');
    await userEvent.clear(within(clave).getByLabelText('Repite la nueva'));
    await userEvent.type(within(clave).getByLabelText('Repite la nueva'), 'NuevaClave2026');
    await userEvent.click(within(clave).getByRole('button', { name: /Cambiar contraseña/ }));
    expect(await within(clave).findByText('La contraseña actual no es correcta')).toBeInTheDocument();
  });

  it('con clave temporal avisa, la cambia y renueva la sesión (RF16)', async () => {
    sessionStorage.setItem('licencias.token', 'jwt-temporal');
    sessionStorage.setItem('licencias.usuario', JSON.stringify({ id: 9, usuario: 'mquispe', nombre: 'MARÍA QUISPE', rol: 'GESTOR', postulanteId: null, debeCambiarClave: true }));
    vi.spyOn(api, 'get').mockResolvedValue({ usuario: 'mquispe', nombre: 'MARÍA QUISPE', rol: 'GESTOR', debeCambiarClave: true, postulante: null });
    vi.spyOn(api, 'patch').mockResolvedValue({ mensaje: 'Contraseña actualizada', token: 'jwt-nuevo' });
    render(<ProveedorSesion><MiCuenta /></ProveedorSesion>);
    expect(await screen.findByText(/contraseña temporal/)).toBeInTheDocument();
    const clave = screen.getByRole('form', { name: 'Contraseña' });
    await userEvent.type(within(clave).getByLabelText('Contraseña temporal'), 'Ab3d-Ef4g-Hj5k');
    await userEvent.type(within(clave).getByLabelText('Nueva contraseña'), 'MiClave2026');
    await userEvent.type(within(clave).getByLabelText('Repite la nueva'), 'MiClave2026');
    await userEvent.click(within(clave).getByRole('button', { name: /Cambiar contraseña/ }));
    expect(await within(clave).findByText(/Contraseña actualizada/)).toBeInTheDocument();
    expect(sessionStorage.getItem('licencias.token')).toBe('jwt-nuevo');
    expect(JSON.parse(sessionStorage.getItem('licencias.usuario') ?? '{}').debeCambiarClave).toBe(false);
    expect(screen.queryByText(/Tu cuenta usa una/)).toBeNull();
    sessionStorage.clear();
  });
});
