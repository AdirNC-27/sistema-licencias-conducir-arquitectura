import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CodigoRecuperacion } from '../dominio/codigo-recuperacion';
import { RepositorioCodigos } from '../dominio/contratos';
import { CodigoRecuperacionOrmEntity } from './codigo-recuperacion.orm-entity';

@Injectable()
export class RepositorioCodigosTypeOrm implements RepositorioCodigos {
  constructor(
    @InjectRepository(CodigoRecuperacionOrmEntity)
    private readonly orm: Repository<CodigoRecuperacionOrmEntity>,
  ) {}

  async crear(
    usuarioId: number,
    codigoCifrado: string,
    expiraEn: Date,
  ): Promise<void> {
    await this.orm.manager.transaction(async (m) => {
      await m.update(
        CodigoRecuperacionOrmEntity,
        { usuarioId, usado: false },
        { usado: true },
      );
      await m.save(
        m.create(CodigoRecuperacionOrmEntity, {
          usuarioId,
          codigoCifrado,
          expiraEn,
        }),
      );
    });
  }

  async ultimo(usuarioId: number): Promise<CodigoRecuperacion | null> {
    return (
      (
        await this.orm.findOne({ where: { usuarioId }, order: { id: 'DESC' } })
      )?.aDominio() ?? null
    );
  }

  async sumarIntento(id: number): Promise<void> {
    await this.orm.increment({ id }, 'intentos', 1);
  }

  async marcarUsado(id: number): Promise<void> {
    await this.orm.update({ id }, { usado: true });
  }
}
