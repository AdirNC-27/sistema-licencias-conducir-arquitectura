# SDD-15 · Reportes del supervisor y del administrador

| Requisitos | Relación con la arquitectura | Estado |
|---|---|---|
| RF18 | DA03, DA09 · ADR-017 | Implementado (sprint 3) |

## Historia

Como **supervisor** o **administrador** quiero ver, para un periodo, cuántas solicitudes llegaron por tipo, categoría y etapa, cuánto se recaudó, cómo se ocuparon los cupos y cómo les fue a los postulantes en los exámenes, y descargarlo para la Subgerencia (HU27).

## Criterios de aceptación

| # | Escenario | Dado | Cuando | Entonces |
|---|---|---|---|---|
| CA1 | Indicadores | hay trámites, pagos, citas y exámenes en el periodo | el supervisor consulta el reporte | ve totales por tipo, categoría y etapa, emitidas, rechazadas, recaudado verificado, ocupación de cupos y aprobación al primer intento |
| CA2 | Periodo por defecto | no se indican fechas | se consulta el reporte | se usan los últimos 30 días hasta hoy |
| CA3 | Periodo inválido | la fecha «desde» es posterior a «hasta», no existe o el periodo pasa de 366 días | se consulta el reporte | recibe 422 sin consultar la base de datos; con otro formato de fecha, 400 |
| CA4 | Descarga | el reporte tiene datos | se descarga en CSV | el archivo usa punto y coma, BOM UTF-8 y el periodo en el nombre, para abrirlo en Excel |
| CA5 | Acceso y privacidad | un postulante, gestor o evaluador | pide el reporte | recibe 403; el reporte no incluye nombres ni DNI |
| CA6 | Sin datos | el periodo no tiene movimientos | se consulta el reporte | responde ceros, no un error |

## Tareas técnicas

- [x] Módulo `reportes`: dominio puro (`resolverPeriodo`, `armarReporte`, `reporteCsv`) probado con Jest
- [x] Modelo de lectura `LecturaReportesSql` con consultas de solo lectura y agregadas (ADR-017)
- [x] Fechas en la zona horaria de Huamanga (`America/Lima`) para que un pago de las 8 p. m. caiga en su día
- [x] Portal: pantalla «Reportes» para el supervisor y el administrador, con descarga del CSV

## Endpoints (Swagger: `/api/docs`)

| Método | Ruta | Rol |
|---|---|---|
| GET | `/api/reportes/resumen?desde=&hasta=` | SUPERVISOR, ADMINISTRADOR |
| GET | `/api/reportes/resumen.csv?desde=&hasta=` | SUPERVISOR, ADMINISTRADOR |

## Pruebas que lo comprueban

- `modulos/reportes/__tests__/reportes.spec.ts`
- `test/flujo-tramite.e2e-spec.ts` y `test/matriz-roles.e2e-spec.ts`
- Vitest: `paginas/compartido/__tests__/reportes.test.tsx`
- Playwright: `e2e/flujo-tramite.spec.ts` (el supervisor ve el rechazo en el reporte)
