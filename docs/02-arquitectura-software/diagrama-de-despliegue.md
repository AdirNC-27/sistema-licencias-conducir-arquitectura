# Diagrama de despliegue

## Objetivo

Mostrar dónde se ejecuta cada contenedor del sistema, cómo se comunican y qué puertos expone. Hay dos entornos con las mismas imágenes: el **local con Docker** del Sprint 2 (ADR-010) y el de **producción** en un servidor con dominio y HTTPS del Sprint 3 (ADR-018).

## Local

![Diagrama de despliegue local](../../img/despliegue-local.png)

Fuente editable: [`img/fuentes/despliegue-local.drawio`](../../img/fuentes/despliegue-local.drawio).

## Elementos

| Elemento | Tipo | Qué hace | Puerto en el equipo |
|---|---|---|---|
| Equipo de desarrollo | Nodo (máquina física) | Windows 11 con Docker Desktop (WSL 2) | — |
| Navegador web | Cliente | Carga el portal y llama a la API | — |
| `licencias-portal` | Contenedor `nginx:1.27-alpine` | Sirve el portal React ya compilado. Devuelve `index.html` en las rutas del portal y guarda en caché los archivos de `/assets` | 8080 → 80 |
| `licencias-api` | Contenedor `node:24-alpine` | Monolito modular NestJS: API REST y Swagger. Ejecuta las migraciones al iniciar y se reinicia solo si el proceso cae (EQ-04) | 3000 → 3000 |
| `licencias-db` | Contenedor `postgres:16-alpine` | Base de datos única del sistema (ADR-005) | 5433 → 5432 |
| `datos-postgres` | Volumen | Conserva los datos aunque se eliminen los contenedores | — |
| API Perú y servidor SMTP | Servicios externos | Validación del DNI y envío de avisos | — |
| GitHub Actions y GHCR | Integración y entrega continua | En cada push construye las mismas imágenes y comprueba que inician; en `main` publica la imagen de la API en `ghcr.io` | — |

## Comunicación

| Origen | Destino | Dirección | Protocolo |
|---|---|---|---|
| Navegador | Portal | `http://localhost:8080` | HTTP |
| Navegador | API | `http://localhost:3000/api` | HTTP · JSON · JWT |
| API | PostgreSQL | `db:5432` (nombre del servicio en la red de Compose) | SQL · TypeORM |
| API | API Perú | `https://apiperu.dev/api` | HTTPS |
| API | Correo | Servidor SMTP configurado | SMTP |

El navegador llama a la API desde el equipo, por eso el portal usa `localhost:3000`. Dentro de la red de Compose, la API llega a la base por el nombre del servicio, `db`. Usar `localhost` ahí apuntaría al propio contenedor de la API.

## Decisiones

| Decisión | Motivo |
|---|---|
| Imágenes en dos etapas | La imagen final no lleva el código TypeScript ni las dependencias de desarrollo: es más liviana y expone menos |
| Migraciones al iniciar la API | El entorno queda listo con `docker compose up`, sin ejecutar scripts SQL a mano |
| PostgreSQL en el puerto 5433 del equipo | Deja libre el 5432 para un PostgreSQL instalado localmente |
| Credenciales de laboratorio en el compose y tokens reales en `.env.docker` | El entorno funciona sin preparación previa y ningún secreto real llega a Git ni a la imagen |
| Nginx para el portal | Sirve archivos estáticos con caché y compresión sin necesitar Node.js en ejecución |

## Ejecutar

Ver [tecnologia/README.md → Docker](../../tecnologia/README.md#docker).

## Producción

![Diagrama de despliegue en producción](../../img/despliegue-produccion.png)

Fuente editable: [`img/fuentes/despliegue-produccion.html`](../../img/fuentes/despliegue-produccion.html).

| Elemento | Tipo | Qué hace | Puerto publicado |
|---|---|---|---|
| Servidor virtual (VPS) | Nodo | Ubuntu 24.04 con Docker Engine; cortafuegos con 22, 80 y 443 | — |
| `licencias-caddy` | Contenedor `caddy:2.8-alpine` | Proxy inverso: `/api/*` a la API y el resto al portal. Certificado de Let's Encrypt renovado solo, HSTS y encabezados de seguridad | 80 y 443 |
| `licencias-portal` | Contenedor `nginx:1.27-alpine` | Portal compilado con `VITE_API_URL=/api` | — |
| `licencias-api` | Contenedor `node:24-alpine` | Monolito NestJS, CORS solo para el dominio | — |
| `licencias-db` | Contenedor `postgres:16-alpine` | Base de datos con clave propia | — |
| `licencias-respaldo` | Contenedor `postgres:16-alpine` | `pg_dump` diario y limpieza de copias de más de 14 días (EQ-04) | — |
| UptimeRobot | Servicio externo | Consulta `/api/health` cada 5 minutos y avisa por correo (EQ-04) | — |

Diferencias con el entorno local: solo Caddy publica puertos, los secretos están en `despliegue/.env` (fuera de Git), el portal y la API comparten el dominio y la base tiene copia diaria. Pasos: [guía de despliegue](../09-despliegue/README.md).
