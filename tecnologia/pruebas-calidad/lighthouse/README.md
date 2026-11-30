# Lighthouse del portal (EQ-03 y EQ-05)

Mide rendimiento, accesibilidad y buenas prácticas en modo móvil (la configuración por defecto de Lighthouse) sobre cuatro pantallas. Para las pantallas internas inicia sesión primero con la cuenta del rol y conserva la sesión durante la medición.

| Pantalla | Cuenta |
|---|---|
| Inicio de sesión | sin sesión |
| Inicio del postulante | `45892014` |
| Bandeja del gestor | `gestor` |
| Panel del supervisor | `supervisor` |

## Ejecutar

Con el sistema levantado (`docker compose up -d` en `tecnologia/`):

```bash
npm install
CHROME="C:/Program Files/Google/Chrome/Application/chrome.exe" PORTAL_URL=http://localhost:8080 node medir.mjs resultado
```

En PowerShell: `$env:CHROME="C:\Program Files\Google\Chrome\Application\chrome.exe"; node medir.mjs resultado`.

Deja un reporte HTML por pantalla y `resumen.json`. La última medición está en [`docs/06-validacion-calidad/evidencias/lighthouse`](../../../docs/06-validacion-calidad/evidencias/lighthouse/).
