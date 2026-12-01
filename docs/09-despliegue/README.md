# Despliegue en producción

Guía para publicar el sistema en un servidor propio (VPS) con dominio, HTTPS, copia diaria de la base y monitoreo. Vale para cualquier proveedor que entregue una máquina Linux con IP pública (DigitalOcean, Contabo, Hetzner, AWS Lightsail, Azure, Oracle Cloud u otro). Decisión: [ADR-018](../01-analisis-de-sistema/07-decisiones-arquitectonicas.md). Diagrama: [despliegue en producción](../02-arquitectura-software/diagrama-de-despliegue.md#producción).

## Qué se despliega

| Servicio | Imagen | Función | Puerto publicado |
|---|---|---|---|
| `caddy` | `caddy:2.8-alpine` | Proxy inverso, HTTPS con Let's Encrypt, encabezados de seguridad | 80 y 443 |
| `portal` | `frontend/Dockerfile` | Portal React servido con Nginx; llama a la API en `/api` del mismo dominio | ninguno |
| `api` | `backend/Dockerfile` | Monolito NestJS; ejecuta las migraciones al iniciar | ninguno |
| `db` | `postgres:16-alpine` | Base de datos con clave propia | ninguno |
| `respaldo` | `postgres:16-alpine` | `pg_dump` diario a las 03:00 (hora de Huamanga), conserva 14 días | ninguno |

Archivos: [`tecnologia/despliegue/`](../../tecnologia/despliegue) (`docker-compose.prod.yml`, `Caddyfile`, `.env.produccion.ejemplo`, `respaldo.sh`, `restaurar.sh`, `cambiar-clave.sh`).

## Requisitos

| Recurso | Mínimo |
|---|---|
| Servidor | Ubuntu 24.04 LTS, 2 vCPU, 4 GB de RAM, 40 GB de disco (compilar las imágenes en 2 GB es posible pero lento) |
| Dominio | Un registro **A** que apunte a la IP pública del servidor (por ejemplo, `licencias.midominio.pe`) |
| Cuentas | Token de API Perú, clave de Brevo (o SMTP), clave de Gemini y una cuenta gratuita de UptimeRobot |

## Pasos

### 1. Preparar el servidor

```bash
sudo apt update && sudo apt -y upgrade
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER          # cerrar sesión y volver a entrar
sudo ufw allow OpenSSH && sudo ufw allow 80 && sudo ufw allow 443/tcp && sudo ufw allow 443/udp
sudo ufw enable
```

### 2. Descargar el código

```bash
git clone https://github.com/AdirNC-27/sistema-licencias-conducir-arquitectura.git
cd sistema-licencias-conducir-arquitectura/tecnologia/despliegue
```

### 3. Configurar los secretos

```bash
cp .env.produccion.ejemplo .env
openssl rand -base64 48               # copiar el resultado en DB_CLAVE
openssl rand -base64 48               # otro valor distinto para JWT_SECRETO
nano .env                             # DOMINIO, CORREO_ACME y los tokens
chmod 600 .env
```

`.env` no se sube a Git (`.gitignore`) y no entra en las imágenes. No se muestra en pantalla durante la exposición.

### 4. Levantar el sistema

```bash
docker compose -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.prod.yml ps          # todos en running; api y portal healthy
docker compose -f docker-compose.prod.yml logs -f api # migraciones y "Nest application successfully started"
```

Caddy obtiene el certificado en el primer acceso (requiere que el DNS ya apunte al servidor y que los puertos 80 y 443 estén abiertos).

### 5. Comprobar

| Comprobación | Resultado esperado |
|---|---|
| `curl -I http://DOMINIO` | `308` hacia `https://` |
| `curl -s https://DOMINIO/api/health` | `{"status":"ok","info":{"postgresql":{"status":"up"}}, ...}` |
| `https://DOMINIO` | Portal con candado; iniciar sesión con una cuenta |
| `https://DOMINIO/api/docs` | Swagger |
| `curl -I https://DOMINIO` | `strict-transport-security`, `x-frame-options: DENY`, sin `server` |
| Puertos 3000 y 5432 desde fuera | Cerrados (solo responde Caddy) |

### 6. Cambiar las contraseñas de demostración

Las migraciones crean las cuentas de demostración con la clave `demo123`. En producción se cambian todas:

```bash
for cuenta in gestor evaluador supervisor admin 45892014 70123456; do sh cambiar-clave.sh $cuenta; done
```

El script pide la clave sin mostrarla y la cifra con bcrypt dentro de PostgreSQL, igual que la API.

### 7. Monitoreo con UptimeRobot (EQ-04)

1. En UptimeRobot: *Add New Monitor* → tipo **HTTP(s) - Keyword**.
2. URL: `https://DOMINIO/api/health`, palabra clave `"ok"`, intervalo de 5 minutos.
3. Alerta por correo al responsable. Medida de EQ-04: 99 % de disponibilidad en horario de atención durante 2 semanas; el reporte de UptimeRobot se guarda como evidencia.

### 8. Respaldos y restauración (EQ-04)

```bash
ls -lh respaldos/                                     # una copia por día
docker compose -f docker-compose.prod.yml logs respaldo
sh restaurar.sh respaldos/licencias-AAAAMMDD-0800.dump
```

Se recomienda copiar `respaldos/` fuera del servidor una vez por semana (por ejemplo, `scp` a otro equipo). La restauración se midió en 2.3 s con 30 000 expedientes ([evidencia](../06-validacion-calidad/evidencias/eq04-disponibilidad/README.md)).

## Actualizar a una nueva versión

Solo desde `main`, con la integración continua en verde:

```bash
cd sistema-licencias-conducir-arquitectura && git pull
cd tecnologia/despliegue && docker compose -f docker-compose.prod.yml up -d --build
```

Las migraciones nuevas se aplican solas al reiniciar la API. Antes de una versión con migraciones se hace una copia manual: `docker compose -f docker-compose.prod.yml restart respaldo` (si ese día ya hay copia, ejecutar `docker compose -f docker-compose.prod.yml exec respaldo pg_dump -Fc -f /respaldos/manual.dump`).

**Volver atrás:** `git checkout <commit anterior>`, `up -d --build` y, si la migración cambió datos, `restaurar.sh` con la copia previa.

## Seguridad aplicada

| Medida | Dónde |
|---|---|
| HTTPS obligatorio con HSTS | `Caddyfile` |
| Solo 80/443 abiertos; API y base sin puertos publicados | `docker-compose.prod.yml` y `ufw` |
| CORS limitado al dominio | `CORS_ORIGENES=https://DOMINIO` |
| Secretos fuera de Git y de las imágenes | `.env` con permisos 600 |
| Claves de demostración cambiadas | `cambiar-clave.sh` |
| Copia diaria y restauración probada | `respaldo.sh`, `restaurar.sh` |
