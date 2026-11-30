import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, ErrorApi } from '../../../api/cliente';
import { ProveedorSesion } from '../../../sesion/sesion';
import { Login } from '../Login';

/** RF01: un solo inicio de sesión; el rol de la cuenta decide a qué panel entra. */
describe('Inicio de sesión', () => {
  const pantalla = () =>
    render(
      <ProveedorSesion>
        <MemoryRouter initialEntries={['/']}>
          <Routes>
            <Route path="/" element={<Login />} />
            <Route path="/gestor" element={<p>Panel del gestor</p>} />
          </Routes>
        </MemoryRouter>
      </ProveedorSesion>,
    );
  afterEach(() => vi.restoreAllMocks());

  it('con credenciales correctas lleva al panel de su rol', async () => {
    vi.spyOn(api, 'post').mockResolvedValue({ token: 'jwt', usuario: { id: 2, usuario: 'gestor', nombre: 'Carlos', rol: 'GESTOR', postulanteId: null } });
    pantalla();
    await userEvent.type(screen.getByLabelText('DNI o usuario'), 'gestor');
    await userEvent.type(screen.getByLabelText('Contraseña'), 'demo123');
    await userEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }));
    expect(await screen.findByText('Panel del gestor')).toBeInTheDocument();
  });

  it('con credenciales incorrectas muestra el mensaje de la API y se queda en el login', async () => {
    vi.spyOn(api, 'post').mockRejectedValue(new ErrorApi(401, 'Usuario o contraseña incorrectos'));
    pantalla();
    await userEvent.type(screen.getByLabelText('DNI o usuario'), 'gestor');
    await userEvent.type(screen.getByLabelText('Contraseña'), 'mala');
    await userEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Usuario o contraseña incorrectos');
    expect(screen.getByRole('link', { name: /Crea tu cuenta con tu DNI/ })).toHaveAttribute('href', '/registro');
  });
});
