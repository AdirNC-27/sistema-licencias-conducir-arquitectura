#!/bin/sh
# Cambia la contraseña de una cuenta (por ejemplo, las de demostración que usan demo123).
# La clave se cifra con bcrypt dentro de PostgreSQL (pgcrypto), igual que lo hace la API.
# Uso (desde tecnologia/despliegue):  sh cambiar-clave.sh supervisor
#   pide la nueva clave sin mostrarla en pantalla ni guardarla en el historial.
set -eu
USUARIO="${1:?Indique la cuenta: gestor, evaluador, supervisor, admin o un DNI}"
printf 'Nueva clave para %s (mínimo 8 caracteres): ' "$USUARIO"
stty -echo; read -r CLAVE; stty echo; echo
[ "${#CLAVE}" -ge 8 ] || { echo "La clave debe tener al menos 8 caracteres" >&2; exit 1; }

docker compose -f docker-compose.prod.yml exec -T db psql -v ON_ERROR_STOP=1 -U licencias -d licencias \
  -v usuario="$USUARIO" -v clave="$CLAVE" <<'SQL'
CREATE EXTENSION IF NOT EXISTS pgcrypto;
UPDATE usuarios SET clave_cifrada = crypt(:'clave', gen_salt('bf', 10)) WHERE usuario = :'usuario';
SELECT CASE WHEN count(*) = 1 THEN 'Clave cambiada' ELSE 'No existe la cuenta' END AS resultado
FROM usuarios WHERE usuario = :'usuario';
SQL
