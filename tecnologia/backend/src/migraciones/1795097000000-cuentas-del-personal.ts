import { MigrationInterface, QueryRunner } from 'typeorm';

/** RF16 · Cuentas del personal creadas por el administrador con una clave temporal que se cambia al ingresar. */
export class CuentasDelPersonal1795097000000 implements MigrationInterface {
  name = 'CuentasDelPersonal1795097000000';

  public async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "usuarios" ADD "debe_cambiar_clave" boolean NOT NULL DEFAULT false`);
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "usuarios" DROP COLUMN "debe_cambiar_clave"`);
  }
}
