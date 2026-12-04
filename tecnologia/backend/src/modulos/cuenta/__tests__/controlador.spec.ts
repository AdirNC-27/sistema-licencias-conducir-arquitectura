import { Rol, UsuarioActual } from '../../../compartido/dominio/rol';
import { CuentaController } from '../presentacion/cuenta.controller';

/** RF28: el controlador solo traduce HTTP a los casos de uso. */
describe('Mi cuenta · controlador (RF28)', () => {
  const usuario: UsuarioActual = {
    id: 1,
    usuario: '45892014',
    rol: Rol.POSTULANTE,
    postulanteId: 10,
  };
  const cuenta = {
    consultar: jest.fn(async () => ({ usuario: '45892014' })),
    actualizarContacto: jest.fn(async () => ({
      correo: 'a@b.pe',
      celular: '912345678',
    })),
    cambiarClave: jest.fn(async () => ({ mensaje: 'ok' })),
  };
  const recuperacion = {
    solicitar: jest.fn(async () => ({ mensaje: 'enviado' })),
    confirmar: jest.fn(async () => ({ mensaje: 'listo' })),
  };
  const controlador = new CuentaController(
    cuenta as never,
    recuperacion as never,
  );

  it('delega cada operación con los datos del token y del cuerpo', async () => {
    await controlador.ver(usuario);
    expect(cuenta.consultar).toHaveBeenCalledWith(usuario);
    await controlador.contacto(usuario, {
      correo: 'a@b.pe',
      celular: '912345678',
    });
    expect(cuenta.actualizarContacto).toHaveBeenCalledWith(
      usuario,
      'a@b.pe',
      '912345678',
    );
    await controlador.clave(usuario, {
      claveActual: 'demo123',
      claveNueva: 'NuevaClave2026',
    });
    expect(cuenta.cambiarClave).toHaveBeenCalledWith(
      usuario,
      'demo123',
      'NuevaClave2026',
    );
    await controlador.solicitar({ dni: '45892014' });
    expect(recuperacion.solicitar).toHaveBeenCalledWith('45892014');
    await controlador.confirmar({
      dni: '45892014',
      codigo: '123456',
      claveNueva: 'NuevaClave2026',
    });
    expect(recuperacion.confirmar).toHaveBeenCalledWith(
      '45892014',
      '123456',
      'NuevaClave2026',
    );
  });
});
