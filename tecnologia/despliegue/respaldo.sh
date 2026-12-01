#!/bin/sh
# Copia diaria de PostgreSQL (EQ-04). Corre en el contenedor "respaldo" del compose de producción.
# Formato personalizado de pg_dump (-Fc): comprimido y se restaura con pg_restore (ver restaurar.sh).
set -eu
DIAS="${DIAS_RESPALDO:-14}"

respaldar() {
  archivo="/respaldos/licencias-$(date -u +%Y%m%d-%H%M).dump"
  if pg_dump -Fc -f "$archivo.tmp"; then
    mv "$archivo.tmp" "$archivo"
    echo "$(date -u +%FT%TZ) respaldo listo: $archivo ($(du -h "$archivo" | cut -f1))"
  else
    rm -f "$archivo.tmp"
    echo "$(date -u +%FT%TZ) ERROR: pg_dump falló" >&2
  fi
  find /respaldos -name 'licencias-*.dump' -mtime +"$DIAS" -delete
}

# Al iniciar, si hoy todavía no hay copia, se hace una
ls /respaldos/licencias-"$(date -u +%Y%m%d)"-*.dump >/dev/null 2>&1 || respaldar

while :; do
  if [ "$(date -u +%H%M)" = "0800" ]; then
    respaldar
    sleep 60
  fi
  sleep 30
done
