import { ApiProperty } from '@nestjs/swagger';
import { Rol } from '../../../compartido/dominio/rol';

export class DatosPostulanteRespuesta {
  @ApiProperty({
    example: '45892014',
    description: 'No editable: viene de RENIEC (API Perú)',
  })
  dni!: string;
  @ApiProperty({ example: 'JUAN CARLOS', description: 'No editable' })
  nombres!: string;
  @ApiProperty({ example: 'QUISPE HUAMÁN', description: 'No editable' })
  apellidos!: string;
  @ApiProperty({ example: 'postulante@correo.com' }) correo!: string;
  @ApiProperty({ example: '987654321' }) celular!: string;
}

export class MiCuentaRespuesta {
  @ApiProperty({
    example: '45892014',
    description: 'DNI del postulante o usuario del personal',
  })
  usuario!: string;
  @ApiProperty({ example: 'JUAN CARLOS QUISPE HUAMÁN' }) nombre!: string;
  @ApiProperty({ enum: Rol, enumName: 'Rol' }) rol!: Rol;
  @ApiProperty({ example: false, description: 'RF16: usa una clave temporal que debe cambiar' }) debeCambiarClave!: boolean;
  @ApiProperty({
    type: DatosPostulanteRespuesta,
    nullable: true,
    description: 'Solo para postulantes',
  })
  postulante!: DatosPostulanteRespuesta | null;
}

export class ContactoRespuesta {
  @ApiProperty({ example: 'postulante@correo.com' }) correo!: string;
  @ApiProperty({ example: '987654321' }) celular!: string;
}

export class MensajeRespuesta {
  @ApiProperty({ example: 'Contraseña actualizada' }) mensaje!: string;
}

export class ClaveCambiadaRespuesta {
  @ApiProperty({ example: 'Contraseña actualizada' }) mensaje!: string;
  @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9…', description: 'Sesión renovada con la clave nueva' }) token!: string;
}
