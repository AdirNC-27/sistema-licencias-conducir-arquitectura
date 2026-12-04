import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, ErrorApi } from '../../../api/cliente';
import { Recuperar } from '../Recuperar';

/** RF28: recuperar la contraseña con el código enviado al correo. */
describe('Recuperar contraseña', () => {
  const pantalla = () =>
    render(
      <MemoryRouter initialEntries={['/recuperar']}>
        <Routes>
          <Route path="/recuperar" element={<Recuperar />} />
          <Route path="/login" element={<p>Pantalla de login</p>} />
        </Routes>
      </MemoryRouter>,
    );
  afterEach(() => vi.restoreAllMocks());

  it('pide el código con el DNI y luego cambia la contraseña', async () => {
    const post = vi.spyOn(api, 'post').mockResolvedValueOnce({ mensaje: 'Si el DNI tiene una cuenta, enviamos un código.' }).mockResolvedValueOnce({ mensaje: 'ok' });
    pantalla();
    await userEvent.type(screen.getByLabelText('DNI'), '45892014');
    await userEvent.click(screen.getByRole('button', { name: 'Enviar código' }));
    expect(await screen.findByText(/enviamos un código/)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Código de 6 dígitos'), '04a8213');
    await userEvent.type(screen.getByLabelText(/^Nueva contraseña/), 'NuevaClave2026');
    await userEvent.type(screen.getByLabelText('Repite la nueva contraseña'), 'NuevaClave2026');
    await userEvent.click(screen.getByRole('button', { name: 'Cambiar contraseña' }));
    expect(await screen.findByText('Pantalla de login')).toBeInTheDocument();
    expect(post).toHaveBeenLastCalledWith('/auth/recuperacion/confirmar', { dni: '45892014', codigo: '048213', claveNueva: 'NuevaClave2026' });
  });

  it('no envía si las contraseñas no coinciden y muestra el error de la API', async () => {
    const post = vi.spyOn(api, 'post').mockResolvedValueOnce({ mensaje: 'enviado' }).mockRejectedValueOnce(new ErrorApi(422, 'El código no es válido o ya venció. Pide uno nuevo.'));
    pantalla();
    await userEvent.type(screen.getByLabelText('DNI'), '45892014');
    await userEvent.click(screen.getByRole('button', { name: 'Enviar código' }));
    await userEvent.type(await screen.findByLabelText('Código de 6 dígitos'), '111111');
    await userEvent.type(screen.getByLabelText(/^Nueva contraseña/), 'NuevaClave2026');
    await userEvent.type(screen.getByLabelText('Repite la nueva contraseña'), 'OtraClave2026');
    await userEvent.click(screen.getByRole('button', { name: 'Cambiar contraseña' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('no coinciden');
    expect(post).toHaveBeenCalledTimes(1);
    await userEvent.clear(screen.getByLabelText('Repite la nueva contraseña'));
    await userEvent.type(screen.getByLabelText('Repite la nueva contraseña'), 'NuevaClave2026');
    await userEvent.click(screen.getByRole('button', { name: 'Cambiar contraseña' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('ya venció');
  });

  it('el ojo muestra y oculta la contraseña', async () => {
    vi.spyOn(api, 'post').mockResolvedValue({ mensaje: 'enviado' });
    pantalla();
    await userEvent.type(screen.getByLabelText('DNI'), '45892014');
    await userEvent.click(screen.getByRole('button', { name: 'Enviar código' }));
    const campo = await screen.findByLabelText(/^Nueva contraseña/);
    expect(campo).toHaveAttribute('type', 'password');
    await userEvent.click(screen.getAllByRole('button', { name: 'Mostrar contraseña' })[0]);
    expect(campo).toHaveAttribute('type', 'text');
  });
});
