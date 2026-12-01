import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { Categoria, TipoTramite } from '../../../compartido/dominio/categoria';
import { Etapa } from '../dominio/etapa';
import { Expediente, MotivoDuplicado } from '../dominio/expediente';

@Entity('expedientes')
@Index('ix_expedientes_etapa_creado', ['etapa', 'creadoEn'])
@Index('ix_expedientes_creado', ['creadoEn'])
export class ExpedienteOrmEntity {
  @PrimaryGeneratedColumn() id!: number;
  @Index({ unique: true }) @Column({ length: 20 }) numero!: string;
  @Index() @Column({ name: 'postulante_id' }) postulanteId!: number;
  @Column({ name: 'tipo_tramite', type: 'enum', enum: TipoTramite }) tipoTramite!: TipoTramite;
  @Column({ type: 'enum', enum: Categoria }) categoria!: Categoria;
  @Column({ type: 'enum', enum: Etapa }) etapa!: Etapa;
  /** RF25 y RF26: número de la licencia que se revalida o se duplica. */
  @Column({ name: 'licencia_anterior', type: 'varchar', length: 15, nullable: true }) licenciaAnterior!: string | null;
  @Column({ name: 'motivo_duplicado', type: 'varchar', length: 12, nullable: true }) motivoDuplicado!: MotivoDuplicado | null;
  @CreateDateColumn({ name: 'creado_en', type: 'timestamptz' }) creadoEn!: Date;
  @UpdateDateColumn({ name: 'actualizado_en', type: 'timestamptz' }) actualizadoEn!: Date;

  aDominio(): Expediente {
    return new Expediente(
      this.id,
      this.numero,
      this.postulanteId,
      this.tipoTramite,
      this.categoria,
      this.etapa,
      this.creadoEn,
      this.licenciaAnterior ?? null,
      this.motivoDuplicado ?? null,
    );
  }
}
