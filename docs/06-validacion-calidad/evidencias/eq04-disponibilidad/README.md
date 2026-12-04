# EQ-04 · Disponibilidad y recuperación

**Medida comprometida:** 99 % o más de disponibilidad en horario de atención durante 2 semanas de monitoreo; reinicio automático en 2 minutos o menos; restauración completa en 30 minutos o menos, con una pérdida máxima de 24 horas de datos.

Las 2 semanas de monitoreo y el reinicio en el servidor necesitan el sistema desplegado, por eso esas mediciones quedan para el **Sprint 3**. Lo que no depende del despliegue ya está medido.

**Sprint 3:** el sistema se publicó el 04/12/2026 en https://licenciasclaseb.com ([despliegue](../../../09-despliegue/README.md#publicación-actual)). Desde esa fecha corren el monitoreo de UptimeRobot y la copia diaria en el servidor.

## Estado por medida

| Medida | Meta | Estado | Evidencia |
|---|---|---|---|
| Restauración completa de la base de datos | ≤ 30 min | **Medido (26/11): 2.3 s** con 30 000 expedientes (138 MB); las 17 tablas con las mismas filas y la API funcionando sobre la copia. **En producción (04/12): 11.8 s** con `restaurar.sh` sobre la copia del día (64 KB): 10.3 s para detener la API y el resto para `pg_restore`; `/api/health` respondió `ok` | [restauracion-base-de-datos.txt](restauracion-base-de-datos.txt) · [producción](produccion-04-12-2026.txt) |
| Pérdida máxima de datos | ≤ 24 h | Configurado: contenedor `respaldo` con `pg_dump` diario a las 03:00 y 14 días de copias ([despliegue](../../../../tecnologia/despliegue/docker-compose.prod.yml)); probado el 30/11 con la base de desarrollo | Al desplegar: lista de `respaldos/` después de 2 días |
| Reinicio automático | ≤ 2 min | Configurado: `restart: unless-stopped` en los 3 contenedores y `HEALTHCHECK` sobre `/api/health` ([docker-compose.yml](../../../../tecnologia/docker-compose.yml), [Dockerfile](../../../../tecnologia/backend/Dockerfile)). **Medido en producción (04/12): 12.4 s** desde `docker compose restart api` hasta que `/api/health` responde por HTTPS (10.3 s son el apagado ordenado de la API) | [produccion-04-12-2026.txt](produccion-04-12-2026.txt) |
| Disponibilidad en horario de atención | ≥ 99 % en 2 semanas | `/api/health` listo: responde el estado de la API y de PostgreSQL (`@nestjs/terminus`) | UptimeRobot sobre https://licenciasclaseb.com/api/health cada 5 minutos desde el 04/12; el reporte de 2 semanas se captura el 18/12 |

## Prueba de restauración

Script: [`tecnologia/postgres/respaldo/probar-restauracion.sh`](../../../../tecnologia/postgres/respaldo/probar-restauracion.sh).

1. Saca el respaldo con `pg_dump` en formato personalizado.
2. **Comprueba que el respaldo se puede leer antes de usarlo.**
3. Lo restaura en una base nueva (`<base>_restaurada`), así nunca toca la original.
4. Compara las filas de todas las tablas y falla si hay una diferencia o si se pasa de 30 minutos.

Después se levantó la API apuntando a la copia: `/api/health` respondió `up`, un postulante inició sesión y vio su expediente.

| Paso | Tiempo |
|---|---|
| Respaldo (`pg_dump -Fc`, 12 MB) | 1.3 s |
| Restauración (`pg_restore`, 2 procesos) | 2.3 s |

Entorno: PostgreSQL 16, contenedor Linux con 2 vCPU y 7 GB de RAM, con el mismo volumen de datos que la prueba de carga ([k6](../k6/README.md)).

**Lo que encontró la prueba:** en el primer intento la base restaurada quedó a nombre del administrador de PostgreSQL y la API no pudo usarla (`permission denied for schema public`). El script ahora restaura a nombre del usuario de la API (`DUENO=licencias`). También se agregó la verificación del respaldo antes de restaurar: si `pg_dump` falla, el script se detiene y no se continúa con un respaldo vacío.

## Uso en el servidor

En producción la copia diaria la hace el contenedor `respaldo` y la restauración, `tecnologia/despliegue/restaurar.sh` ([guía](../../../09-despliegue/README.md#8-respaldos-y-restauración-eq-04)). Para repetir la medición completa:

```bash
DUENO=licencias ./probar-restauracion.sh licencias /var/respaldos
```
