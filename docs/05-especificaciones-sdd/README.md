# Especificaciones SDD

Cada funcionalidad se escribió primero como especificación y después se programó (**SDD: Spec-Driven Development**). Cada especificación tiene la historia, los criterios de aceptación en formato Dado / Cuando / Entonces, las tareas técnicas, los endpoints y las pruebas que la comprueban.

## Cómo se trabajó cada funcionalidad

1. Escribir la especificación y sus criterios de aceptación.
2. Programar el dominio y probarlo con Jest.
3. Programar el caso de uso y probarlo con Jest.
4. Exponer el endpoint y documentarlo en Swagger.
5. Probar el endpoint con Supertest sobre PostgreSQL.
6. Hacer commit: GitHub Actions ejecuta las reglas de arquitectura y todas las pruebas.

## Especificaciones

| Código | Funcionalidad | Requisitos | Criterios |
|---|---|---|---|
| [SDD-01](sdd-01-identidad-y-acceso.md) | Identidad y acceso y cuentas del personal | RF01, RF16 | 8 |
| [SDD-02](sdd-02-registro-del-postulante.md) | Registro del postulante con DNI | RF03, RF04 | 3 |
| [SDD-03](sdd-03-requisitos-con-cache.md) | Requisitos del TUPA con caché | RF22 | 3 |
| [SDD-04](sdd-04-expediente-y-seguimiento.md) | Expediente, etapas y plazo | RF02, RF10, RF12, RF20 | 7 |
| [SDD-05](sdd-05-documentos.md) | Documentos del expediente | RF03, RF04, RF23 | 5 |
| [SDD-06](sdd-06-pagos.md) | Pago en el SAT | RF05, RF06 | 4 |
| [SDD-07](sdd-07-citas-y-cupos.md) | Citas y cupos de examen | RF07, RF21 | 5 |
| [SDD-08](sdd-08-evaluaciones.md) | Evaluaciones: 3 intentos y bloqueo | RF08, RF09, RF19 | 5 |
| [SDD-09](sdd-09-notificaciones.md) | Notificaciones y recordatorios | RF13 | 3 |
| [SDD-10](sdd-10-auditoria.md) | Auditoría de operaciones | RF17 | 3 |
| [SDD-11](sdd-11-verificaciones-oficiales.md) | Verificación en el SNC y en el récord de sanciones | RF24, RF27 | 6 |
| [SDD-12](sdd-12-revision-del-supervisor.md) | Revisión del supervisor y emisión | RF11, RF12 | 6 |
| [SDD-13](sdd-13-asistente-virtual.md) | Asistente virtual con la IA de orientación | RF14, RF15 | 11 |
| [SDD-14](sdd-14-revalidacion-y-duplicado.md) | Revalidación, duplicado y rechazo del trámite (sprint 3) | RF25, RF26 | 8 |
| [SDD-15](sdd-15-reportes.md) | Reportes del supervisor y del administrador (sprint 3) | RF18 | 6 |
| [SDD-16](sdd-16-mi-cuenta.md) | Mi cuenta y recuperación de la contraseña (sprint 3) | RF28 | 6 |

## Trazabilidad

La [matriz de trazabilidad](matriz-trazabilidad.md) relaciona cada uno de los 89 criterios con su regla o endpoint, las pruebas que lo comprueban y el resultado de la última ejecución. Se genera desde los reportes de las pruebas ([cómo](../../tecnologia/pruebas-calidad/trazabilidad/README.md)).

## Flujo que conectan

`Registro (SDD-02)` → `Expediente (SDD-04)` → `Documentos (SDD-05)` → `Pago (SDD-06)` → `Cita (SDD-07)` → `Evaluaciones (SDD-08)` → `Verificaciones (SDD-11)` → `Revisión y emisión (SDD-12)`, con `Notificaciones (SDD-09)` y `Auditoría (SDD-10)` en cada paso, y `Identidad (SDD-01)` protegiendo todo. El `Asistente (SDD-13)` acompaña al postulante en cualquier etapa. La `Revalidación y el duplicado (SDD-14)` reutilizan el mismo flujo con una ruta más corta, los `Reportes (SDD-15)` leen todo el flujo sin modificarlo, y `Mi cuenta (SDD-16)` deja a cada usuario mantener su contacto y su contraseña.
