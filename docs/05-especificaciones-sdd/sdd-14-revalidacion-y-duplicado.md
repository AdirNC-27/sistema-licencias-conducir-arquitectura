# SDD-14 · Revalidación, duplicado y rechazo del trámite

| Requisitos | Relación con la arquitectura | Estado |
|---|---|---|
| RF25, RF26 | DA03, DA04 · ADR-002, ADR-006 | Implementado (sprint 3) |

## Historia

Como **postulante** con licencia clase B quiero revalidarla cuando vence o pedir un duplicado si la perdí, me la robaron o se deterioró, siguiendo el mismo portal y con la tasa y el plazo del TUPA. Como **supervisor** quiero rechazar el trámite cuando una verificación oficial sale no conforme, por ejemplo con la licencia retenida.

Datos del TUPA de la MPH Huamanga: revalidación PA6190A761 (S/ 59.70, 10 días hábiles, sin examen de manejo) y duplicado SE61904611 (S/ 38.10, 5 días hábiles, sin exámenes; no procede con la licencia retenida o suspendida ni con multas pendientes).

## Criterios de aceptación

| # | Escenario | Dado | Cuando | Entonces |
|---|---|---|---|---|
| CA1 | Datos de la solicitud | el postulante elige revalidación o duplicado | no indica el número de su licencia o, en el duplicado, el motivo | recibe 422 con el dato que falta; con datos válidos se crea con la licencia en mayúsculas |
| CA2 | Ruta propia | se creó una revalidación o un duplicado | el expediente avanza | la revalidación no pasa por el examen de manejo y el duplicado no pasa por ningún examen |
| CA3 | Tasa y plazo | el trámite está en PAGO | el postulante registra un monto distinto de la tasa | recibe 422; la revalidación cobra S/ 59.70 y el duplicado S/ 38.10, con plazos de 10 y 5 días hábiles |
| CA4 | Documentos | el trámite está en DOCUMENTOS | el postulante revisa los requisitos | la revalidación pide declaración, certificado médico y fotos; el duplicado, solo la declaración jurada |
| CA5 | Verificaciones | el trámite llegó a EMISION | el gestor verifica en los portales oficiales | la revalidación exige certificado médico y multas; el duplicado, el estado de la licencia y las multas |
| CA6 | Rechazo | una verificación oficial está no conforme | el supervisor rechaza con un motivo de 10 caracteres o más | el trámite queda RECHAZADA; sin verificación no conforme responde 422 y fuera de EMISION, 409 |
| CA7 | Aviso y auditoría | el supervisor rechazó el trámite | se procesa el evento | el postulante recibe el aviso con el motivo y queda RECHAZAR_TRAMITE en la auditoría |
| CA8 | Trámite nuevo | el último trámite está EMITIDA o RECHAZADA | el postulante inicia otro | se permite, porque ninguno sigue en curso |

## Tareas técnicas

- [x] `RUTA_DEL_TRAMITE` y `siguienteEtapa(etapa, tipo)`: cada tipo recorre sus propias etapas
- [x] `validarSolicitud()`: número de licencia (6 a 15 caracteres) y motivo del duplicado
- [x] `tasaDelTramite()` y `PLAZO_POR_TRAMITE` en el dominio compartido; los usan pagos, requisitos y pendientes
- [x] Documentos y verificaciones obligatorias según el tipo; nueva verificación `ESTADO_LICENCIA`
- [x] Etapa final `RECHAZADA`, `motivoDeRechazo()` y el caso de uso `RechazarTramiteUseCase`
- [x] Migración `RevalidacionYDuplicado1795095000000`: columnas, valores de los ENUM, requisitos y contenido del asistente
- [x] Portal: elegir el trámite en Inicio, ruta y plazo del expediente, tasa por tipo y botón «Rechazar trámite»

## Endpoints (Swagger: `/api/docs`)

| Método | Ruta | Rol |
|---|---|---|
| POST | `/api/expedientes` (con `licenciaAnterior` y `motivoDuplicado`) | POSTULANTE |
| GET | `/api/requisitos?tramite=REVALIDACION` o `DUPLICADO` | Pública |
| PATCH | `/api/expedientes/{id}/rechazo` | SUPERVISOR |

## Pruebas que lo comprueban

- `modulos/expedientes/__tests__/revalidacion-y-duplicado.spec.ts`, `revision.spec.ts`, `pagos.spec.ts`, `documentos.spec.ts`
- `test/flujo-tramite.e2e-spec.ts` (duplicado rechazado y revalidación hasta la cita)
- Playwright: `e2e/flujo-tramite.spec.ts` (duplicado desde el portal, rechazo del supervisor)
