import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { IdentidadModule } from '../identidad/identidad.module';
import { PostulantesModule } from '../postulantes/postulantes.module';
import { MiCuentaUseCase } from './aplicacion/mi-cuenta.use-case';
import { RecuperarClaveUseCase } from './aplicacion/recuperar-clave.use-case';
import { REPOSITORIO_CODIGOS } from './dominio/contratos';
import { CodigoRecuperacionOrmEntity } from './infraestructura/codigo-recuperacion.orm-entity';
import { RepositorioCodigosTypeOrm } from './infraestructura/repositorio-codigos.typeorm';
import { CuentaController } from './presentacion/cuenta.controller';

/** RF28 · Mi cuenta y recuperación de la contraseña. */
@Module({
  imports: [
    TypeOrmModule.forFeature([CodigoRecuperacionOrmEntity]),
    IdentidadModule,
    PostulantesModule,
  ],
  controllers: [CuentaController],
  providers: [
    MiCuentaUseCase,
    RecuperarClaveUseCase,
    { provide: REPOSITORIO_CODIGOS, useClass: RepositorioCodigosTypeOrm },
  ],
})
export class CuentaModule {}
