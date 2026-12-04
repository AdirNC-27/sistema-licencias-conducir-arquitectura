# SDD-01 · Identidad y acceso

| Requisitos | Relación con la arquitectura | Estado |
|---|---|---|
| RF01, RF16 | DA01 · ADR-004 · EQ-01 | Implementado (sprint 2); cuentas del personal en el sprint 3 |

## Historia

Como **usuario del sistema** quiero iniciar sesión con un solo formulario para entrar al panel de mi rol, sin elegir el rol yo mismo.

## Criterios de aceptación

| # | Escenario | Dado | Cuando | Entonces |
|---|---|---|---|---|
| CA1 | Inicio de sesión correcto | existe la cuenta `gestor` con clave `demo123` | envía `POST /api/auth/login` | recibe 200 con un token JWT que incluye el rol GESTOR |
| CA2 | Clave incorrecta | la cuenta existe | envía una clave distinta | recibe 401 y ningún token |
| CA3 | Rol sin permiso | un evaluador tiene un token válido | llama a `PATCH /api/expedientes/{id}/emision` | recibe 403 y no cambia nada |
| CA4 | Sin token | no envía el encabezado Authorization | llama a un endpoint protegido | recibe 401 |
| CA5 | Cambio de rol auditado | el administrador inicia sesión | cambia el rol de una cuenta del personal | el rol cambia y queda un registro CAMBIAR_ROL en auditoría |
| CA6 | Crear cuenta del personal | el administrador confirma con su contraseña | crea un usuario (empieza con letra, no repetido) con su nombre y rol | recibe 201 con una clave temporal que se muestra una sola vez; con su contraseña errada, 422; un usuario de 8 dígitos, 400; repetido, 409 |
| CA7 | Clave temporal obligatoria | una cuenta con clave temporal | inicia sesión e intenta otra operación | recibe 403 hasta cambiarla en «Mi cuenta»; al cambiarla recibe una sesión renovada que ya funciona |
| CA8 | Restablecer y desactivar | el administrador confirma con su contraseña | restablece la clave o desactiva una cuenta del personal | la clave anterior deja de servir; la cuenta desactivada no inicia sesión hasta reactivarla; no puede desactivarse a sí mismo ni dejar el sistema sin administrador; todo queda auditado sin ninguna clave |

## Tareas técnicas

- [x] Entidad `Usuario` y contratos `RepositorioUsuarios`, `CifradorClaves`, `EmisorTokens`
- [x] Casos de uso `IniciarSesionUseCase` y `CambiarRolUseCase`
- [x] Adaptadores `CifradorBcrypt` y `EmisorTokensJwt`
- [x] Guardas globales `GuardaJwt` y `GuardaRoles` con los decoradores `@Roles()` y `@Publico()`
- [x] Cuentas de demostración en la migración de datos iniciales
- [x] `GestionarPersonalUseCase` (sprint 3): crear cuentas del personal con clave temporal, restablecerla y activar o desactivar cuentas; `@PermitidoConClaveTemporal()` en la guarda de roles
- [x] Portal: «Nueva cuenta del personal», «Clave» y «Desactivar» en Usuarios y roles; con clave temporal solo se entra a «Mi cuenta»

## Endpoints (Swagger: `/api/docs`)

| Método | Ruta | Rol |
|---|---|---|
| POST | `/api/auth/login` | Público |
| GET | `/api/auth/yo` | Autenticado |
| GET | `/api/usuarios` | ADMINISTRADOR |
| PATCH | `/api/usuarios/{id}/rol` | ADMINISTRADOR |
| POST | `/api/usuarios` | ADMINISTRADOR |
| POST | `/api/usuarios/{id}/clave-temporal` | ADMINISTRADOR |
| PATCH | `/api/usuarios/{id}/estado` | ADMINISTRADOR |

## Pruebas que lo comprueban

- `modulos/identidad/__tests__/identidad.spec.ts` y `gestionar-personal.spec.ts`
- `test/personal.e2e-spec.ts`
- `test/flujo-tramite.e2e-spec.ts` (bloque Seguridad: 401 y matriz de 403)
