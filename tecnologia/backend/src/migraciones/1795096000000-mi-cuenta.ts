import { MigrationInterface, QueryRunner } from 'typeorm';

/** RF28 · Códigos de un solo uso para recuperar la contraseña (cifrados con bcrypt, vencen en 15 minutos). */
export class MiCuenta1795096000000 implements MigrationInterface {
  name = 'MiCuenta1795096000000';

  public async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE "codigos_recuperacion" ("id" SERIAL NOT NULL, "usuario_id" integer NOT NULL, "codigo_cifrado" character varying(100) NOT NULL, "expira_en" TIMESTAMP WITH TIME ZONE NOT NULL, "intentos" integer NOT NULL DEFAULT 0, "usado" boolean NOT NULL DEFAULT false, "creado_en" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "pk_codigos_recuperacion" PRIMARY KEY ("id"), CONSTRAINT "fk_codigos_recuperacion_usuario" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE)`);
    await q.query(`CREATE INDEX "ix_codigos_recuperacion_usuario" ON "codigos_recuperacion" ("usuario_id")`);
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE "codigos_recuperacion"`);
  }
}
