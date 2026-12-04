import { Body, Controller, Get, Inject, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiProperty, ApiTags } from '@nestjs/swagger';
import { IsBoolean, IsEnum, IsNotEmpty, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { Rol, UsuarioActual } from '../../../compartido/dominio/rol';
import { PermitidoConClaveTemporal, Publico, Roles, Usuario } from '../../../compartido/seguridad/decoradores';
import { GestionarPersonalUseCase } from '../aplicacion/gestionar-personal.use-case';
import { CambiarRolUseCase } from '../aplicacion/cambiar-rol.use-case';
import { IniciarSesionUseCase } from '../aplicacion/iniciar-sesion.use-case';
import { REPOSITORIO_USUARIOS, RepositorioUsuarios } from '../dominio/contratos';
import { Contrato } from '../../../compartido/presentacion/contrato';
import { SesionRespuesta, UsuarioTokenRespuesta, CuentaRespuesta, RolCambiadoRespuesta, CuentaCreadaRespuesta, ClaveTemporalRespuesta, EstadoCuentaRespuesta } from './respuestas';

class LoginDto {
  @ApiProperty({ example: 'gestor', description: 'DNI del postulante o usuario del personal' })
  @IsString() @IsNotEmpty() usuario!: string;
  @ApiProperty({ example: 'demo123' }) @IsString() @IsNotEmpty() clave!: string;
}

class CambiarRolDto {
  @ApiProperty({ enum: Rol, example: Rol.SUPERVISOR }) @IsEnum(Rol) rol!: Rol;
}

class ConfirmacionAdminDto {
  @ApiProperty({ example: 'demo123', description: 'Contraseña del administrador que hace la operación' }) @IsString() @IsNotEmpty({ message: 'Escribe tu contraseña de administrador' }) claveAdmin!: string;
}

class CrearCuentaDto extends ConfirmacionAdminDto {
  @ApiProperty({ example: 'mquispe', description: 'Empieza con letra; de 3 a 30 letras, números, punto o guion bajo' })
  @Matches(/^[a-zA-Z][a-zA-Z0-9._]{2,29}$/, { message: 'El usuario debe empezar con una letra y tener de 3 a 30 letras, números, punto o guion bajo' })
  usuario!: string;
  @ApiProperty({ example: 'María Quispe Rojas' }) @IsString() @MinLength(5, { message: 'Escribe el nombre completo de la persona' }) @MaxLength(150) nombre!: string;
  @ApiProperty({ enum: [Rol.GESTOR, Rol.EVALUADOR, Rol.SUPERVISOR, Rol.ADMINISTRADOR], example: Rol.GESTOR }) @IsEnum(Rol) rol!: Rol;
}

class EstadoCuentaDto extends ConfirmacionAdminDto {
  @ApiProperty({ example: false }) @IsBoolean() activo!: boolean;
}

@ApiTags('Identidad y acceso')
@Controller()
export class IdentidadController {
  constructor(
    private readonly iniciarSesion: IniciarSesionUseCase,
    private readonly cambiarRol: CambiarRolUseCase,
    private readonly personal: GestionarPersonalUseCase,
    @Inject(REPOSITORIO_USUARIOS) private readonly usuarios: RepositorioUsuarios,
  ) {}

  @Publico()
  @Post('auth/login')
  @Contrato({ resumen: 'Iniciar sesión (RF01)', descripcion: 'Devuelve un token JWT con el rol de la cuenta. Postulantes con su DNI; personal con su usuario.', publico: true, exito: { descripcion: 'Sesión iniciada', tipo: SesionRespuesta }, errores: [400, [401, 'Usuario o contraseña incorrectos']] })
  login(@Body() dto: LoginDto) {
    return this.iniciarSesion.ejecutar(dto.usuario, dto.clave);
  }

  @ApiBearerAuth()
  @PermitidoConClaveTemporal()
  @Get('auth/yo')
  @Contrato({ resumen: 'Datos del usuario autenticado', exito: { descripcion: 'Usuario del token', tipo: UsuarioTokenRespuesta } })
  yo(@Usuario() usuario: UsuarioActual) {
    return usuario;
  }

  @ApiBearerAuth()
  @Roles(Rol.ADMINISTRADOR)
  @Get('usuarios')
  @Contrato({ resumen: 'Listar cuentas (RF16)', exito: { descripcion: 'Cuentas del sistema', tipo: CuentaRespuesta, lista: true }, errores: [403] })
  async listar() {
    return (await this.usuarios.listar()).map((u) => ({ id: u.id, usuario: u.usuario, nombre: u.nombre, rol: u.rol, activo: u.activo, debeCambiarClave: u.debeCambiarClave }));
  }

  @ApiBearerAuth()
  @Roles(Rol.ADMINISTRADOR)
  @Patch('usuarios/:id/rol')
  @Contrato({ resumen: 'Cambiar el rol de una cuenta del personal (RF16, auditable)', exito: { descripcion: 'Rol actualizado', tipo: RolCambiadoRespuesta }, errores: [400, 403, [404, 'No existe el usuario'], [422, 'Un postulante no puede pasar a ser personal ni al revés']] })
  cambiar(@Param('id', ParseIntPipe) id: number, @Body() dto: CambiarRolDto, @Usuario() admin: UsuarioActual) {
    return this.cambiarRol.ejecutar(id, dto.rol, admin);
  }

  @ApiBearerAuth()
  @Roles(Rol.ADMINISTRADOR)
  @Post('usuarios')
  @Contrato({ resumen: 'Crear una cuenta del personal (RF16, auditable)', descripcion: 'Pide la contraseña del administrador. Devuelve una clave temporal que se muestra una sola vez y que el usuario debe cambiar al ingresar.', exito: { estado: 201, descripcion: 'Cuenta creada', tipo: CuentaCreadaRespuesta }, errores: [400, 403, [409, 'Ese usuario ya existe'], [422, 'Contraseña del administrador incorrecta o rol no permitido']] })
  crearCuenta(@Body() dto: CrearCuentaDto, @Usuario() admin: UsuarioActual) {
    return this.personal.crear(admin, dto.claveAdmin, { usuario: dto.usuario, nombre: dto.nombre, rol: dto.rol });
  }

  @ApiBearerAuth()
  @Roles(Rol.ADMINISTRADOR)
  @Post('usuarios/:id/clave-temporal')
  @Contrato({ resumen: 'Restablecer la clave de una cuenta del personal (RF16, auditable)', descripcion: 'Genera una clave temporal nueva que se muestra una sola vez. El postulante usa la recuperación por correo.', exito: { estado: 200, descripcion: 'Clave temporal generada', tipo: ClaveTemporalRespuesta }, errores: [400, 403, [404, 'No existe el usuario'], [422, 'Contraseña del administrador incorrecta o cuenta de postulante']] })
  restablecer(@Param('id', ParseIntPipe) id: number, @Body() dto: ConfirmacionAdminDto, @Usuario() admin: UsuarioActual) {
    return this.personal.restablecerClave(admin, dto.claveAdmin, id);
  }

  @ApiBearerAuth()
  @Roles(Rol.ADMINISTRADOR)
  @Patch('usuarios/:id/estado')
  @Contrato({ resumen: 'Activar o desactivar una cuenta (RF16, auditable)', descripcion: 'No se borra ninguna cuenta. Una cuenta desactivada no puede iniciar sesión. Debe quedar al menos un administrador activo.', exito: { descripcion: 'Estado actualizado', tipo: EstadoCuentaRespuesta }, errores: [400, 403, [404, 'No existe el usuario'], [422, 'Contraseña incorrecta, tu propia cuenta o el último administrador']] })
  estado(@Param('id', ParseIntPipe) id: number, @Body() dto: EstadoCuentaDto, @Usuario() admin: UsuarioActual) {
    return this.personal.cambiarEstado(admin, dto.claveAdmin, id, dto.activo);
  }
}
