import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { CodigoRecuperacion } from '../dominio/codigo-recuperacion';

@Entity('codigos_recuperacion')
export class CodigoRecuperacionOrmEntity {
  @PrimaryGeneratedColumn() id!: number;
  @Index('ix_codigos_recuperacion_usuario')
  @Column({ name: 'usuario_id', type: 'int' })
  usuarioId!: number;
  @Column({ name: 'codigo_cifrado', length: 100 }) codigoCifrado!: string;
  @Column({ name: 'expira_en', type: 'timestamptz' }) expiraEn!: Date;
  @Column({ type: 'int', default: 0 }) intentos!: number;
  @Column({ default: false }) usado!: boolean;
  @CreateDateColumn({ name: 'creado_en', type: 'timestamptz' }) creadoEn!: Date;

  aDominio(): CodigoRecuperacion {
    return new CodigoRecuperacion(
      this.id,
      this.usuarioId,
      this.codigoCifrado,
      this.expiraEn,
      this.intentos,
      this.usado,
      this.creadoEn,
    );
  }
}
