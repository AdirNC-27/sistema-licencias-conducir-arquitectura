import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Avatar, Aviso, Barra, Cargando, ChipEstado, Encabezado, Indicador, Pestanas, Vacio } from '../ui';

/** Componentes base del portal (EQ-05: roles accesibles para lectores de pantalla). */
describe('Componentes de interfaz', () => {
  it('el estado se muestra con su color y en minúsculas', () => {
    render(<><ChipEstado estado="APROBADO" /><ChipEstado estado="OBSERVADO" /><ChipEstado estado="DESCONOCIDO" /></>);
    expect(screen.getByText('Aprobado').className).toContain('emerald');
    expect(screen.getByText('Observado').className).toContain('red');
    expect(screen.getByText('Desconocido').className).toContain('slate');
  });

  it('los errores se anuncian como alerta y los demás avisos como estado', () => {
    render(<><Aviso tipo="error">No se pudo guardar</Aviso><Aviso tipo="ok">Guardado</Aviso></>);
    expect(screen.getByRole('alert')).toHaveTextContent('No se pudo guardar');
    expect(screen.getByRole('status')).toHaveTextContent('Guardado');
  });

  it('las pestañas marcan la elegida y avisan el cambio', async () => {
    const alCambiar = vi.fn();
    render(<Pestanas opciones={[{ clave: 'PENDIENTE', nombre: 'Pendientes', cantidad: 3 }, { clave: 'RESPONDIDA', nombre: 'Respondidas' }]} valor="PENDIENTE" alCambiar={alCambiar} />);
    expect(screen.getByRole('tab', { name: /Pendientes/ })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Respondidas' })).toHaveAttribute('aria-selected', 'false');
    await userEvent.click(screen.getByRole('tab', { name: 'Respondidas' }));
    expect(alCambiar).toHaveBeenCalledWith('RESPONDIDA');
  });

  it('el avatar muestra hasta dos iniciales', () => {
    const { container } = render(<><Avatar nombre="juan carlos quispe" /><Avatar /></>);
    const avatares = container.querySelectorAll('span[aria-hidden]');
    expect(avatares[0]).toHaveTextContent('JC');
    expect(avatares[1].querySelector('svg')).not.toBeNull();
  });

  it('la barra de avance se limita entre 0 % y 100 %', () => {
    const { container } = render(<><Barra porcentaje={140} /><Barra porcentaje={-5} /></>);
    const rellenos = container.querySelectorAll<HTMLDivElement>('[style]');
    expect(rellenos[0].style.width).toBe('100%');
    expect(rellenos[1].style.width).toBe('0%');
  });

  it('encabezado, indicador, carga y vacío muestran su texto', () => {
    render(
      <>
        <Encabezado titulo="Bandeja" subtitulo="Expedientes por revisar" icono="inbox" accion={<button>Actualizar</button>} />
        <Indicador valor={12} etiqueta="Por revisar" icono="description" />
        <Cargando />
        <Vacio titulo="Sin pendientes" texto="Todo al día" />
      </>,
    );
    expect(screen.getByRole('heading', { name: 'Bandeja' })).toBeInTheDocument();
    expect(screen.getByText('Expedientes por revisar')).toBeInTheDocument();
    expect(screen.getByText('12')).toBeInTheDocument();
    expect(screen.getByText('Cargando…')).toBeInTheDocument();
    expect(screen.getByText('Todo al día')).toBeInTheDocument();
  });
});
