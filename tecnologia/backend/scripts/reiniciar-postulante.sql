-- Borra la cuenta de un postulante y todo su trámite para volver a registrarlo (solo entorno de prueba).
-- La auditoría NO se borra: es un registro histórico de solo lectura (EQ-07).
-- Uso: psql -v dni=71798216 -f reiniciar-postulante.sql
-- Con Docker (desde tecnologia/, en PowerShell):
--   Get-Content backend\scripts\reiniciar-postulante.sql | docker exec -i licencias-db psql -U licencias -d licencias -v dni=71798216
\set ON_ERROR_STOP on
BEGIN;
CREATE TEMP TABLE p AS SELECT id FROM postulantes WHERE dni = :'dni';
CREATE TEMP TABLE e AS SELECT id FROM expedientes WHERE postulante_id IN (SELECT id FROM p);
-- devuelve los cupos de sus citas
UPDATE cupos u SET ocupados = u.ocupados - x.n
  FROM (SELECT cupo_id, count(*) n FROM citas WHERE expediente_id IN (SELECT id FROM e) GROUP BY cupo_id) x
  WHERE u.id = x.cupo_id;
DELETE FROM citas WHERE expediente_id IN (SELECT id FROM e);
DELETE FROM documentos WHERE expediente_id IN (SELECT id FROM e);
DELETE FROM pagos WHERE expediente_id IN (SELECT id FROM e);
DELETE FROM evaluaciones WHERE expediente_id IN (SELECT id FROM e);
DELETE FROM verificaciones_oficiales WHERE expediente_id IN (SELECT id FROM e);
DELETE FROM observaciones_expediente WHERE expediente_id IN (SELECT id FROM e);
DELETE FROM licencias_emitidas WHERE expediente_id IN (SELECT id FROM e);
DELETE FROM expedientes WHERE id IN (SELECT id FROM e);
DELETE FROM notificaciones WHERE postulante_id IN (SELECT id FROM p);
DELETE FROM consultas_asistente WHERE postulante_id IN (SELECT id FROM p);
DELETE FROM usuarios WHERE postulante_id IN (SELECT id FROM p);
DELETE FROM postulantes WHERE id IN (SELECT id FROM p);
SELECT (SELECT count(*) FROM p) AS postulantes_borrados, (SELECT count(*) FROM e) AS expedientes_borrados;
COMMIT;
