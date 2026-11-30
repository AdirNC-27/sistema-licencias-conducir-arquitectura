import { BadRequestException } from '@nestjs/common';
import { Rol, UsuarioActual } from '../../../compartido/dominio/rol';
import { EstadoDocumento } from '../dominio/documento';
import { DocumentosController } from '../presentacion/documentos.controller';

/** RF03 · RF04 · EQ-02: subir, revisar y descargar documentos. */
describe('Documentos · controlador (RF03, RF04)', () => {
  const postulante: UsuarioActual = {
    id: 9,
    usuario: '45892014',
    rol: Rol.POSTULANTE,
    postulanteId: 3,
  };
  const gestor: UsuarioActual = {
    id: 2,
    usuario: 'gestor',
    rol: Rol.GESTOR,
    postulanteId: null,
  };
  const archivo = {
    originalname: 'certificado médico.pdf',
    mimetype: 'application/pdf',
    buffer: Buffer.from('%PDF'),
  } as Express.Multer.File;
  const crear = () => {
    const subir = { ejecutar: jest.fn(async () => ({})) };
    const revisar = { ejecutar: jest.fn(async () => ({})) };
    const consultar = {
      listar: jest.fn(async () => []),
      archivo: jest.fn(async () => ({
        nombre: 'certificado médico.pdf',
        tipoMime: 'application/pdf',
        contenido: Buffer.from('%PDF'),
      })),
    };
    return {
      subir,
      revisar,
      consultar,
      controlador: new DocumentosController(
        subir as never,
        revisar as never,
        consultar as never,
      ),
    };
  };

  it('adjunta el archivo con su nombre, tipo y fecha de emisión', async () => {
    const { subir, controlador } = crear();
    await controlador.adjuntar(
      5,
      { tipo: 'CERTIFICADO_MEDICO', fechaEmision: '2026-11-10' } as never,
      archivo,
      postulante,
    );
    expect(subir.ejecutar).toHaveBeenCalledWith(
      5,
      'CERTIFICADO_MEDICO',
      new Date('2026-11-10'),
      {
        nombre: archivo.originalname,
        tipoMime: 'application/pdf',
        contenido: archivo.buffer,
      },
      postulante,
    );
    await controlador.adjuntar(
      5,
      { tipo: 'FOTOGRAFIA' } as never,
      archivo,
      postulante,
    );
    expect(subir.ejecutar).toHaveBeenLastCalledWith(
      5,
      'FOTOGRAFIA',
      null,
      expect.anything(),
      postulante,
    );
  });

  it('sin archivo responde 400', () => {
    expect(() =>
      crear().controlador.adjuntar(
        5,
        { tipo: 'FOTOGRAFIA' } as never,
        undefined,
        postulante,
      ),
    ).toThrow(BadRequestException);
  });

  it('lista los documentos del expediente con el usuario que consulta', async () => {
    const { consultar, controlador } = crear();
    await controlador.listar(5, postulante);
    expect(consultar.listar).toHaveBeenCalledWith(5, postulante);
  });

  it('descarga el archivo con su tipo y nombre codificado', async () => {
    const { consultar, controlador } = crear();
    const res = { setHeader: jest.fn(), send: jest.fn() };
    await controlador.descargar(7, postulante, res as never);
    expect(consultar.archivo).toHaveBeenCalledWith(7, postulante);
    expect(res.setHeader).toHaveBeenCalledWith(
      'Content-Type',
      'application/pdf',
    );
    expect(res.setHeader).toHaveBeenCalledWith(
      'Content-Disposition',
      'inline; filename="certificado%20m%C3%A9dico.pdf"',
    );
    expect(res.send).toHaveBeenCalledWith(Buffer.from('%PDF'));
  });

  it('el gestor aprueba u observa con un motivo opcional', async () => {
    const { revisar, controlador } = crear();
    await controlador.revisarDocumento(
      7,
      { estado: EstadoDocumento.APROBADO } as never,
      gestor,
    );
    expect(revisar.ejecutar).toHaveBeenLastCalledWith(
      7,
      EstadoDocumento.APROBADO,
      null,
      gestor,
    );
    await controlador.revisarDocumento(
      7,
      {
        estado: EstadoDocumento.OBSERVADO,
        observacion: 'La foto no es a color',
      } as never,
      gestor,
    );
    expect(revisar.ejecutar).toHaveBeenLastCalledWith(
      7,
      EstadoDocumento.OBSERVADO,
      'La foto no es a color',
      gestor,
    );
  });
});
