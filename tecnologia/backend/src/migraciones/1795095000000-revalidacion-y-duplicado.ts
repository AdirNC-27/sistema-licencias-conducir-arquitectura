import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Sprint 3 · RF25 (revalidación) y RF26 (duplicado), según el TUPA MPH:
 * - Revalidación II-B y II-C (PA6190A761): S/ 59.70, 10 días hábiles, sin examen de manejo.
 * - Duplicado (SE61904611): S/ 38.10, 5 días hábiles; no procede con la licencia retenida o suspendida.
 * El trámite puede terminar en RECHAZADA y el gestor verifica el estado de la licencia en el récord del conductor.
 */
const REQUISITOS: [string, string | null, number, string, string | null][] = [
  ['REVALIDACION', null, 1, 'Formulario con declaración jurada de no estar privado de conducir, con el número de tu licencia actual', 'DECLARACION_JURADA'],
  ['REVALIDACION', null, 2, 'Certificado médico de una clínica autorizada por el MTC, registrado en el SNC (vigencia de 6 meses)', 'CERTIFICADO_MEDICO'],
  ['REVALIDACION', null, 3, 'Dos fotografías tamaño carné a color', 'FOTOGRAFIA'],
  ['REVALIDACION', null, 4, 'Pago de S/ 59.70 en el SAT Huamanga', null],
  ['REVALIDACION', null, 5, 'Aprobar el examen de conocimientos (no se rinde el de manejo)', null],
  ['REVALIDACION', null, 6, 'No tener multas ni sanciones pendientes (récord del conductor)', null],
  ['DUPLICADO', null, 1, 'Declaración jurada de pérdida, robo o deterioro de la licencia', 'DECLARACION_JURADA'],
  ['DUPLICADO', null, 2, 'Pago de S/ 38.10 en el SAT Huamanga', null],
  ['DUPLICADO', null, 3, 'La licencia no debe estar retenida ni suspendida, y no debes tener multas pendientes', null],
];

const CONTENIDOS: [string, string, string, string, string][] = [
  ['REQUISITOS', 'POSTULANTE', '¿Cómo revalido mi licencia?',
    'En Inicio elige «Revalidación» y escribe el número de tu licencia actual. Adjunta la declaración jurada, el certificado médico registrado en el SNC y las fotos, paga S/ 59.70 en el SAT Huamanga y rinde el examen de conocimientos (no se rinde el de manejo). El plazo es de 10 días hábiles y no debes tener multas pendientes.',
    'revalidar, revalidación, renovar licencia, licencia vencida, por vencer, renovación'],
  ['REQUISITOS', 'POSTULANTE', '¿Cómo saco un duplicado de mi licencia?',
    'En Inicio elige «Duplicado», escribe el número de tu licencia y el motivo: pérdida, robo o deterioro. Adjunta la declaración jurada y paga S/ 38.10 en el SAT Huamanga. No hay exámenes y el plazo es de 5 días hábiles. No procede si la licencia está retenida o suspendida, o si tienes multas pendientes.',
    'duplicado, perdí mi licencia, me robaron la licencia, licencia deteriorada, pérdida, robo, deterioro'],
  ['TRAMITE', 'PERSONAL', '¿Qué verifico en una revalidación o un duplicado?',
    'En la revalidación verifica el certificado médico en el SNC y que no tenga multas pendientes. En el duplicado verifica en el récord del conductor que la licencia no esté retenida ni suspendida, y que no tenga multas pendientes. Si alguna sale no conforme, el supervisor puede rechazar el trámite indicando el motivo.',
    'revalidación, duplicado, licencia retenida, suspendida, verificar, rechazar trámite'],
];

export class RevalidacionYDuplicado1795095000000 implements MigrationInterface {
  name = 'RevalidacionYDuplicado1795095000000';

  public async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TYPE "public"."expedientes_etapa_enum" ADD VALUE IF NOT EXISTS 'RECHAZADA'`);
    await q.query(`ALTER TYPE "public"."verificaciones_tipo_enum" ADD VALUE IF NOT EXISTS 'ESTADO_LICENCIA'`);
    await q.query(`ALTER TABLE "expedientes" ADD "licencia_anterior" character varying(15)`);
    await q.query(`ALTER TABLE "expedientes" ADD "motivo_duplicado" character varying(12)`);
    await q.query(`ALTER TABLE "expedientes" ADD CONSTRAINT "ck_expedientes_motivo_duplicado" CHECK ("motivo_duplicado" IS NULL OR "motivo_duplicado" IN ('PERDIDA', 'ROBO', 'DETERIORO'))`);
    for (const [tramite, categoria, orden, descripcion, documento] of REQUISITOS) {
      await q.query(`INSERT INTO requisitos (tipo_tramite, categoria, orden, descripcion, codigo_documento) VALUES ($1, $2, $3, $4, $5)`, [tramite, categoria, orden, descripcion, documento]);
    }
    for (const [tema, audiencia, pregunta, respuesta, palabras] of CONTENIDOS) {
      await q.query(`INSERT INTO contenidos_asistente (tema, audiencia, pregunta, respuesta, palabras_clave) VALUES ($1, $2, $3, $4, $5)`, [tema, audiencia, pregunta, respuesta, palabras]);
    }
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(`DELETE FROM contenidos_asistente WHERE pregunta = ANY($1)`, [CONTENIDOS.map((c) => c[2])]);
    await q.query(`DELETE FROM requisitos WHERE tipo_tramite IN ('REVALIDACION', 'DUPLICADO')`);
    await q.query(`ALTER TABLE "expedientes" DROP CONSTRAINT "ck_expedientes_motivo_duplicado"`);
    await q.query(`ALTER TABLE "expedientes" DROP COLUMN "motivo_duplicado"`);
    await q.query(`ALTER TABLE "expedientes" DROP COLUMN "licencia_anterior"`);
    // PostgreSQL no permite quitar valores de un ENUM; RECHAZADA y ESTADO_LICENCIA quedan sin uso.
  }
}
