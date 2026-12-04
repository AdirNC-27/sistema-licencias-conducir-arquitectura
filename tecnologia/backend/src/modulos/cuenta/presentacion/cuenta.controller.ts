import { Body, Controller, Get, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiProperty, ApiTags } from '@nestjs/swagger';
import {
  IsEmail,
  IsNotEmpty,
  IsString,
  Matches,
  MinLength,
} from 'class-validator';
import { Rol, UsuarioActual } from '../../../compartido/dominio/rol';
import { Contrato } from '../../../compartido/presentacion/contrato';
import { PermitidoConClaveTemporal, Publico, Roles, Usuario } from '../../../compartido/seguridad/decoradores';
import { MiCuentaUseCase } from '../aplicacion/mi-cuenta.use-case';
import { RecuperarClaveUseCase } from '../aplicacion/recuperar-clave.use-case';
import {
  ContactoRespuesta,
  MensajeRespuesta,
  ClaveCambiadaRespuesta,
  MiCuentaRespuesta,
} from './respuestas';

class ContactoDto {
  @ApiProperty({ example: 'postulante@correo.com' })
  @IsEmail({}, { message: 'Escribe un correo válido' })
  correo!: string;
  @ApiProperty({ example: '987654321' })
  @Matches(/^9\d{8}$/, {
    message: 'El celular debe tener 9 dígitos y empezar con 9',
  })
  celular!: string;
}

class CambiarClaveDto {
  @ApiProperty({ example: 'demo123' })
  @IsString()
  @IsNotEmpty()
  claveActual!: string;
  @ApiProperty({ example: 'NuevaClave2026' })
  @IsString()
  @MinLength(8, {
    message: 'La nueva contraseña debe tener al menos 8 caracteres',
  })
  claveNueva!: string;
}

class SolicitarCodigoDto {
  @ApiProperty({ example: '45892014' })
  @Matches(/^\d{8}$/, { message: 'El DNI debe tener 8 dígitos' })
  dni!: string;
}

class ConfirmarCodigoDto {
  @ApiProperty({ example: '45892014' })
  @Matches(/^\d{8}$/, { message: 'El DNI debe tener 8 dígitos' })
  dni!: string;
  @ApiProperty({ example: '482913' })
  @Matches(/^\d{6}$/, { message: 'El código tiene 6 dígitos' })
  codigo!: string;
  @ApiProperty({ example: 'NuevaClave2026' })
  @IsString()
  @MinLength(8, {
    message: 'La nueva contraseña debe tener al menos 8 caracteres',
  })
  claveNueva!: string;
}

@ApiTags('Mi cuenta')
@Controller()
export class CuentaController {
  constructor(
    private readonly cuenta: MiCuentaUseCase,
    private readonly recuperacion: RecuperarClaveUseCase,
  ) {}

  @ApiBearerAuth()
  @PermitidoConClaveTemporal()
  @Get('cuenta')
  @Contrato({
    resumen: 'Ver mi cuenta (RF28)',
    descripcion: 'Nombres, apellidos y DNI vienen de RENIEC y no se editan.',
    exito: { descripcion: 'Datos de la cuenta', tipo: MiCuentaRespuesta },
  })
  ver(@Usuario() usuario: UsuarioActual) {
    return this.cuenta.consultar(usuario);
  }

  @ApiBearerAuth()
  @Roles(Rol.POSTULANTE)
  @Patch('cuenta/contacto')
  @Contrato({
    resumen: 'Actualizar mi correo y celular (RF28, auditable)',
    exito: { descripcion: 'Contacto actualizado', tipo: ContactoRespuesta },
    errores: [400, 403, [422, 'El celular no es válido']],
  })
  contacto(@Usuario() usuario: UsuarioActual, @Body() dto: ContactoDto) {
    return this.cuenta.actualizarContacto(usuario, dto.correo, dto.celular);
  }

  @ApiBearerAuth()
  @PermitidoConClaveTemporal()
  @Patch('cuenta/clave')
  @Contrato({
    resumen: 'Cambiar mi contraseña (RF28, auditable)',
    descripcion:
      'Pide la contraseña actual. La nueva tiene al menos 8 caracteres.',
    exito: { descripcion: 'Contraseña actualizada y sesión renovada', tipo: ClaveCambiadaRespuesta },
    errores: [400, [422, 'La contraseña actual no es correcta']],
  })
  clave(@Usuario() usuario: UsuarioActual, @Body() dto: CambiarClaveDto) {
    return this.cuenta.cambiarClave(usuario, dto.claveActual, dto.claveNueva);
  }

  @Publico()
  @Post('auth/recuperacion')
  @Contrato({
    resumen: 'Pedir un código para recuperar la contraseña (RF28)',
    descripcion:
      'Envía un código de 6 dígitos al correo del postulante. Responde lo mismo exista o no la cuenta.',
    publico: true,
    exito: {
      estado: 200,
      descripcion: 'Solicitud recibida',
      tipo: MensajeRespuesta,
    },
    errores: [400],
  })
  solicitar(@Body() dto: SolicitarCodigoDto) {
    return this.recuperacion.solicitar(dto.dni);
  }

  @Publico()
  @Post('auth/recuperacion/confirmar')
  @Contrato({
    resumen: 'Crear una contraseña nueva con el código (RF28)',
    descripcion:
      'El código vence en 15 minutos, admite 5 intentos y sirve una sola vez.',
    publico: true,
    exito: {
      estado: 200,
      descripcion: 'Contraseña actualizada',
      tipo: MensajeRespuesta,
    },
    errores: [400, [422, 'El código no es válido o ya venció']],
  })
  confirmar(@Body() dto: ConfirmarCodigoDto) {
    return this.recuperacion.confirmar(dto.dni, dto.codigo, dto.claveNueva);
  }
}
