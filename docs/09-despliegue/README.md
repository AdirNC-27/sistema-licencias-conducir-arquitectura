# Despliegue en producción

Guía para publicar el sistema en un servidor propio (VPS) con dominio, HTTPS, copia diaria de la base y monitoreo. Vale para cualquier proveedor que entregue una máquina Linux con IP pública (DigitalOcean, Contabo, Hetzner, AWS Lightsail, Azure, Oracle Cloud u otro). Decisión: [ADR-018](../01-analisis-de-sistema/07-decisiones-arquitectonicas.md). Diagrama: [despliegue en producción](../02-arquitectura-software/diagrama-de-despliegue.md#producción).

## Publicación actual

| Dato | Valor |
|---|---|
| URL | **https://licenciasclaseb.com** · Swagger en `/api/docs` · estado en `/api/health` |
| Fecha | 04/12/2026 |
| Servidor | Máquina virtual de **Azure for Students** `licencias-api`: región West US 2, tamaño Standard B2als_v2 (2 vCPU, 4 GB), Ubuntu 24.04 LTS, disco SSD estándar de 30 GB, 2 GB de swap |
| Dominio, DNS y CDN | **Cloudflare** (plan gratuito): registro del dominio, DNS y proxy con CDN; SSL en modo «Full (strict)» |
| Certificado del servidor | Let's Encrypt, obtenido y renovado por Caddy |
| Monitoreo | UptimeRobot sobre `/api/health` cada 5 minutos |
| Costo | Dominio: US$ 11.17 por un año (sin renovación automática). VM: US$ 0.0376 por hora, pagada con el crédito de estudiante |
| Evidencias | [`evidencias/`](evidencias): registro de la puesta en marcha y capturas del portal, Swagger y el DNS |

**Por qué este proveedor.** Azure for Students da 100 dólares de crédito sin tarjeta, suficiente para las dos semanas de operación que pide EQ-04. Cloudflare vende el dominio a precio de costo y con la misma cuenta da DNS, CDN y protección DDoS sin costo. La suscripción de estudiante solo permite crear recursos en cinco regiones (`chilecentral`, `westus2`, `brazilsouth`, `canadacentral`, `northcentralus`, directiva *Allowed resource deployment regions*); en Chile Central no había tamaños de 2 vCPU disponibles para la cuenta, por eso se usó West US 2.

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
sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab   # memoria extra para compilar las imágenes
sudo ufw allow OpenSSH && sudo ufw allow 80 && sudo ufw allow 443/tcp && sudo ufw allow 443/udp
sudo ufw enable
```

En Azure el cortafuegos es el grupo de seguridad de red de la VM: al crearla se abren solo los puertos 22, 80 y 443 y no hace falta `ufw`.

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

También se puede hacer desde el portal: cada usuario cambia su clave en **Mi cuenta** (RF28), y el administrador crea las cuentas reales del personal en **Usuarios y roles → Nueva cuenta del personal**, con una clave temporal que la persona cambia en su primer ingreso (RF16). Después se desactivan las cuentas de demostración que no se usen.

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

## Dominio, DNS y CDN con Cloudflare (ADR-011)

El orden importa: Caddy necesita llegar directo al servidor para obtener el certificado, y Cloudflare necesita ese certificado para el modo «Full (strict)».

1. Registrar el dominio en Cloudflare (*Domains → Register domains*) y desactivar la renovación automática si solo se usará durante la evaluación. Cloudflare queda como DNS del dominio.
2. *DNS → Records → Add record*: tipo **A**, nombre `@`, la IP pública del servidor y proxy **desactivado** (nube gris, «DNS only»).
3. Comprobar en el servidor que Caddy obtuvo el certificado:
   ```bash
   docker compose -f docker-compose.prod.yml logs caddy | grep -i "certificate obtained"
   curl -s https://DOMINIO/api/health
   ```
4. *SSL/TLS → Overview → Configure*: modo **Full (strict)**. Cloudflare cifra hasta el servidor y valida su certificado.
5. Editar el registro A y pasarlo a **Proxied** (nube naranja). Desde ese momento el dominio resuelve a direcciones de Cloudflare, los archivos estáticos se sirven desde su caché y la IP del servidor no aparece en el DNS.
6. Comprobar:
   ```bash
   curl -sI https://DOMINIO | grep -i -E "^server|cf-ray"   # server: cloudflare y cf-ray
   ```

El certificado de Let's Encrypt dura 90 días, más que el periodo de evaluación. Si el sistema sigue publicado y la renovación falla con el proxy activo, se pasa el registro a gris unos minutos, se reinicia Caddy y se vuelve a naranja.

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
| Proxy de Cloudflare con SSL «Full (strict)» | El DNS no expone la IP del servidor; protección DDoS y cifrado validado hasta el origen |
| Secretos fuera de Git y de las imágenes | `.env` con permisos 600 |
| Claves de demostración cambiadas | `cambiar-clave.sh` |
| Copia diaria y restauración probada | `respaldo.sh`, `restaurar.sh` |

## Al terminar la evaluación

Para dejar de consumir crédito se elimina todo junto: en el portal de Azure, *Grupos de recursos → `licencias` → Eliminar grupo de recursos* (VM, disco, IP pública, red y grupo de seguridad). Antes se descarga la última copia de `respaldos/` con `scp` si se quiere conservar los datos. En Cloudflare se borra el registro A; el dominio vence solo al año porque no tiene renovación automática.
