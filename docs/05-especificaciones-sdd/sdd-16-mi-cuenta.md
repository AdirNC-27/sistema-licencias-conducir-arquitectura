# SDD-16 · Mi cuenta y recuperación de la contraseña

| Requisitos | Relación con la arquitectura | Estado |
|---|---|---|
| RF28 | DA02, DA09 · ADR-004, ADR-013 | Implementado (sprint 3) |

## Historia

Como **postulante** o **personal de la MPH** quiero ver mis datos, actualizar mi correo y celular, y cambiar o recuperar mi contraseña sin acudir al MAC (HU33).

## Criterios de aceptación

| # | Escenario | Dado | Cuando | Entonces |
|---|---|---|---|---|
| CA1 | Datos de identidad | un postulante con sesión | abre «Mi cuenta» | ve nombres, apellidos y DNI de RENIEC sin poder editarlos |
| CA2 | Contacto | un postulante | guarda un correo y un celular válidos | quedan actualizados y la operación se audita; un celular que no empieza con 9 o un campo extra (por ejemplo, `nombres`) responde 400 |
| CA3 | Cambiar contraseña | cualquier usuario | escribe su contraseña actual y una nueva de 8 caracteres o más | la nueva sirve para entrar y la anterior ya no; con la actual errada responde 422; la clave nunca se guarda en la auditoría |
| CA4 | Pedir código | cualquiera | pide recuperar con un DNI | la respuesta es la misma exista o no la cuenta; solo los postulantes activos reciben un código de 6 dígitos por correo, cifrado en la base y con 1 minuto entre envíos |
| CA5 | Usar el código | un postulante con el código | lo escribe con su nueva contraseña antes de 15 minutos | la contraseña cambia, el código no se puede reutilizar y le llega un aviso; tras 5 intentos errados el código deja de servir |
| CA6 | Personal | un gestor u otro rol del personal | olvida su contraseña | la restablece el administrador (`cambiar-clave.sh`); no recibe códigos por correo |

## Tareas técnicas

- [x] Módulo `cuenta` con dominio (`CodigoRecuperacion`), casos de uso `MiCuentaUseCase` y `RecuperarClaveUseCase`, y repositorio TypeORM
- [x] Tabla `codigos_recuperacion` (migración `MiCuenta1795096000000`)
- [x] Eventos `cuenta.codigo-recuperacion` y `cuenta.clave-cambiada`: el módulo de notificaciones envía el correo (Observer)
- [x] Portal: «Mi cuenta» desde la tarjeta del usuario, «¿Olvidaste tu contraseña?» en el login y contraseñas con botón para mostrarlas y campo para repetirlas

## Endpoints (Swagger: `/api/docs`)

| Método | Ruta | Rol |
|---|---|---|
| GET | `/api/cuenta` | Cualquier usuario autenticado |
| PATCH | `/api/cuenta/contacto` | POSTULANTE |
| PATCH | `/api/cuenta/clave` | Cualquier usuario autenticado |
| POST | `/api/auth/recuperacion` | Público |
| POST | `/api/auth/recuperacion/confirmar` | Público |

## Pruebas que lo comprueban

- `modulos/cuenta/__tests__/cuenta.spec.ts` y `controlador.spec.ts`
- `modulos/notificaciones/__tests__/notificaciones.spec.ts`
- `test/cuenta.e2e-spec.ts` y `test/matriz-roles.e2e-spec.ts`
- Vitest: `paginas/compartido/__tests__/mi-cuenta.test.tsx` y `paginas/publico/__tests__/recuperar.test.tsx`
