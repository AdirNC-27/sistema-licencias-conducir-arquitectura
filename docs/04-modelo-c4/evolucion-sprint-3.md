# Evolución del modelo C4 en el Sprint 3

Los diagramas de nivel 1, 2 y 3 se mantienen como se aprobaron. En el Sprint 3 no cambió ningún contenedor ni ninguna relación externa; solo se agregaron componentes dentro de la API Licencias, con las mismas reglas de dependencia (`npm run arquitectura`: 0 violaciones en 174 módulos de código).

| Componente nuevo | Qué hace | Dónde encaja en el nivel 3 | Requisito | Decisión |
|---|---|---|---|---|
| Reportes | Indicadores del trámite por periodo y exportación a CSV, con un modelo de lectura en SQL | Junto a Administración; solo lee | RF18 | ADR-017 |
| Mi cuenta | Datos propios, contacto, cambio de contraseña y recuperación con código por correo | Usa Identidad y Postulantes; avisa a Notificaciones por eventos | RF28 | ADR-019 |
| Cuentas del personal | Alta con clave temporal, restablecimiento y desactivación | Dentro de Identidad y acceso | RF16 | ADR-019 |

El despliegue en producción (Azure + Cloudflare) está en el [diagrama de despliegue](../02-arquitectura-software/diagrama-de-despliegue.md) y en ADR-018.
