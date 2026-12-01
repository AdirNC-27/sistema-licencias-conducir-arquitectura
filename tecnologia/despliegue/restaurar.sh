#!/bin/sh
# Restaura una copia de respaldos/ (EQ-04: restauración en menos de 30 minutos; medida: 2.3 s con 30 000 expedientes).
# Uso (desde tecnologia/despliegue):  sh restaurar.sh respaldos/licencias-20261202-0800.dump
set -eu
ARCHIVO="${1:?Indique el archivo .dump a restaurar}"
[ -f "$ARCHIVO" ] || { echo "No existe $ARCHIVO" >&2; exit 1; }
COMPOSE="docker compose -f docker-compose.prod.yml"

echo "Se detiene la API para que nadie escriba durante la restauración..."
$COMPOSE stop api
$COMPOSE exec -T db pg_restore --clean --if-exists --no-owner -U licencias -d licencias < "$ARCHIVO"
$COMPOSE start api
echo "Restaurado $ARCHIVO. Compruebe: curl -s https://\$DOMINIO/api/health"
