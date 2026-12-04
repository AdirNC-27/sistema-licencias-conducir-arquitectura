import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Rol } from '../../../compartido/dominio/rol';

export class UsuarioSesionRespuesta {
  @ApiProperty({ example: 5 }) id!: number;
  @ApiProperty({
    example: '45892014',
    description: 'DNI del postulante o usuario del personal',
  })
  usuario!: string;
  @ApiProperty({ example: 'Juan Carlos Quispe Mendoza' }) nombre!: string;
  @ApiProperty({ enum: Rol, enumName: 'Rol' }) rol!: Rol;
  @ApiProperty({
    type: Number,
    nullable: true,
    example: 1,
    description: 'Solo para postulantes',
  })
  postulanteId!: number | null;
  @ApiProperty({ example: false, description: 'RF16: true si la cuenta usa una clave temporal y debe cambiarla' })
  debeCambiarClave!: boolean;
}

export class SesionRespuesta {
  @ApiProperty({
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9…',
    description: 'JWT para el encabezado Authorization: Bearer',
  })
  token!: string;
  @ApiProperty({ type: UsuarioSesionRespuesta })
  usuario!: UsuarioSesionRespuesta;
}

export class UsuarioTokenRespuesta {
  @ApiProperty({ example: 5 }) id!: number;
  @ApiProperty({ example: '45892014' }) usuario!: string;
  @ApiProperty({ enum: Rol, enumName: 'Rol' }) rol!: Rol;
  @ApiProperty({ type: Number, nullable: true, example: 1 }) postulanteId!:
    number | null;
  @ApiPropertyOptional({ example: 'JUAN CARLOS QUISPE MENDOZA', description: 'Nombre para mostrar (tokens emitidos desde el sprint 2)' }) nombre?: string;
  @ApiPropertyOptional({ example: false, description: 'RF16: la cuenta usa una clave temporal' }) debeCambiarClave?: boolean;
}

export class CuentaRespuesta {
  @ApiProperty({ example: 1 }) id!: number;
  @ApiProperty({ example: 'gestor' }) usuario!: string;
  @ApiProperty({ example: 'Carlos Mendoza' }) nombre!: string;
  @ApiProperty({ enum: Rol, enumName: 'Rol' }) rol!: Rol;
  @ApiProperty({ example: true }) activo!: boolean;
  @ApiProperty({ example: false, description: 'Tiene una clave temporal pendiente de cambiar' }) debeCambiarClave!: boolean;
}

export class CuentaCreadaRespuesta {
  @ApiProperty({ example: 7 }) id!: number;
  @ApiProperty({ example: 'mquispe' }) usuario!: string;
  @ApiProperty({ example: 'MARÍA QUISPE ROJAS' }) nombre!: string;
  @ApiProperty({ enum: Rol, enumName: 'Rol' }) rol!: Rol;
  @ApiProperty({ example: 'K7m-Pq4x-Zt9w', description: 'Se muestra una sola vez; el usuario debe cambiarla al ingresar' }) claveTemporal!: string;
}

export class ClaveTemporalRespuesta {
  @ApiProperty({ example: 'K7m-Pq4x-Zt9w', description: 'Se muestra una sola vez' }) claveTemporal!: string;
}

export class EstadoCuentaRespuesta {
  @ApiProperty({ example: 7 }) id!: number;
  @ApiProperty({ example: 'mquispe' }) usuario!: string;
  @ApiProperty({ example: false }) activo!: boolean;
}

export class RolCambiadoRespuesta {
  @ApiProperty({ example: 2 }) id!: number;
  @ApiProperty({ example: 'evaluador' }) usuario!: string;
  @ApiProperty({ enum: Rol, enumName: 'Rol' }) rol!: Rol;
}
