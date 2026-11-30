import { ConfigService } from '@nestjs/config';
import {
  RecursoNoEncontradoError,
  ReglaNegocioError,
} from '../../../compartido/dominio/errores';
import { ApiPeruDniAdapter } from '../infraestructura/api-peru-dni.adapter';

/** RF03 · ADR-012: el adaptador traduce la respuesta de API Perú al formato del dominio. */
describe('ApiPeruDniAdapter · validación del DNI con API Perú (RF03)', () => {
  const config = (valores: Record<string, string>) =>
    new ConfigService(valores);
  const respuesta = (cuerpo: unknown, estado = 200) =>
    new Response(JSON.stringify(cuerpo), { status: estado });
  let fetchOriginal: typeof fetch;

  beforeEach(() => {
    fetchOriginal = global.fetch;
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => {
    global.fetch = fetchOriginal;
    jest.restoreAllMocks();
  });

  it('consulta el DNI con el token y devuelve los nombres en el formato del dominio', async () => {
    const llamada = jest.fn(async () =>
      respuesta({
        success: true,
        data: {
          numero: '45892014',
          nombres: 'JUAN CARLOS',
          apellido_paterno: 'QUISPE',
          apellido_materno: 'MENDOZA',
        },
      }),
    );
    global.fetch = llamada;
    const adaptador = new ApiPeruDniAdapter(
      config({
        APIPERU_TOKEN: 'token-de-prueba',
        APIPERU_URL: 'https://apiperu.test/api',
      }),
    );

    await expect(adaptador.consultar('45892014')).resolves.toEqual({
      dni: '45892014',
      nombres: 'JUAN CARLOS',
      apellidoPaterno: 'QUISPE',
      apellidoMaterno: 'MENDOZA',
    });
    const [url, opciones] = llamada.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toBe('https://apiperu.test/api/dni/45892014');
    expect((opciones.headers as Record<string, string>).Authorization).toBe(
      'Bearer token-de-prueba',
    );
  });

  it('usa la URL pública de API Perú si no se configura otra', async () => {
    const llamada = jest.fn(async () =>
      respuesta({
        success: true,
        data: {
          numero: '1',
          nombres: 'A',
          apellido_paterno: 'B',
          apellido_materno: 'C',
        },
      }),
    );
    global.fetch = llamada;
    await new ApiPeruDniAdapter(config({ APIPERU_TOKEN: 't' })).consultar(
      '70123456',
    );
    expect((llamada.mock.calls[0] as unknown as [string])[0]).toBe(
      'https://apiperu.dev/api/dni/70123456',
    );
  });

  it('sin token no llama al servicio y responde 422', async () => {
    const llamada = jest.fn();
    global.fetch = llamada;
    await expect(
      new ApiPeruDniAdapter(config({})).consultar('45892014'),
    ).rejects.toBeInstanceOf(ReglaNegocioError);
    expect(llamada).not.toHaveBeenCalled();
  });

  it('un DNI que no existe o un error del servicio responde 404', async () => {
    const adaptador = new ApiPeruDniAdapter(config({ APIPERU_TOKEN: 't' }));
    global.fetch = jest.fn(async () =>
      respuesta({ success: false, message: 'No se encontraron resultados' }),
    );
    await expect(adaptador.consultar('00000000')).rejects.toBeInstanceOf(
      RecursoNoEncontradoError,
    );
    global.fetch = jest.fn(async () => respuesta({}, 500));
    await expect(adaptador.consultar('00000000')).rejects.toThrow(
      'No se encontró el DNI en el servicio de identidad',
    );
  });
});
