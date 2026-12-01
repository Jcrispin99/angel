# Registro de trabajo

## 2026-12-01 · Alcance y preparación

- Revisada la carpeta vacía y las instrucciones de ub-mode.
- Confirmado: cuentas propias con usuario y contraseña; SQLite; Django y React/Vite.
- Aprobación de trabajadores por el organizador para evitar cuentas duplicadas votando.
- Un evento por instalación. Tres alternativas de regalo; un voto definitivo por categoría.
- Se inicializa un repositorio propio para no mezclar los cambios con otros proyectos del escritorio.
- Se preparan Django, coverage y las herramientas crapper, dryer y mutator en entornos aislados.

## Backend · pruebas primero

- Pruebas del sorteo observadas en rojo antes de crear la función; pasan con un círculo aleatorio.
- Pruebas HTTP observadas en rojo antes de implementar las rutas; cubren credenciales, permisos, CSRF, listas, sorteo privado, nominaciones y voto único.
- SQLite usa transacciones IMMEDIATE para serializar escrituras. Las restricciones únicas refuerzan la asignación y el voto únicos.
- Corregida la causa de categorías duplicadas con acentos: clave Unicode casefold calculada en Python, pues LOWER de SQLite no resuelve ese caso.

## Glosario

- Participante: trabajador registrado, pendiente o aprobado por el organizador.
- Opción de regalo: una de tres sugerencias, con enlace opcional.
- Asignación: relación secreta entre quien regala y quien recibe.
- Categoría: premio propuesto por un participante y aprobado por el organizador.
- Nominación: candidato dentro de una categoría.
- Voto: elección definitiva de un candidato por participante y categoría.
